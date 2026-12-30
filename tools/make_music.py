"""The score: composed here, played by a synthetic orchestra, recorded in a synthetic hall.
    python tools/make_music.py [names...]      needs numpy and scipy; Blender does the compression
One melody (THEME) carries the whole story: a rising sixth that always wants to come home."""
import base64, os, re, subprocess, sys, tempfile, wave, zlib
from multiprocessing import Pool
import numpy as np
from scipy.signal import fftconvolve, sosfilt
from scipy.ndimage import uniform_filter1d

SR, CR = 48000, 64                       # sound rate, and samples per control step
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'assets', 'music')
F32 = np.float32

# ------------------------------------------------------------------ small tools
def midi(s): return 12 * (int(s[-1]) + 1) + 'C D EF G A B'.index(s[0]) + s.count('#') - (s[1:-1].count('b'))
def hz(m): return 440 * 2 ** ((np.asarray(m) - 69) / 12)
def mel(text, at=0, vel=.8, up=0):
    """'A4:1 F#5:2 -:1 | ...' -> [(beat, length, note, strength)]"""
    out = []
    for tok in text.replace('|', ' ').split():
        n, d = tok.split(':'); d = float(d)
        if n != '-': out.append((at, d, midi(n) + up, vel))
        at += d
    return out
def shift(notes, beats=0, up=0, vel=1): return [(t + beats, d, m + up, v * vel) for t, d, m, v in notes]
def biquad(kind, f, q=.7, db=0):
    w = 2 * np.pi * f / SR; c, a, A = np.cos(w), np.sin(w) / (2 * q), 10 ** (db / 40)
    if kind == 'peak': b, d = [1 + a * A, -2 * c, 1 - a * A], [1 + a / A, -2 * c, 1 - a / A]
    elif kind == 'low': b, d = [(1 - c) / 2, 1 - c, (1 - c) / 2], [1 + a, -2 * c, 1 - a]
    elif kind == 'high': b, d = [(1 + c) / 2, -1 - c, (1 + c) / 2], [1 + a, -2 * c, 1 - a]
    else: b, d = [a, 0, -a], [1 + a, -2 * c, 1 - a]                       # band
    return np.array(b + d) / d[0]
def eq(x, *stages): return sosfilt(np.array([biquad(*s) for s in stages]), x, axis=0).astype(F32)
def drift(rng, n, rate, step=CR):       # a slow wandering value, -1..1
    k = int(n * step / SR * rate) + 3; return np.interp(np.arange(n) * step / SR * rate, np.arange(k), rng.uniform(-1, 1, k))

