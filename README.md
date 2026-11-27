# WORDPHYSICS.SLM

**A 100% real-SLM 2D Physics Puzzle & Sandbox Game.**

Zero scripted lookup tables. Tap any object in the 2D `Matter.js` physics world, type **any material or adjective** (`helium`, `butter`, `trampoline`, `magnet`, `glass`, `black hole`, `ice`, `lava`, `tungsten`, `hielo`, `mantequilla`), and a **real local Small Language Model** compiles your words in ~100ms into continuous 2D physics parameters (`density`, `gravity`, `bounce`, `friction`, `magnetic`, `temp`, `melts`, `flammable`, `fragile`, `color`, `vfx`).

- **Live Web App (WebGPU, Zero Backend):** `https://frozono9.github.io/WordPhysics/`
- **MareNostrum 5 H100 Fine-Tuning:** `ml/train_mn5.py` + `ml/run_mn5.slurm` trains `Qwen3-0.6B` on 2,400 physically verified examples and evaluates generalization on 12 unseen out-of-distribution materials (`chocolate`, `oil`, `spring`, `lead`, `crystal`, `steam`, `glue`, `plasma`, etc.).
