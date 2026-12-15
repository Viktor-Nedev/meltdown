"""Synthesises every sound effect of the trailer (no samples, so no licences to worry about).

    python audio/make_sfx.py          -> public/sfx/*.wav (48 kHz stereo)
"""
import os
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve

SR = 48000
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'sfx')
rng = np.random.default_rng(7)


def t_(d):
    return np.arange(int(d * SR)) / SR


def env_exp(d, tau, attack=0.002):
    t = t_(d)
    e = np.exp(-t / tau)
    a = np.clip(t / max(attack, 1e-4), 0, 1)
    return e * a


def lp(x, f, order=4):
    return sosfilt(butter(order, f, 'low', fs=SR, output='sos'), x, axis=0)


def hp(x, f, order=4):
    return sosfilt(butter(order, f, 'high', fs=SR, output='sos'), x, axis=0)


def bp(x, lo, hi, order=2):
    return sosfilt(butter(order, [lo, hi], 'band', fs=SR, output='sos'), x, axis=0)


def noise(d):
    return rng.standard_normal(int(d * SR))


def sweep_sine(d, f0, f1, curve=2.0):
    t = t_(d)
    k = (t / d) ** curve
    f = f0 + (f1 - f0) * k
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def exp_sweep(d, f0, f1):
    t = t_(d)
    f = f0 * (f1 / f0) ** (t / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR)


def stereo(x, width=0.0, delay_ms=0.0):
    if x.ndim == 2:
        return x
    l = x.copy()
    r = x.copy()
    if delay_ms:
        n = int(delay_ms * SR / 1000)
        r = np.concatenate([np.zeros(n), r[:-n] if n else r])
    if width:
        l, r = l * (1 + width) / 2 + r * (1 - width) / 2, r * (1 + width) / 2 + l * (1 - width) / 2
    return np.stack([l, r], 1)


def reverb(x, seconds=2.0, mix=0.3, bright=6000, predelay=0.012):
    x = stereo(x)
    n = int(seconds * SR)
    t = np.arange(n) / SR
    irs = []
    for _ in range(2):
        ir = rng.standard_normal(n) * np.exp(-t * 6.9 / seconds)
        ir = lp(ir, bright, 2)
        ir[: int(predelay * SR)] = 0
        irs.append(ir / np.sqrt((ir ** 2).sum()))
    wet = np.stack([fftconvolve(x[:, 0], irs[0])[: len(x) + n], fftconvolve(x[:, 1], irs[1])[: len(x) + n]], 1)
    dry = np.concatenate([x, np.zeros((n, 2))])
    wet = np.concatenate([wet, np.zeros((len(dry) - len(wet), 2))])
    return dry * (1 - mix) + wet * mix * 1.6


def pad(x, d):
    n = int(d * SR) - len(x)
    if n <= 0:
        return x
    z = np.zeros((n,) + x.shape[1:])
    return np.concatenate([x, z])


def fade_out(x, d):
    n = min(len(x), int(d * SR))
    f = np.ones(len(x))
    f[-n:] = np.linspace(1, 0, n) ** 2
    return x * (f[:, None] if x.ndim == 2 else f)


def save(name, x, peak=0.89):
    x = stereo(x)
    x = x / (np.abs(x).max() + 1e-9) * peak
    os.makedirs(OUT, exist_ok=True)
    wavfile.write(os.path.join(OUT, name + '.wav'), SR, (x * 32767).astype(np.int16))
    print(f'{name:12s} {len(x) / SR:5.2f} s')


def mixdown(*layers):
    n = max(len(l) for l in layers)
    out = np.zeros((n, 2))
    for l in layers:
        l = stereo(l)
        out[: len(l)] += l
    return out


# ------------------------------------------------------------------ the sounds
def drip(pitch=1.0, tail=1.6, mix=0.35):
    d = 0.16
    body = sweep_sine(d, 700 * pitch, 2300 * pitch, 0.6) * env_exp(d, 0.035, 0.0008)
    click = hp(noise(0.004), 3000) * 0.25
    x = mixdown(pad(body, d), pad(click, d))
    return fade_out(reverb(x, tail, mix, bright=7000, predelay=0.02), 0.4)


def boom():
    d = 3.2
    sub = exp_sweep(d, 62, 28) * env_exp(d, 0.9, 0.003)
    body = exp_sweep(0.6, 160, 50) * env_exp(0.6, 0.12, 0.001)
    nz = lp(noise(1.0), 900) * env_exp(1.0, 0.18, 0.001) * 0.7
    crack = hp(noise(0.08), 2500) * env_exp(0.08, 0.02, 0.0005) * 0.6
    x = mixdown(sub * 1.0, pad(body, d) * 0.8, pad(nz, d), pad(crack, d))
    x = fade_out(np.tanh(x * 2.2) / np.tanh(2.2), 1.4)
    return fade_out(reverb(x, 2.6, 0.22, bright=3000), 1.2)


