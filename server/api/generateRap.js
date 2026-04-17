import OpenAI from "openai";

const JSON_TEMPLATE = {
  bpm: 92,
  structure: [
    {
      line: "line words here",
      timing: {
        start_beat: 0,
        duration_beats: 4
      },
      emphasis_words: ["word"]
    }
  ],
  hook: {
    line: "short hook",
    timing: {
      start_beat: 16,
      duration_beats: 4
    },
    emphasis_words: ["hook"]
  }
};

function fallbackRap(topic, style, difficulty) {
  const bpmByDifficulty = { easy: 88, medium: 96, hard: 108 };
  const bpm = bpmByDifficulty[difficulty] || 92;
  return {
    bpm,
    structure: [
      {
        line: `Yo ${topic} talk loud but the facts stay missing`,
        timing: { start_beat: 0, duration_beats: 4 },
        emphasis_words: ["facts", "missing"]
      },
      {
        line: `In this ${style} clash your weak bars keep slipping`,
        timing: { start_beat: 4, duration_beats: 4 },
        emphasis_words: ["clash", "slipping"]
      },
      {
        line: "Step in time if you wanna claim the throne tonight",
        timing: { start_beat: 8, duration_beats: 4 },
        emphasis_words: ["time", "throne"]
      },
      {
        line: "Beat Clash crowd says lock in and strike it right",
        timing: { start_beat: 12, duration_beats: 4 },
        emphasis_words: ["crowd", "right"]
      }
    ],
    hook: {
      line: "Tap on beat, no retreat, Beat Clash elite",
      timing: { start_beat: 16, duration_beats: 4 },
      emphasis_words: ["beat", "elite"]
    }
  };
}

function sanitizeRap(data, fallback) {
  const parsed = data && typeof data === "object" ? data : fallback;
  const structure = Array.isArray(parsed.structure) ? parsed.structure : fallback.structure;
  const hook = parsed.hook && typeof parsed.hook === "object" ? parsed.hook : fallback.hook;

  return {
    bpm: Number(parsed.bpm) || fallback.bpm,
    structure: structure.slice(0, 8).map((item, i) => ({
      line: String(item.line || fallback.structure[i % fallback.structure.length].line),
      timing: {
        start_beat:
          Number(item.timing?.start_beat) ||
          fallback.structure[i % fallback.structure.length].timing.start_beat,
        duration_beats:
          Number(item.timing?.duration_beats) ||
          fallback.structure[i % fallback.structure.length].timing.duration_beats
      },
      emphasis_words: Array.isArray(item.emphasis_words)
        ? item.emphasis_words.map(String).slice(0, 4)
        : fallback.structure[i % fallback.structure.length].emphasis_words
    })),
    hook: {
      line: String(hook.line || fallback.hook.line),
      timing: {
        start_beat: Number(hook.timing?.start_beat) || fallback.hook.timing.start_beat,
        duration_beats: Number(hook.timing?.duration_beats) || fallback.hook.timing.duration_beats
      },
      emphasis_words: Array.isArray(hook.emphasis_words)
        ? hook.emphasis_words.map(String).slice(0, 4)
        : fallback.hook.emphasis_words
    }
  };
}

function extractJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(text.slice(start, end + 1));
    }
    throw new Error("No JSON in response");
  }
}

function systemPrompt() {
  return [
    "You are generating rap battle timing charts for a rhythm game.",
    "Return only valid JSON.",
    "No markdown.",
    `Schema example: ${JSON.stringify(JSON_TEMPLATE)}`,
    "Use 4-beat bars with clear start_beat and duration_beats.",
    "Keep total structure under 20 beats before hook.",
    "Generate 4 to 6 rap lines and one hook."
  ].join(" ");
}

function userPrompt({ topic, style, difficulty }) {
  return `Topic: ${topic}. Style: ${style}. Difficulty: ${difficulty}. Output only JSON with bpm, structure, hook.`;
}

async function generateWithOpenAICompatible({ apiKey, baseURL, model, topic, style, difficulty }) {
  const client = new OpenAI({ apiKey, baseURL });
  const completion = await client.chat.completions.create({
    model,
    temperature: 0.9,
    messages: [
      { role: "system", content: systemPrompt() },
      { role: "user", content: userPrompt({ topic, style, difficulty }) }
    ],
    response_format: { type: "json_object" }
  });

  const text = completion.choices?.[0]?.message?.content || "{}";
  return extractJson(text);
}

async function generateWithOllama({ model, topic, style, difficulty }) {
  const response = await fetch("http://127.0.0.1:11434/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      stream: false,
      messages: [
        { role: "system", content: systemPrompt() },
        { role: "user", content: userPrompt({ topic, style, difficulty }) }
      ],
      format: "json"
    })
  });

  if (!response.ok) {
    throw new Error(`Ollama error: ${response.status}`);
  }

  const json = await response.json();
  const text = json?.message?.content || "{}";
  return extractJson(text);
}

export async function generateRap({ topic, style, difficulty, provider, model }) {
  const fallback = fallbackRap(topic, style, difficulty);

  try {
    if (provider === "ollama") {
      const ollamaModel = model || process.env.OLLAMA_MODEL || "llama3.1:8b";
      const raw = await generateWithOllama({ model: ollamaModel, topic, style, difficulty });
      return sanitizeRap(raw, fallback);
    }

    if (provider === "featherless") {
      const raw = await generateWithOpenAICompatible({
        apiKey: process.env.FEATHERLESS_API_KEY,
        baseURL: process.env.FEATHERLESS_BASE_URL || "https://api.featherless.ai/v1",
        model: model || process.env.FEATHERLESS_MODEL || "gpt-4o-mini",
        topic,
        style,
        difficulty
      });
      return sanitizeRap(raw, fallback);
    }

    const raw = await generateWithOpenAICompatible({
      apiKey: process.env.OPENAI_API_KEY,
      baseURL: process.env.OPENAI_BASE_URL,
      model: model || process.env.OPENAI_MODEL || "gpt-4o-mini",
      topic,
      style,
      difficulty
    });
    return sanitizeRap(raw, fallback);
  } catch {
    return fallback;
  }
}

export async function listOllamaModels() {
  const response = await fetch("http://127.0.0.1:11434/api/tags");
  if (!response.ok) return [];
  const json = await response.json();
  return Array.isArray(json.models) ? json.models.map((m) => m.name).filter(Boolean) : [];
}
