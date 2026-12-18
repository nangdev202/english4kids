"""Records the Khmer meaning of every course word with VoxCPM2, running locally on the GPU.

Writes public/audio/kmv-<hash>.mp3 and src/data/khmer-words-audio.json ({Khmer text: file}),
so say(word.km) plays the clip. Runs in the VoxCPM venv (C:\\Users\\KDMV\\voxcpm\\.venv):
    $env:KM_WORDS_OUT="$env:TEMP\\km-words.json"; npx vitest run scripts/dump-khmer-words.test.ts
    C:\\Users\\KDMV\\voxcpm\\.venv\\Scripts\\python scripts/make_khmer_words_voxcpm.py $env:TEMP\\km-words.json --ref C:\\Users\\KDMV\\voxcpm\\voice.wav
The Khmer alphabet (km:/kmw: keys, used by KhmerLetters and Trace) the same way, in the same voice:
    $env:KM_OUT="$env:TEMP\\km-letters.json"; npx vitest run scripts/dump-khmer.test.ts
    ...python scripts/make_khmer_words_voxcpm.py $env:TEMP\\km-letters.json --ref ...
These entries override the older Microsoft-voice clips of src/data/khmer-audio.json (see src/lib/sound.ts).
Re-running skips words already recorded with the same voice, so an interrupted run carries on.
"""
import argparse, hashlib, json, pathlib, time

import numpy as np
import soundfile as sf
import soxr

ROOT = pathlib.Path(__file__).resolve().parent.parent
AUDIO = ROOT / 'public' / 'audio'
MANIFEST = ROOT / 'src' / 'data' / 'khmer-words-audio.json'
OUT_RATE = 24000

p = argparse.ArgumentParser()
p.add_argument('words')
p.add_argument('--ref', required=True, help='reference voice wav, so every word has the same voice')
p.add_argument('--limit', type=int, help='only the first N words (for a trial run)')
p.add_argument('--cfg', type=float, default=2.0)
p.add_argument('--steps', type=int, default=10)
a = p.parse_args()

texts = json.loads(pathlib.Path(a.words).read_text(encoding='utf-8'))
# a list of words is keyed by the word itself; a {key: spoken} object (dump-khmer.test.ts) keeps its keys
items = list((texts if isinstance(texts, dict) else {w: w for w in texts}).items())[: a.limit]
voice = hashlib.sha1(pathlib.Path(a.ref).read_bytes()).hexdigest()[:8]
manifest = json.loads(MANIFEST.read_text(encoding='utf-8')) if MANIFEST.exists() else {}


def save():
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=0, sort_keys=True), encoding='utf-8')


def tidy(wav, rate):
    """Trim silence at both ends, leave a short pad, even out the loudness."""
    loud = np.flatnonzero(np.abs(wav) > 0.02)
    if loud.size:
        pad = int(0.08 * rate)
        wav = wav[max(0, loud[0] - pad): loud[-1] + pad]
    peak = np.abs(wav).max()
    return wav * (0.9 / peak) if peak > 0 else wav


from voxcpm import VoxCPM  # slow import: after argument checks

model = VoxCPM.from_pretrained('openbmb/VoxCPM2', load_denoiser=False)
rate = model.tts_model.sample_rate
AUDIO.mkdir(parents=True, exist_ok=True)
started, done = time.time(), 0

def spoken(word):
    """A full stop helps the model end cleanly, unless the text already ends a sentence."""
    return word if word[-1:] in '?!។' else word + '។'


for i, (key, word) in enumerate(items, 1):
    name = 'kmv-' + hashlib.sha1(key.encode()).hexdigest()[:12] + '.mp3'
    entry = f'{name}?v={hashlib.sha1(f"{voice}|{a.cfg}|{a.steps}|{word}".encode()).hexdigest()[:8]}'
    if manifest.get(key) == entry and (AUDIO / name).exists():
        continue
    wav = model.generate(text=spoken(word), reference_wav_path=a.ref, cfg_value=a.cfg, inference_timesteps=a.steps)
    wav = tidy(np.asarray(wav, dtype=np.float32), rate)
    if len(wav) / rate > 2.5 + 0.6 * len(word.split()):  # a word should be short: long output is babble
        print(f'  ! {word}: {len(wav) / rate:.1f}s, retrying once')
        wav = tidy(np.asarray(model.generate(text=spoken(word), reference_wav_path=a.ref,
                                             cfg_value=a.cfg, inference_timesteps=a.steps), dtype=np.float32), rate)
    sf.write(AUDIO / name, soxr.resample(wav, rate, OUT_RATE), OUT_RATE, format='MP3')
    manifest[key] = entry
    save()  # so that a run that stops part way carries on from here
    done += 1
    per = (time.time() - started) / done
    # KhmerLetters plays the alphabet one letter every 1.1 s
    late = '  <- longer than 1.1s' if key.startswith('km:') and len(wav) / rate > 1.1 else ''
    print(f'[{i}/{len(items)}] {key}  {len(wav) / rate:.1f}s  (~{per * (len(items) - i) / 60:.0f} min left){late}', flush=True)

print('recorded', done, 'new words;', len(manifest), 'in', MANIFEST.name)