def hit(pitch=1.0):
    d = 0.9
    tom = exp_sweep(d, 150 * pitch, 55 * pitch) * env_exp(d, 0.16, 0.001)
    clink = sum(np.sin(2 * np.pi * f * pitch * t_(d)) * env_exp(d, tau, 0.0005) * a for f, tau, a in [(2093, 0.12, 0.25), (3136, 0.08, 0.18), (4699, 0.05, 0.12)])
    snap = hp(noise(0.05), 1800) * env_exp(0.05, 0.012, 0.0003) * 0.8
    x = mixdown(tom, clink, pad(snap, d))
    x = fade_out(np.tanh(x * 1.6), 0.3)
    return fade_out(reverb(x, 1.4, 0.2, bright=6000), 0.4)


def whoosh(d=0.7, up=True):
    n = noise(d)
    t = t_(d)
    k = t / d
    env = np.sin(np.pi * np.clip(k, 0, 1)) ** 2 if up else np.exp(-k * 4)
    out = np.zeros(len(n))
    # moving band-pass via short blocks
    blk = 1024
    for i in range(0, len(n), blk):
        c = 300 + 3500 * np.sin(np.pi * (i / len(n))) ** 1.5
        seg = n[max(0, i - 2048): i + blk]
        y = bp(seg, c * 0.6, min(c * 1.6, SR / 2 - 100))
        out[i: i + blk] = y[-len(n[i:i + blk]):]
    x = out * env
    pan = np.stack([x * (1 - 0.6 * k), x * (0.4 + 0.6 * k)], 1)
    return reverb(pan, 0.8, 0.18)


def riser(d=3.0):
    t = t_(d)
    k = t / d
    nz = noise(d)
    out = np.zeros(len(nz))
    blk = 2048
    for i in range(0, len(nz), blk):
        c = 400 * (14 ** (i / len(nz)))
        seg = nz[max(0, i - 4096): i + blk]
        out[i: i + blk] = bp(seg, c * 0.5, min(c * 2, SR / 2 - 100))[-len(nz[i:i + blk]):]
    tone = sum(np.sign(np.sin(2 * np.pi * np.cumsum(f0 * (2 ** (2 * k))) / SR)) * a for f0, a in [(110, 0.18), (164.8, 0.12), (220, 0.1)])
    tone = lp(tone, 2500)
    x = (out * 0.9 + tone * 0.35) * (k ** 2.2)
    trem = 1 + 0.25 * np.sin(2 * np.pi * np.cumsum(4 + 18 * k) / SR)
    x = stereo(x * trem, delay_ms=9)
    return reverb(x, 1.2, 0.2)[: len(x)]


def reverse_swell(d=1.6):
    t = t_(d)
    x = hp(noise(d), 3000) * (t / d) ** 3
    shimmer = sum(np.sin(2 * np.pi * f * t) * (t / d) ** 4 * 0.12 for f in [2637, 3520, 4186])
    return stereo(x + shimmer, delay_ms=7)


def ice_crack():
    d = 0.9
    x = np.zeros(int(d * SR))
    pos = 0.0
    for _ in range(26):
        pos += rng.exponential(0.018)
        if pos > 0.5:
            break
        i = int(pos * SR)
        L = int(SR * rng.uniform(0.002, 0.008))
        burst = hp(noise(L / SR), rng.uniform(1500, 4000)) * np.exp(-np.arange(L) / (L / 3))
        x[i: i + L] += burst * rng.uniform(0.4, 1.0)
    thunk = exp_sweep(0.3, 220, 80) * env_exp(0.3, 0.05, 0.0005)
    creak = bp(noise(d), 500, 1400) * env_exp(d, 0.15, 0.02) * 0.25
    y = mixdown(x, pad(thunk, d) * 0.7, creak)
    return fade_out(reverb(y, 1.6, 0.28, bright=8000), 0.5)


def sizzle(d=1.0):
    t = t_(d)
    n = hp(noise(d), 4000) * 0.5
    crackle = np.zeros(len(n))
    for _ in range(90):
        i = rng.integers(0, len(n) - 200)
        crackle[i: i + 60] += rng.uniform(-1, 1) * np.exp(-np.arange(60) / 12)
    env = np.minimum(1, t / 0.05) * np.exp(-t / 0.45)
    return stereo((n + hp(crackle, 2000)) * env, delay_ms=5)


