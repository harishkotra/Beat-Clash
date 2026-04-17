import { useEffect, useMemo, useRef, useState } from "react";
import * as Tone from "tone";
import GameGrid from "./components/GameGrid";
import LyricsDisplay from "./components/LyricsDisplay";
import ScorePanel from "./components/ScorePanel";
import { toneEngine } from "./audio/toneEngine";
import { buildWordTimeline, getCurrentWord, getNearestBeatDeltaMs } from "./utils/timing";
import { aiReaction, calculateAccuracy, classifyTap, nextCombo, scoreTap } from "./utils/scoring";

const DEFAULT_FORM = {
  topic: "pineapple pizza",
  style: "funny",
  difficulty: "easy",
  provider: "openai",
  model: "",
  performanceMode: "player"
};

function totalBeatsFromStructure(structure) {
  if (!structure?.length) return 16;
  const end = structure.reduce((max, seg) => {
    const start = Number(seg.timing?.start_beat || 0);
    const duration = Number(seg.timing?.duration_beats || 1);
    return Math.max(max, start + duration);
  }, 0);
  return Math.max(8, Math.ceil(end));
}

function getAgentJitterMs(difficulty) {
  if (difficulty === "easy") return 24;
  if (difficulty === "medium") return 36;
  return 55;
}

