import "dotenv/config";
import cors from "cors";
import express from "express";
import { generateRap, listOllamaModels } from "./api/generateRap.js";

const app = express();
const PORT = process.env.PORT || 8787;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "beat-clash-api" });
});

app.get("/api/models", async (req, res) => {
  const provider = req.query.provider;

  if (provider === "ollama") {
    try {
      const models = await listOllamaModels();
      return res.json({ models });
    } catch {
      return res.json({ models: [] });
    }
  }

  if (provider === "openai") {
    return res.json({ models: [process.env.OPENAI_MODEL || "gpt-4o-mini", "gpt-4.1-mini"] });
  }

  if (provider === "featherless") {
    return res.json({ models: [process.env.FEATHERLESS_MODEL || "gpt-4o-mini"] });
  }

  return res.json({ models: [] });
});

app.post("/api/generate-rap", async (req, res) => {
  const { topic, style, difficulty, provider, model } = req.body || {};

  if (!topic || !style || !difficulty) {
    return res.status(400).json({ error: "topic, style and difficulty are required" });
  }

  const rap = await generateRap({
    topic,
    style,
    difficulty,
    provider: provider || "openai",
    model: model || ""
  });

  return res.json(rap);
});

app.listen(PORT, () => {
  console.log(`Beat Clash API running on http://localhost:${PORT}`);
});
