const express = require("express");
const cors = require("cors");
const yts = require("yt-search");
const fetch = require("node-fetch");

const app = express();
app.use(cors());

const API_URL = process.env.SHRUTI_API_URL || "http://api01.shrutibots.site";
const API_KEY = process.env.SHRUTI_API_KEY || "ShrutiBotsiNhaECUvm0llcdyvk0KX";

// Search songs on YouTube
app.get("/api/search", async (req, res) => {
  const q = req.query.q;
  if (!q) return res.json({ results: [] });
  try {
    const r = await yts(q);
    const videos = (r.videos || []).slice(0, 15).map(v => ({
      id: v.videoId,
      title: v.title,
      artist: v.author?.name || "Unknown",
      thumbnail: v.thumbnail,
      duration: v.timestamp
    }));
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

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
