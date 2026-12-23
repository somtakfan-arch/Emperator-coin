# Звуки ПК-версии. Записи: opengameart.org, все CC0 (список авторов в pc/LICENSES.md), музыка из бара и треск огня считаются здесь же.
# python build_sound.py <папка с исходниками> <куда>
import sys, os, glob, math, numpy as np, soundfile as sf
from scipy import signal
SRC, OUT = sys.argv[1], sys.argv[2]; SR = 44100; rng = np.random.default_rng(5); os.makedirs(OUT, exist_ok=True)
def load(p, mono=True):
    f = glob.glob(f'{SRC}/{p}'); assert f, p; d, r = sf.read(sorted(f)[0], always_2d=True); d = d.mean(1, keepdims=True) if mono else d[:, :2]
    if r != SR: g = math.gcd(r, SR); d = signal.resample_poly(d, SR // g, r // g, axis=0)
    return d
def trim(d, th=0.02, pre=0.004): a = np.abs(d).max(1); i = np.argmax(a > a.max() * th); j = len(a) - np.argmax(a[::-1] > a.max() * th * 0.4); return d[max(0, i - int(pre * SR)):j]
def fade(d, a=0.002, b=0.05): n, m = int(a * SR), min(len(d), int(b * SR)); d = d.copy(); d[:n] *= np.linspace(0, 1, n)[:, None]; d[-m:] *= np.linspace(1, 0, m)[:, None] ** 1.5; return d
def save(n, d, peak=0.9): d = d / max(1e-6, np.abs(d).max()) * peak; sf.write(f'{OUT}/{n}.ogg', d.astype(np.float32), SR, format='OGG', subtype='VORBIS'); tot.append((n, len(d) / SR))
tot = []
def one(n, p, sec=None, peak=0.9, hp=None): d = trim(load(p)); d = d[:int(sec * SR)] if sec else d; d = signal.sosfilt(signal.butter(2, hp, 'hp', fs=SR, output='sos'), d, axis=0) if hp else d; save(n, fade(d), peak)
def shots(p, k=0, sec=1.6):
    d = load(p); e = signal.sosfiltfilt(signal.butter(2, 30, fs=SR, output='sos'), np.abs(d[:, 0])); pk, _ = signal.find_peaks(e, height=e.max() * 0.45, distance=int(SR * 0.7)); i = max(0, pk[min(k, len(pk) - 1)] - int(0.02 * SR)); a = np.abs(d[i - 1500 if i > 1500 else 0:i + 4000, 0]); i = max(0, i - 1500) + int(np.argmax(a > a.max() * 0.2)); return d[max(0, i - 60):i + int(sec * SR)]
def looped(d, x=0.6): n = int(x * SR); a, b = d[:n], d[-n:]; w = np.linspace(0, 1, n)[:, None]; q = d[:-n].copy(); q[:n] = a * np.sqrt(w) + b * np.sqrt(1 - w); return q

F = 'fantozzis-footsteps-grasssand-stone/x/Fantozzi-footsteps/flac/Fantozzi-'
for i, k in enumerate(('StoneL1', 'StoneR1', 'StoneL2', 'StoneR2', 'StoneL3', 'StoneR3')): one(f'step{i}', F + k + '.flac', peak=0.7)
for i, k in enumerate(('SandL1', 'SandR1', 'SandL2', 'SandR2')): one(f'grass{i}', F + k + '.flac', peak=0.6)
for i in range(3): one(f'wet{i}', f'100-cc0-sfx-2/x/**/sfx100v2_footstep_wet_0{i + 1}.ogg' if False else f'100-cc0-sfx-2/x/*footstep_wet_0{i + 1}.ogg', peak=0.7)
for i, k in enumerate((1, 3, 4)): one(f'wood{i}', f'100-cc0-sfx-2/x/*footstep_wood_0{k}.ogg', peak=0.6)
save('pistol', fade(shots('gunshot-sounds/x/sounds/cz.wav', 1), b=0.7)); save('rifle', fade(shots('gunshot-sounds/x/sounds/sks.wav', 1, 1.8), b=0.8)); save('sniper', fade(shots('gunshot-sounds/x/sounds/mosin.wav', 0, 2.2), b=1.0)); one('shotgun', 'gunshot-sounds/x/sounds/shotty.wav')
one('reload', 'handgun-reload-sound-effect/reload.wav', peak=0.6); one('reload2', 'gun-reload-sounds/assaultriflereload1_0.wav', peak=0.6); one('cock', 'gun-reload-sounds/shotguncock_0.wav', peak=0.6)
for i, k in enumerate(('09', '17', '23', '32')): one(f'punch{i}', f'37-hitspunches/x/hits/hit{k}.mp3.flac', 0.7, 0.8)
one('glass', 'glass-break/glass_breaking.wav', peak=0.8); one('carOpen', 'cardoorsfx/door_opening.wav', peak=0.6); one('carShut', 'cardoorsfx/door_closing.wav', peak=0.8); one('start', 'car-engine-start-01/generic_car_startengine.wav', peak=0.7)
one('doorIn', 'door-open-door-close/x/door/door-01.flac', peak=0.6); one('doorOut', 'door-open-door-close/x/door/door-08.flac', peak=0.6); one('cash', 'purchasing-sound-effect/snd_purchase_0.wav', peak=0.6); one('coin', 'coin-drop/coin_drop.wav', 0.9, 0.5)
one('ui', '100-cc0-sfx-2/x/*switch_01.ogg', peak=0.35); one('lock', '100-cc0-sfx-2/x/*lock_open_01.ogg', peak=0.6); one('item', '100-cc0-sfx-2/x/*items_01.ogg', peak=0.5); one('zip', '100-cc0-sfx/x/paper_02.ogg', peak=0.5); one('crash', '100-cc0-sfx-2/x/*metal_hit_01.ogg', peak=0.9); one('thunder', '100-cc0-sfx-2/x/*thunder_01.ogg', peak=0.8)
save('city', looped(load('high-traffic-road-sounds/*.ogg', False)[:int(48 * SR)], 2.0), 0.6); save('road', looped(load('100-cc0-sfx-2/x/*loop_highway.ogg', False), 1.0), 0.6); save('crowd', looped(load('crowd-shoutingspeaking-ambience/*.ogg', False), 1.5), 0.6); save('rain', looped(load('rain-loopable/x/**/1.ogg' if glob.glob(f'{SRC}/rain-loopable/x/*/1.ogg') else 'rain-loopable/x/1.ogg', False), 1.0), 0.6); save('crickets', looped(load('crickets-ambient-noise-loopable/*.mp3', False), 0.8), 0.5)
# мотор: шесть записанных оборотов, у каждой узнаём высоту, игра плавно переходит между ними
for i in range(6):
    d = load(f'racing-car-engine-sound-loops/loop_{i}{"" if i == 0 else "_0"}.wav'); x = d[:, 0] - d[:, 0].mean(); n = 1 << 16; S = np.abs(np.fft.rfft(np.pad(x[:n], (0, max(0, n - len(x)))) * 1.0)); f = np.fft.rfftfreq(n, 1 / SR); ac = np.fft.irfft(S ** 2); lo, hi = int(SR / 320), int(SR / 35); lag = lo + int(np.argmax(ac[lo:hi])); print('мотор', i, 'основной тон', round(SR / lag, 1), 'Гц, яркость', int((S * f).sum() / S.sum())); save(f'eng{i}', d, 0.7)

# огонь в бочке: низкий гул и щелчки
n = int(6 * SR); hum = signal.sosfilt(signal.butter(2, [60, 420], 'bp', fs=SR, output='sos'), rng.normal(size=n)) * (0.6 + 0.4 * signal.sosfiltfilt(signal.butter(1, 5, fs=SR, output='sos'), rng.normal(size=n)) * 60); pops = np.zeros(n)
for _ in range(90): i = rng.integers(0, n - 2000); k = rng.integers(60, 900); pops[i:i + k] += rng.normal(size=k) * np.exp(-np.arange(k) / (k * 0.22)) * rng.uniform(0.1, 1.0) ** 2
save('fire', looped((hum / np.abs(hum).max() * 0.45 + signal.sosfilt(signal.butter(2, 900, 'hp', fs=SR, output='sos'), pops) * 0.8)[:, None], 0.5), 0.6)
# музыка из бара: прямая бочка, бас, хэты, аккорды. 8 тактов, 122 удара
bpm = 122; beat = 60 / bpm; N = int(32 * beat * SR); t = np.arange(N) / SR; m = np.zeros((N, 2)); note = lambda k: 440 * 2 ** ((k - 69) / 12)
def add(at, s, p=0.0, v=1.0): i = int(at * SR); s = s[:max(0, N - i)]; m[i:i + len(s), 0] += s * v * (1 - max(0, p)); m[i:i + len(s), 1] += s * v * (1 + min(0, p))
tt = lambda s: np.arange(int(s * SR)) / SR; saw = lambda f, x: 2 * ((f * x) % 1) - 1; lp = lambda x, f: signal.sosfilt(signal.butter(2, f, fs=SR, output='sos'), x)
x = tt(0.34); kick = np.sin(2 * np.pi * (48 * x + 34 * (1 - np.exp(-x * 32)) / 8)) * np.exp(-x * 8); x = tt(0.05); hat = signal.sosfilt(signal.butter(2, 7000, 'hp', fs=SR, output='sos'), rng.normal(size=len(x))) * np.exp(-x * 90); x = tt(0.18); clap = signal.sosfilt(signal.butter(2, [900, 3200], 'bp', fs=SR, output='sos'), rng.normal(size=len(x))) * np.exp(-x * 24)
roots = [45, 45, 41, 43, 45, 45, 48, 43]; tri = {45: (57, 60, 64), 41: (57, 60, 65), 43: (55, 59, 62), 48: (55, 60, 64)}
for b in range(32):
    add(b * beat, kick, 0, 0.9); add((b + 0.5) * beat, hat, 0.3, 0.35); add((b + 0.25) * beat, hat, -0.3, 0.14); add((b + 0.75) * beat, hat, -0.2, 0.18)
    if b % 2: add(b * beat, clap, 0, 0.55)
    r = roots[b // 4]
    for q, k in ((0.5, 0), (0.75, 0), (1.0 - 1e-6, 12) if b % 4 == 3 else (0.5, 0)): x = tt(beat * 0.24); add((b + q) * beat, lp(saw(note(r - 12 + k), x), 420) * np.exp(-x * 5), 0, 0.42)
    if b % 4 in (0, 3) or b % 8 == 5:
        x = tt(beat * 0.9); c = sum(saw(note(k) * d, x) for k in tri[r] for d in (0.996, 1.004)); add((b + (0.5 if b % 4 == 3 else 0)) * beat, lp(c, 1700) * np.exp(-x * 5.5), 0.25 if b % 2 else -0.25, 0.09)
save('bar', np.tanh(m * 1.1), 0.7)
print('итого', len(tot), 'звуков,', round(sum(os.path.getsize(f) for f in glob.glob(OUT + '/*.ogg')) / 1e6, 1), 'МБ')
