# Звуки аварий, падений и криков. Исходники: opengameart.org, CC0 (авторы в pc/LICENSES.md). Визг шин, гудки и низ удара считаются здесь же.
# python build_crash.py <папка с распакованными наборами> <куда>
import sys, os, glob, math, numpy as np, soundfile as sf
from scipy import signal
SRC, OUT = sys.argv[1], sys.argv[2]; SR = 44100; rng = np.random.default_rng(11); tot = []
def load(p):
    f = sorted(glob.glob(f'{SRC}/{glob.escape(p) if "#" in p else p}', recursive=True)); assert f, p; d, r = sf.read(f[0], always_2d=True); d = d.mean(1)
    if r != SR: g = math.gcd(r, SR); d = signal.resample_poly(d, SR // g, r // g)
    return d / max(1e-6, np.abs(d).max())
trim = lambda d, th=0.03: (lambda a: d[max(0, int(np.argmax(a > th)) - 60):len(a) - int(np.argmax(a[::-1] > th * 0.4))])(np.abs(d))
flt = lambda d, f, k='low', n=2: signal.sosfilt(signal.butter(n, f, k, fs=SR, output='sos'), d)
def fade(d, a=0.001, b=0.06): d = d.copy(); n, m = max(1, int(a * SR)), min(len(d), int(b * SR)); d[:n] *= np.linspace(0, 1, n); d[-m:] *= np.linspace(1, 0, m) ** 1.6; return d
def save(n, d, peak=0.9, b=0.06): d = fade(d - d.mean(), b=b); d = d / np.abs(d).max() * peak; sf.write(f'{OUT}/{n}.ogg', d.astype(np.float32), SR, format='OGG', subtype='VORBIS'); tot.append((n, round(len(d) / SR, 2)))
def mix(sec, *L):
    m = np.zeros(int(sec * SR))
    for at, s, v in L: i = int(at * SR); s = s[:max(0, len(m) - i)]; m[i:i + len(s)] += s * v
    return m
rate = lambda d, k: signal.resample(d, int(len(d) / k))
def thump(f0, f1, sec, k=9): t = np.arange(int(sec * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t * 26); return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * k)
def burst(sec, f, k): n = int(sec * SR); return flt(rng.normal(size=n), f, 'low') * np.exp(-np.arange(n) / SR * k)
sat = lambda d, g: np.tanh(d / max(1e-6, np.abs(d).max()) * g)
def room(d, sec=0.5, v=0.22, f=3800): n = int(sec * SR); ir = flt(rng.normal(size=n), f) * np.exp(-np.arange(n) / SR * (7 / sec)); w = signal.fftconvolve(d, ir); return np.concatenate([d, np.zeros(n - 1)]) + w / np.abs(w).max() * np.abs(d).max() * v
B = 'x_bf/**/bfh1_'

# большой удар: низ, смятое железо, стекло, осыпь
for i, (br, h1, h2, fa, g1, g2, k) in enumerate((('breaking_01', 'metal_hit_02', 'metal_hit_04', 'metal_falling_01', 'glass_breaking_01', 'glass_falling_02', 1.0), ('breaking_03', 'metal_hit_03', 'metal_hit_06', 'metal_falling_02', 'glass_breaking_04', 'glass_falling_04', 0.86))):
    m = mix(2.0, (0, thump(125, 40, 0.5), 1.0), (0, burst(0.35, 900, 15), 0.9), (0, rate(load(B + h1 + '.ogg'), 0.55 * k), 0.75), (0.012, rate(load(B + br + '.ogg'), 0.62 * k), 0.7), (0.05, rate(load(B + h2 + '.ogg'), 0.6 * k), 0.6), (0.11, rate(load(B + 'metal_hit_05.ogg'), 0.7 * k), 0.4), (0.045, load(B + g1 + '.ogg'), 0.42), (0.35, load(B + g2 + '.ogg'), 0.3), (0.3, rate(load(B + fa + '.ogg'), 0.8), 0.32), (0.62, load(B + 'glass_falling_03.ogg'), 0.2)); save(f'crash{i + 1}', room(sat(m, 2.2)), 0.95, 0.4)
# удар послабее: пластик и жесть
for i, (a, b, k) in enumerate((('hit_02', 'metal_hit_03', 0.7), ('hit_01', 'metal_hit_06', 0.62), ('hit_06', 'misc_01', 0.75))): m = mix(0.8, (0, thump(110, 52, 0.25, 16), 0.8), (0, rate(load(B + a + '.ogg'), k), 0.9), (0.008, flt(rate(load(B + b + '.ogg'), k), 2600), 0.5), (0, burst(0.12, 1500, 40), 0.4)); save(f'bump{i}', room(sat(m, 1.6), 0.25, 0.14), 0.85, 0.2)
# тело: глухой удар и шорох одежды
for i, (a, k) in enumerate((('hit_03', 0.6), ('hit_08', 0.52), ('hit_12', 0.58))): m = mix(0.6, (0, thump(95, 48, 0.2, 20), 1.0), (0, flt(rate(load(B + a + '.ogg'), k), 900), 0.9), (0.03, flt(burst(0.3, 5000, 13), 900, 'high'), 0.16)); save(f'thud{i}', sat(m, 1.5), 0.85, 0.2)
# взрыв: щелчок, низ, два записанных раската
m = mix(5.4, (0, burst(0.05, 9000, 60), 0.7), (0, thump(120, 26, 1.6, 2.6), 1.1), (0, rate(load('ex1.mp3'), 0.85), 0.9), (0.02, rate(trim(load('ex2.wav')), 0.9), 0.8), (0, burst(2.4, 420, 1.7), 0.7), (0.5, load(B + 'metal_falling_01.ogg'), 0.13), (0.9, load(B + 'glass_falling_01.ogg'), 0.1), (1.2, load(B + 'metal_falling_03.ogg'), 0.1)); save('boom', sat(m, 2.6), 0.98, 1.4)
# столб и забор
save('clank0', room(mix(1.5, (0, thump(140, 70, 0.2, 20), 0.5), (0, rate(load('m_bong1.wav'), 0.8), 0.8), (0, load(B + 'metal_hit_03.ogg'), 0.6), (0.25, load(B + 'metal_falling_02.ogg'), 0.35)), 0.4), 0.85, 0.4); save('clank1', room(mix(1.2, (0, rate(load('m_bing1.wav'), 0.62), 0.7), (0, load(B + 'metal_hit_06.ogg'), 0.7), (0.16, load(B + 'metal_falling_04.ogg'), 0.4)), 0.3), 0.8, 0.3)
save('wood3', room(mix(0.9, (0, load(B + 'wood_breaking_03.ogg'), 0.9), (0.03, load(B + 'wood_breaking_01.ogg'), 0.7), (0.2, load(B + 'wood_falling_01.ogg'), 0.5)), 0.2, 0.12), 0.85, 0.2); save('splash', mix(1.6, (0, load('x_ws/**/*-01.flac'), 0.9), (0.06, rate(load('x_ws/**/*-04.flac'), 0.75), 0.8), (0, burst(0.5, 700, 8), 0.4)), 0.9, 0.4)

# визг шин: скрип на 700–1100 Гц, который срывается и дрожит, плюс шорох резины. По кругу
def skid(sec=3.4):
    n = int(sec * SR); w = lambda f: (lambda q: q / np.abs(q).max())(signal.sosfiltfilt(signal.butter(2, f, fs=SR, output='sos'), rng.normal(size=n))); m = np.zeros(n)
    for f0, v, j in ((760, 0.9, 0.05), (1015, 0.75, 0.06), (1320, 0.35, 0.05), (590, 0.3, 0.07)): f = f0 * (1 + j * w(3.5) + 0.02 * w(28)); ph = 2 * np.pi * np.cumsum(f) / SR; s = np.sin(ph + 1.5 * np.sin(ph)) + 0.3 * np.sin(2 * ph); m += s * v * np.clip(0.62 + 0.5 * w(5) + 0.35 * w(40), 0, None)
    h = flt(rng.normal(size=n), [900, 5200], 'band'); h /= np.abs(h).max(); r = flt(rng.normal(size=n), 340); r /= np.abs(r).max(); return flt(m / np.abs(m).max() * 0.5 + h * 0.5 * (0.7 + 0.3 * w(20)) + r * 0.35, 6000)
def looped(d, x=0.5): n = int(x * SR); w = np.linspace(0, 1, n); q = d[:-n].copy(); q[:n] = d[:n] * np.sqrt(w) + d[-n:] * np.sqrt(1 - w); return q
def raw(n, d, peak): d = d / np.abs(d).max() * peak; sf.write(f'{OUT}/{n}.ogg', d.astype(np.float32), SR, format='OGG', subtype='VORBIS'); tot.append((n, round(len(d) / SR, 2)))
raw('skid', looped(skid()), 0.7)
# скрежет: напильник по железу, самые ровные записи набора друг за другом
P = []
for f in sorted(glob.glob(f'{SRC}/x_ps/**/*.wav', recursive=True)):
    d, r = sf.read(f, always_2d=True); d = d.mean(1); d = signal.resample_poly(d, SR, r) if r != SR else d; d = d / max(1e-6, np.abs(d).max()); k = SR // 10; e = np.array([np.sqrt((d[i:i + k] ** 2).mean()) for i in range(0, len(d) - k, k)]); S = np.abs(np.fft.rfft(d)) + 1e-9; flat = np.exp(np.log(S).mean()) / S.mean(); P.append((np.median(e) / (e.max() + 1e-9) * flat, f, d))
P.sort(key=lambda q: -q[0]); m = np.zeros(0)
for _, f, d in P[:4]: d = trim(d, 0.08); d = d / (np.sqrt((d ** 2).mean()) + 1e-6); n = int(0.15 * SR); m = d if not len(m) else np.concatenate([m[:-n], m[-n:] * np.linspace(1, 0, n) + d[:n] * np.linspace(0, 1, n), d[n:]])
m = m[:int(4 * SR)]; raw('scrape', looped(np.tanh((flt(m, 180, 'high') + 0.5 * flt(rng.normal(size=len(m)), [1800, 6800], 'band')) * 0.5), 0.5), 0.7)

# гудки: две ноты, корпус машины
def horn(f1, f2, sec, k): t = np.arange(int(sec * SR)) / SR; s = sum(signal.sawtooth(2 * np.pi * f * (1 + 0.0015 * np.sin(2 * np.pi * 5 * t)) * t + p, 0.42) * v for f, v, p in ((f1, 1, 0), (f2, 0.85, 1), (f1 * 1.003, 0.4, 2))); s = np.tanh(s * 1.4); s = flt(flt(s, 330, 'high'), k); e = np.minimum(1, t / 0.012) * np.minimum(1, np.maximum(0, sec - t) / 0.05); return s * e
save('horn0', room(np.concatenate([horn(415, 520, 0.16, 3600), np.zeros(int(0.07 * SR)), horn(415, 520, 0.42, 3600)]), 0.35, 0.16), 0.8, 0.2); save('horn1', room(horn(370, 466, 1.35, 2900), 0.35, 0.16), 0.8, 0.25)

# голоса
def cut(d, th=0.06, gap=0.22, least=0.25):
    e = np.sqrt(signal.sosfiltfilt(signal.butter(2, 18, fs=SR, output='sos'), d ** 2).clip(0)); on = e > e.max() * th; L = []; i = 0
    while i < len(on):
        if not on[i]: i += 1; continue
        j = i; q = 0
        while j < len(on) and q < gap * SR: q = 0 if on[j] else q + 1; j += 1
        if (j - q - i) / SR > least: L.append(d[max(0, i - 500):j - q + 2000])
        i = j
    return L
F = cut(load('fs2.ogg')) + [trim(load('fs1.ogg'))]; F.sort(key=len); print('крики', [round(len(x) / SR, 2) for x in F])
for i, d in enumerate((F[-1], F[len(F) // 2], F[0], trim(load('fs1.ogg')))): save(f'scream{i}', room(d[:int(1.7 * SR)], 0.4, 0.12), 0.8, 0.18)
for i, f in enumerate(('yell5', '1yell3', '3yell9')): save(f'yell{i}', room(trim(load(f'x_yl/**/{f}.wav'))[:int(1.5 * SR)], 0.35, 0.12), 0.8, 0.15)
for i, f in enumerate(('02', '05', '10', '15')): save(f'ouch{i}', trim(load(f'x_sl/**/slightscream-{f}.flac')), 0.75, 0.08)
R = sorted(glob.glob(f'{SRC}/x_ru/**/*.mp3', recursive=True)); name = lambda f: os.path.basename(f)
for i, k in enumerate(('0001', '0006', '0009', '0010', '0007', '0004')): f = [x for x in R if f'_{k}_' in name(x) and '(' not in name(x)] or [x for x in R if f'_{k}_' in name(x)]; d, r = sf.read(f[0], always_2d=True); d = d.mean(1); g = math.gcd(r, SR); d = signal.resample_poly(d, SR // g, r // g) if r != SR else d; save(f'mat{i}', room(trim(d / np.abs(d).max()), 0.3, 0.1), 0.8, 0.1)
print('итого', len(tot), tot, round(sum(os.path.getsize(f'{OUT}/{n}.ogg') for n, _ in tot) / 1e3), 'КБ')
