#!/bin/bash
#SBATCH --job-name=wordphysics
#SBATCH --account=nct_382
#SBATCH --qos=acc_training
#SBATCH --nodes=1
#SBATCH --gres=gpu:1
#SBATCH --cpus-per-task=20
#SBATCH --time=00:30:00
#SBATCH --output=/gpfs/scratch/nct_382/%u/wordphysics/logs/train-%j.out
#SBATCH --error=/gpfs/scratch/nct_382/%u/wordphysics/logs/train-%j.err

set -euo pipefail
WORK=/gpfs/scratch/nct_382/$USER/wordphysics
MODEL=/gpfs/scratch/nct_382/$USER/excel-slm/models/Qwen3-0.6B
IMG=/apps/ACC/VLLM/EXAMPLES/SINGULARITY/IMAGES/vllm-v0.27.0.sif

mkdir -p "$WORK/logs" "$WORK/out"

export HF_HUB_OFFLINE=1
export TRANSFORMERS_OFFLINE=1
export TOKENIZERS_PARALLELISM=false
export PYTHONPATH=/gpfs/scratch/nct_382/$USER/gencat/pylib:$WORK

module load singularity >/dev/null 2>&1 || true

cd "$WORK"
singularity exec --nv -B /gpfs -B /apps "$IMG" \
  python3 -m ml.train_mn5 \
  --base-model "$MODEL" \
  --out-dir "$WORK/out" \
  --examples 2400 \
  --epochs 3 \
  --lr 2e-4
