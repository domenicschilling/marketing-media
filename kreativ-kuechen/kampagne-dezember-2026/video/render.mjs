// Rendert spot.html → work/bild.mp4 (ohne Ton). Aufruf aus dem Repo-Hauptordner:
//   node content/kreativ-kuechen/kampagne-dezember-2026/video/render.mjs [--vorschau]
import path from "path"; import fs from "fs"; import { spawn } from "child_process"; import { fileURLToPath } from "url";
import { chromium } from "playwright";
import { ffmpegPath } from "../../../../src/lib/ffmpeg.mjs";
const dir = path.dirname(fileURLToPath(import.meta.url)); const FPS = 30; const vorschau = process.argv.includes("--vorschau");
fs.mkdirSync(path.join(dir, "work"), { recursive: true });
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
await p.goto("file://" + path.join(dir, "spot.html")); await p.evaluate(() => document.fonts.ready);
const { dauer } = await p.evaluate(() => window.load());
if (vorschau) {
  const vd = path.join(dir, "work/vorschau"); fs.rmSync(vd, { recursive: true, force: true }); fs.mkdirSync(vd, { recursive: true });
  for (const t of [0, 0.3, 1.0, 2.2, 3.5, 4.4, 4.9, 6.0, 7.6, 9.5, 14, 18.5, 23]) { await p.evaluate((ms) => window.seek(ms), t * 1000); await p.screenshot({ path: path.join(vd, `${String(t).padStart(4, "0")}.jpg`), type: "jpeg", quality: 60 }); }
  await b.close(); process.exit(0);
}
const ff = spawn(ffmpegPath(), ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", path.join(dir, "work/bild.mp4")], { stdio: ["pipe", "inherit", "inherit"] });
const n = Math.round(dauer * FPS);
for (let i = 0; i < n; i++) { await p.evaluate((ms) => window.seek(ms), (i / FPS) * 1000); const buf = await p.screenshot({ type: "jpeg", quality: 92 }); if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r)); if (i % 150 === 0) console.log("Bild", i, "/", n); }
ff.stdin.end(); await new Promise((r) => ff.on("close", r)); await b.close(); console.log("fertig: work/bild.mp4");
