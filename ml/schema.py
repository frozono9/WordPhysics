"""Physics vector schema and commonsense verifier for Text-to-Physics SLM."""

from __future__ import annotations

import json
import re
from typing import Any, Optional

SYSTEM_PROMPT = (
    "You are a 2D game physics compiler. Given an object and a user's material or adjective prompt "
    "(in English or Spanish), output ONLY a single compact JSON object with these exact keys:\n"
    '{"density":float(0.05..15),"gravity":float(-1.5..3),"bounce":float(0..1.35),'
    '"friction":float(0.01..1),"magnetic":float(-2..3),"temp":int(-100..1200),'
    '"melts":int(-50..2000),"flammable":0|1,"fragile":0|1,"color":"#rrggbb",'
    '"vfx":"none|float|fire|ice|magnet|spark|melt|bouncy"}\n'
    "No markdown, no explanation, ONLY the JSON object."
)

VALID_VFX = {"none", "float", "fire", "ice", "magnet", "spark", "melt", "bouncy"}
REQUIRED_KEYS = (
    "density",
    "gravity",
    "bounce",
    "friction",
    "magnetic",
    "temp",
    "melts",
    "flammable",
    "fragile",
    "color",
    "vfx",
)


def build_prompt(obj_name: str, modifier: str) -> list[dict[str, str]]:
    return [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": f"object: {obj_name}\nprompt: {modifier}"},
    ]


def parse_physics_json(raw: str) -> tuple[Optional[dict[str, Any]], Optional[str]]:
    cleaned = raw.strip()
    m = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
    if not m:
        return None, "No JSON object found"
    try:
        data = json.loads(m.group(0))
    except json.JSONDecodeError as e:
        return None, f"Invalid JSON: {e}"
    if not isinstance(data, dict):
        return None, "Root must be object"
    missing = [k for k in REQUIRED_KEYS if k not in data]
    if missing:
        return None, f"Missing keys: {missing}"

    try:
        out = {
            "density": round(max(0.05, min(15.0, float(data["density"]))), 2),
            "gravity": round(max(-1.5, min(3.0, float(data["gravity"]))), 2),
            "bounce": round(max(0.0, min(1.35, float(data["bounce"]))), 2),
            "friction": round(max(0.01, min(1.0, float(data["friction"]))), 2),
            "magnetic": round(max(-2.0, min(3.0, float(data["magnetic"]))), 2),
            "temp": int(max(-100, min(1200, round(float(data["temp"]))))),
            "melts": int(max(-50, min(2000, round(float(data["melts"]))))),
            "flammable": 1 if int(round(float(data["flammable"]))) >= 1 else 0,
            "fragile": 1 if int(round(float(data["fragile"]))) >= 1 else 0,
            "color": str(data["color"]) if re.match(r"^#[0-9a-fA-F]{6}$", str(data["color"])) else "#94a3b8",
            "vfx": str(data["vfx"]) if str(data["vfx"]) in VALID_VFX else "none",
        }
    except (TypeError, ValueError) as e:
        return None, f"Numeric parse error: {e}"

    return out, None
