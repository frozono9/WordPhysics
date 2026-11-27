"""
MareNostrum 5 H100 Trainer for WordPhysics (Qwen3-0.6B Text-to-Physics Compiler).
1. Evaluates Base Qwen3-0.6B on 12 unseen OOD physical commonsense materials
2. Fine-tunes LoRA (rank=16) on 2,400 physically verified examples (assistant-token loss only)
3. Evaluates Fine-Tuned Qwen3-0.6B on the same 12 unseen OOD materials
4. Merges LoRA into standalone HuggingFace checkpoint ready for WebGPU/ONNX/llama.cpp export!
"""

from __future__ import annotations

import argparse
import json
import random
import time
from pathlib import Path
from typing import Any

import torch
import torch.nn.functional as F
from peft import LoraConfig, get_peft_model
from transformers import AutoModelForCausalLM, AutoTokenizer

from ml.dataset import OOD_EVAL_CASES, build_training_dataset, check_ood_prediction
from ml.schema import build_prompt, parse_physics_json


def format_chat(tok, msgs: list[dict[str, str]]) -> str:
    try:
        return tok.apply_chat_template(
            msgs, tokenize=False, add_generation_prompt=True, enable_thinking=False
        )
    except TypeError:
        return tok.apply_chat_template(msgs, tokenize=False, add_generation_prompt=True)


def encode_row(tok, row: dict[str, Any], max_len: int = 512):
    msgs = row["messages"]
    prompt = format_chat(tok, msgs[:-1])
    p_ids = tok(prompt, add_special_tokens=False)["input_ids"]
    eos = tok.eos_token or "<|im_end|>"
    ids = tok(prompt + msgs[-1]["content"] + eos, add_special_tokens=False)["input_ids"]
    if ids[: len(p_ids)] != p_ids or len(ids) > max_len:
        return None
    labels = [-100] * len(p_ids) + ids[len(p_ids) :]
    return ids, labels


@torch.no_grad()
def eval_ood(model, tok, label: str, device: str) -> dict[str, Any]:
    model.eval()
    valid_json = 0
    passed = 0
    details = []
    for obj, mod, rule in OOD_EVAL_CASES:
        prompt = format_chat(tok, build_prompt(obj, mod))
        enc = tok(prompt, return_tensors="pt").to(device)
        out = model.generate(
            **enc,
            max_new_tokens=96,
            do_sample=False,
            pad_token_id=tok.pad_token_id,
            eos_token_id=tok.eos_token_id,
        )
        raw = tok.decode(out[0][enc["input_ids"].shape[1] :], skip_special_tokens=True).strip()
        parsed, err = parse_physics_json(raw)
        ok = False
        if parsed is not None:
            valid_json += 1
            ok = check_ood_prediction(parsed, rule)
            if ok:
                passed += 1
        details.append({"object": obj, "prompt": mod, "ok": ok, "parsed": parsed, "err": err})

    res = {
        "model": label,
        "total": len(OOD_EVAL_CASES),
        "valid_json_rate": round(100.0 * valid_json / len(OOD_EVAL_CASES), 1),
        "ood_physics_accuracy": round(100.0 * passed / len(OOD_EVAL_CASES), 1),
        "details": details,
    }
    print(
        f"[EVAL {label}] valid_json={res['valid_json_rate']}% | ood_physics_acc={res['ood_physics_accuracy']}%",
        flush=True,
    )
    return res


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base-model", type=str, required=True)
    parser.add_argument("--out-dir", type=Path, required=True)
    parser.add_argument("--examples", type=int, default=2400)
    parser.add_argument("--epochs", type=int, default=3)
    parser.add_argument("--lr", type=float, default=2e-4)
    args = parser.parse_args()

    device = "cuda" if torch.cuda.is_available() else "cpu"
    args.out_dir.mkdir(parents=True, exist_ok=True)
    print(f"=== WordPhysics MN5 Trainer | base={args.base_model} | device={device} ===", flush=True)

    tok = AutoTokenizer.from_pretrained(args.base_model, local_files_only=True, trust_remote_code=True)
    if tok.pad_token is None:
        tok.pad_token = tok.eos_token

    base = AutoModelForCausalLM.from_pretrained(
        args.base_model,
        torch_dtype=torch.bfloat16,
        device_map=device,
        local_files_only=True,
        trust_remote_code=True,
    )

    base_eval = eval_ood(base, tok, "Base Qwen3-0.6B", device)

    lora_cfg = LoraConfig(
        r=16,
        lora_alpha=32,
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules=["q_proj", "k_proj", "v_proj", "o_proj", "gate_proj", "up_proj", "down_proj"],
    )
    model = get_peft_model(base, lora_cfg)
    model.print_trainable_parameters()

    rows = build_training_dataset(num_examples=args.examples, seed=42)
    encoded = [e for r in rows if (e := encode_row(tok, r)) is not None]
    print(f"[TRAIN] Encoded {len(encoded)}/{len(rows)} physics compilation examples.", flush=True)

    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=args.lr, weight_decay=0.01)
    rng = random.Random(42)
    batch_size = 24
    pad_id = tok.pad_token_id

    for ep in range(1, args.epochs + 1):
        model.train()
        order = list(range(len(encoded)))
        rng.shuffle(order)
        total_loss = 0.0
        steps = 0
        t0 = time.time()
        for i in range(0, len(order), batch_size):
            idx = order[i : i + batch_size]
            max_n = max(len(encoded[k][0]) for k in idx)
            ids = torch.full((len(idx), max_n), pad_id, dtype=torch.long)
            labels = torch.full((len(idx), max_n), -100, dtype=torch.long)
            mask = torch.zeros((len(idx), max_n), dtype=torch.long)
            for r_i, k in enumerate(idx):
                x, y = encoded[k]
                ids[r_i, : len(x)] = torch.tensor(x)
                labels[r_i, : len(y)] = torch.tensor(y)
                mask[r_i, : len(x)] = 1
            ids, labels, mask = ids.to(device), labels.to(device), mask.to(device)
            logits = model(input_ids=ids, attention_mask=mask).logits
            loss = F.cross_entropy(
                logits[:, :-1, :].contiguous().view(-1, logits.size(-1)),
                labels[:, 1:].contiguous().view(-1),
                ignore_index=-100,
            )
            opt.zero_grad()
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
            opt.step()
            total_loss += float(loss.item())
            steps += 1
            if steps % 25 == 0 or i + batch_size >= len(order):
                print(
                    f"[TRAIN] epoch {ep}/{args.epochs} step {steps} loss={total_loss/steps:.4f} ({time.time()-t0:.1f}s)",
                    flush=True,
                )

    ft_eval = eval_ood(model, tok, "WordPhysics Qwen3-0.6B", device)

    merged_dir = args.out_dir / "wordphysics-qwen3-0.6b"
    merged = model.merge_and_unload()
    merged.save_pretrained(str(merged_dir), safe_serialization=True)
    tok.save_pretrained(str(merged_dir))
    print(f"Saved merged checkpoint -> {merged_dir}", flush=True)

    (args.out_dir / "ood_eval_report.json").write_text(
        json.dumps({"base": base_eval, "finetuned": ft_eval}, indent=2), encoding="utf-8"
    )
    print("=== WORDPHYSICS TRAINING COMPLETE ===", flush=True)


if __name__ == "__main__":
    main()