export default function App() {
  const [screen, setScreen] = useState("input");
  const [form, setForm] = useState(DEFAULT_FORM);
  const [ollamaModels, setOllamaModels] = useState([]);
  const [loadingModels, setLoadingModels] = useState(false);
  const [rap, setRap] = useState(null);
  const [currentBeat, setCurrentBeat] = useState(0);
  const [currentBeatFloat, setCurrentBeatFloat] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [counts, setCounts] = useState({ perfect: 0, good: 0, miss: 0 });
  const [judgement, setJudgement] = useState("");
  const [feedback, setFeedback] = useState({ flash: false, level: "idle" });
  const [reaction, setReaction] = useState("crowd is waiting...");
  const [error, setError] = useState("");
  const [replay, setReplay] = useState([]);

  const beatTimesRef = useRef([]);
  const rafRef = useRef(null);
  const flashTimeoutRef = useRef(null);
  const comboRef = useRef(0);

  const timeline = useMemo(() => buildWordTimeline(rap?.structure || []), [rap]);
  const accuracy = useMemo(() => calculateAccuracy(counts), [counts]);
  const currentWord = useMemo(() => getCurrentWord(timeline, currentBeatFloat), [timeline, currentBeatFloat]);
  const generatedJson = useMemo(() => (rap ? JSON.stringify(rap, null, 2) : ""), [rap]);

  useEffect(() => {
    comboRef.current = combo;
  }, [combo]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (screen !== "playing") return;
      if (form.performanceMode !== "player") return;
      if (!["Space", "KeyF", "KeyJ"].includes(event.code)) return;
      event.preventDefault();
      handleTapAt(Tone.now(), "player");
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screen, form.performanceMode]);

  useEffect(() => {
    if (screen !== "playing") return undefined;

    const tick = () => {
      setCurrentBeatFloat(toneEngine.getCurrentBeatFloat());
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [screen]);

  useEffect(() => {
    if (form.provider !== "ollama") return;

    const loadModels = async () => {
      setLoadingModels(true);
      try {
        const res = await fetch("/api/models?provider=ollama");
        const json = await res.json();
        const names = json.models || [];
        setOllamaModels(names);
        setForm((prev) => ({ ...prev, model: prev.model || names[0] || "" }));
      } catch {
        setOllamaModels([]);
      } finally {
        setLoadingModels(false);
      }
    };

    loadModels();
  }, [form.provider]);

  const resetRunState = () => {
    setCurrentBeat(0);
    setCurrentBeatFloat(0);
    setScore(0);
    setCombo(0);
    comboRef.current = 0;
    setCounts({ perfect: 0, good: 0, miss: 0 });
    setJudgement("");
    setFeedback({ flash: false, level: "idle" });
    setReaction("crowd is waiting...");
    setReplay([]);
    setError("");
  };

  const handleTapAt = (tapTime, source) => {
    const deltaMs = getNearestBeatDeltaMs(tapTime, beatTimesRef.current);
    if (deltaMs === null) return;

    const tapJudgement = classifyTap(deltaMs);
    setJudgement(tapJudgement);

    setCounts((prev) => ({
      ...prev,
      [tapJudgement.toLowerCase()]: prev[tapJudgement.toLowerCase()] + 1
    }));

    setScore((prev) => prev + scoreTap(tapJudgement) + comboRef.current * 4);
    setCombo((prev) => {
      const next = nextCombo(prev, tapJudgement);
      comboRef.current = next;
      return next;
    });
    setReaction(source === "agent" ? `AI Agent: ${aiReaction(tapJudgement)}` : aiReaction(tapJudgement));

    setReplay((prev) => [
      ...prev,
      {
        source,
        tap: tapTime,
        delta_ms: Number(deltaMs.toFixed(2)),
        judgement: tapJudgement,
        beat: Number(currentBeatFloat.toFixed(3))
      }
    ]);

    const level = tapJudgement.toLowerCase();
    setFeedback({ flash: true, level });
    if (flashTimeoutRef.current) clearTimeout(flashTimeoutRef.current);
    flashTimeoutRef.current = setTimeout(() => setFeedback({ flash: false, level: "idle" }), 120);
  };

  const maybeRunAgentTap = (beatIdx, beatTime) => {
    if (form.performanceMode !== "agent") return;

    const jitterMax = getAgentJitterMs(form.difficulty);
    let jitter = (Math.random() * 2 - 1) * jitterMax;

    if (Math.random() < 0.08) {
      jitter += (Math.random() > 0.5 ? 1 : -1) * 90;
    }

    const simulatedTap = beatTime + jitter / 1000;
    handleTapAt(simulatedTap, "agent");

    if (beatIdx % 4 === 0) {
      setReaction("AI Agent running full auto flow...");
    }
  };

  const handleStart = async (event) => {
    event.preventDefault();
    resetRunState();
    setScreen("loading");

    try {
      const response = await fetch("/api/generate-rap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });

      if (!response.ok) throw new Error("Failed to generate rap");
      const rapJson = await response.json();
      setRap(rapJson);

      await toneEngine.init();
      beatTimesRef.current = [];

      const beats = totalBeatsFromStructure(rapJson.structure);

      toneEngine.startSession({
        bpm: Number(rapJson.bpm || 92),
        totalBeats: beats,
        onBeat: (beatIdx, beatTime) => {
          setCurrentBeat(beatIdx);
          setFeedback((prev) => ({ ...prev, pulse: beatIdx }));
          maybeRunAgentTap(beatIdx, beatTime);
        },
        onEnd: () => {
          toneEngine.stop();
          setScreen("results");
        }
      });

      beatTimesRef.current = toneEngine.getBeatTimes(beats);
      setScreen("playing");
    } catch (err) {
      setError(err.message || "Could not start battle");
      setScreen("input");
    }
  };

  const downloadReplay = () => {
    const payload = {
      topic: form.topic,
      style: form.style,
      difficulty: form.difficulty,
      performance_mode: form.performanceMode,
      provider: form.provider,
      model: form.model,
      generated_rap: rap,
      score,
      accuracy: Number(accuracy.toFixed(2)),
      replay
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `beat-clash-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const startOver = () => {
    toneEngine.stop();
    setScreen("input");
  };

  return (
    <main className={`app ${screen === "playing" ? "app-pulse" : ""}`}>
      <div className="app-shell">
        <aside className="sidebar">
          <div className="sidebar-top">
            <h2>Beat Clash</h2>
            <p>AI-powered rap rhythm battles with real-time scoring.</p>
          </div>
          <div className="sidebar-footer">
            <a href="https://harishkotra.me" target="_blank" rel="noreferrer">
              Built By Harish Kotra
            </a>
            <a href="https://dailybuild.xyz" target="_blank" rel="noreferrer">
              Checkout my other builds
            </a>
          </div>
        </aside>

        <section className="main-stage">
          <header>
            <h1>Beat Clash</h1>
            <p>AI rap battle rhythm game. Tap in pocket. Own the beat.</p>
          </header>

          {screen === "input" && (
        <form className="panel" onSubmit={handleStart}>
          <label>
            Enter a topic to roast
            <input
              value={form.topic}
              onChange={(e) => setForm((prev) => ({ ...prev, topic: e.target.value }))}
              required
            />
          </label>

          <div className="row">
            <label>
              Style
              <select
                value={form.style}
                onChange={(e) => setForm((prev) => ({ ...prev, style: e.target.value }))}
              >
                <option value="funny">funny</option>
                <option value="savage">savage</option>
                <option value="chill">chill</option>
              </select>
            </label>

            <label>
              Difficulty
              <select
                value={form.difficulty}
                onChange={(e) => setForm((prev) => ({ ...prev, difficulty: e.target.value }))}
              >
                <option value="easy">easy</option>
                <option value="medium">medium</option>
                <option value="hard">hard</option>
              </select>
            </label>
          </div>

          <label>
            Performance Mode
            <select
              value={form.performanceMode}
              onChange={(e) => setForm((prev) => ({ ...prev, performanceMode: e.target.value }))}
            >
              <option value="player">Player (manual taps)</option>
              <option value="agent">AI Agent (autoplay demo)</option>
            </select>
          </label>

          <label>
            Inference Provider
            <select
              value={form.provider}
              onChange={(e) => setForm((prev) => ({ ...prev, provider: e.target.value, model: "" }))}
            >
              <option value="openai">OpenAI</option>
              <option value="featherless">Featherless (OpenAI-compatible)</option>
              <option value="ollama">Ollama (local)</option>
            </select>
          </label>

          {form.provider === "ollama" ? (
            <label>
              Ollama Model
              <select
                value={form.model}
                onChange={(e) => setForm((prev) => ({ ...prev, model: e.target.value }))}
              >
                {loadingModels && <option>Loading models...</option>}
                {!loadingModels && ollamaModels.length === 0 && <option>No local models found</option>}
                {!loadingModels &&
                  ollamaModels.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
              </select>
            </label>
          ) : (
            <label>
              Model (optional override)
              <input
                placeholder={form.provider === "openai" ? "gpt-4o-mini" : "provider-default"}
                value={form.model}
                onChange={(e) => setForm((prev) => ({ ...prev, model: e.target.value }))}
              />
            </label>
          )}

          {error && <p className="error">{error}</p>}
          <button type="submit">Start Battle</button>
          </form>
          )}

          {screen === "loading" && <section className="panel">Generating bars and loading beat...</section>}

          {screen === "playing" && rap && (
        <section className="play-area">
          <LyricsDisplay timeline={timeline} currentWordId={currentWord?.id} hook={rap.hook?.line || ""} />
          <GameGrid rows={4} cols={8} activeBeat={currentBeat} feedback={feedback} />
          <ScorePanel
            score={score}
            combo={combo}
            accuracy={accuracy}
            counts={counts}
            reaction={reaction}
            judgement={judgement}
          />
          <div className="tap-hint">
            {form.performanceMode === "agent" ? "AI Agent is performing automatically" : "Tap: Space / F / J"}
          </div>
          <section className="ai-output panel">
            <h3>AI Generated Output</h3>
            <p>
              Provider: <strong>{form.provider}</strong>
              {form.model ? ` / ${form.model}` : ""}
            </p>
            <pre>{generatedJson}</pre>
          </section>
        </section>
          )}

          {screen === "results" && (
        <section className="panel">
          <h2>Battle Results</h2>
          <p>Final Score: {score}</p>
          <p>Accuracy: {accuracy.toFixed(1)}%</p>
          <p>
            Perfect: {counts.perfect} | Good: {counts.good} | Miss: {counts.miss}
          </p>
          <div className="row actions">
            <button type="button" onClick={downloadReplay}>
              Export Replay JSON
            </button>
            <button type="button" onClick={startOver}>
              New Battle
            </button>
          </div>
          {rap && (
            <section className="ai-output">
              <h3>AI Generated Output</h3>
              <pre>{generatedJson}</pre>
            </section>
          )}
        </section>
          )}
        </section>
      </div>
    </main>
  );
}
