# Cut one clip from a stem: begin at the quietest 10 ms in [a0, a1], end at the quietest 10 ms in [b0, b1] (seconds).
# 16-bit stereo, no fade, no normalisation. Prints regions-style numbers and the makeup gain toward -30 dB rms (cap 3.5).
import sys, wave
import numpy as np, soundfile as sf
stem, out, a0, a1, b0, b1 = sys.argv[1], sys.argv[2], *map(float, sys.argv[3:7])
x, sr = sf.read(stem, dtype='int16', always_2d=True)
m = x.mean(1) / 32768.
hop = int(sr * .01)
def quiet(t0, t1):
    i0, i1 = int(t0 * sr), int(t1 * sr)
    e = [np.mean(m[i:i + hop] ** 2) for i in range(i0, i1 - hop, hop)]
    k = int(np.argmin(e)); return i0 + k * hop, 10 * np.log10(e[k] + 1e-20)
(s, ds), (e, de) = quiet(a0, a1), quiet(b0, b1)
seg = x[s:e].copy()
if len(sys.argv) > 7:   # optional fade-out over the last N seconds (a taper asked for by ear)
    k = int(float(sys.argv[7]) * sr); seg[-k:] = (seg[-k:] * np.linspace(1, 0, k)[:, None]).astype(seg.dtype)
if len(sys.argv) > 8:   # optional fade-in over the first N seconds, for a cut that cannot fall in silence
    k = int(float(sys.argv[8]) * sr); seg[:k] = (seg[:k] * np.linspace(0, 1, k)[:, None]).astype(seg.dtype)
with wave.open(out, 'wb') as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(sr); w.writeframes(seg.astype('<i2').tobytes())
f = seg.mean(1) / 32768.
rms = 20 * np.log10(np.sqrt(np.mean(f ** 2)) + 1e-12)
print(f'{out.split(chr(92))[-1]} start {s/sr:.3f} seconds {(e-s)/sr:.3f} rms {rms:.1f} edges {ds:.1f}/{de:.1f} dB gain {min(3.5, 10 ** ((-30 - rms) / 20)):.2f}')
