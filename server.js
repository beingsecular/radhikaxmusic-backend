const express = require("express");
const cors = require("cors");
const yts = require("yt-search");
const fetch = require("node-fetch");

const app = express();
app.use(cors());

const API_URL = process.env.SHRUTI_API_URL || "http://api01.shrutibots.site";
const API_KEY = process.env.SHRUTI_API_KEY || "ShrutiBotsiNhaECUvm0llcdyvk0KX";

// Simple in-memory cache so repeat searches are instant instead of
// hitting YouTube search again every time (helps a lot on Render's
// slow cold-start free tier).
const searchCache = new Map();
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

function getCached(q) {
  const hit = searchCache.get(q);
  if (!hit) return null;
  if (Date.now() - hit.time > CACHE_TTL_MS) {
    searchCache.delete(q);
    return null;
  }
  return hit.data;
}

function setCached(q, data) {
  searchCache.set(q, { data, time: Date.now() });
  if (searchCache.size > 200) {
    const oldestKey = searchCache.keys().next().value;
    searchCache.delete(oldestKey);
  }
}

// Search songs on YouTube
app.get("/api/search", async (req, res) => {
  const q = (req.query.q || "").trim().toLowerCase();
  if (!q) return res.json({ results: [] });

  const cached = getCached(q);
  if (cached) {
    return res.json({ results: cached, cached: true });
  }

  try {
    const r = await yts(q);
    const videos = (r.videos || []).slice(0, 15).map(v => ({
      id: v.videoId,
      title: v.title,
      artist: v.author?.name || "Unknown",
      thumbnail: v.thumbnail,
      duration: v.timestamp
    }));
    setCached(q, videos);
    res.json({ results: videos });
  } catch (e) {
    console.error("search error:", e.message);
    res.status(500).json({ results: [], error: e.message });
  }
});

// Stream audio for a given video id (proxies ShrutiBots API)
app.get("/api/stream/:id", async (req, res) => {
  const id = req.params.id;
  if (!id) return res.status(400).send("Missing id");
  try {
    const apiRes = await fetch(
      `${API_URL}/download?url=${encodeURIComponent(id)}&type=audio&api_key=${API_KEY}`
    );
    if (!apiRes.ok) return res.status(502).send("Upstream error");
    res.set("Content-Type", "audio/mpeg");
    apiRes.body.pipe(res);
  } catch (e) {
    console.error("stream error:", e.message);
    res.status(500).send("Stream failed");
  }
});

app.get("/", (req, res) => res.send("RadhikaXMusic backend running ✅"));

// Lightweight ping endpoint the frontend can hit to "wake up" the
// server ahead of time (Render free tier sleeps after 15 min idle).
app.get("/api/ping", (req, res) => res.json({ ok: true, time: Date.now() }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
