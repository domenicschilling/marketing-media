// Rendert die Endkarte (3 s, 30 fps) und hängt sie an das unveränderte Video.
// node content/tattooleadz/creatives/gewinnspiel-2026-12/endkarte/render.mjs
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ord = path.dirname(fileURLToPath(import.meta.url));
const wurzel = path.resolve(ord, "..");
const frames = path.join(ord, "_frames");
fs.rmSync(frames, { recursive: true, force: true }); fs.mkdirSync(frames);
const FPS = 30, DAUER = 3;

const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
await p.goto("file://" + path.join(ord, "endkarte.html"));
await p.evaluate(() => document.fonts.ready);
await p.waitForTimeout(300);
for (let i = 0; i < FPS * DAUER; i++) {
  await p.evaluate((ms) => window.setzeZeit(ms), (i * 1000) / FPS);
  await p.screenshot({ path: path.join(frames, String(i).padStart(4, "0") + ".png") });
}
await b.close();

const quelle = path.join(wurzel, "_quelle", "original-sdr.mov"); // Apple-Export (avconvert PresetHighestQuality), nur SDR-Umwandlung
const original = "/Users/domi/Downloads/IMG_9505.MP4";
const ziel = path.join(wurzel, "video", "reel.mp4");
// Ton: Original-Tonspur unverändert, danach 3 s Stille. Bild: Video unverändert + Endkarte.
execFileSync("ffmpeg", ["-v", "error", "-y",
  "-i", quelle, "-framerate", String(FPS), "-i", path.join(frames, "%04d.png"), "-i", original,
  "-f", "lavfi", "-t", String(DAUER), "-i", "anullsrc=r=48000:cl=stereo",
  "-filter_complex",
  "[0:v]fps=30,format=yuv420p,setsar=1[v0];[1:v]format=yuv420p,setsar=1[v1];[v0][v1]concat=n=2:v=1:a=0[v];" +
  "[2:a]aresample=48000[a0];[a0][3:a]concat=n=2:v=0:a=1[a]",
  "-map", "[v]", "-map", "[a]",
  "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-profile:v", "high", "-pix_fmt", "yuv420p",
  "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
  "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", ziel], { stdio: "inherit" });
fs.rmSync(frames, { recursive: true, force: true });
// 4:5 für den Feed: ganzes Video ungeschnitten mittig auf weichgezeichnetem Hintergrund desselben Videos
const v = path.join(wurzel, "video");
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", ziel, "-filter_complex",
  "[0:v]split[a][b];[a]scale=1080:1350:force_original_aspect_ratio=increase,crop=1080:1350,boxblur=30:3,eq=brightness=-0.12[bg];[b]scale=-2:1350[fg];[bg][fg]overlay=(W-w)/2:0,format=yuv420p",
  "-map", "0:a", "-c:v", "libx264", "-preset", "slow", "-crf", "20", "-c:a", "copy", "-movflags", "+faststart", path.join(v, "feed.mp4")], { stdio: "inherit" });
for (const [q, z] of [["reel.mp4", "cover.jpg"], ["feed.mp4", "cover-feed.jpg"]])
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", "2.6", "-i", path.join(v, q), "-frames:v", "1", "-q:v", "2", path.join(v, z)]);
console.log("fertig:", ziel);
