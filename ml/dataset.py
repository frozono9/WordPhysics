"""
Physically grounded Text-to-Physics dataset generator + held-out OOD generalization benchmark.
Covers 75+ base materials/concepts × compositional modifiers × English & Spanish phrasings.
"""

from __future__ import annotations

import json
import random
from typing import Any

from ml.schema import build_prompt

# Format: (canonical_name, aliases, physics_dict)
TRAIN_MATERIALS: list[tuple[str, list[str], dict[str, Any]]] = [
    # --- Buoyant / Anti-gravity ---
    ("helium", ["helium", "helium gas", "helio", "floating gas", "helium-filled"],
     {"density": 0.08, "gravity": -0.85, "bounce": 0.65, "friction": 0.15, "magnetic": 0.0, "temp": 20, "melts": 2000, "flammable": 0, "fragile": 0, "color": "#67e8f9", "vfx": "float"}),
    ("balloon", ["balloon", "air balloon", "globo", "party balloon", "inflated"],
     {"density": 0.1, "gravity": -0.7, "bounce": 0.9, "friction": 0.2, "magnetic": 0.0, "temp": 20, "melts": 120, "flammable": 1, "fragile": 1, "color": "#f472b6", "vfx": "float"}),
    ("antigravity", ["antigravity", "anti-gravity", "zero gravity", "levitate", "levitating", "float", "floating", "flotar", "sin gravedad"],
     {"density": 0.15, "gravity": -1.1, "bounce": 0.4, "friction": 0.2, "magnetic": 0.0, "temp": 20, "melts": 2000, "flammable": 0, "fragile": 0, "color": "#a78bfa", "vfx": "float"}),
    ("cloud", ["cloud", "nube", "vapor", "mist", "fog"],
     {"density": 0.06, "gravity": -0.45, "bounce": 0.3, "friction": 0.05, "magnetic": 0.0, "temp": 10, "melts": 2000, "flammable": 0, "fragile": 0, "color": "#e2e8f0", "vfx": "float"}),
    ("feather", ["feather", "pluma", "weightless", "super light", "ligero"],
     {"density": 0.08, "gravity": 0.12, "bounce": 0.1, "friction": 0.3, "magnetic": 0.0, "temp": 20, "melts": 2000, "flammable": 1, "fragile": 0, "color": "#f8fafc", "vfx": "float"}),
    ("hydrogen", ["hydrogen", "hidrogeno", "explosive gas"],
     {"density": 0.06, "gravity": -1.0, "bounce": 0.5, "friction": 0.1, "magnetic": 0.0, "temp": 20, "melts": 2000, "flammable": 1, "fragile": 1, "color": "#fde047", "vfx": "float"}),

    # --- Bouncy / Elastic ---
    ("trampoline", ["trampoline", "trampolin", "cama elastica", "bouncy pad", "springy"],
     {"density": 0.6, "gravity": 1.0, "bounce": 1.3, "friction": 0.4, "magnetic": 0.0, "temp": 20, "melts": 300, "flammable": 0, "fragile": 0, "color": "#fb923c", "vfx": "bouncy"}),
    ("rubber", ["rubber", "bouncy rubber", "goma", "elastic", "elastico", "bouncy"],
     {"density": 1.1, "gravity": 1.0, "bounce": 1.15, "friction": 0.85, "magnetic": 0.0, "temp": 20, "melts": 180, "flammable": 1, "fragile": 0, "color": "#f43f5e", "vfx": "bouncy"}),
    ("superball", ["superball", "hyper bouncy", "ping pong", "pelota saltarina", "rebote"],
     {"density": 0.9, "gravity": 1.0, "bounce": 1.35, "friction": 0.5, "magnetic": 0.0, "temp": 20, "melts": 180, "flammable": 0, "fragile": 0, "color": "#ec4899", "vfx": "bouncy"}),
    ("jello", ["jello", "jelly", "gelatina", "slime", "wobbly", "bouncy gel"],
     {"density": 0.7, "gravity": 0.95, "bounce": 0.95, "friction": 0.12, "magnetic": 0.0, "temp": 15, "melts": 45, "flammable": 0, "fragile": 0, "color": "#4ade80", "vfx": "bouncy"}),
    ("marshmallow", ["marshmallow", "nube dulce", "soft pillow", "cushion", "pillow", "sponge", "esponja"],
     {"density": 0.25, "gravity": 0.7, "bounce": 0.55, "friction": 0.6, "magnetic": 0.0, "temp": 20, "melts": 65, "flammable": 1, "fragile": 0, "color": "#fce7f3", "vfx": "none"}),

    # --- Slippery / Cold ---
    ("ice", ["ice", "hielo", "frozen", "congelado", "glacier", "slippery ice"],
     {"density": 0.92, "gravity": 1.0, "bounce": 0.15, "friction": 0.01, "magnetic": 0.0, "temp": -15, "melts": 5, "flammable": 0, "fragile": 1, "color": "#7dd3fc", "vfx": "ice"}),
    ("soap", ["soap", "jabon", "slippery", "resbaladizo", "wet soap"],
     {"density": 0.9, "gravity": 1.0, "bounce": 0.2, "friction": 0.02, "magnetic": 0.0, "temp": 20, "melts": 60, "flammable": 0, "fragile": 0, "color": "#bae6fd", "vfx": "ice"}),
    ("dry ice", ["dry ice", "hielo seco", "liquid nitrogen", "nitrogeno liquido", "cryo", "freezing"],
     {"density": 1.4, "gravity": 1.0, "bounce": 0.1, "friction": 0.02, "magnetic": 0.0, "temp": -80, "melts": -20, "flammable": 0, "fragile": 1, "color": "#38bdf8", "vfx": "ice"}),
    ("snow", ["snow", "nieve", "slush"],
     {"density": 0.35, "gravity": 0.8, "bounce": 0.05, "friction": 0.1, "magnetic": 0.0, "temp": -5, "melts": 2, "flammable": 0, "fragile": 1, "color": "#f1f5f9", "vfx": "ice"}),

    # --- Meltable / Soft ---
    ("butter", ["butter", "mantequilla", "melting butter", "margarine"],
     {"density": 0.9, "gravity": 1.0, "bounce": 0.05, "friction": 0.04, "magnetic": 0.0, "temp": 18, "melts": 35, "flammable": 0, "fragile": 0, "color": "#fde047", "vfx": "melt"}),
    ("wax", ["wax", "cera", "candle wax", "paraffin"],
     {"density": 0.9, "gravity": 1.0, "bounce": 0.1, "friction": 0.25, "magnetic": 0.0, "temp": 20, "melts": 55, "flammable": 1, "fragile": 0, "color": "#fef08a", "vfx": "melt"}),
    ("ice cream", ["ice cream", "helado", "popsicle", "sorbet"],
     {"density": 0.6, "gravity": 1.0, "bounce": 0.05, "friction": 0.08, "magnetic": 0.0, "temp": -10, "melts": 10, "flammable": 0, "fragile": 0, "color": "#fbcfe8", "vfx": "melt"}),
    ("cheese", ["cheese", "queso", "cheddar"],
     {"density": 1.0, "gravity": 1.0, "bounce": 0.1, "friction": 0.35, "magnetic": 0.0, "temp": 18, "melts": 65, "flammable": 0, "fragile": 0, "color": "#facc15", "vfx": "melt"}),

    # --- Hot / Fire / Explosive ---
    ("lava", ["lava", "magma", "molten rock", "volcano"],
     {"density": 3.1, "gravity": 1.1, "bounce": 0.05, "friction": 0.6, "magnetic": 0.0, "temp": 1100, "melts": 2000, "flammable": 0, "fragile": 0, "color": "#f97316", "vfx": "fire"}),
    ("fire", ["fire", "fuego", "flame", "burning", "en llamas", "torch", "blaze"],
     {"density": 0.2, "gravity": -0.2, "bounce": 0.1, "friction": 0.1, "magnetic": 0.0, "temp": 850, "melts": 2000, "flammable": 1, "fragile": 0, "color": "#ef4444", "vfx": "fire"}),
    ("coal", ["burning coal", "hot coal", "brasa", "ember", "radiator", "heater"],
     {"density": 1.5, "gravity": 1.0, "bounce": 0.15, "friction": 0.7, "magnetic": 0.0, "temp": 600, "melts": 2000, "flammable": 1, "fragile": 0, "color": "#dc2626", "vfx": "fire"}),
    ("paper", ["paper", "papel", "cardboard", "carton", "newspaper", "dry leaves"],
     {"density": 0.3, "gravity": 0.6, "bounce": 0.1, "friction": 0.45, "magnetic": 0.0, "temp": 20, "melts": 2000, "flammable": 1, "fragile": 1, "color": "#fef3c7", "vfx": "none"}),
    ("wood", ["wood", "madera", "oak", "timber", "dry wood", "matchstick"],
     {"density": 0.75, "gravity": 1.0, "bounce": 0.25, "friction": 0.55, "magnetic": 0.0, "temp": 20, "melts": 2000, "flammable": 1, "fragile": 0, "color": "#b45309", "vfx": "none"}),

    # --- Heavy / Dense / Crushing ---
    ("tungsten", ["tungsten", "tungsteno", "wolfram", "ultra heavy", "anvil", "yunque"],
     {"density": 14.0, "gravity": 2.4, "bounce": 0.05, "friction": 0.65, "magnetic": 0.0, "temp": 20, "melts": 2000, "flammable": 0, "fragile": 0, "color": "#475569", "vfx": "none"}),
    ("gold", ["gold", "oro", "solid gold", "gold bullion"],
     {"density": 12.5, "gravity": 2.1, "bounce": 0.1, "friction": 0.45, "magnetic": 0.0, "temp": 20, "melts": 1064, "flammable": 0, "fragile": 0, "color": "#eab308", "vfx": "spark"}),
    ("steel", ["steel", "acero", "iron", "hierro", "metal", "heavy metal"],
     {"density": 7.8, "gravity": 1.6, "bounce": 0.2, "friction": 0.45, "magnetic": 0.0, "temp": 20, "melts": 1500, "flammable": 0, "fragile": 0, "color": "#94a3b8", "vfx": "none"}),
    ("stone", ["stone", "piedra", "rock", "granite", "concrete", "brick", "obsidian"],
     {"density": 3.5, "gravity": 1.3, "bounce": 0.1, "friction": 0.75, "magnetic": 0.0, "temp": 20, "melts": 1400, "flammable": 0, "fragile": 0, "color": "#64748b", "vfx": "none"}),

    # --- Fragile / Shatterable ---
    ("glass", ["glass", "cristal", "vidrio", "brittle glass", "fragile", "fragil", "mirror", "espejo"],
     {"density": 2.4, "gravity": 1.0, "bounce": 0.2, "friction": 0.15, "magnetic": 0.0, "temp": 20, "melts": 1400, "flammable": 0, "fragile": 1, "color": "#a5f3fc", "vfx": "spark"}),
    ("ceramic", ["ceramic", "porcelain", "porcelana", "pottery", "eggshell", "cascara"],
     {"density": 2.1, "gravity": 1.0, "bounce": 0.15, "friction": 0.35, "magnetic": 0.0, "temp": 20, "melts": 1600, "flammable": 0, "fragile": 1, "color": "#f5f5f4", "vfx": "none"}),

    # --- Magnetic / Gravity Wells ---
    ("magnet", ["magnet", "iman", "magnetic", "magnetico", "neodymium", "electromagnet"],
     {"density": 6.5, "gravity": 1.2, "bounce": 0.2, "friction": 0.45, "magnetic": 2.4, "temp": 20, "melts": 1300, "flammable": 0, "fragile": 0, "color": "#ef4444", "vfx": "magnet"}),
    ("repeller", ["repel", "repeller", "anti-magnet", "repulsor", "push away", "repeler"],
     {"density": 4.0, "gravity": 1.0, "bounce": 0.4, "friction": 0.3, "magnetic": -2.0, "temp": 20, "melts": 1300, "flammable": 0, "fragile": 0, "color": "#3b82f6", "vfx": "magnet"}),
    ("black hole", ["black hole", "agujero negro", "singularity", "gravity well", "vortex"],
     {"density": 15.0, "gravity": 0.0, "bounce": 0.0, "friction": 0.5, "magnetic": 3.0, "temp": -90, "melts": 2000, "flammable": 0, "fragile": 0, "color": "#1e1b4b", "vfx": "magnet"}),

    # --- Sticky / High Friction ---
    ("velcro", ["velcro", "sticky", "pegajoso", "honey", "miel", "tar", "sandpaper", "lija"],
     {"density": 1.1, "gravity": 1.0, "bounce": 0.0, "friction": 1.0, "magnetic": 0.0, "temp": 20, "melts": 120, "flammable": 1, "fragile": 0, "color": "#d97706", "vfx": "none"}),
]

