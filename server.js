const express = require("express");
const cors = require("cors");
const { exec } = require("child_process");
const path = require("path");
const fs = require("fs");
const os = require("os");

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Middleware ────────────────────────────────────────────────
app.use(cors({ origin: process.env.FRONTEND_URL || "*" }));
app.use(express.json());

// ─── Helpers ──────────────────────────────────────────────────
function sanitizeURL(url) {
  try {
    const parsed = new URL(url);
    const allowed = [
      "youtube.com",
      "youtu.be",
      "www.youtube.com",
      "m.youtube.com",
      "instagram.com",
      "www.instagram.com",
    ];
    if (!allowed.includes(parsed.hostname)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

function runCmd(cmd) {
  return new Promise((resolve, reject) => {
    exec(cmd, { maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr || err.message));
      else resolve(stdout.trim());
    });
  });
}

// ─── GET /api/info ─────────────────────────────────────────────
// Returns video metadata + available formats
app.get("/api/info", async (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: "URL is required" });

  const safeURL = sanitizeURL(url);
  if (!safeURL) return res.status(400).json({ error: "Unsupported or invalid URL" });

  try {
    // Fetch JSON metadata from yt-dlp
    const raw = await runCmd(
      `yt-dlp --dump-json --no-playlist --no-warnings "${safeURL}"`
    );
    const info = JSON.parse(raw);

    // Build a clean format list
    const formats = [];

    // Video+audio combined formats
    const videoFormats = (info.formats || [])
      .filter(
        (f) =>
          f.vcodec !== "none" &&
          f.acodec !== "none" &&
          f.ext === "mp4" &&
          f.height
      )
      .sort((a, b) => b.height - a.height);

    // Deduplicate by height
    const seen = new Set();
    for (const f of videoFormats) {
      if (!seen.has(f.height)) {
        seen.add(f.height);
        const sizeMB = f.filesize
          ? (f.filesize / 1024 / 1024).toFixed(1) + " MB"
          : f.filesize_approx
          ? (f.filesize_approx / 1024 / 1024).toFixed(1) + " MB"
          : "~? MB";
        formats.push({
          id: f.format_id,
          label: `${f.height}p`,
          resolution: f.height,
          ext: "mp4",
          size: sizeMB,
          type: "video",
        });
      }
    }

    // Best video fallback (merging best video + audio)
    if (formats.length === 0) {
      formats.push({
        id: "bestvideo+bestaudio/best",
        label: "Best Quality",
        resolution: 9999,
        ext: "mp4",
        size: "varies",
        type: "video",
      });
    }

    // Audio only MP3
    formats.push({
      id: "bestaudio",
      label: "MP3 Audio",
      resolution: 0,
      ext: "mp3",
      size: "~varies",
      type: "audio",
    });

    res.json({
      title: info.title,
      thumbnail: info.thumbnail,
      duration: info.duration,
      uploader: info.uploader,
      viewCount: info.view_count,
      platform: info.extractor_key,
      formats,
    });
  } catch (err) {
    console.error("Info error:", err.message);
    res.status(500).json({ error: "Could not fetch video info. The video may be private or unavailable." });
  }
});

// ─── GET /api/download ─────────────────────────────────────────
// Streams the file to the client
app.get("/api/download", async (req, res) => {
  const { url, formatId, ext, title } = req.query;
  if (!url || !formatId) return res.status(400).json({ error: "url and formatId are required" });

  const safeURL = sanitizeURL(url);
  if (!safeURL) return res.status(400).json({ error: "Invalid URL" });

  // Create temp file path
  const tmpDir = os.tmpdir();
  const tmpFile = path.join(tmpDir, `saveit_${Date.now()}.%(ext)s`);
  const safeTitle = (title || "download").replace(/[^a-z0-9_\-\s]/gi, "_").slice(0, 60);
  const fileExt = ext === "mp3" ? "mp3" : "mp4";

  let dlCmd;
  if (ext === "mp3") {
    dlCmd = `yt-dlp -x --audio-format mp3 --audio-quality 0 -o "${tmpFile}" --no-playlist "${safeURL}"`;
  } else if (formatId === "bestvideo+bestaudio/best") {
    dlCmd = `yt-dlp -f "bestvideo+bestaudio/best" --merge-output-format mp4 -o "${tmpFile}" --no-playlist "${safeURL}"`;
  } else {
    dlCmd = `yt-dlp -f "${formatId}+bestaudio/best[ext=mp4]" --merge-output-format mp4 -o "${tmpFile}" --no-playlist "${safeURL}"`;
  }

  try {
    await runCmd(dlCmd);

    // Find the actual output file (yt-dlp fills in extension)
    const files = fs.readdirSync(tmpDir).filter((f) =>
      f.startsWith(path.basename(tmpFile).split(".")[0])
    );
    if (files.length === 0) throw new Error("Downloaded file not found");

    const realFile = path.join(tmpDir, files[0]);
    const stat = fs.statSync(realFile);
    const contentType = fileExt === "mp3" ? "audio/mpeg" : "video/mp4";

    res.setHeader("Content-Disposition", `attachment; filename="${safeTitle}.${fileExt}"`);
    res.setHeader("Content-Type", contentType);
    res.setHeader("Content-Length", stat.size);

    const stream = fs.createReadStream(realFile);
    stream.pipe(res);

    // Cleanup temp file after download
    stream.on("close", () => {
      fs.unlink(realFile, () => {});
    });
  } catch (err) {
    console.error("Download error:", err.message);
    res.status(500).json({ error: "Download failed. Please try again." });
  }
});

// ─── Health check ──────────────────────────────────────────────
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", time: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`✅  SaveIt backend running on http://localhost:${PORT}`);
});
