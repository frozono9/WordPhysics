import type { CompileResult, PhysicsProps, VfxKind } from "../physics/types";

const VALID_VFX = new Set<VfxKind>([
  "none",
  "float",
  "fire",
  "ice",
  "magnet",
  "spark",
  "melt",
  "bouncy",
]);

const SYSTEM_PROMPT = `You are a 2D game physics compiler. Given an object and a user's material or adjective prompt (English or Spanish), output ONLY one compact JSON object with these exact keys:
{"density":float(0.05..15),"gravity":float(-1.5..3),"bounce":float(0..1.35),"friction":float(0.01..1),"magnetic":float(-2..3),"temp":int(-100..1200),"melts":int(-50..2000),"flammable":0|1,"fragile":0|1,"color":"#rrggbb","vfx":"none|float|fire|ice|magnet|spark|melt|bouncy"}

Examples:
User: object: boulder | prompt: helium
Assistant: {"density":0.08,"gravity":-0.85,"bounce":0.65,"friction":0.15,"magnetic":0,"temp":20,"melts":2000,"flammable":0,"fragile":0,"color":"#67e8f9","vfx":"float"}

User: object: iron door | prompt: butter
Assistant: {"density":0.9,"gravity":1.0,"bounce":0.05,"friction":0.04,"magnetic":0,"temp":18,"melts":35,"flammable":0,"fragile":0,"color":"#fde047","vfx":"melt"}

User: object: crate | prompt: trampoline
Assistant: {"density":0.6,"gravity":1.0,"bounce":1.3,"friction":0.4,"magnetic":0,"temp":20,"melts":300,"flammable":0,"fragile":0,"color":"#fb923c","vfx":"bouncy"}

User: object: block | prompt: magnet
Assistant: {"density":6.5,"gravity":1.2,"bounce":0.2,"friction":0.45,"magnetic":2.5,"temp":20,"melts":1300,"flammable":0,"fragile":0,"color":"#ef4444","vfx":"magnet"}

Output ONLY valid JSON. No markdown, no extra text.`;

export const WEBGPU_MODELS = [
  { id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC", label: "Qwen2.5 0.5B (Fast • ~380 MB)" },
  { id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", label: "Qwen2.5 1.5B (Smarter • ~950 MB)" },
];

export interface SLMStatus {
  mode: "unloaded" | "loading" | "webgpu" | "local_server" | "error";
  webgpuSupported: boolean;
  progress: number;
  progressText: string;
  modelName: string;
  serverUrl: string;
  error?: string;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function parseProps(raw: string): PhysicsProps {
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) throw new Error(`Model did not return JSON: ${raw.slice(0, 120)}`);
  const d = JSON.parse(m[0]);
  const vfx: VfxKind = VALID_VFX.has(d.vfx) ? d.vfx : "none";
  const color =
    typeof d.color === "string" && /^#[0-9a-fA-F]{6}$/.test(d.color) ? d.color : "#38bdf8";

  return {
    density: Number(clamp(Number(d.density ?? 1.5), 0.05, 15).toFixed(2)),
    gravity: Number(clamp(Number(d.gravity ?? 1.0), -1.5, 3.0).toFixed(2)),
    bounce: Number(clamp(Number(d.bounce ?? 0.2), 0, 1.35).toFixed(2)),
    friction: Number(clamp(Number(d.friction ?? 0.4), 0.01, 1.0).toFixed(2)),
    magnetic: Number(clamp(Number(d.magnetic ?? 0), -2.0, 3.0).toFixed(2)),
    temp: Math.round(clamp(Number(d.temp ?? 20), -100, 1200)),
    melts: Math.round(clamp(Number(d.melts ?? 1500), -50, 2000)),
    flammable: Number(d.flammable) >= 1 ? 1 : 0,
    fragile: Number(d.fragile) >= 1 ? 1 : 0,
    color,
    vfx,
  };
}

class PhysicsSLMCompiler {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private webllmEngine: any = null;
  private activeMode: "unloaded" | "webgpu" | "local_server" = "unloaded";
  private activeModelName = "";
  private localServerUrl = "http://localhost:8080/v1";

  public isWebGPUSupported(): boolean {
    return typeof navigator !== "undefined" && "gpu" in navigator;
  }

  public isReady(): boolean {
    return this.activeMode !== "unloaded";
  }

  public async loadWebGPU(
    modelId: string,
    onProgress: (progress: number, text: string) => void
  ): Promise<void> {
    if (!this.isWebGPUSupported()) {
      throw new Error(
        "WebGPU is not available in this browser. Use desktop Chrome/Edge/Arc, or connect a local MN5-trained model server."
      );
    }
    const webllm = await import("@mlc-ai/web-llm");
    this.webllmEngine = await webllm.CreateMLCEngine(modelId, {
      initProgressCallback: (report) => {
        onProgress(report.progress ?? 0, report.text ?? "Loading WebGPU weights...");
      },
    });
    this.activeMode = "webgpu";
    this.activeModelName = modelId;
  }

  public async connectLocalServer(baseUrl: string, modelName = "wordphysics-qwen3-0.6b"): Promise<void> {
    const clean = baseUrl.replace(/\/+$/, "");
    // Quick health check
    const res = await fetch(`${clean}/models`);
    if (!res.ok) throw new Error(`Server returned HTTP ${res.status}`);
    this.localServerUrl = clean;
    this.activeModelName = modelName;
    this.activeMode = "local_server";
  }

  public async compile(objectName: string, userPrompt: string): Promise<CompileResult> {
    if (this.activeMode === "unloaded") {
      throw new Error("Load the local SLM first — WordPhysics uses 100% real neural inference.");
    }

    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: `object: ${objectName} | prompt: ${userPrompt}` },
    ];

    const t0 = performance.now();
    let raw = "";
    let tokens = 36;

    if (this.activeMode === "webgpu") {
      const reply = await this.webllmEngine.chat.completions.create({
        messages,
        temperature: 0.1,
        max_tokens: 110,
      });
      raw = reply?.choices?.[0]?.message?.content ?? "";
      tokens = reply?.usage?.completion_tokens ?? Math.max(12, Math.round(raw.length / 4));
    } else {
      const res = await fetch(`${this.localServerUrl}/chat/completions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: this.activeModelName,
          messages,
          temperature: 0.1,
          max_tokens: 110,
        }),
      });
      if (!res.ok) throw new Error(`Local SLM HTTP ${res.status}`);
      const data = await res.json();
      raw = data?.choices?.[0]?.message?.content ?? "";
      tokens = data?.usage?.completion_tokens ?? Math.max(12, Math.round(raw.length / 4));
    }

    const latencyMs = Math.max(1, Math.round(performance.now() - t0));
    const tokPerSec = Math.round((tokens / Math.max(latencyMs / 1000, 0.02)) * 10) / 10;
    const props = parseProps(raw);

    return {
      props,
      rawJson: JSON.stringify(props),
      latencyMs,
      tokPerSec,
      modelName: this.activeModelName,
    };
  }
}

export const physicsCompiler = new PhysicsSLMCompiler();
