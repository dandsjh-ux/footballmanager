"""Record Hawks Manager's narration with HeyGen Voice (free) through OpenRouter.

Run this on your own computer. The API key is read from the OPENROUTER_API_KEY
environment variable (or a key file given with --key-file) and is never written
into the game, so the page stays key-free.

  python tools/record_narration.py                  # record missing clips
  python tools/record_narration.py --force          # re-record everything
  python tools/record_narration.py --only welcome   # one line
  python tools/record_narration.py --sample         # hear the voice first

Needs ffmpeg on PATH (turns HeyGen's raw PCM into small MP3 files).
Writes audio/<id>.mp3 and audio/manifest.js, which tells the game which clips exist.
"""
import argparse, json, os, re, subprocess, sys, time, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO = ROOT / "audio"
MODEL = "heygen/heygen-voice-1-turbo:free"
URL = "https://openrouter.ai/api/v1/audio/speech"


def read_lines():
    """Pull the LINES table out of js/narration.js (one 'id: "text",' entry per line)."""
    src = (ROOT / "js" / "narration.js").read_text(encoding="utf-8")
    body = src.split("FM.LINES = {", 1)[1].split("};", 1)[0]
    return dict(re.findall(r'^\s*(\w+):\s*"((?:[^"\\]|\\.)*)",?\s*$', body, re.M))


def tts(key, text, voice):
    body = json.dumps({"model": MODEL, "input": text, "voice": voice, "response_format": "pcm"}).encode()
    req = urllib.request.Request(URL, data=body, method="POST", headers={
        "Authorization": f"Bearer {key}",
        "Content-Type": "application/json",
        "X-Title": "Hawks Manager",
    })
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def to_mp3(pcm, out, short):
    # HeyGen Voice returns 44.1 kHz mono signed 16-bit PCM. Trim the silence at both ends
    # (short pieces get a tiny tail so they join up smoothly), even out the loudness, save as MP3.
    pad = 0.04 if short else 0.15
    subprocess.run([
        "ffmpeg", "-y", "-loglevel", "error", "-f", "s16le", "-ar", "44100", "-ac", "1", "-i", "pipe:0",
        "-af", "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
               "silenceremove=start_periods=1:start_threshold=-45dB,areverse,"
               f"loudnorm=I=-16:TP=-1.5:LRA=11,apad=pad_dur={pad}",
        "-ar", "44100", "-codec:a", "libmp3lame", "-b:a", "64k", str(out),
    ], input=pcm, check=True)


def write_manifest(lines):
    have = sorted(p.stem for p in AUDIO.glob("*.mp3") if p.stem in lines)
    (AUDIO / "manifest.js").write_text("window.FM_CLIPS = " + json.dumps(have) + ";\n", encoding="utf-8")
    return have


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--voice", default="felicity")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--only", nargs="*")
    ap.add_argument("--sample", action="store_true", help="record one sample to audio/_sample.mp3")
    ap.add_argument("--key-file")
    a = ap.parse_args()

    key = os.environ.get("OPENROUTER_API_KEY")
    if a.key_file:
        key = Path(a.key_file).read_text().strip()
    if not key:
        sys.exit("Set OPENROUTER_API_KEY (or pass --key-file).")

    lines = read_lines()
    AUDIO.mkdir(exist_ok=True)
    if a.sample:
        to_mp3(tts(key, lines["welcome"], a.voice), AUDIO / "_sample.mp3", False)
        print("wrote audio/_sample.mp3")
        return

    ids = a.only or list(lines)
    failed = []
    for i, lid in enumerate(ids, 1):
        out = AUDIO / f"{lid}.mp3"
        if out.exists() and not a.force:
            continue
        short = lid.startswith("w_")
        for attempt in range(3):
            try:
                to_mp3(tts(key, lines[lid], a.voice), out, short)
                print(f"[{i}/{len(ids)}] {lid}")
                break
            except urllib.error.HTTPError as e:
                msg = e.read().decode(errors="replace")[:300]
                if e.code == 429 and attempt < 2:
                    time.sleep(8 * (attempt + 1))
                    continue
                print(f"[{i}/{len(ids)}] {lid} FAILED {e.code}: {msg}")
                failed.append(lid)
                break
        time.sleep(0.5)

    have = write_manifest(lines)
    print(f"manifest: {len(have)}/{len(lines)} clips")
    if failed:
        sys.exit(f"failed: {' '.join(failed)}")


if __name__ == "__main__":
    main()