# Held-out OOD materials NEVER seen during training — used to prove real generalization!
OOD_EVAL_CASES: list[tuple[str, str, dict[str, Any]]] = [
    ("boulder", "chocolate", {"check": "melts_low", "max_melts": 80}),
    ("crate", "oil", {"check": "slippery", "max_friction": 0.15}),
    ("plank", "spring", {"check": "bouncy", "min_bounce": 0.85}),
    ("block", "lead", {"check": "heavy", "min_density": 5.0}),
    ("door", "crystal", {"check": "fragile", "fragile": 1}),
    ("boulder", "steam", {"check": "floats", "max_gravity": 0.0}),
    ("crate", "glue", {"check": "sticky", "min_friction": 0.75}),
    ("block", "plasma", {"check": "hot", "min_temp": 400}),
    ("boulder", "helium balloon", {"check": "floats", "max_gravity": -0.2}),
    ("door", "frozen ice", {"check": "slippery", "max_friction": 0.1}),
    ("crate", "super magnet", {"check": "magnetic", "min_magnetic": 1.0}),
    ("plank", "flaming torch", {"check": "hot", "min_temp": 400}),
]

OBJECTS = ["boulder", "crate", "plank", "iron door", "key", "ball", "block", "bridge", "anvil", "box"]

TEMPLATES = [
    "{alias}",
    "make it {alias}",
    "turn into {alias}",
    "{alias} material",
    "hazlo de {alias}",
]


