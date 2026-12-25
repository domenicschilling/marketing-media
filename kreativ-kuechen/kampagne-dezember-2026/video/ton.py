"""Tonspur für den Rabatt-Theater-Spot (selbst synthetisiert, lizenzfrei) + Ladenklingel (CC0, freesound 494565).
Aufruf: uv run --with numpy python ton.py work/ton-roh.wav"""
import sys, wave, subprocess
import numpy as np
SR = 44100; DAUER = 26.0
N = int(SR * DAUER); out = np.zeros(N); rng = np.random.default_rng(3)
def put(sig, t, gain=1.0):
    i = int(t * SR); j = min(N, i + len(sig))
    if j > i: out[i:j] += sig[: j - i] * gain
def env(n, a=0.003, d=0.2):
    t = np.arange(n) / SR; return np.clip(t / a, 0, 1) * np.exp(-t / d)
def lp(x, a):
    y = np.empty_like(x); s = 0.0
    for i in range(len(x)): s += a * (x[i] - s); y[i] = s
    return y
def kick():
    n = int(.25 * SR); t = np.arange(n) / SR; f = 50 + 110 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, .001, .12)
def clap():
    n = int(.2 * SR); return rng.normal(0, 1, n) * env(n, .001, .05) * .6
def hat():
    n = int(.05 * SR); x = rng.normal(0, 1, n); x = x - lp(x, .3); return x * env(n, .001, .015) * .35
def saw(f, dur, d=.18):
    n = int(dur * SR); t = np.arange(n) / SR; x = 2 * ((f * t) % 1) - 1; return lp(x, .18) * env(n, .005, d)
def sine(f, dur, d=.5, h=(1, .4, .2)):
    n = int(dur * SR); t = np.arange(n) / SR
    return sum(a * np.sin(2 * np.pi * f * (k + 1) * t) for k, a in enumerate(h)) * env(n, .01, d)
def kaching():
    a = sine(2637, .5, .25, (1, .3)) + sine(3520, .5, .3, (1, .2)) * .8
    n = int(.08 * SR); c = rng.normal(0, 1, n) * env(n, .001, .02) * .5
    a[:n] += c; return a * .35
# Teil 1: Teleshopping 132 BPM bis 7,4 s
beat = 60 / 132; t = 0.0; k = 0
chords = [[329.6, 415.3, 493.9], [370.0, 440.0, 554.4], [415.3, 493.9, 659.3], [440.0, 554.4, 659.3]]
while t < 7.4:
    if k % 4 == 0: pass
    put(kick(), t, .9)
    if k % 2 == 1: put(clap(), t, .8)
    for s in range(4): put(hat(), t + s * beat / 4, .9)
    ch = chords[(k // 4) % 4]
    for f in ch: put(saw(f, beat * .45), t + beat / 2, .16)
    put(saw(ch[0] / 4, beat * .9, .25), t, .5)
    t += beat; k += 1
for tt in [0.0, 0.7, 1.4, 2.1, 2.8, 3.4]: put(kaching(), tt + .02, 1.0)
# Whoosh beim Umdrehen 4,6 s
n = int(.6 * SR); w = rng.normal(0, 1, n); w = lp(w, .05) * np.sin(np.linspace(0, np.pi, n)) * 1.6; put(w, 4.45)
# Bandstopp + Fehler ab 7,4 s: Musik ausblenden, Brummer
i0 = int(7.4 * SR); out[i0:] = 0
n = int(.4 * SR); tt = np.arange(n) / SR; buzz = np.sign(np.sin(2 * np.pi * 110 * tt)) * .25 + np.sign(np.sin(2 * np.pi * 116 * tt)) * .2
put(lp(buzz, .2) * env(n, .002, .5), 7.4, 1.0)
# Teil 2: Ruhe ab 8,4 s – Klavier-Akkorde 80 BPM
b2 = 60 / 80; prog = [[261.6, 329.6, 392.0, 493.9], [196.0, 293.7, 392.0, 493.9], [220.0, 261.6, 329.6, 440.0], [174.6, 261.6, 349.2, 440.0]]
t = 8.45; k = 0
while t < 25.5:
    ch = prog[(k // 4) % 4]
    if k % 4 == 0:
        put(sine(ch[0] / 2, b2 * 4, 1.6), t, .35)
        for f in ch: put(sine(f, b2 * 4, 1.4, (1, .25, .08)), t, .12)
    put(sine(ch[(k * 2) % 4] * 2, b2, .5, (1, .2)), t + b2 / 2, .07)
    t += b2; k += 1
# Ladenklingel bei der Schlusskarte (Studio)
kl = "../../../_ds-werbekonzept/ton/tuer/ladenklingel__freesound-494565-775noise__cc0.mp3"
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", kl, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True).stdout
put(np.frombuffer(raw, dtype=np.float32).astype(float)[: int(2.5 * SR)], 21.0, .6)
# Ausblenden
f = int(1.0 * SR); out[-f:] *= np.linspace(1, 0, f)
out /= max(1e-9, np.abs(out).max()) * 1.1
with wave.open(sys.argv[1], "wb") as wv:
    wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(SR); wv.writeframes((out * 32767).astype(np.int16).tobytes())
print("ok")
