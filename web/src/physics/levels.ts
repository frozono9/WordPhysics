import type { LevelDef, PhysicsProps } from "./types";

const STONE: PhysicsProps = {
  density: 4.5,
  gravity: 1.3,
  bounce: 0.1,
  friction: 0.75,
  magnetic: 0,
  temp: 20,
  melts: 1400,
  flammable: 0,
  fragile: 0,
  color: "#64748b",
  vfx: "none",
};

const IRON: PhysicsProps = {
  density: 7.8,
  gravity: 1.5,
  bounce: 0.15,
  friction: 0.5,
  magnetic: 0,
  temp: 20,
  melts: 1500,
  flammable: 0,
  fragile: 0,
  color: "#94a3b8",
  vfx: "none",
};

const WOOD: PhysicsProps = {
  density: 0.85,
  gravity: 1.0,
  bounce: 0.25,
  friction: 0.55,
  magnetic: 0,
  temp: 20,
  melts: 2000,
  flammable: 1,
  fragile: 0,
  color: "#b45309",
  vfx: "none",
};

const FIRE_BRAZIER: PhysicsProps = {
  density: 5.0,
  gravity: 1.0,
  bounce: 0.1,
  friction: 0.8,
  magnetic: 0,
  temp: 900,
  melts: 2000,
  flammable: 0,
  fragile: 0,
  color: "#f97316",
  vfx: "fire",
};

const WALL: PhysicsProps = {
  density: 10,
  gravity: 0,
  bounce: 0.1,
  friction: 0.6,
  magnetic: 0,
  temp: 20,
  melts: 2000,
  flammable: 0,
  fragile: 0,
  color: "#1e293b",
  vfx: "none",
};

export const LEVELS: LevelDef[] = [
  {
    id: 1,
    title: "01 // THE BOULDER",
    hint: "A heavy boulder blocks the portal. Tap it and rewrite its physics (try: helium, ice, or butter + fire).",
    goalType: "reach_portal",
    playerStart: { x: 110, y: 390 },
    portal: { x: 700, y: 400, r: 28 },
    objects: [
      { id: "boulder", name: "Heavy Boulder", shape: "circle", x: 420, y: 390, w: 96, h: 96, editable: true, props: { ...STONE } },
      { id: "ceiling_lip", name: "Stone Arch", shape: "rect", x: 420, y: 120, w: 60, h: 160, isStatic: true, editable: false, props: { ...WALL } },
    ],
  },
  {
    id: 2,
    title: "02 // MELT THE IRON GATE",
    hint: "A steel barrier stands right beside a blazing brazier. Turn the barrier into something that melts or burns!",
    goalType: "reach_portal",
    playerStart: { x: 100, y: 390 },
    portal: { x: 710, y: 400, r: 28 },
    objects: [
      { id: "gate", name: "Iron Barrier", shape: "rect", x: 460, y: 350, w: 48, h: 200, editable: true, props: { ...IRON } },
      { id: "brazier", name: "Fire Brazier", shape: "rect", x: 375, y: 425, w: 64, h: 48, isStatic: true, editable: true, props: { ...FIRE_BRAZIER } },
    ],
  },
  {
    id: 3,
    title: "03 // THE HIGH LEDGE",
    hint: "The portal is way up high. Turn the wooden crate into something super bouncy—or float up with it!",
    goalType: "reach_portal",
    playerStart: { x: 110, y: 390 },
    portal: { x: 690, y: 140, r: 28 },
    objects: [
      { id: "ledge", name: "Upper Platform", shape: "rect", x: 660, y: 205, w: 220, h: 24, isStatic: true, editable: false, props: { ...WALL } },
      { id: "crate", name: "Wooden Crate", shape: "rect", x: 380, y: 405, w: 86, h: 74, editable: true, props: { ...WOOD } },
      { id: "block2", name: "Stone Block", shape: "rect", x: 250, y: 415, w: 60, h: 60, editable: true, props: { ...STONE } },
    ],
  },
  {
    id: 4,
    title: "04 // MAGNETIC HEIST",
    hint: "Pull the golden Energy Core down from the high shelf into the portal! Try turning a block into a magnet or black hole.",
    goalType: "deliver_key",
    playerStart: { x: 110, y: 390 },
    portal: { x: 690, y: 400, r: 30 },
    objects: [
      { id: "shelf", name: "High Shelf", shape: "rect", x: 400, y: 155, w: 180, h: 20, isStatic: true, editable: false, props: { ...WALL } },
      {
        id: "core",
        name: "Energy Core",
        shape: "circle",
        x: 400,
        y: 115,
        w: 44,
        h: 44,
        editable: true,
        isGoalKey: true,
        props: { ...IRON, color: "#fbbf24", vfx: "spark" },
      },
      { id: "puller", name: "Metal Crate", shape: "rect", x: 560, y: 405, w: 72, h: 72, editable: true, props: { ...IRON } },
    ],
  },
  {
    id: 5,
    title: "05 // FREE SANDBOX",
    hint: "Tap ANY object and type literally anything (helium, lava, butter, glass, black hole, trampoline, soap, tungsten...).",
    goalType: "sandbox",
    playerStart: { x: 120, y: 390 },
    portal: { x: -100, y: -100, r: 1 },
    objects: [
      { id: "sb1", name: "Stone Boulder", shape: "circle", x: 300, y: 380, w: 74, h: 74, editable: true, props: { ...STONE } },
      { id: "sb2", name: "Wooden Crate", shape: "rect", x: 430, y: 380, w: 74, h: 74, editable: true, props: { ...WOOD } },
      { id: "sb3", name: "Iron Block", shape: "rect", x: 550, y: 380, w: 68, h: 68, editable: true, props: { ...IRON } },
      { id: "sb4", name: "Fire Brazier", shape: "rect", x: 675, y: 420, w: 62, h: 48, isStatic: true, editable: true, props: { ...FIRE_BRAZIER } },
    ],
  },
];
