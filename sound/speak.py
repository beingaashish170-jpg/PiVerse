"""Records what PiVerse's characters say: client/src/features/sound/lines.json in, client/public/audio/voice/<who>/<line>.mp3 out.
It runs on this computer, with two free models; the app itself only plays the files.
  the guides and the driver: Kokoro 82M (Apache 2.0), kokoro-v1.0.onnx and voices-v1.0.bin from github.com/thewh1teagle/kokoro-onnx
  the student in the story:  Piper (GPL tool) with ne_NP-chitwan-medium (CC0) from huggingface.co/rhasspy/piper-voices
Needs ffmpeg on the path and: pip install kokoro-onnx piper-tts soundfile. Only missing lines are made; delete a file, or name it, to make it again:
    python sound/speak.py <folder with the models> [line ...]
"""
import json, os, re, subprocess, sys
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); APP = os.path.join(HERE, '..', 'client'); OUT = os.path.join(APP, 'public', 'audio', 'voice')
MODELS, AGAIN = sys.argv[1], set(sys.argv[2:]); LINES = json.load(open(os.path.join(APP, 'src', 'features', 'sound', 'lines.json'), encoding='utf8'))
# each voice is a blend: a Hindi speaker's colour, which is nearest to Nepal, and a clear English one
WHO = {'didi': ({'hf_alpha': .5, 'af_heart': .5}, 1.0), 'daju': ({'hm_omega': .5, 'am_michael': .5}, 1.0)}

def write(who, line, x, sr):
    """Trims the silence, evens the loudness, and saves."""
    loud = np.flatnonzero(np.abs(x) > .012); x = x[max(0, loud[0] - int(.03 * sr)):loud[-1] + int(.12 * sr)]
    x = x / (np.sqrt(np.mean(x[np.abs(x) > .02] ** 2)) + 1e-9) * .13; x = np.tanh(x * 1.1) / 1.1; os.makedirs(os.path.join(OUT, who), exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-b:a', '64k', os.path.join(OUT, who, line + '.mp3')], input=x.astype('<f4').tobytes(), check=True)
    print(who, line, round(len(x) / sr, 2), flush=True)
todo = lambda who, line: line in AGAIN or not os.path.exists(os.path.join(OUT, who, line + '.mp3'))

def guides():
    from kokoro_onnx import Kokoro
    k = Kokoro(os.path.join(MODELS, 'kokoro-v1.0.onnx'), os.path.join(MODELS, 'voices-v1.0.bin'))
    def sounds(text): # Nepali words stand in their own letters and are read as such
        return ' '.join(k.tokenizer.phonemize(p.strip(), 'hi' if re.search('[\u0900-\u097f]', p) else 'en-us') for p in re.split('([\u0900-\u097f][\u0900-\u097f ]*[!,.?]*)', text) if p.strip())
    for who, (mix, speed) in WHO.items():
        voice = sum(k.get_voice_style(v) * w for v, w in mix.items())
        for line, text in LINES.items():
            if line.startswith('story-') or (line.startswith('ride-') and who != 'daju') or not todo(who, line): continue
            x, sr = k.create(sounds(text if isinstance(text, str) else text[1]), voice=voice, speed=speed, is_phonemes=True); write(who, line, x, sr)
def student():
    from piper_tts import PiperVoice, SynthesisConfig
    v = PiperVoice.load(os.path.join(MODELS, 'ne_NP-chitwan-medium.onnx'))
    for line, text in LINES.items():
        if line.startswith('story-') and todo('student', line): write('student', line, np.concatenate([np.concatenate([c.audio_float_array, np.zeros(int(.22 * c.sample_rate))]) for c in v.synthesize(text, SynthesisConfig(length_scale=1.22))]), v.config.sample_rate)
student(); guides()
