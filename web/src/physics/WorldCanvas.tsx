import React, { useEffect, useImperativeHandle, useRef, forwardRef } from "react";
import Matter from "matter-js";
import type { LevelDef, ObjectBlueprint, PhysicsProps } from "./types";

export interface WorldCanvasHandle {
  applyPhysics: (bodyId: string, props: PhysicsProps, tagLabel: string) => void;
  spawnSandboxObject: (kind: "boulder" | "crate" | "ball") => void;
  movePlayer: (dx: number, jump?: boolean) => void;
}

interface WorldCanvasProps {
  level: LevelDef;
  selectedId: string | null;
  onSelectObject: (id: string | null, name: string | null, props: PhysicsProps | null) => void;
  onLevelClear: () => void;
}

interface TrackedBody {
  id: string;
  name: string;
  tagLabel?: string;
  shape: "rect" | "circle";
  w: number;
  h: number;
  editable: boolean;
  isGoalKey: boolean;
  body: Matter.Body;
  props: PhysicsProps;
  health: number; // 1.0 -> 0.0 when melting/burning
  burning: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

const WORLD_W = 800;
const WORLD_H = 480;

export const WorldCanvas = forwardRef<WorldCanvasHandle, WorldCanvasProps>(
  ({ level, selectedId, onSelectObject, onLevelClear }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const trackedRef = useRef<Map<string, TrackedBody>>(new Map());
    const engineRef = useRef<Matter.Engine | null>(null);
    const playerRef = useRef<Matter.Body | null>(null);
    const particlesRef = useRef<Particle[]>([]);
    const keysRef = useRef<Set<string>>(new Set());
    const selectedIdRef = useRef<string | null>(selectedId);
    const clearedRef = useRef<boolean>(false);

    useEffect(() => {
      selectedIdRef.current = selectedId;
    }, [selectedId]);

    const spawnParticles = (x: number, y: number, color: string, count: number, vyBias = -1) => {
      for (let i = 0; i < count; i++) {
        particlesRef.current.push({
          x: x + (Math.random() - 0.5) * 28,
          y: y + (Math.random() - 0.5) * 28,
          vx: (Math.random() - 0.5) * 2.4,
          vy: vyBias + (Math.random() - 0.5) * 2.0,
          r: 2 + Math.random() * 3.5,
          color,
          life: 1,
          maxLife: 24 + Math.random() * 22,
        });
      }
    };

    const applyPhysicsToBody = (tb: TrackedBody, props: PhysicsProps, tagLabel: string) => {
      tb.props = { ...props };
      tb.tagLabel = tagLabel;
      tb.burning = props.temp >= 350;
      const b = tb.body;
      if (!b.isStatic) {
        Matter.Body.setDensity(b, Math.max(0.0005, props.density * 0.001));
      }
      b.restitution = Math.min(1.15, props.bounce);
      b.friction = props.friction;
      b.frictionAir = props.gravity < 0 ? 0.025 : 0.01;
      spawnParticles(b.position.x, b.position.y, props.color, 18, -1.5);
    };

    useImperativeHandle(ref, () => ({
      applyPhysics(bodyId, props, tagLabel) {
        const tb = trackedRef.current.get(bodyId);
        if (!tb) return;
        applyPhysicsToBody(tb, props, tagLabel);
        onSelectObject(tb.id, tb.name, tb.props);
      },
      spawnSandboxObject(kind) {
        const engine = engineRef.current;
        if (!engine) return;
        const id = `sb_${Date.now()}`;
        const x = 220 + Math.random() * 360;
        const y = 90;
        const bp: ObjectBlueprint =
          kind === "boulder"
            ? {
                id,
                name: "Boulder",
                shape: "circle",
                x,
                y,
                w: 64,
                h: 64,
                editable: true,
                props: { density: 4.0, gravity: 1.2, bounce: 0.15, friction: 0.7, magnetic: 0, temp: 20, melts: 1400, flammable: 0, fragile: 0, color: "#64748b", vfx: "none" },
              }
            : kind === "ball"
            ? {
                id,
                name: "Metal Orb",
                shape: "circle",
                x,
                y,
                w: 44,
                h: 44,
                editable: true,
                props: { density: 6.5, gravity: 1.3, bounce: 0.35, friction: 0.35, magnetic: 0, temp: 20, melts: 1500, flammable: 0, fragile: 0, color: "#94a3b8", vfx: "none" },
              }
            : {
                id,
                name: "Crate",
                shape: "rect",
                x,
                y,
                w: 66,
                h: 66,
                editable: true,
                props: { density: 0.9, gravity: 1.0, bounce: 0.25, friction: 0.55, magnetic: 0, temp: 20, melts: 2000, flammable: 1, fragile: 0, color: "#b45309", vfx: "none" },
              };
        const body =
          bp.shape === "circle"
            ? Matter.Bodies.circle(bp.x, bp.y, bp.w / 2, {
                density: bp.props.density * 0.001,
                restitution: bp.props.bounce,
                friction: bp.props.friction,
              })
            : Matter.Bodies.rectangle(bp.x, bp.y, bp.w, bp.h, {
                density: bp.props.density * 0.001,
                restitution: bp.props.bounce,
                friction: bp.props.friction,
              });
        Matter.World.add(engine.world, body);
        const tb: TrackedBody = {
          id,
          name: bp.name,
          shape: bp.shape,
          w: bp.w,
          h: bp.h,
          editable: true,
          isGoalKey: false,
          body,
          props: bp.props,
          health: 1,
          burning: false,
        };
        trackedRef.current.set(id, tb);
        onSelectObject(id, bp.name, bp.props);
      },
      movePlayer(dx, jump) {
        const p = playerRef.current;
        if (!p) return;
        Matter.Body.setVelocity(p, {
          x: Math.max(-7, Math.min(7, p.velocity.x + dx * 2.8)),
          y: jump ? -9.8 : p.velocity.y,
        });
      },
    }));

    // Keyboard listeners
    useEffect(() => {
      const onDown = (e: KeyboardEvent) => {
        if (document.activeElement?.tagName === "INPUT") return;
        keysRef.current.add(e.key.toLowerCase());
      };
      const onUp = (e: KeyboardEvent) => {
        keysRef.current.delete(e.key.toLowerCase());
      };
      window.addEventListener("keydown", onDown);
      window.addEventListener("keyup", onUp);
      return () => {
        window.removeEventListener("keydown", onDown);
        window.removeEventListener("keyup", onUp);
      };
    }, []);

    // Build Matter.js world for the active level
    useEffect(() => {
      clearedRef.current = false;
      particlesRef.current = [];
      trackedRef.current.clear();

      const engine = Matter.Engine.create({ gravity: { x: 0, y: 0, scale: 0.001 } });
      engineRef.current = engine;

      // World boundaries
      const walls = [
        Matter.Bodies.rectangle(WORLD_W / 2, WORLD_H + 20, WORLD_W + 80, 40, { isStatic: true, friction: 0.7 }),
        Matter.Bodies.rectangle(WORLD_W / 2, -20, WORLD_W + 80, 40, { isStatic: true }),
        Matter.Bodies.rectangle(-20, WORLD_H / 2, 40, WORLD_H + 80, { isStatic: true }),
        Matter.Bodies.rectangle(WORLD_W + 20, WORLD_H / 2, 40, WORLD_H + 80, { isStatic: true }),
      ];
      Matter.World.add(engine.world, walls);

      // Player Orb
      const player = Matter.Bodies.circle(level.playerStart.x, level.playerStart.y, 18, {
        density: 0.002,
        restitution: 0.35,
        friction: 0.2,
        frictionAir: 0.015,
        label: "player",
      });
      playerRef.current = player;
      Matter.World.add(engine.world, player);

      // Level objects
      for (const bp of level.objects) {
        const body =
          bp.shape === "circle"
            ? Matter.Bodies.circle(bp.x, bp.y, bp.w / 2, {
                isStatic: !!bp.isStatic,
                density: bp.props.density * 0.001,
                restitution: bp.props.bounce,
                friction: bp.props.friction,
              })
            : Matter.Bodies.rectangle(bp.x, bp.y, bp.w, bp.h, {
                isStatic: !!bp.isStatic,
                density: bp.props.density * 0.001,
                restitution: bp.props.bounce,
                friction: bp.props.friction,
              });
        Matter.World.add(engine.world, body);
        trackedRef.current.set(bp.id, {
          id: bp.id,
          name: bp.name,
          shape: bp.shape,
          w: bp.w,
          h: bp.h,
          editable: bp.editable !== false,
          isGoalKey: !!bp.isGoalKey,
          body,
          props: { ...bp.props },
          health: 1,
          burning: bp.props.temp >= 350,
        });
      }

      // Auto-select first editable object for instant UX
      const firstEditable = [...trackedRef.current.values()].find((t) => t.editable);
      if (firstEditable) {
        onSelectObject(firstEditable.id, firstEditable.name, firstEditable.props);
      }

      // Collision handler: trampoline super-bounce + fragile shattering
      Matter.Events.on(engine, "collisionStart", (evt) => {
        for (const pair of evt.pairs) {
          const all = [...trackedRef.current.values()];
          const tbA = all.find((t) => t.body === pair.bodyA);
          const tbB = all.find((t) => t.body === pair.bodyB);

          // Trampoline boost for player or other dynamic bodies!
          if (tbA && tbA.props.bounce >= 1.05 && pair.bodyB === player) {
            Matter.Body.setVelocity(player, { x: player.velocity.x * 1.15, y: -13.5 });
            spawnParticles(player.position.x, player.position.y, tbA.props.color, 12, -2);
          }
          if (tbB && tbB.props.bounce >= 1.05 && pair.bodyA === player) {
            Matter.Body.setVelocity(player, { x: player.velocity.x * 1.15, y: -13.5 });
            spawnParticles(player.position.x, player.position.y, tbB.props.color, 12, -2);
          }

          // Fragile shattering on strong impact
          const relSpeed = Math.hypot(
            pair.bodyA.velocity.x - pair.bodyB.velocity.x,
            pair.bodyA.velocity.y - pair.bodyB.velocity.y
          );
          if (relSpeed > 4.2) {
            for (const tb of [tbA, tbB]) {
              if (tb && tb.props.fragile === 1 && !tb.body.isStatic) {
                spawnParticles(tb.body.position.x, tb.body.position.y, tb.props.color, 24, -2);
                Matter.World.remove(engine.world, tb.body);
                trackedRef.current.delete(tb.id);
                if (selectedIdRef.current === tb.id) onSelectObject(null, null, null);
              }
            }
          }
        }
      });

      let raf = 0;
      const tick = () => {
        // 1. Player keyboard controls
        const p = playerRef.current;
        if (p) {
          if (keysRef.current.has("arrowleft") || keysRef.current.has("a")) {
            Matter.Body.applyForce(p, p.position, { x: -0.0022, y: 0 });
          }
          if (keysRef.current.has("arrowright") || keysRef.current.has("d")) {
            Matter.Body.applyForce(p, p.position, { x: 0.0022, y: 0 });
          }
          if (
            (keysRef.current.has("arrowup") || keysRef.current.has("w") || keysRef.current.has(" ")) &&
            Math.abs(p.velocity.y) < 0.8
          ) {
            Matter.Body.setVelocity(p, { x: p.velocity.x, y: -9.5 });
          }
          // Standard player gravity
          Matter.Body.applyForce(p, p.position, { x: 0, y: p.mass * 0.0012 });
        }

        // 2. Per-body custom gravity, magnetism, & thermal physics
        const items = [...trackedRef.current.values()];
        const toRemove: string[] = [];

        for (const tb of items) {
          const b = tb.body;

          // Custom gravityScale (negative = helium/antigravity floats up!)
          if (!b.isStatic) {
            Matter.Body.applyForce(b, b.position, {
              x: 0,
              y: b.mass * tb.props.gravity * 0.0011,
            });
          }

          // Magnetism / Black Hole pull & repulsion
          if (Math.abs(tb.props.magnetic) >= 0.35) {
            const strength = tb.props.magnetic;
            const range = strength >= 2.5 ? 360 : 250;
            for (const other of items) {
              if (other.id === tb.id || other.body.isStatic) continue;
              const dx = b.position.x - other.body.position.x;
              const dy = b.position.y - other.body.position.y;
              const dist = Math.hypot(dx, dy);
              if (dist > 18 && dist < range) {
                const forceMag = (strength * 0.00075 * other.body.mass) / Math.max(dist / 85, 0.5);
                Matter.Body.applyForce(other.body, other.body.position, {
                  x: (dx / dist) * forceMag,
                  y: (dy / dist) * forceMag,
                });
              }
            }
          }

          // Thermal radiation: check ambient heat from nearby hot objects
          let ambientTemp = 20;
          for (const other of items) {
            if (other.id === tb.id) continue;
            if (other.props.temp >= 200 || other.burning) {
              const dist = Math.hypot(
                b.position.x - other.body.position.x,
                b.position.y - other.body.position.y
              );
              if (dist < 145) {
                ambientTemp = Math.max(ambientTemp, other.props.temp * (1 - dist / 165));
              }
            }
          }

          // Melting or burning!
          const isMelting = ambientTemp >= tb.props.melts || tb.props.melts <= 18;
          const isIgnited = tb.props.flammable === 1 && ambientTemp >= 220;
          if (isIgnited) tb.burning = true;

          if (isMelting || tb.burning) {
            tb.health -= isMelting ? 0.009 : 0.011;
            if (Math.random() < 0.35) {
              spawnParticles(
                b.position.x,
                b.position.y,
                tb.burning ? "#f97316" : tb.props.color,
                2,
                tb.burning ? -2.2 : 1.5
              );
            }
            if (tb.health <= 0.12) {
              toRemove.push(tb.id);
              spawnParticles(b.position.x, b.position.y, tb.props.color, 20, -1);
            }
          }

          // Ambient VFX particles
          if (tb.props.vfx === "fire" && Math.random() < 0.35) {
            spawnParticles(b.position.x, b.position.y - 10, "#fb923c", 1, -2.5);
          } else if (tb.props.vfx === "float" && Math.random() < 0.12) {
            spawnParticles(b.position.x, b.position.y, "#67e8f9", 1, -1.6);
          } else if (tb.props.vfx === "ice" && Math.random() < 0.08) {
            spawnParticles(b.position.x, b.position.y, "#bae6fd", 1, 0.4);
          }
        }

        for (const rid of toRemove) {
          const tb = trackedRef.current.get(rid);
          if (tb) {
            Matter.World.remove(engine.world, tb.body);
            trackedRef.current.delete(rid);
            if (selectedIdRef.current === rid) onSelectObject(null, null, null);
          }
        }

        Matter.Engine.update(engine, 1000 / 60);

        // 3. Check win condition
        if (!clearedRef.current && level.goalType !== "sandbox") {
          const targetBody =
            level.goalType === "deliver_key"
              ? [...trackedRef.current.values()].find((t) => t.isGoalKey)?.body
              : playerRef.current;
          if (targetBody) {
            const d = Math.hypot(
              targetBody.position.x - level.portal.x,
              targetBody.position.y - level.portal.y
            );
            if (d <= level.portal.r + 22) {
              clearedRef.current = true;
              spawnParticles(level.portal.x, level.portal.y, "#fbbf24", 40, -2);
              onLevelClear();
            }
          }
        }

        // 4. Render Canvas 2D
        const canvas = canvasRef.current;
        const ctx = canvas?.getContext("2d");
        if (canvas && ctx) {
          ctx.clearRect(0, 0, WORLD_W, WORLD_H);

          // Dark grid backdrop
          ctx.fillStyle = "#080b12";
          ctx.fillRect(0, 0, WORLD_W, WORLD_H);
          ctx.strokeStyle = "rgba(148,163,184,0.06)";
          ctx.lineWidth = 1;
          for (let gx = 0; gx < WORLD_W; gx += 40) {
            ctx.beginPath();
            ctx.moveTo(gx, 0);
            ctx.lineTo(gx, WORLD_H);
            ctx.stroke();
          }
          for (let gy = 0; gy < WORLD_H; gy += 40) {
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(WORLD_W, gy);
            ctx.stroke();
          }

          // Floor line
          ctx.fillStyle = "#111827";
          ctx.fillRect(0, WORLD_H - 12, WORLD_W, 12);

          // Exit Portal
          if (level.goalType !== "sandbox") {
            const pulse = 1 + Math.sin(performance.now() * 0.005) * 0.12;
            const grad = ctx.createRadialGradient(
              level.portal.x,
              level.portal.y,
              4,
              level.portal.x,
              level.portal.y,
              level.portal.r * 1.8 * pulse
            );
            grad.addColorStop(0, "rgba(251, 191, 36, 0.9)");
            grad.addColorStop(0.5, "rgba(245, 158, 11, 0.35)");
            grad.addColorStop(1, "rgba(245, 158, 11, 0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(level.portal.x, level.portal.y, level.portal.r * 1.8 * pulse, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = "#fde047";
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(level.portal.x, level.portal.y, level.portal.r, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = "#fef08a";
            ctx.font = "700 10px 'JetBrains Mono', monospace";
            ctx.textAlign = "center";
            ctx.fillText("EXIT", level.portal.x, level.portal.y + 4);
          }

          // Objects
          for (const tb of trackedRef.current.values()) {
            const b = tb.body;
            const isSel = selectedIdRef.current === tb.id;

            // Magnetic field rings
            if (Math.abs(tb.props.magnetic) >= 0.35) {
              const rPulse = 45 + ((performance.now() * 0.06) % 70);
              ctx.strokeStyle =
                tb.props.magnetic > 0 ? "rgba(239, 68, 68, 0.35)" : "rgba(59, 130, 246, 0.35)";
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.arc(b.position.x, b.position.y, rPulse, 0, Math.PI * 2);
              ctx.stroke();
            }

            ctx.save();
            ctx.translate(b.position.x, b.position.y);
            ctx.rotate(b.angle);
            ctx.globalAlpha = Math.max(0.25, tb.health);

            const scale = 0.4 + 0.6 * tb.health;
            ctx.scale(scale, scale);

            ctx.fillStyle = tb.props.color;
            ctx.strokeStyle = isSel ? "#ffffff" : "rgba(255,255,255,0.22)";
            ctx.lineWidth = isSel ? 3 : 1.5;

            if (tb.shape === "circle") {
              ctx.beginPath();
              ctx.arc(0, 0, tb.w / 2, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            } else {
              ctx.beginPath();
              ctx.roundRect(-tb.w / 2, -tb.h / 2, tb.w, tb.h, 8);
              ctx.fill();
              ctx.stroke();
            }

            // Label on editable object
            if (tb.editable) {
              ctx.fillStyle = "#05060a";
              ctx.font = "700 10px 'JetBrains Mono', monospace";
              ctx.textAlign = "center";
              const txt = (tb.tagLabel || tb.name).slice(0, 14).toUpperCase();
              ctx.fillText(txt, 0, 4);
            }
            ctx.restore();

            // Selection reticle
            if (isSel) {
              ctx.save();
              ctx.strokeStyle = "#22d3ee";
              ctx.lineWidth = 2;
              ctx.setLineDash([5, 4]);
              ctx.beginPath();
              ctx.arc(b.position.x, b.position.y, Math.max(tb.w, tb.h) * 0.62, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }

          // Player Orb
          if (playerRef.current) {
            const pPos = playerRef.current.position;
            const pGrad = ctx.createRadialGradient(pPos.x, pPos.y, 2, pPos.x, pPos.y, 26);
            pGrad.addColorStop(0, "#ffffff");
            pGrad.addColorStop(0.45, "#22d3ee");
            pGrad.addColorStop(1, "rgba(34,211,238,0)");
            ctx.fillStyle = pGrad;
            ctx.beginPath();
            ctx.arc(pPos.x, pPos.y, 26, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#ecfeff";
            ctx.beginPath();
            ctx.arc(pPos.x, pPos.y, 13, 0, Math.PI * 2);
            ctx.fill();
          }

          // Particles
          particlesRef.current = particlesRef.current.filter((pt) => {
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.life += 1;
            const alpha = 1 - pt.life / pt.maxLife;
            if (alpha <= 0) return false;
            ctx.fillStyle = pt.color;
            ctx.globalAlpha = alpha;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
            return true;
          });
        }

        raf = requestAnimationFrame(tick);
      };

      raf = requestAnimationFrame(tick);
      return () => {
        cancelAnimationFrame(raf);
        Matter.World.clear(engine.world, false);
        Matter.Engine.clear(engine);
      };
    }, [level]);

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * WORLD_W;
      const y = ((e.clientY - rect.top) / rect.height) * WORLD_H;

      for (const tb of trackedRef.current.values()) {
        if (!tb.editable) continue;
        if (Matter.Bounds.contains(tb.body.bounds, { x, y })) {
          onSelectObject(tb.id, tb.name, tb.props);
          return;
        }
      }
    };

    return (
      <canvas
        ref={canvasRef}
        width={WORLD_W}
        height={WORLD_H}
        onPointerDown={handlePointerDown}
        className="h-full w-full cursor-crosshair rounded-2xl border border-slate-800/90 bg-[#080b12] object-contain shadow-2xl"
      />
    );
  }
);
