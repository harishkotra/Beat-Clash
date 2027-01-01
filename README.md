# Beat Clash

Beat Clash is a browser-based AI-powered rap battle rhythm game.
You enter a roast topic, an LLM generates lyrics + beat timing JSON, Tone.js runs the groove, and the game scores rhythm accuracy in real time.

https://github.com/user-attachments/assets/141802cf-c8e5-41f3-9a62-c8a4eb7cdbe8

## Demo Concept

- Input a topic, style, difficulty, and model provider (OpenAI, Featherless, Ollama)
- Generate rap structure with beat metadata
- Run an interactive rhythm battle (manual taps) or AI Agent autoplay
- Score `Perfect`, `Good`, `Miss` hits with combo and accuracy
- Export replay JSON

## Tech Stack

### Frontend

- React 18 (hooks)
- Vite
- Tone.js (`Tone.Transport`, `Tone.Sequence`, `Tone.Draw`)
- CSS (custom, minimal)

### Backend

- Node.js + Express
- OpenAI SDK (OpenAI-compatible mode used for OpenAI + Featherless)
- Ollama local HTTP API (`/api/chat`, `/api/tags`)

### Inference Providers

- OpenAI API
- Featherless.ai OpenAI-compatible API
- Ollama (local models auto-discovery)

## Architecture

```mermaid
flowchart LR
  U[User] --> FE[React Client]
  FE -->|POST /api/generate-rap| BE[Express API]
  BE -->|OpenAI SDK| OAI[OpenAI or Featherless]
  BE -->|HTTP 127.0.0.1:11434| OLL[Ollama]
  BE --> FE
  FE --> TE[Tone.Transport + Tone.Sequence]
  TE --> GRID[Beat Grid + Lyrics Sync]
  FE --> SCORE[Timing + Scoring Engine]
  SCORE --> UI[Realtime Feedback + Results]
```

### Runtime Timing Model

```mermaid
sequenceDiagram
  participant UI as React UI
  participant TE as Tone.Transport
  participant SC as Scoring

  UI->>TE: startSession(bpm, totalBeats)
  TE-->>UI: onBeat(beatIdx, beatTime)
  UI->>UI: highlight grid + current lyric word
  UI->>SC: handleTapAt(tapTime)
  SC->>SC: nearest beat delta (ms)
  SC-->>UI: judgement + combo + accuracy
```

## Repository Structure

```txt
client/
  src/
    components/
      GameGrid.jsx
      LyricsDisplay.jsx
      ScorePanel.jsx
    audio/
      toneEngine.js
    utils/
      timing.js
      scoring.js
    App.jsx
server/
  api/
    generateRap.js
  server.js
```

## Core Data Contract (AI Rap JSON)

```json
{
  "bpm": 96,
  "structure": [
    {
      "line": "string",
      "timing": {
        "start_beat": 0,
        "duration_beats": 4
      },
      "emphasis_words": ["word1", "word2"]
    }
  ],
  "hook": {
    "line": "string",
    "timing": {
      "start_beat": 16,
      "duration_beats": 4
    },
    "emphasis_words": ["hook"]
  }
}
```

## Setup

### 1. Install dependencies

```bash
npm install
npm install --prefix client
npm install --prefix server
```

### 2. Configure env

```bash
cp .env.example .env
```

Set values in `.env`:

```bash
OPENAI_API_KEY=...
OPENAI_MODEL=gpt-4o-mini

FEATHERLESS_API_KEY=...
FEATHERLESS_BASE_URL=https://api.featherless.ai/v1
FEATHERLESS_MODEL=gpt-4o-mini

OLLAMA_MODEL=llama3.1:8b
PORT=8787
```

### 3. Run

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:8787`

## How Gameplay Works

### 1) Generate rap + timing

Client posts to backend:

```js
const response = await fetch("/api/generate-rap", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(form)
});
```

### 2) Start transport-driven session

```js
toneEngine.startSession({
  bpm,
  totalBeats,
  onBeat: (beatIdx, beatTime) => {
    setCurrentBeat(beatIdx);
    maybeRunAgentTap(beatIdx, beatTime);
  },
  onEnd: () => setScreen("results")
});
```

### 3) Judge taps by nearest beat

```js
const deltaMs = getNearestBeatDeltaMs(tapTime, beatTimesRef.current);
const judgement = classifyTap(deltaMs); // Perfect / Good / Miss
```

## AI Agent Autoplay Mode

Beat Clash now supports two performance modes:

- `Player`: manual keys (`Space`, `F`, `J`)
- `AI Agent`: simulated taps on each beat with controlled jitter

This lets you run a full auto demo and inspect generated output without manual tapping.

## API Endpoints

- `GET /api/health`
- `GET /api/models?provider=ollama|openai|featherless`
- `POST /api/generate-rap`

## Contributing

### Fork + Run locally

1. Fork the repo on GitHub
2. Clone your fork:

```bash
git clone https://github.com/harishkotra/beat-clash.git
cd beat-clash
```

3. Create a feature branch:

```bash
git checkout -b feat/<your-feature>
```

4. Make changes + test locally
5. Commit with clear messages:

```bash
git add .
git commit -m "feat: add <feature-name>"
```

6. Push and open a PR to `main`

### PR Guidelines

- Keep scope focused
- Include before/after behavior in PR description
- Document new env vars or API changes
- Add screenshots/GIF for gameplay/UI updates

## Feature Ideas for Contributors

- Real voice performance (TTS in sync with beat map)
- AI vs Player split-screen battle mode
- Beat pack selection + custom drum kits
- Visual timeline editor for generated timing data
- Multiplayer spectator mode (WebSocket)
- Shareable replay URL + leaderboard backend
- Mobile touch control mode and haptic feedback
- Session analytics dashboard (latency, hit distribution)

## Performance + UX Notes

- Audio starts only after user interaction (`Start Battle`) for autoplay policy compliance
- Beat scheduling uses `Tone.Transport` (not `setTimeout`)
- Judgement uses `Tone.now()` + nearest-beat matching
- Fallback rap is returned on generation failure so gameplay remains available

## License

MITNC-1.1: MIT-style terms plus a No Capture clause.

Use, copy, modify, merge, publish, distribute and sell this freely, commercial use included.

It is not OSI open source. A lab that trains on public knowledge and then restricts public
research, or VIP-gates frontier models to a hand-picked few, is excluded from the license
until that conduct has been cured publicly for 30 consecutive days.

See [LICENSE](LICENSE) for the full text.