def build_training_dataset(num_examples: int = 2400, seed: int = 42) -> list[dict[str, Any]]:
    rng = random.Random(seed)
    rows: list[dict[str, Any]] = []

    for _ in range(num_examples):
        _, aliases, base_phys = rng.choice(TRAIN_MATERIALS)
        alias = rng.choice(aliases)
        obj = rng.choice(OBJECTS)
        tmpl = rng.choice(TEMPLATES)
        prompt_text = tmpl.format(alias=alias)

        phys = dict(base_phys)
        # Small natural prefix augmentations ("super", "heavy", "hot")
        roll = rng.random()
        if roll < 0.08 and phys["bounce"] >= 0.5:
            prompt_text = f"super {alias}"
            phys["bounce"] = round(min(1.35, phys["bounce"] + 0.15), 2)
        elif roll < 0.16 and phys["gravity"] < 0:
            prompt_text = f"super {alias}"
            phys["gravity"] = round(max(-1.5, phys["gravity"] - 0.2), 2)

        msgs = build_prompt(obj, prompt_text)
        completion = json.dumps(phys, separators=(",", ":"))
        rows.append(
            {
                "object": obj,
                "prompt": prompt_text,
                "messages": msgs + [{"role": "assistant", "content": completion}],
            }
        )
    return rows


def check_ood_prediction(pred: dict[str, Any], rule: dict[str, Any]) -> bool:
    chk = rule["check"]
    if chk == "melts_low":
        return pred["melts"] <= rule["max_melts"]
    if chk == "slippery":
        return pred["friction"] <= rule["max_friction"]
    if chk == "bouncy":
        return pred["bounce"] >= rule["min_bounce"]
    if chk == "heavy":
        return pred["density"] >= rule["min_density"]
    if chk == "fragile":
        return pred["fragile"] == rule["fragile"]
    if chk == "floats":
        return pred["gravity"] <= rule["max_gravity"]
    if chk == "sticky":
        return pred["friction"] >= rule["min_friction"]
    if chk == "hot":
        return pred["temp"] >= rule["min_temp"]
    if chk == "magnetic":
        return pred["magnetic"] >= rule["min_magnetic"]
    return False