def sparkle(notes=(1568, 1976, 2349, 2637, 3136, 3951), gap=0.06, tail=2.0):
    d = gap * len(notes) + 1.2
    out = np.zeros(int(d * SR))
    for j, f in enumerate(notes):
        i = int(j * gap * SR)
        L = int(1.0 * SR)
        tt = np.arange(L) / SR
        # FM bell
        bell = np.sin(2 * np.pi * f * tt + 1.8 * np.exp(-tt * 6) * np.sin(2 * np.pi * f * 3.5 * tt)) * np.exp(-tt * 4)
        out[i: i + L] += bell[: len(out) - i] * (0.7 + 0.3 * rng.random())
    return fade_out(reverb(stereo(out, delay_ms=11), tail, 0.4, bright=9000), 0.8)


def pop(pitch=1.0):
    d = 0.18
    x = sweep_sine(d, 380 * pitch, 980 * pitch, 0.5) * env_exp(d, 0.05, 0.001)
    return reverb(x, 0.5, 0.15)


def tick():
    d = 0.05
    x = hp(noise(d), 2500) * env_exp(d, 0.006, 0.0003) + np.sin(2 * np.pi * 1800 * t_(d)) * env_exp(d, 0.01, 0.0003) * 0.5
    return reverb(x, 0.3, 0.1)


def drone(d=6.5):
    t = t_(d)
    wind = lp(noise(d), 500) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.23 * t + 1)) * 0.6
    hiss = bp(noise(d), 1500, 4000) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.17 * t)) * 0.08
    padt = sum(np.sin(2 * np.pi * f * t + 0.3 * np.sin(2 * np.pi * 0.1 * t)) * a for f, a in [(55, 0.5), (82.4, 0.25), (110, 0.15), (164.8, 0.06)])
    env = np.minimum(1, t / 1.5) * np.minimum(1, (d - t) / 0.4)
    x = stereo((wind + hiss + padt * 0.6) * env, delay_ms=14)
    return x


def thump():
    d = 0.6
    x = exp_sweep(d, 70, 38) * env_exp(d, 0.14, 0.002)
    x2 = np.concatenate([np.zeros(int(0.22 * SR)), x[: -int(0.22 * SR)] * 0.6])
    return reverb(np.tanh((x + x2) * 2), 1.0, 0.15, bright=1500)


def freeze_shimmer(d=1.4):
    t = t_(d)
    x = sum(np.sin(2 * np.pi * f * t) * np.exp(-((t - 0.25 - j * 0.07) ** 2) / 0.02) for j, f in enumerate([2093, 2637, 3136, 4186, 5274]))
    x += hp(noise(d), 6000) * np.exp(-t / 0.3) * 0.2
    return reverb(stereo(x * 0.3, delay_ms=13), 2.0, 0.45, bright=10000)


def snow_burst():
    # the day finale: a soft boom, a whoosh and a shower of bells
    b = boom()[: int(1.8 * SR)] * 0.6
    s = sparkle((2093, 2637, 3136, 3520, 4186, 5274, 4186, 3520, 3136), gap=0.05, tail=2.5)
    w = whoosh(0.9)
    return mixdown(b, pad(s, 0.0) * 0.8, w * 0.5)


def heat_rise(d=2.4):
    t = t_(d)
    k = t / d
    tone = np.sin(2 * np.pi * np.cumsum(220 * (2 ** (k * 1.5))) / SR) + 0.5 * np.sin(2 * np.pi * np.cumsum(222.5 * (2 ** (k * 1.5))) / SR)
    x = (lp(tone, 1800) * 0.4 + hp(noise(d), 3000) * 0.25 * k) * k ** 1.5
    return stereo(x, delay_ms=8)


if __name__ == '__main__':
    save('drip', drip(1.0))
    save('drip-echo', drip(0.85, tail=3.5, mix=0.55))
    save('drip-high', drip(1.3))
    save('boom', boom())
    save('hit', hit(1.0))
    save('hit-low', hit(0.75))
    save('whoosh', whoosh(0.7))
    save('whoosh-long', whoosh(1.2))
    save('riser', riser(3.0))
    save('reverse', reverse_swell(1.6))
    save('crack', ice_crack())
    save('sizzle', sizzle())
    save('sparkle', sparkle())
    save('pop', pop(1.0))
    save('pop-high', pop(1.35))
    save('tick', tick())
    save('drone', drone())
    save('thump', thump())
    save('freeze', freeze_shimmer())
    save('snow-burst', snow_burst())
    save('heat-rise', heat_rise())
