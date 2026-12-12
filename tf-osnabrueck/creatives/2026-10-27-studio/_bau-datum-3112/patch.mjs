import fs from "fs"; import { spawn } from "child_process";
const [V, A, B, OUT] = process.argv.slice(2);
const W = 1080, H = 1920, YS = W * H, CS = YS / 4, FS = YS + 2 * CS;
const eo = fs.readFileSync(A), en = fs.readFileSync(B);
const X0 = 336, Y0 = 1284, X1 = 748, Y1 = 1336, T0 = 17.45, D = 0.35;
const dec = spawn("ffmpeg", ["-v", "error", "-i", V, "-f", "rawvideo", "-pix_fmt", "yuv420p", "-"]);
const enc = spawn("ffmpeg", ["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", `${W}x${H}`, "-r", "30", "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT], { stdio: ["pipe", "inherit", "inherit"] });
let buf = Buffer.alloc(0), n = 0, changed = 0;
function frame(f) {
  const p = Math.min(1, Math.max(0, (n / 30 - T0) / D));
  if (p > 0) {
    changed++;
    for (let y = Y0; y < Y1; y++) for (let x = X0; x < X1; x++) { const i = y * W + x; f[i] = Math.round(f[i] + p * (en[i] - eo[i])); }
    for (const off of [YS, YS + CS]) for (let y = Y0 / 2; y < Y1 / 2; y++) for (let x = X0 / 2; x < X1 / 2; x++) { const i = off + y * (W / 2) + x; f[i] = Math.max(0, Math.min(255, Math.round(f[i] + p * (en[i] - eo[i])))); }
  }
  n++; return f;
}
dec.stdout.on("data", async (d) => {
  buf = Buffer.concat([buf, d]);
  while (buf.length >= FS) { const f = Buffer.from(buf.subarray(0, FS)); buf = buf.subarray(FS); if (!enc.stdin.write(frame(f))) { dec.stdout.pause(); enc.stdin.once("drain", () => dec.stdout.resume()); } }
});
dec.on("close", () => { enc.stdin.end(); });
enc.on("close", (c) => console.log("frames", n, "geändert", changed, "exit", c));
