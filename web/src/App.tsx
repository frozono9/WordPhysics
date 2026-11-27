import React, { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  Cpu,
  Download,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { LEVELS } from "./physics/levels";
import type { CompileResult, PhysicsProps } from "./physics/types";
import { WorldCanvas, type WorldCanvasHandle } from "./physics/WorldCanvas";
import { physicsCompiler, WEBGPU_MODELS, type SLMStatus } from "./slm/compiler";

export function App() {
  const worldRef = useRef<WorldCanvasHandle | null>(null);
  const [levelIdx, setLevelIdx] = useState(0);
  const [resetNonce, setResetNonce] = useState(0);
  const [cleared, setCleared] = useState(false);

  const [selectedObj, setSelectedObj] = useState<{
    id: string;
    name: string;
    props: PhysicsProps;
  } | null>(null);

  const [wordInput, setWordInput] = useState("");
  const [compiling, setCompiling] = useState(false);
  const [lastResult, setLastResult] = useState<CompileResult | null>(null);
  const [compileErr, setCompileErr] = useState<string | null>(null);

  // Real SLM state (zero fake fallbacks!)
  const [selectedModel, setSelectedModel] = useState(WEBGPU_MODELS[0].id);
  const [localUrl, setLocalUrl] = useState("http://localhost:8080/v1");
  const [slmStatus, setSlmStatus] = useState<SLMStatus>({
    mode: "unloaded",
    webgpuSupported: physicsCompiler.isWebGPUSupported(),
    progress: 0,
    progressText: "",
    modelName: "",
    serverUrl: "http://localhost:8080/v1",
  });

  const level = LEVELS[levelIdx];
  const slmReady = slmStatus.mode === "webgpu" || slmStatus.mode === "local_server";

  const handleLoadWebGPU = async () => {
    setSlmStatus((s) => ({
      ...s,
      mode: "loading",
      progress: 0,
      progressText: "Initializing WebGPU runtime...",
      error: undefined,
    }));
    try {
      await physicsCompiler.loadWebGPU(selectedModel, (progress, text) => {
        setSlmStatus((s) => ({ ...s, progress, progressText: text }));
      });
      setSlmStatus((s) => ({
        ...s,
        mode: "webgpu",
        progress: 1,
        modelName: selectedModel,
      }));
    } catch (err) {
      setSlmStatus((s) => ({
        ...s,
        mode: "error",
        error: err instanceof Error ? err.message : String(err),
      }));
    }
  };

  const handleConnectLocal = async () => {
    setSlmStatus((s) => ({ ...s, mode: "loading", progressText: "Connecting to local MN5 model server...", error: undefined }));
    try {
      await physicsCompiler.connectLocalServer(localUrl, "wordphysics-qwen3-0.6b");
      setSlmStatus((s) => ({
        ...s,
        mode: "local_server",
        modelName: "wordphysics-qwen3-0.6b (Local Server)",
      }));
    } catch (err) {
      setSlmStatus((s) => ({
        ...s,
        mode: "error",
        error: err instanceof Error ? err.message : String(err),
      }));
    }
  };

  const handleRewritePhysics = async (overrideWord?: string) => {
    const prompt = (overrideWord ?? wordInput).trim();
    if (!prompt || !selectedObj || compiling) return;
    setCompiling(true);
    setCompileErr(null);

    try {
      const res = await physicsCompiler.compile(selectedObj.name, prompt);
      setLastResult(res);
      worldRef.current?.applyPhysics(selectedObj.id, res.props, prompt);
      if (!overrideWord) setWordInput("");
    } catch (err) {
      setCompileErr(err instanceof Error ? err.message : String(err));
    } finally {
      setCompiling(false);
    }
  };

  const switchLevel = (idx: number) => {
    setLevelIdx(idx);
    setCleared(false);
    setResetNonce((n) => n + 1);
  };

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#07090f] text-slate-100">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-[#0a0d16] px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-400/10 text-cyan-300">
            <Wand2 className="h-4 w-4" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-wide text-white">
              WORDPHYSICS<span className="text-cyan-400">.SLM</span>
            </h1>
            <p className="font-mono text-[10px] text-slate-400">
              100% Real Local SLM → 2D Physics Compiler
            </p>
          </div>
        </div>

        {/* Level Switcher */}
        <div className="flex items-center gap-1">
          {LEVELS.map((lv, idx) => (
            <button
              key={lv.id}
              onClick={() => switchLevel(idx)}
              className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                idx === levelIdx
                  ? "bg-cyan-400 text-slate-950"
                  : "border border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
              }`}
            >
              {lv.goalType === "sandbox" ? "SANDBOX" : `L${lv.id}`}
            </button>
          ))}
          <button
            onClick={() => {
              setCleared(false);
              setResetNonce((n) => n + 1);
            }}
            className="ml-1 rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 hover:border-cyan-400/40"
            title="Reset level"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Live SLM Telemetry Badge */}
        <div
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[10.5px] font-bold ${
            slmReady
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-amber-500/40 bg-amber-500/10 text-amber-300"
          }`}
        >
          <Cpu className="h-3.5 w-3.5" />
          {slmReady
            ? lastResult
              ? `LIVE SLM • ${lastResult.latencyMs}ms (${lastResult.tokPerSec} t/s)`
              : `LIVE SLM READY`
            : "SLM NOT LOADED"}
        </div>
      </header>

      {/* Main Workspace */}
      <main className="relative flex flex-1 flex-col gap-3 overflow-hidden p-3 lg:flex-row">
        {/* 2D Physics Canvas Area */}
        <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden">
          <div className="mb-2 flex w-full max-w-[800px] items-center justify-between gap-2 px-1">
            <span className="font-mono text-xs font-bold text-cyan-300">{level.title}</span>
            <span className="truncate text-xs text-slate-400">{level.hint}</span>
          </div>

          <div className="relative aspect-[800/480] w-full max-w-[800px]">
            <WorldCanvas
              key={`${level.id}-${resetNonce}`}
              ref={worldRef}
              level={level}
              selectedId={selectedObj?.id ?? null}
              onSelectObject={(id, name, props) =>
                setSelectedObj(id && name && props ? { id, name, props } : null)
              }
              onLevelClear={() => setCleared(true)}
            />

            {/* Level Cleared Overlay */}
            {cleared && (
              <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-black/75 backdrop-blur-sm">
                <CheckCircle2 className="h-12 w-12 text-emerald-400" />
                <h2 className="mt-2 text-2xl font-bold text-white">LEVEL CLEARED!</h2>
                <button
                  onClick={() => switchLevel((levelIdx + 1) % LEVELS.length)}
                  className="mt-4 rounded-xl bg-emerald-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-300"
                >
                  Next Level →
                </button>
              </div>
            )}

            {/* Real SLM Boot Overlay (no fake physics until a real SLM is loaded!) */}
            {!slmReady && (
              <div className="absolute inset-0 flex items-center justify-center rounded-2xl bg-[#05070d]/90 p-4 backdrop-blur-md">
                <div className="w-full max-w-md rounded-2xl border border-cyan-500/30 bg-[#0b101b] p-5 shadow-2xl">
                  <div className="flex items-center gap-2 text-cyan-300">
                    <Sparkles className="h-5 w-5" />
                    <h2 className="text-base font-bold">Boot Real Local SLM</h2>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    <strong>Zero scripted shortcuts.</strong> Every word you type is compiled live by
                    a real Small Language Model into 2D physics parameters.
                  </p>

                  {/* Option 1: WebGPU in-browser */}
                  <div className="mt-4 space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <div className="font-mono text-[10px] font-bold uppercase text-cyan-300">
                      Option A • In-Browser WebGPU (Zero Server)
                    </div>
                    <select
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      disabled={slmStatus.mode === "loading"}
                      className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                    >
                      {WEBGPU_MODELS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={handleLoadWebGPU}
                      disabled={slmStatus.mode === "loading" || !slmStatus.webgpuSupported}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-400 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-45"
                    >
                      {slmStatus.mode === "loading" ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Download className="h-4 w-4" />
                      )}
                      {slmStatus.mode === "loading"
                        ? `Loading ${Math.round(slmStatus.progress * 100)}%...`
                        : "Load Local SLM on My GPU"}
                    </button>
                  </div>

                  {/* Option 2: Connect MN5-trained local server */}
                  <div className="mt-3 space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                    <div className="font-mono text-[10px] font-bold uppercase text-amber-300">
                      Option B • Your MN5-Trained Qwen3-0.6B Local Server
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={localUrl}
                        onChange={(e) => setLocalUrl(e.target.value)}
                        className="flex-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-slate-200"
                      />
                      <button
                        onClick={handleConnectLocal}
                        disabled={slmStatus.mode === "loading"}
                        className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                      >
                        Connect
                      </button>
                    </div>
                  </div>

                  {slmStatus.mode === "loading" && slmStatus.progressText && (
                    <p className="mt-2 truncate font-mono text-[10px] text-cyan-300">
                      {slmStatus.progressText}
                    </p>
                  )}
                  {slmStatus.error && (
                    <p className="mt-2 rounded-lg border border-rose-500/40 bg-rose-500/10 p-2 text-[11px] text-rose-200">
                      {slmStatus.error}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Mobile / Quick Player Controls + Sandbox Spawner */}
          <div className="mt-2 flex w-full max-w-[800px] items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => worldRef.current?.movePlayer(-1)}
                className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-slate-200 active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => worldRef.current?.movePlayer(0, true)}
                className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-cyan-300 active:scale-95"
              >
                <ArrowUp className="h-4 w-4" />
              </button>
              <button
                onClick={() => worldRef.current?.movePlayer(1)}
                className="rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-slate-200 active:scale-95"
              >
                <ArrowRight className="h-4 w-4" />
              </button>
              <span className="ml-2 hidden font-mono text-[10px] text-slate-500 sm:inline">
                WASD / Arrows to roll &amp; jump
              </span>
            </div>

            {level.goalType === "sandbox" && (
              <div className="flex items-center gap-1.5">
                {(["boulder", "crate", "ball"] as const).map((k) => (
                  <button
                    key={k}
                    onClick={() => worldRef.current?.spawnSandboxObject(k)}
                    className="flex items-center gap-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-[10px] font-bold uppercase text-slate-200 hover:border-cyan-400/40"
                  >
                    <Plus className="h-3 w-3 text-cyan-400" />
                    {k}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Side: Real-Time Neural Physics Compiler Dock */}
        <aside className="flex w-full flex-col gap-3 rounded-2xl border border-slate-800/90 bg-[#0b0f18] p-4 lg:w-80">
          <div>
            <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-cyan-400">
              Selected Object
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-base font-bold text-white">
                {selectedObj ? selectedObj.name : "Tap an object on screen"}
              </span>
              {selectedObj && (
                <span
                  className="h-4 w-4 rounded-full border border-white/30"
                  style={{ backgroundColor: selectedObj.props.color }}
                />
              )}
            </div>
          </div>

          {/* Type ANY word prompt */}
          <div className="space-y-2">
            <div className="flex gap-1.5">
              <input
                type="text"
                value={wordInput}
                onChange={(e) => setWordInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleRewritePhysics();
                }}
                disabled={!slmReady || !selectedObj || compiling}
                placeholder="Type ANY material (helium, butter...)"
                className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none disabled:opacity-40"
              />
              <button
                onClick={() => handleRewritePhysics()}
                disabled={!slmReady || !selectedObj || compiling || !wordInput.trim()}
                className="flex items-center justify-center rounded-xl bg-cyan-400 px-3.5 text-xs font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-35"
              >
                {compiling ? <Loader2 className="h-4 w-4 animate-spin" /> : "APPLY"}
              </button>
            </div>

            {/* Quick creative examples */}
            <div className="flex flex-wrap gap-1.5">
              {["helium", "butter", "trampoline", "magnet", "glass", "black hole", "ice", "lava"].map(
                (w) => (
                  <button
                    key={w}
                    disabled={!slmReady || !selectedObj || compiling}
                    onClick={() => handleRewritePhysics(w)}
                    className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200 disabled:opacity-35"
                  >
                    {w}
                  </button>
                )
              )}
            </div>

            {compileErr && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-2 text-[11px] text-rose-200">
                {compileErr}
              </div>
            )}
          </div>

          {/* Live Physics Vector Inspector */}
          {selectedObj && (
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 font-mono text-[10.5px]">
              <div>
                <span className="text-slate-500">GRAV:</span>{" "}
                <span className={selectedObj.props.gravity < 0 ? "text-cyan-300" : "text-slate-200"}>
                  {selectedObj.props.gravity}
                </span>
              </div>
              <div>
                <span className="text-slate-500">BOUNCE:</span>{" "}
                <span className="text-amber-300">{selectedObj.props.bounce}</span>
              </div>
              <div>
                <span className="text-slate-500">DENS:</span>{" "}
                <span className="text-slate-200">{selectedObj.props.density}</span>
              </div>
              <div>
                <span className="text-slate-500">FRIC:</span>{" "}
                <span className="text-slate-200">{selectedObj.props.friction}</span>
              </div>
              <div>
                <span className="text-slate-500">MAG:</span>{" "}
                <span className="text-rose-300">{selectedObj.props.magnetic}</span>
              </div>
              <div>
                <span className="text-slate-500">MELTS:</span>{" "}
                <span className="text-yellow-300">{selectedObj.props.melts}°C</span>
              </div>
            </div>
          )}

          {/* Raw SLM JSON Output Proof */}
          {lastResult && (
            <div className="mt-auto rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-2.5">
              <div className="flex items-center justify-between font-mono text-[10px] text-emerald-300">
                <span>LAST REAL SLM OUTPUT</span>
                <span>{lastResult.latencyMs}ms</span>
              </div>
              <pre className="mt-1.5 overflow-x-auto font-mono text-[9.5px] leading-relaxed text-slate-300">
                {lastResult.rawJson}
              </pre>
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}

export default App;