RAMP = (np.arange(CR) / CR).astype(F32); HISS = np.random.default_rng(3).normal(0, 1, SR * 5).astype(F32)
def smooth(x): x = x.astype(F32); return (x[:, None] + np.append(np.diff(x), 0).astype(F32)[:, None] * RAMP).ravel()
TABLES = {}
def table(tilt, odd, m):
    """one cycle of a tone with every harmonic the ear can use at this pitch"""
    key = (tilt, odd, int(m) // 2)
    if key not in TABLES:
        H = max(2, int(15500 / hz(int(m) // 2 * 2 + 3))); n = np.arange(1, H + 1); a = n ** -float(tilt); a[1::2] *= odd; a *= np.exp(-(n / H) ** 4)
        spec = np.zeros(2049, complex); spec[1:H + 1] = a * np.exp(1j * (n * n * .31 - np.pi / 2)); w = np.fft.irfft(spec, 4096); TABLES[key] = (w / np.sqrt(np.mean(w * w))).astype(F32)
    return TABLES[key]

# ------------------------------------------------------------------ the players
VIOLIN = [('peak', 290, 1.4, 3), ('peak', 480, 1.6, 2.5), ('peak', 1150, 1.5, -2.5), ('peak', 2700, 1.1, 3), ('low', 7200, .6), ('high', 170, .7)]
CELLO = [('peak', 105, 1.2, 2.5), ('peak', 230, 1.3, 3), ('peak', 620, 1.3, 2), ('peak', 1500, 1.2, -2), ('low', 4300, .6), ('high', 45, .7)]
AH = [('peak', 700, 3, 11), ('peak', 1120, 4, 9), ('peak', 2800, 4, 6), ('low', 4200, .6), ('high', 120, .7)]
OO = [('peak', 340, 2.5, 11), ('peak', 780, 4, 6), ('peak', 2500, 3, 3), ('low', 2300, .6), ('high', 110, .7)]
#              dark  bright odd   attack release vibrato(rate, cents, wait) detune late  breath glide  colour
INST = {
    'violins': (1.75, 1.12, 1,    .16, .30, 5.6, 13, .18, 9, .022, .030, .045, VIOLIN),
    'violas':  (1.80, 1.20, 1,    .18, .32, 5.3, 12, .20, 9, .024, .030, .050, [('peak', 230, 1.3, 3), ('peak', 420, 1.5, 3), ('peak', 1300, 1.4, -2), ('low', 5600, .6), ('high', 110, .7)]),
    'cellos':  (1.80, 1.22, 1,    .18, .34, 5.1, 12, .20, 8, .024, .028, .055, CELLO),
    'basses':  (1.95, 1.45, 1,    .20, .40, 4.6, 7,  .30, 6, .024, .020, .060, [('peak', 75, 1.1, 3), ('peak', 190, 1.4, 3), ('low', 2200, .6), ('high', 32, .7)]),
    'cello':   (1.62, 1.08, 1,    .13, .30, 5.4, 19, .16, 0, .010, .034, .070, CELLO),
    'violin':  (1.60, 1.02, 1,    .11, .28, 5.9, 20, .15, 0, .008, .034, .060, VIOLIN),
    'flute':   (2.90, 2.10, .75,  .08, .16, 5.0, 14, .22, 0, .008, .085, .030, [('low', 5200, .6), ('high', 220, .7)]),
    'clarinet':(2.20, 1.55, .16,  .07, .16, 4.6, 5,  .40, 0, .008, .030, .030, [('peak', 1500, 1.2, 2), ('low', 4200, .6)]),
    'oboe':    (1.35, 1.05, 1,    .06, .14, 5.3, 13, .20, 0, .008, .020, .030, [('peak', 1100, 2, 7), ('peak', 2900, 2, 5), ('low', 5600, .6), ('high', 260, .7)]),
    'horns':   (2.45, 1.30, 1,    .10, .24, 4.8, 5,  .40, 6, .014, .014, .035, [('peak', 420, 1.1, 5), ('peak', 800, 1.4, 2), ('low', 3000, .6), ('high', 70, .7)]),
    'brass':   (1.90, .85,  1,    .045, .20, 5, 4,   .40, 7, .010, .014, .020, [('peak', 600, 1.1, 3), ('peak', 1300, 1.2, 3), ('low', 5200, .6), ('high', 50, .7)]),
    'ah':      (1.30, 1.00, 1,    .32, .55, 5.2, 22, .30, 14, .050, .040, .080, AH),
    'oo':      (1.60, 1.35, 1,    .40, .60, 5.0, 18, .35, 13, .050, .050, .080, OO),
}
FAMILY = {'violins': 6, 'violas': 5, 'cellos': 5, 'basses': 3, 'horns': 3, 'brass': 4, 'ah': 5, 'oo': 5}
WET = {'ah': .55, 'oo': .6, 'horns': .45, 'flute': .4, 'piano': .24, 'anvil': .3, 'drums': .3, 'basses': .22}

class Piece:
    def __init__(s, bpm, bars, meter=4, slow=0, dyn=None, seed=1):
        s.beats, s.meter, s.seed = bars * meter, meter, seed; g = np.arange(s.beats * 16 + 1) / 16; rate = np.ones(len(g))
        if slow:      # breathe out at the end of every eight bars
            into = (g % (8 * meter)) / meter; rate += slow * np.clip(into - 6.6, 0, 1.4) ** 1.5 + slow * .3 * np.exp(-into * 3)
        s.grid, s.secs = g, np.concatenate([[0], np.cumsum(rate[:-1] / 16 * 60 / bpm)]); s.len = int(round(s.secs[-1] * SR)); s.n = s.len + 7 * SR
        s.dry, s.wet = np.zeros((s.n, 2), F32), np.zeros((s.n, 2), F32); s.dyn = dyn or [(0, .7)]; s.calls = 0
    def t(s, beat): return np.interp(beat, s.grid, s.secs) + max(0, beat - s.beats) * .5
    def loud(s, beat): b, v = zip(*s.dyn); return np.interp(np.asarray(beat) / s.meter, b, v)
    def mix(s, x, wet): s.dry[:len(x)] += x * (1 - wet * .55); s.wet[:len(x)] += x * wet

    def line(s, inst, notes, gain=1, pan=0, players=None, swell=.22, trem=False, width=None):
        """one part, bowed or breathed as a continuous line: pitch glides, vibrato wakes, the bow changes"""
        dark, bright, odd, att, rel, vr, vd, vw, det, late, breath, glide, colour = INST[inst]; notes = sorted(notes); P = players or FAMILY.get(inst, 1); s.calls += 1
        n = s.n // CR; out = np.zeros((s.n, 2), F32); tc = np.arange(n) * CR / SR; width = .55 if width is None else width
        for p in range(P):
            rng = np.random.default_rng([s.seed, s.calls, p]); pit, amp, vib = np.zeros(n), np.zeros(n), np.zeros(n); segs = []; end = -9
            for i, (b, d, m, v) in enumerate(notes):
                t0, t1 = s.t(b) + (rng.normal(0, late) if P > 1 else rng.normal(0, .006)), s.t(b + d); joined = t0 - end < .06; more = i + 1 < len(notes) and abs(notes[i + 1][0] - b - d) < .02
                i0, i1 = max(0, int((t0 - (.02 if joined else .01)) * SR / CR)), min(n, int((t1 + (0 if more else rel * 2.2)) * SR / CR)); x = tc[i0:i1] - t0; L = max(.05, t1 - t0); lv = v * s.loud(b + d * np.clip(x / L, 0, 1)); a = min(att, L * .4)
                e = np.clip(x / a, 0, 1) if not joined else 1 - .42 * np.exp(-(x / .045) ** 2); e = np.sin(e * np.pi / 2) ** 1.5 * (1 + swell * (np.sin(np.pi * np.clip(x / L, 0, 1)) - .5) * min(1, L / 1.2)); e = e * (1 if more else np.where(x > L, np.exp(-(x - L) / rel * 2.6), 1))
                amp[i0:i1] = e * lv; pit[i0:] = m; vib[i0:i1] = np.clip((x - vw) / .45, 0, 1) * min(1, L / .6); segs.append((i0, m)); end = t1
            if not segs: continue
            pit[:segs[0][0]] = segs[0][1]; k = max(1, int(glide * SR / CR)); pit = uniform_filter1d(uniform_filter1d(pit, k), k); amp = uniform_filter1d(amp, 7)
            rate = vr * (1 + .07 * drift(rng, n, .9)); cents = vib * vd * (1 + .3 * drift(rng, n, 1.3)) * np.sin(2 * np.pi * np.cumsum(rate) * CR / SR + rng.uniform(0, 6)) + (rng.normal(0, det) if P > 1 else 0) + 3.5 * drift(rng, n, 1.7)
            if trem: amp = amp * (.45 + .55 * np.abs(np.sin(np.pi * np.cumsum(np.full(n, 12.5 + rng.uniform(-1.2, 1.2)) * (1 + .1 * drift(rng, n, 6))) * CR / SR)))
            amp = amp * (1 + .09 * drift(rng, n, 3)); lo, hi = segs[0][0], min(n, int((end + rel * 2.4 + .1) * SR / CR)); A = smooth(amp[lo:hi]); ph = np.cumsum(smooth(hz(pit + cents / 100)[lo:hi]).astype(np.float64)) / SR + rng.uniform(); ix = ((ph % 1) * 4096).astype(np.int32) & 4095
            w = np.clip(A * 1.7 - .06, 0, 1); y = np.empty(len(A), F32); ends = [q[0] for q in segs[1:]] + [hi]      # playing louder is also playing brighter
            for (i0, m), i1 in zip(segs, ends): q = slice((i0 - lo) * CR, (i1 - lo) * CR); y[q] = table(dark, odd, m)[ix[q]] * (1 - w[q]) + table(bright, odd, m)[ix[q]] * w[q]
            y = (y + np.resize(np.roll(HISS, rng.integers(len(HISS))), len(y)) * (breath * .2)) * A; at = slice(lo * CR, hi * CR); q = pan + (0 if P == 1 else width * (p / (P - 1) - .5)); th = (np.clip(q, -1, 1) + 1) * np.pi / 4; out[at, 0] += y * F32(np.cos(th)); out[at, 1] += y * F32(np.sin(th))
        s.mix(eq(out, *colour) * gain * .16 / np.sqrt(P), WET.get(inst, .36))

    # things that are struck or plucked: each note is made once, then placed
    def struck(s, kind, notes, gain=1, pan=0, hold=None, human=.007):
        rng = np.random.default_rng([s.seed, zlib.crc32(kind.encode())]); made = {}; out = np.zeros((s.n, 2), F32)
        for b, d, m, v in notes:
            v = float(v * s.loud(b)) * rng.uniform(.9, 1.06); key = (m, round(v * 8)); x = made.get(key)
            if x is None: x = made[key] = KINDS[kind](m, max(.12, v), np.random.default_rng([m, 5]))
            t0 = max(0, s.t(b) + rng.normal(0, human)); y = x
            if hold is not None:      # the pedal lifts, the damper falls
                stop = int((s.t(b + max(d, hold)) - t0) * SR)
                if stop < len(x): y = x[:min(len(x), stop + SR // 3)].copy(); y[stop:] *= np.exp(-np.arange(len(y) - stop) / (SR * .07))
            i = int(t0 * SR); y = y[:s.n - i]; q = np.clip(pan + ((m - 62) / 60 if kind in ('piano', 'harp') else 0), -1, 1); th = (q + 1) * np.pi / 4; out[i:i + len(y), 0] += y * np.cos(th); out[i:i + len(y), 1] += y * np.sin(th)
        s.mix(out * gain, WET.get(kind, WET['drums'] if kind in ('timpani', 'taiko', 'cymbal', 'heart') else .38))

    def finish(s, level, bright=(('peak', 260, .8, -3), ('peak', 3600, .6, 4), ('low', 15000, .7))):
        """the hall, the loop, the final balance"""
        rng = np.random.default_rng(7); n = int(3.6 * SR); t = np.arange(n) / SR; ir = np.zeros((n, 2))
        for lo, hi, t60, g in ((60, 250, 2.9, .9), (250, 1000, 2.7, 1), (1000, 3500, 2.0, .75), (3500, 9000, 1.1, .4)):
            x = eq(rng.normal(0, 1, (n, 2)), ('high', lo, .7), ('low', hi, .7)); ir += x / x.std() * g * (10 ** (-3 * t / t60))[:, None]
        ir *= np.minimum(1, t / .035)[:, None]
        for ms, g in ((17, .9), (23, .7), (31, .65), (43, .5), (59, .4)):
            for c in (0, 1): ir[int((ms + c * 3.1) * SR / 1000), c] += g * 6
        ir = np.concatenate([np.zeros((int(.022 * SR), 2)), ir]) / np.sqrt((ir ** 2).sum(0).mean()); x = s.dry + .72 * np.stack([fftconvolve(s.wet[:, c], ir[:, c])[:s.n] for c in (0, 1)], 1)
        y = x[:s.len].copy(); tail = x[s.len:]; y[:len(tail)] += tail[:s.len]      # what still rings at the end rings on into the beginning
        y = np.concatenate([y[-SR:], y]); y = eq(y, ('high', 28, .7), *bright)[SR:]
        rms = np.sqrt(np.mean(np.sort((uniform_filter1d((y ** 2).mean(1), SR // 2))[::480])[-len(y) // 960:])); y = y * 10 ** (level / 20) / rms; return np.tanh(y * 1.05) / 1.05 * .97

def string_tone(m, v, rng, secs, tilt, stiff, body, hit, pick=.13):
    f = float(hz(m)); n = int(secs * SR); t = np.arange(n) / SR; y = np.zeros(n); N = min(26, int(11000 / f))
    for k in range(1, N + 1):
        fk = f * k * np.sqrt(1 + stiff * k * k); a = k ** -tilt * np.exp(-k * (1.15 - v) * f / 900) * abs(np.sin(np.pi * k * pick)); d = body * (220 / f) ** .45 / (1 + .16 * k)
        y += a * np.sin(2 * np.pi * fk * t + rng.uniform(0, 6)) * (.72 * np.exp(-t / d * 3.2) + .28 * np.exp(-t / d * .85)) * (1 + .12 * np.sin(2 * np.pi * (.4 + .13 * k) * t))
    y /= np.sqrt(np.mean(y[:SR // 5] ** 2)) + 1e-9; y += eq(rng.normal(0, 1, n), ('low', 300 + 5 * m, .7)) * np.exp(-t * 90) * hit; return (y * np.minimum(1, t / .0022) * v ** 1.25 * .12 * np.minimum(1, (secs - t) / .2)).astype(F32)
def bell(m, v, rng):
    f = float(hz(m)); t = np.arange(int(3.2 * SR)) / SR; y = sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * d) for r, a, d in ((1, 1, 1.5), (2, .12, 2.4), (4.02, .16, 5), (6.7, .05, 9))); return (y * np.minimum(1, t / .002) * v * .09 * np.minimum(1, (3.2 - t) / .2)).astype(F32)
def skin(m, v, rng, secs=2.2, drop=.12, modes=((1, 1, 2.2), (1.5, .55, 2.9), (1.99, .35, 3.6), (2.44, .2, 5)), hit=.5, tone=900):
    f = float(hz(m)); t = np.arange(int(secs * SR)) / SR; ph = 2 * np.pi * f * (t + drop * .04 * (1 - np.exp(-t / .04))); y = sum(a * np.sin(ph * r) * np.exp(-t * d) for r, a, d in modes); y += eq(rng.normal(0, 1, len(t)), ('low', tone * (.5 + v), .7)) * np.exp(-t * 38) * hit * 2; return (y * np.minimum(1, t / .002) * v ** 1.3 * .3 * np.minimum(1, (secs - t) / .3)).astype(F32)
def short(m, v, rng):                    # a section bouncing the bow
    f = float(hz(m)); t = np.arange(int(.42 * SR)) / SR; y = np.zeros(len(t), F32); tb, td = table(1.05, 1, m), table(1.6, 1, m)
    for _ in range(5): ix = ((t * f * 2 ** (rng.normal(0, 9) / 1200) + rng.uniform()) % 1 * 4096).astype(int) & 4095; o = max(0, rng.normal(.006, .005)); e = np.clip((t - o) / .012, 0, 1) * np.exp(-np.maximum(0, t - o) * 13); y += ((tb[ix] * v + td[ix] * (1 - v)) + rng.normal(0, .3, len(t)) * np.exp(-t * 60)) * e
    return eq(y * v * .075 * np.minimum(1, (.42 - t) / .05), *(CELLO if m < 57 else VIOLIN))
def swell_of_metal(m, v, rng):           # a cymbal rising for m tenths of a second, then ringing out
    up = m / 10; t = np.arange(int((up + 3.5) * SR)) / SR; e = np.where(t < up, (t / up) ** 3, np.exp(-(t - up) * 1.25)); y = eq(rng.normal(0, 1, len(t)), ('high', 2400, .7), ('peak', 5200, 1, 4), ('low', 11000, .6)); return (y * e * v * .11 * np.minimum(1, (up + 3.5 - t) / .4)).astype(F32)
def anvil(m, v, rng):                    # a hammer on an anvil: the Stoker's own instrument
    f = float(hz(m)); t = np.arange(int(1.5 * SR)) / SR; y = sum(a * np.sin(2 * np.pi * f * r * t + r) * np.exp(-t * d) for r, a, d in ((1, 1, 5), (1.58, .75, 8), (2.24, .6, 11), (2.92, .45, 14), (4.15, .35, 20), (5.6, .2, 30))); y += eq(rng.normal(0, 1, len(t)), ('high', 1800, .7)) * np.exp(-t * 130) * 1.6; return (y * np.minimum(1, t / .001) * v ** 1.2 * .085 * np.minimum(1, (1.5 - t) / .2)).astype(F32)
KINDS = {
    'anvil': anvil,
    'piano': lambda m, v, r: string_tone(m, v * .82, r, 6.5, .75, .00035, 5.2, .5), 'harp': lambda m, v, r: string_tone(m, v, r, 3.6, 1.05, .00005, 2.6, .25, .29), 'pizz': lambda m, v, r: string_tone(m, v, r, .9, 1.2, .0001, .55, .5, .21),
    'felt': lambda m, v, r: eq(string_tone(m, v * .6, r, 7.5, 1.5, .0002, 6.5, .12), ('low', 2000, .6)),      # a piano with cloth over the strings
    'celesta': bell, 'spicc': short, 'timpani': skin, 'taiko': lambda m, v, r: skin(m, v, r, 1.6, .9, ((1, 1, 4.5), (1.6, .4, 7), (2.3, .2, 11)), .9, 1500), 'heart': lambda m, v, r: skin(m, v, r, .8, .5, ((1, 1, 9), (1.5, .3, 13)), .12, 300), 'cymbal': swell_of_metal,
}

# ------------------------------------------------------------------ the music
THEME = """A4:1 F#5:2 E5:.5 D5:.5 | E5:1.5 C#5:.5 A4:2 | B4:1 D5:1 F#5:1.5 E5:.5 | D5:3 B4:1 | A4:1 A5:2 G5:.5 F#5:.5 | G5:1 F#5:.5 E5:.5 D5:2 | E5:1 G5:1 B5:1.5 A5:.5 | A5:1 G5:.5 F#5:.5 E5:2 |
 F#5:1.5 G5:.5 F#5:1 B4:1 | A5:2 C#5:1 E5:1 | D5:1.5 E5:.5 B4:2 | A4:1 D5:1 F#5:2 | G5:1.5 F#5:.5 E5:1 B5:1 | Bb5:2 A5:1 G5:1 | F#5:2 E5:1.5 D5:.5 | D5:4"""
HOPE = "B5:1.5 A5:.5 G5:1 D5:1 | C#6:1.5 B5:.5 A5:1 E5:1 | A5:1 C#6:1 F#5:2 | D6:2 C#6:1 B5:1 | B5:1 G5:1 D5:1 G5:1 | A5:3 F#5:1 | G5:1 F#5:1 E5:1 G5:1 | A5:2 C#5:1 E5:1"
LAMENT = """A3:1 F4:2 E4:.5 D4:.5 | E4:1.5 C4:.5 A3:2 | Bb3:1 D4:1 F4:1.5 E4:.5 | C4:3 A3:1 | G3:1 Bb4:2 A4:.5 G4:.5 | A4:1 F4:1 D4:2 | E4:1 G4:1 Bb4:1.5 A4:.5 | A4:1 G4:.5 F4:.5 E4:1 C#4:1 |
 F4:1.5 G4:.5 A4:1 D4:1 | E4:2 G4:1 C5:1 | Bb4:1.5 A4:.5 F4:2 | A4:1 C5:1 F4:2 | D5:2 Bb4:1 G4:1 | A4:2 F4:1 D4:1 | E4:1.5 F4:.5 E4:1 C#4:1 | D4:4"""
LULLABY = "B4:1 G5:2 | E5:2 F#5:.5 G5:.5 | D5:2 B4:1 | A4:1 F#5:2 | E5:1 C5:1 A5:1 | G5:2 E5:1 | G5:1 F#5:.5 E5:1.5 | F#5:1 D#5:2 | B4:1 B5:2 | A5:1.5 G5:.5 F#5:1 | E5:1 G5:1 C6:1 | B5:3 | C6:1 A5:1 E5:1 | G5:1.5 F#5:.5 E5:1 | D#5:1 F#5:1 A5:1 | G5:1 E5:2"
# chords, spelled bass, tenor, alto, treble so that each voice sings its own line
C_THEME = "D2 A3 D4 F#4 | C#2 A3 C#4 E4 | B1 F#3 D4 F#4 | G2 G3 B3 D4 | F#2 A3 D4 F#4 | G2 B3 D4 G4 | E2 B3 D4 G4 | A1 A3 C#4 E4 | B1 B3 D4 F#4 | F#2 A3 C#4 F#4 | G2 B3 D4 G4 | F#2 A3 D4 F#4 | E2 G3 B3 E4 | G2 Bb3 D4 G4 | A1 A3 C#4 E4 | D2 A3 D4 F#4"
C_HOPE = "G2 B3 D4 G4 | A2 A3 C#4 E4 | F#2 A3 C#4 F#4 | B1 B3 D4 F#4 | G2 B3 D4 G4 | F#2 A3 D4 F#4 | E2 G3 B3 E4 | A1 A3 C#4 E4"
C_LAMENT = "D2 F3 A3 D4 | C2 E3 A3 C4 | Bb1 F3 Bb3 D4 | A1 F3 A3 C4 | G1 G3 Bb3 D4 | F2 F3 A3 D4 | E2 G3 Bb3 D4 | A1 G3 A3 C#4 | D2 F3 A3 D4 | C2 E3 G3 C4 | Bb1 F3 Bb3 D4 | F2 F3 A3 C4 | G1 G3 Bb3 D4 | A1 F3 A3 D4 | A1 E3 G3 C#4 | D2 F3 A3 D4"
C_LULLABY = "E2 B3 E4 G4 | C2 C4 E4 G4 | G2 B3 D4 G4 | D2 A3 D4 F#4 | A2 A3 C4 E4 | G2 B3 E4 G4 | C2 G3 C4 E4 | B1 A3 B3 D#4 | E2 G3 B3 E4 | D2 A3 D4 F#4 | C2 G3 C4 E4 | G2 G3 B3 D4 | A2 A3 C4 E4 | C2 G3 C4 E4 | B1 A3 B3 D#4 | E2 G3 B3 E4"
C_DRIVE = "D2 A3 D4 F4 | D2 A3 D4 F4 | Bb1 Bb3 D4 F4 | Bb1 Bb3 D4 F4 | G1 Bb3 D4 G4 | G1 Bb3 D4 G4 | A1 A3 C#4 E4 | A1 A3 C#4 G4"

def chords(text): return [[midi(n) for n in c.split()] for c in text.split('|')]
def voice(ch, i, meter=4, at=0, vel=.7, up=0):
    """one voice of the harmony; a note that stays is held, not struck again"""
    out = []
    for k, c in enumerate(ch):
        m = c[i] + up
        if out and out[-1][2] == m and k % 4: out[-1] = (out[-1][0], out[-1][1] + meter, m, vel)
        else: out.append((at + k * meter, meter, m, vel))
    return out
def bed(P, ch, at=0, vel=.62, gain=1, trem=False, high=True, meter=4):
    """the strings underneath"""
    P.line('basses', voice(ch, 0, meter, at, vel), 1.0 * gain, .35); P.line('cellos', voice(ch, 0, meter, at, vel, 12), .55 * gain, .4, trem=trem); P.line('cellos', voice(ch, 1, meter, at, vel), .75 * gain, .25, trem=trem)
    P.line('violas', voice(ch, 2, meter, at, vel), .75 * gain, .05, trem=trem)
    if high: P.line('violins', voice(ch, 3, meter, at, vel), .65 * gain, -.4, trem=trem)
def arp(ch, pattern, step, meter=4, at=0, vel=.6, up=0):
    """broken chords: pattern picks chord tones, 4 and above are the same tones an octave higher"""
    out = []
    for k, c in enumerate(ch):
        for j in range(int(meter / step)):
            q = pattern[j % len(pattern)]
            if q is not None: out.append((at + k * meter + j * step, step, (c[q] if q < 4 else c[q - 3] + 12) + up, vel * (1 if j % 4 == 0 else .82)))
    return out
def beat(P, kind, pattern, bars, step=.5, at=0, m=38, gain=1, meter=4):
    n = int(meter / step); P.struck(kind, [(at + b * meter + j * step, step, m, int(pattern[(b * n + j) % len(pattern)]) / 9) for b in range(bars) for j in range(n) if pattern[(b * n + j) % len(pattern)] != '.'], gain, .1 if kind == 'taiko' else -.1)

def title():
    """nearly nothing: a few notes, and room to think between them. A menu is heard for a long time, so it never builds and never shines"""
    P = Piece(50, 20, slow=.1, dyn=[(0, .6), (10, .7), (20, .6)], seed=1); two = chords("D2 A3 F#4 | G2 D3 B3 | B1 F#3 D4 | A1 E3 B3 | G2 D3 B3 | F#2 D3 A3 | E2 B2 G3 | G2 D3 A3 | A1 E3 D4 | D2 A3 E4")
    P.struck('felt', [(k * 8 + o, 8, c[i], v) for k, c in enumerate(two) for i, o, v in ((0, 0, .44), (1, .12, .42), (2, .26, .4), (1, 4.5, .28))], 1, hold=8)
    P.struck('felt', mel("-:1 A3:1 F#4:6 | -:1 E4:1 D4:6 | -:1 B3:1 D4:2 F#4:4 | -:2 E4:6 | -:1 B3:1 G4:6 | -:1 F#4:1 A4:6 | -:1 G4:1 E4:2 D4:4 | -:2 B3:6 | -:1 D4:1 E4:6 | -:8", vel=.66), 2.1, .08, hold=5)
    for inst, i, up, g in (('basses', 0, 0, .1), ('cellos', 1, 0, .22), ('violas', 2, 0, .22)): P.line(inst, voice(two, i, 8, 0, .3, up), g, .15)
    return P.finish(-31, (('peak', 130, .6, -5), ('low', 3400, .6)))
def forest():
    P = Piece(76, 24, slow=.07, dyn=[(0, .55), (8, .68), (15, .7), (20, .95), (24, .6)], seed=2); a, h, T, H = chords(C_THEME), chords(C_HOPE), mel(THEME), mel(HOPE)
    P.struck('harp', arp(a + h, [0, 1, 2, 3, 4, 3, 2, 1, 2, 3, 4, 5], 1 / 3, vel=.62), 1.15, -.35, hold=2); bed(P, a[:8], 0, .42, .85, high=False); bed(P, a[8:], 32, .55); bed(P, h, 64, .72, 1.05)
    P.line('flute', [n for n in T if n[0] < 32], 1.05, .15); P.line('oboe', [n for n in T if 32 <= n[0] < 48], .62, .2); P.line('flute', [n for n in T if n[0] >= 48], 1.0, .15); P.line('clarinet', shift([n for n in T if n[0] >= 48], up=-12), .7, .25)
    P.line('violins', shift(H, 64), 1.1, -.4); P.line('cello', mel("D3:2 G3:2 | C#3:2 A3:2 | F#3:2 A3:2 | D4:2 B3:2 | B3:2 G3:2 | A3:3 D4:1 | B3:2 G3:2 | A3:2 G3:2", 64, .7), .8, .35); P.line('horns', voice(h, 2, 4, 64, .5), .7, -.1)
    P.struck('pizz', [(b * 4 + o, 1, (a + h)[b][0] + 12, .6) for b in range(24) for o in (0, 2.5) if b > 3], .8, .35); P.struck('celesta', [(b * 4 + 2, 1, (a + h)[b][3] + 24, .4) for b in range(1, 24, 2)], .6, .4); return P.finish(-20.5)
def marsh():
    P = Piece(72, 32, 3, slow=.12, dyn=[(0, .5), (12, .66), (16, .62), (26, .92), (32, .52)], seed=3); c, L = chords(C_LULLABY), mel(LULLABY)
    P.line('oo', voice(c, 3, 3, 0, .55), .7); P.line('oo', voice(c, 1, 3, 0, .55), .7); P.struck('celesta', arp(c, [1, 2, 3, 4, 3, 2], .5, 3, vel=.55, up=12), .8, .3); P.struck('harp', arp(c, [0, None, 2, None, 3, None], .5, 3, at=48, vel=.6), 1, -.35, hold=3)
    P.line('violin', L, .85, -.2); P.line('basses', voice(c, 0, 3, 0, .45), .7, .3); bed(P, c, 48, .62, 1, meter=3); P.line('cello', shift(L, 48, -12), .85, .3); P.line('violins', shift([n for n in L if n[0] >= 24], 48), .8, -.4); P.line('ah', voice(c[8:], 3, 3, 72, .5), .45); P.struck('piano', [(3 * k, 3, c[k % 16][0] + 12, .4) for k in range(32)], .7, hold=3); return P.finish(-20.5)
def cave():
    P = Piece(56, 16, slow=.1, dyn=[(0, .5), (8, .72), (13, .85), (16, .5)], seed=4); c = chords(C_LAMENT); c = [[m - 3 for m in x] for x in c]; L = shift(mel(LAMENT), up=-3)
    P.line('basses', voice(c, 0, 4, 0, .6), 1.1, .3); P.line('cellos', voice(c, 1, 4, 0, .5), .8, .3); P.line('violas', voice(c, 2, 4, 0, .45), .6, 0, trem=True); P.line('oo', voice(c, 3, 4, 0, .5), .8); P.line('oo', voice(c, 2, 4, 0, .45), .6)
    P.line('cello', [n for n in L if n[0] < 16 or n[0] >= 32], .85, .2); P.line('clarinet', [n for n in L if 16 <= n[0] < 32], .7, -.2); P.struck('piano', [(k * 4 + o, 3, c[k][i] + 12, v) for k in range(16) for o, i, v in ((1, 3, .42), (2.5, 2, .34))], .8, hold=4); P.struck('celesta', [(k * 4 + 3, 2, c[k][3] + 24, .35) for k in range(0, 16, 2)], .6, .5); P.struck('timpani', [(k * 4, 4, 33 + (k % 2), .3) for k in range(0, 16, 4)], .5); return P.finish(-21)
def watched():
    P = Piece(60, 12, dyn=[(0, .5), (6, .72), (10, .9), (12, .5)], seed=5); c = chords("D2 A3 D4 F4 | D2 A3 Eb4 G4 | D2 Bb3 D4 G4 | D2 A3 C#4 E4 | D2 A3 D4 F4 | D2 Bb3 D4 Bb4 | C#2 A3 C#4 G4 | D2 A3 D4 F4 | Bb1 Bb3 D4 F4 | Bb1 Bb3 E4 G4 | A1 A3 D4 F4 | A1 A3 C#4 E4")
    bed(P, c, 0, .5, .9, trem=True); P.line('basses', voice(c, 0, 4, 0, .6), .8); P.struck('heart', [(b + o, 1, 31, v) for b in range(0, 48, 2) for o, v in ((0, .85), (.42, .6))], .9, human=.003); P.line('horns', mel("-:4 | -:4 | A3:3 Bb3:1 | A3:4 | -:4 | -:4 | A3:2 G4:2 | F4:4 | -:4 | -:4 | D4:2 F4:2 | E4:4", vel=.6), .7, -.2); P.line('oo', voice(c[4:], 3, 4, 16, .45), .6); return P.finish(-21)
def ridge():
    P = Piece(92, 24, slow=.03, dyn=[(0, .5), (8, .72), (16, .95), (22, 1), (24, .6)], seed=6); c = chords(C_LAMENT) + chords(C_LAMENT)[8:]; L = mel(LAMENT)
    P.struck('spicc', arp(c, [0, 1, 2, 1, 3, 1, 2, 1], .5, vel=.62, up=0), 1.1, .3); P.struck('spicc', arp(c[8:], [2, 3, 4, 3], .25, at=32, vel=.42, up=12), .7, -.4); bed(P, c[:8], 0, .4, .8, high=False); bed(P, c[8:], 32, .62)
    P.line('horns', [n for n in L if n[0] < 32], 1.1, -.2); P.line('violins', shift([n for n in L if n[0] >= 32], up=12), 1.1, -.4); P.line('cello', [n for n in L if n[0] >= 32], .8, .3); hi = shift([n for n in L if n[0] >= 32], 32, 12); P.line('violins', hi, 1.2, -.4); P.line('horns', shift(hi, up=-12), 1.2, -.2); P.line('ah', voice(c[16:], 3, 4, 64, .55), .6)
    beat(P, 'taiko', '7..4..5.', 16, at=32, m=33, gain=.8); beat(P, 'timpani', '6.......', 24, m=38, gain=.5); P.struck('cymbal', [(60, 4, 26, .6)], .7); return P.finish(-18.5)
def drive(bpm, seed, level, tune, choir, brass):
    """for running and for fighting: the lament, hammered out"""
    P = Piece(bpm, 32, dyn=[(0, .72), (8, .82), (16, .8), (24, 1), (32, .85)], seed=seed); c = chords(C_DRIVE) * 4; L = mel(LAMENT)
    P.struck('spicc', arp(c, [0, 1, 0, 1, 2, 1, 0, 1], .5, vel=.85), 1.5, .3, human=.004); P.struck('spicc', arp(c, [1, 2, 3, 2, 4, 2, 3, 2], .25, vel=.6), 1.0, -.35, human=.004); P.line('basses', voice(c, 0, 4, 0, .7), 1, .3); P.line('violas', voice(c, 2, 4, 0, .55), .6, 0, trem=True)
    fit = "D4:1.5 A4:1.5 G4:.5 F4:.5 | E4:1 F4:1 D4:2 | F4:1.5 D5:1.5 C5:.5 Bb4:.5 | A4:1 Bb4:1 F4:2 | G4:1.5 D5:1.5 Eb5:.5 D5:.5 | C5:1 Bb4:1 G4:2 | A4:1.5 E5:1.5 F5:.5 E5:.5 | C#5:2 A4:1 E4:1"; F = mel(fit, vel=.9)
    P.line('horns', shift(F, 32), 1.3 * tune, -.2); P.line('violins', shift(F, 64, 12), 1.1 * tune, -.4); P.line('horns', shift(F, 96), 1.2 * tune, -.2); P.line('violins', shift(F, 96, 12), 1.3 * tune, -.4); P.line('brass', [(k * 4 + o, .4, c[k][i] - (12 if i == 0 else 0) + (12 if i == 0 else 0), .85) for i in (1,) for k in range(32) for o in (0, 1.5, 3)], .7 * brass, .15); P.line('brass', [(k * 4 + o, .4, c[k][0] + 12, .85) for k in range(32) for o in (0, 1.5, 3)], .8 * brass, .3)
    if choir: P.line('ah', voice(c[16:], 3, 4, 64, .7, 12), .8 * choir); P.line('ah', voice(c[16:], 2, 4, 64, .7), .8 * choir)
    beat(P, 'taiko', '9..6..7.8..6.767', 32, m=31, gain=1.0); beat(P, 'timpani', '8.....5.........', 32, m=38, gain=.6); beat(P, 'taiko', '..5...5.', 32, m=43, gain=.4); P.struck('cymbal', [(q - 2.2, 4, int(2.2 * 600 / bpm), .7) for q in (32, 64, 96)], .8); return P.finish(level)
def brawl(): return drive(132, 7, -17.5, .9, 0, .7)
def hunt(): return drive(150, 8, -17, 1.1, .9, 1)
def giant():
    P = Piece(108, 32, dyn=[(0, .75), (8, .85), (16, .8), (24, 1), (32, .85)], seed=9); c = chords(C_LAMENT) * 2; L = mel(LAMENT, vel=.9)
    P.struck('spicc', arp(c, [0, 1, 2, 1, 0, 1, 3, 1], .5, vel=.85), 1.4, .3, human=.004); P.struck('spicc', arp(c, [2, 3, 4, 3], .25, vel=.5), .8, -.35, human=.004); bed(P, c, 0, .6, .8, trem=True); P.line('ah', L, 1.0); P.line('ah', shift(L, 0, 12), .7); P.line('horns', shift(L, 64), 1.3, -.2); P.line('violins', shift(L, 64, 12), 1.3, -.4); P.line('ah', voice(c[16:], 3, 4, 64, .7), .8); P.line('brass', [(k * 4 + o, d, c[k][0] + 12, .95) for k in range(32) for o, d in ((0, 1.4), (2.5, .5), (3, .9))], .95, .3)
    beat(P, 'taiko', '9...6.6.9...7.77', 32, m=29, gain=1.1); beat(P, 'timpani', '9.......6...5...', 32, m=38, gain=.7); P.struck('cymbal', [(q - 2, 4, 11, .75) for q in (32, 64, 96)], .8); return P.finish(-17)
C_FORGE = "D2 A3 D4 F4 | D2 A3 D4 F4 | Bb1 Bb3 D4 F4 | Eb2 Bb3 Eb4 G4 | G1 Bb3 D4 G4 | D2 A3 D4 F4 | Eb2 G3 Bb3 Eb4 | A1 A3 C#4 E4"
RIFF = "D2:.5 D2:.5 -:.5 Eb2:.5 D2:1 Ab2:.5 G2:.5 | D2:.5 D2:.5 -:.5 F2:.5 Eb2:1 C2:.5 C#2:.5"
FORGE = "D4:1.5 Eb4:.5 D4:1 A3:1 | F4:1.5 Eb4:.5 D4:2 | F4:1 D4:.5 F4:.5 Bb4:2 | G4:1.5 F4:.5 Eb4:2 | D4:1 G4:1 Bb4:1.5 A4:.5 | A4:3 F4:1 | G4:1.5 Ab4:.5 G4:1 Eb4:1 | E4:2 C#4:1 A3:1"
def forge(bpm, seed, level, up, mad):
    """the boss: iron, brass and a choir. In the middle the two thieves' own melody pushes back against it"""
    P = Piece(bpm, 40, dyn=[(0, .8), (8, .84), (16, .72), (23, .95), (24, .88), (32, 1), (40, .9)], seed=seed); T = lambda n: shift(n, up=up); f, l = [[[m + up for m in c] for c in chords(x)] for x in (C_FORGE, C_LAMENT)]; c = f + f + f + l[:8] + f; riff, F, L = T(mel(RIFF, vel=.95)), T(mel(FORGE, vel=.92)), [n for n in T(mel(LAMENT, vel=.9)) if n[0] < 32]
    low = [n for b in list(range(0, 24, 2)) + list(range(32, 40, 2)) for n in shift(riff, b * 4)] + [n for k in range(8) for n in ((96 + k * 4 + o, .5, l[k][0] + (12 if l[k][0] < 36 else 0), .85) for o in (0, .5, 1.5, 2, 3, 3.5))]
    P.line('basses', shift(low, up=0), 1.15, .3, swell=0); P.line('cellos', shift(low, up=12), .8, .3, swell=0); P.line('brass', shift([n for n in low if n[0] >= 16], up=12), .85, .25, swell=0); P.struck('spicc', shift(low, up=24), 1.1, .25, human=.004)
    P.struck('spicc', arp(c, [2, 3, 2, 1, 2, 3, 4, 3], .25, vel=.55 + .1 * mad), .95, -.35, human=.004); P.line('violas', voice(c, 2, 4, 0, .55), .6, 0, trem=True); P.line('violins', voice(c[8:], 3, 4, 32, .55, 12), .5, -.4, trem=True)
    P.line('horns', shift(F, 32), 1.4, -.2); P.line('brass', shift(F, 32, -12), .8, .15); chant = [(64 + k * 4 + o, d, c[16 + k][i] + 12 * (i < 3), v) for i in (1, 2, 3) for k in range(8) for o, d, v in ((0, .9, .95), (1.5, .4, .8), (2, .9, .9), (3.5, .4, .8))]
    for i in (0, 1, 2): P.line('ah', chant[i * 32:i * 32 + 32], 1.0, swell=.05)
    P.line('violins', shift(L, 96, 12), 1.45, -.4); P.line('horns', shift(L, 96), 1.3, -.2); P.line('ah', voice(l[:8], 3, 4, 96, .55, 12), .6)
    P.line('horns', shift(F, 128), 1.4, -.2); P.line('violins', shift(F, 128, 12), 1.35, -.4); P.line('ah', shift(F, 128, 12), 1.0); P.line('ah', voice(f, 1, 4, 128, .7, 12), .8); P.line('brass', [(128 + k * 4 + o, d, f[k][i], .9) for i in (1,) for k in range(8) for o, d in ((0, 1.4), (1.5, .4), (2.5, 1.2))], .8, .2)
    if mad: P.line('ah', shift(F, 32, 12), 1.0); P.line('violins', shift(F, 64, 12), 1.1, -.4)
    beat(P, 'anvil', '....9.......9.5.' if not mad else '..5.9..5..5.9.75', 40, .25, m=74 + up, gain=.95); beat(P, 'anvil', '9.......', 40, m=62 + up, gain=.5); beat(P, 'taiko', '9..7..8.9..7.878' if not mad else '9.779.788.779898', 40, .25, m=29, gain=1.1); beat(P, 'timpani', '9.....6.8...5.5.', 40, .5, m=38 + up, gain=.7); P.struck('cymbal', [(q - 2.2, 4, int(2.2 * 600 / bpm), .75) for q in (32, 64, 96, 128, 160)], .85); return P.finish(level)
BOAT = "D5:1.5 A4:.5 F#4:1 | G4:1.5 A4:.5 B4:1 | A4:2 D5:1 | C#5:2 A4:1 | B4:1.5 C#5:.5 D5:1 | F#5:1.5 E5:.5 D5:1 | E5:1 C#5:1 A4:1 | D5:3 | F#5:1.5 G5:.5 A5:1 | G5:1.5 F#5:.5 D5:1 | E5:1 F#5:1 G5:1 | F#5:2 A4:1 | B4:1 D5:1 G5:1 | F#5:1.5 E5:.5 D5:1 | E5:2 C#5:1 | D5:3"
C_BOAT = "D2 A3 D4 F#4 | G2 B3 D4 G4 | F#2 A3 D4 F#4 | A1 A3 C#4 E4 | G2 B3 D4 G4 | B1 B3 D4 F#4 | A1 G3 C#4 E4 | D2 A3 D4 F#4 | D2 A3 D4 F#4 | G2 B3 D4 G4 | C2 G3 C4 E4 | D2 A3 D4 F#4 | G2 B3 D4 G4 | B1 B3 D4 F#4 | A1 G3 C#4 E4 | D2 A3 D4 F#4"
def river():      # a boat song: harp for the water, and the tune passed from flute to cello to everyone
    P = Piece(84, 48, 3, slow=.08, dyn=[(0, .55), (16, .66), (30, .78), (38, .95), (48, .56)], seed=15); c, B = chords(C_BOAT), mel(BOAT)
    P.struck('harp', arp(c * 3, [0, 2, 3, 4, 3, 2], .5, 3, vel=.62), 1.2, -.35, hold=3); P.struck('celesta', arp(c, [None, None, 4, None, 3, None], .5, 3, at=48, vel=.45, up=12), .6, .35); P.struck('pizz', [(3 * k + o, 1, c[k % 16][0] + 12 * (o > 0), .5) for k in range(16, 48) for o in (0, 2)], .8, .2)
    P.line('flute', B, 1.0, .15); P.line('oo', voice(c, 2, 3, 24, .5), .5); bed(P, c, 48, .55, .95, meter=3); P.line('cello', shift(B, 48, -12), 1.0, .3); P.line('oboe', shift([n for n in B if n[0] >= 24], 48), .5, .2)
    bed(P, c, 96, .78, 1.05, meter=3); P.line('violins', shift(B, 96), 1.15, -.4); P.line('horns', shift([n for n in B if n[0] >= 24], 96, -12), .7, -.2); P.line('ah', voice(c, 3, 3, 96, .55), .5); return P.finish(-20)
C_FLOOD = "D2 A3 D4 F4 | Bb1 Bb3 D4 F4 | G1 Bb3 D4 G4 | A1 A3 C#4 E4 | D2 A3 D4 F4 | F2 A3 C4 F4 | Bb1 Bb3 D4 F4 | A1 A3 C#4 G4"
FLOOD = "D5:1.5 A4:.5 F4:1 | F5:1.5 D5:.5 Bb4:1 | Bb4:1 D5:1 G5:1 | E5:2 A4:1 | A5:1.5 F5:.5 D5:1 | C5:1 F5:1 A5:1 | Bb5:1.5 A5:.5 G5:1 | A5:1 G5:1 E5:1"
def torrent():      # the same river with the giant in it: the boat song turned to minor and driven hard
    P = Piece(176, 64, 3, dyn=[(0, .82), (16, .88), (32, .74), (40, .92), (48, 1), (64, .88)], seed=16); c, F = chords(C_FLOOD), mel(FLOOD, vel=.92); al = c * 8; low = [(3 * k + o, d, al[k][0] + 12, .92) for k in range(64) for o, d in ((0, .9), (1.5, .4), (2, .8))]
    P.line('basses', shift(low, 0, -12), 1.0, .3, swell=0); P.line('cellos', low, .9, .3, swell=0); P.struck('spicc', arp(al, [0, 2, 3, 4, 3, 2], .5, 3, vel=.82, up=12), 1.15, -.35, human=.004); P.struck('spicc', arp(al[32:], [4, 3, 4, 2, 4, 3], .5, 3, at=96, vel=.6, up=12), .8, .35, human=.004); bed(P, al[16:], 48, .6, .7, meter=3, trem=True)
    P.line('horns', shift(F, 24, -12), 1.35, -.2); P.line('horns', shift(F, 48, -12), 1.3, -.2); P.line('violins', shift(F, 48), 1.1, -.4); P.line('ah', voice(c * 2, 3, 3, 72, .65), .8); P.line('cello', shift(F, 96, -12), 1.2, .3); P.line('oboe', shift(F, 96), .6, .2)
    P.line('brass', shift(F, 120, -12), .9, .2); P.line('violins', shift(F, 120), 1.2, -.4); P.line('horns', shift(F, 144, -12), 1.4, -.2); P.line('violins', shift(F, 144, 12), 1.25, -.4); P.line('ah', shift(F, 144), 1.05); P.line('ah', voice(c, 1, 3, 144, .7, 12), .7); P.line('ah', voice(c, 3, 3, 168, .75), .9); P.line('horns', shift(F, 168, -12), 1.2, -.2)
    beat(P, 'taiko', '9..7.68..7.8', 64, .25, m=31, gain=1.0, meter=3); beat(P, 'timpani', '9...6...7.5.', 64, .25, m=38, gain=.65, meter=3); P.struck('cymbal', [(q - 3, 5, 10, .75) for q in (24, 48, 96, 144, 192)], .85); return P.finish(-16.5)
def stoker(): return forge(122, 13, -17, 0, 0)
def inferno(): return forge(144, 14, -16.5, 2, 1)
def fading():
    P = Piece(50, 16, slow=.2, dyn=[(0, .46), (6, .6), (8, .52), (12, .85), (14, .7), (16, .42)], seed=10); c, L = chords(C_LAMENT), mel(LAMENT)
    P.struck('piano', arp(c, [0, 1, 2, 3, 2, 1, 2, 1], .5, vel=.44, up=0), 1, hold=2.4); P.line('cello', L, 1.05, .15); bed(P, c[4:], 16, .42, .85); P.line('violin', shift([n for n in L if n[0] >= 48], up=12), .5, -.3); P.struck('piano', [(k * 4 + 2, 2, c[k][3] + 12, .36) for k in range(16)], .8, hold=4); return P.finish(-20.5)
def hope():
    P = Piece(66, 24, slow=.14, dyn=[(0, .5), (8, .72), (14, .9), (17, .8), (24, .5)], seed=11); a, h, T, H = chords(C_THEME)[8:], chords(C_HOPE), mel(THEME), mel(HOPE)
    P.struck('piano', shift(H, up=-12), 1, hold=1.2); P.struck('piano', arp(h + h + a, [0, 1, 2, 3, 4, 3, 2, 1], .5, vel=.48), 1, hold=2.2); P.line('cello', shift(H, 32, -12), .95, .2); bed(P, h, 32, .6); bed(P, a, 64, .6); P.line('violins', shift([n for n in T if n[0] >= 32], 32), 1.05, -.4); P.line('horns', voice(a, 2, 4, 64, .5), .7, -.15); P.line('oo', voice(h, 3, 4, 0, .45), .5); P.struck('harp', arp(a, [0, 1, 2, 3, 4, 5, 6, 5], .5, at=64, vel=.55), .7, -.35, hold=3); return P.finish(-20)
def dawn():
    P = Piece(64, 32, slow=.12, dyn=[(0, .82), (7, .9), (8, .82), (14, 1), (16, .88), (23, 1), (24, .6), (32, .5)], seed=12); a, h, T, H = chords(C_THEME), chords(C_HOPE), mel(THEME, vel=.95), mel(HOPE, vel=.95); full = a + h
    bed(P, full, 0, .78, 1.15); P.line('violins', T, 1.35, -.45); P.line('violins', shift(T, up=-12), .9, -.35); P.line('violins', shift(H, 64), 1.4, -.45); P.line('violins', shift(H, 64, -12), .9, -.35); P.line('horns', shift(T, up=-12), 1.1, -.15)
    for i in (1, 2, 3): P.line('ah', voice(full, i, 4, 0, .62, 12 if i == 1 else 0), .75)
    P.line('horns', mel("D4:4 | E4:4 | C#4:4 | D4:2 F#4:2 | G4:4 | F#4:4 | E4:4 | E4:2 C#4:2", 64, .75), 1.1, -.15); P.line('brass', voice(full, 0, 4, 0, .5, 12), .5, .3); P.struck('harp', arp(full, [0, 1, 2, 3, 4, 5, 6, 5], .5, vel=.7), 1.0, -.35, hold=3)
    P.struck('timpani', [(k * 4 + o, 2, (full[k][0] - 24) % 12 + 36, v) for k in range(24) for o, v in ((0, .7), (3, .35))] + [(60 + i / 4, .25, 45, .2 + .04 * i) for i in range(16)], .6); P.struck('cymbal', [(29.5, 4, 23, .6), (61.4, 4, 24, .75)], .8)
    end = [(t + 64, d, m, v * .85) for t, d, m, v in T if t >= 32]; P.line('violin', end, .85, -.15); P.struck('piano', arp(a[8:], [0, 1, 2, 3, 4, 3, 2, 1], .5, at=96, vel=.55), 1.1, hold=2.2); P.struck('piano', end, .9, hold=1); bed(P, a[8:], 96, .5, .9); P.struck('celesta', shift(end, up=12, vel=.5), .5, .3); return P.finish(-17.5)

ROW = """D5:1.5 B4:.5 G4:1 A4:1 | B4:1 D5:1 E5:1.5 D5:.5 | C5:1 E5:1 G5:1 E5:1 | D5:3 B4:.5 C5:.5 | D5:1.5 B4:.5 G5:1 F#5:1 | E5:1 C5:1 A4:1.5 B4:.5 | C5:1 B4:1 A4:1 F#4:1 | G4:3 -:1 |
E5:1 G5:1 C6:1.5 B5:.5 | B5:1 G5:1 D5:2 | E5:1 F#5:1 G5:1 A5:1 | B5:2 A5:2 | C6:1 B5:1 A5:1 G5:1 | F#5:1 D5:1 G5:1.5 F#5:.5 | E5:1 G5:1 F#5:1 A5:1 | G5:3 -:1"""
C_ROW = "G2 B3 D4 G4 | G2 B3 D4 G4 | C2 G3 C4 E4 | G2 B3 D4 G4 | E2 B3 E4 G4 | A2 A3 C4 E4 | D2 A3 C4 F#4 | G2 B3 D4 G4 | C2 G3 C4 E4 | G2 B3 D4 G4 | A2 A3 C4 E4 | D2 A3 D4 F#4 | C2 G3 C4 E4 | B1 B3 D4 F#4 | D2 A3 C4 F#4 | G2 B3 D4 G4"
def row():      # Lantern Row has a tune of its own: washing on the line, apples being counted
    P = Piece(100, 32, slow=.04, dyn=[(0, .6), (8, .7), (16, .74), (24, .9), (32, .62)], seed=17); c, T = chords(C_ROW), mel(ROW); two = c * 2
    P.struck('pizz', [(k * 4 + o, 1, two[k][i] + (12 if i == 0 else 0), v) for k in range(32) for o, i, v in ((0, 0, .7), (1, 2, .42), (2, 1, .55), (3, 3, .42))], 1.05, .25); P.struck('harp', arp(two, [None, 2, 3, None, 4, 3, 2, None], .5, vel=.45), .8, -.35, hold=2)
    P.line('clarinet', shift([n for n in T if n[0] < 32], up=0), 1.0, .15); P.line('flute', [n for n in T if n[0] >= 32], .95, -.1); P.line('oboe', shift([n for n in T if n[0] < 32], 64), .75, .2); P.line('violins', shift([n for n in T if n[0] >= 32], 64), .95, -.4); P.line('cello', voice(c, 1, 4, 64, .5), .7, .3); bed(P, c, 64, .4, .8, high=False)
    P.struck('celesta', [(k * 4 + 3, 1, two[k][3] + 24, .35) for k in range(8, 32, 2)], .6, .4); return P.finish(-20.5)
def feast():      # the same tune with its boots on: Lamp Night, everybody in the square
    P = Piece(150, 48, slow=.02, dyn=[(0, .7), (16, .82), (32, .95), (48, .8)], seed=18); c, T = chords(C_ROW), mel(ROW, vel=.9); al = c * 3
    P.struck('pizz', [(k * 4 + o, 1, al[k][i] + (12 if i == 0 else 0), v) for k in range(48) for o, i, v in ((0, 0, .9), (1, 2, .6), (1, 3, .5), (2, 1, .75), (3, 2, .6), (3, 3, .5))], 1.25, .2); P.struck('spicc', arp(al, [1, 2, 3, 2, 1, 3, 2, 3], .5, vel=.55, up=12), .8, -.35, human=.004)
    P.line('violins', T, 1.15, -.35); P.line('flute', shift(T, 64, 0), 1.1, .1); P.line('clarinet', shift(T, 64, -12), .9, .3); P.line('violins', shift(T, 128), 1.2, -.35); P.line('horns', shift(T, 128, -12), .9, -.1); bed(P, c, 128, .55, .9); P.struck('celesta', shift(T, 128, 12, .5), .7, .4)
    beat(P, 'taiko', '6..4..5.6..4.455', 48, m=43, gain=.45); beat(P, 'timpani', '6.....4.', 48, m=43, gain=.35); return P.finish(-19.5)
WOOD = "B4:2 G5:1.5 F#5:.5 | E5:3 D5:1 | C5:1 E5:1 A5:1.5 G5:.5 | F#5:4 | G5:1.5 F#5:.5 E5:1 B4:1 | C5:2 D5:1 E5:1 | D5:1 B4:1 A4:1 C5:1 | B4:4 | E5:1.5 F#5:.5 G5:1 B5:1 | A5:3 G5:1 | F#5:1 G5:1 A5:1 D5:1 | G5:4 | C5:1.5 D5:.5 E5:1 G5:1 | F#5:1.5 E5:.5 D#5:2 | E5:4 | -:4"
C_WOOD = "E2 B3 E4 G4 | C2 G3 C4 E4 | A1 A3 C4 E4 | D2 A3 D4 F#4 | E2 B3 E4 G4 | A1 A3 C4 E4 | B1 F#3 A3 D4 | E2 B3 E4 G4 | C2 G3 C4 E4 | A1 A3 C4 E4 | D2 A3 D4 F#4 | G2 B3 D4 G4 | C2 G3 C4 E4 | B1 A3 B3 D#4 | E2 B3 E4 G4 | E2 B3 E4 G4"
def wood():      # leaves coming down, and something old listening
    P = Piece(76, 32, slow=.1, dyn=[(0, .5), (10, .68), (16, .6), (26, .88), (32, .5)], seed=19); c, T = chords(C_WOOD), mel(WOOD); al = c * 2
    P.struck('harp', arp(al, [0, 2, 3, 4, 3, 2, 1, 2], .5, vel=.55), 1.05, -.35, hold=3); P.struck('celesta', arp(al, [None, None, None, 4, None, None, 5, None], .5, vel=.4, up=12), .6, .4); P.line('basses', voice(al, 0, 4, 0, .4), .6, .3); P.line('oo', voice(c, 3, 4, 0, .4), .45)
    P.line('oboe', T, .95, .15); bed(P, c, 64, .52, .95); P.line('cello', shift(T, 64, -12), 1.05, .25); P.line('violins', shift([n for n in T if n[0] >= 32], 64), .85, -.4); P.line('clarinet', shift([n for n in T if n[0] >= 32], 0, -12), .5, -.2); return P.finish(-20.5)

ALL = [row, feast, wood, title, dawn, stoker, inferno, river, torrent, giant, forest, marsh, ridge, hunt, brawl, hope, fading, cave, watched]
def make(job):
    name, folder = job; y = globals()[name](); path = os.path.join(folder, name + '.wav')
    with wave.open(path, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(y, -1, 1) * 32767 + np.random.default_rng(1).uniform(-.5, .5, y.shape)).astype('<i2').tobytes())
    print(f'  {name}: {len(y) / SR:.0f} s', flush=True)
def main():
    names = sys.argv[1:] or [f.__name__ for f in ALL]; folder = tempfile.mkdtemp(prefix='score_'); os.makedirs(OUT, exist_ok=True); print('playing', ', '.join(names), flush=True)
    with Pool(min(5, len(names))) as p: p.map(make, [(n, folder) for n in names], chunksize=1)
    blender = re.search(r"r?['\"]([^'\"]*blender\.exe)['\"]", open(os.path.join(HERE, 'build.py'), encoding='utf8').read(), re.I); blender = os.environ.get('BLENDER') or blender.group(1)
    code = f"import aud,glob\nfor f in glob.glob(r'{folder}/*.wav'): aud.Sound.file(f).write(f[:-3]+'ogg',{SR},aud.CHANNELS_STEREO,aud.FORMAT_FLOAT32,aud.CONTAINER_OGG,aud.CODEC_OPUS,112000,4096)"
    r = subprocess.run([blender, '-b', '--factory-startup', '--python-expr', code], capture_output=True, text=True)
    for n in names:
        f = os.path.join(folder, n + '.ogg'); assert os.path.exists(f), r.stdout[-800:] + r.stderr[-800:]
        with open(os.path.join(OUT, n + '.js'), 'w') as o: o.write(f"Sound.score('{n}','{base64.b64encode(open(f, 'rb').read()).decode()}');")
        print(f'  {n}.js {os.path.getsize(os.path.join(OUT, n + ".js")) / 1e6:.1f} MB')
    print('recordings in', folder)
if __name__ == '__main__': main()
