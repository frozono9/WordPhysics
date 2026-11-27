export type VfxKind =
  | "none"
  | "float"
  | "fire"
  | "ice"
  | "magnet"
  | "spark"
  | "melt"
  | "bouncy";

export interface PhysicsProps {
  density: number; // 0.05..15
  gravity: number; // -1.5..3.0
  bounce: number; // 0..1.35
  friction: number; // 0.01..1.0
  magnetic: number; // -2.0..3.0
  temp: number; // -100..1200
  melts: number; // -50..2000
  flammable: 0 | 1;
  fragile: 0 | 1;
  color: string;
  vfx: VfxKind;
}

export interface CompileResult {
  props: PhysicsProps;
  rawJson: string;
  latencyMs: number;
  tokPerSec: number;
  modelName: string;
}

export interface ObjectBlueprint {
  id: string;
  name: string;
  shape: "rect" | "circle";
  x: number;
  y: number;
  w: number;
  h: number;
  isStatic?: boolean;
  editable?: boolean;
  isHazard?: boolean;
  isGoalKey?: boolean;
  props: PhysicsProps;
}

export interface LevelDef {
  id: number;
  title: string;
  hint: string;
  goalType: "reach_portal" | "deliver_key" | "sandbox";
  playerStart: { x: number; y: number };
  portal: { x: number; y: number; r: number };
  objects: ObjectBlueprint[];
}
