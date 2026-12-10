#!/usr/bin/env python3
"""Pictures for /time/, from the prompts in src/time/prompts.md.

    python3 tools/time-images.py gen [name ...]    generate originals into .time-originals/ (Codex CLI)
    python3 tools/time-images.py shrink            write assets/time/<name>-1200.webp and -640.webp

`gen` runs the Codex CLI's built-in image tool once per prompt (four at a time). It needs a signed-in
`codex`; no API key is read or stored here. Originals are kept out of the repository
(.time-originals/ is git-ignored); only the shrunk WebP files are committed.
"""
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PROMPTS = ROOT / 'src/time/prompts.md'
ORIG = ROOT / '.time-originals'
OUT = ROOT / 'assets/time'


def quoted(md, heading):
    block = md.split(heading, 1)[1].split('\n## ', 1)[0]
    return ' '.join(l[1:].strip() for l in block.splitlines() if l.startswith('>'))


def scenes():
    md = PROMPTS.read_text()
    style, end = quoted(md, '## Style block'), quoted(md, '## Exclusion line')
    out = {}
    for m in re.finditer(r'^### (\w+) .*?\n(.*?)(?=^#{2,3} |\Z)', md.split('## Scenes', 1)[1], re.S | re.M):
        out[m.group(1)] = f'{style} {" ".join(m.group(2).split())} {end}'
    return out


def gen_one(name, prompt):
    work = Path(tempfile.mkdtemp(prefix=f'time-{name}-'))
    ask = ('Use your built-in image_gen tool exactly once to generate one landscape (3:2) image from the '
           'prompt below. Do not alter the prompt. Reply with only the path of the generated file.\n\nPROMPT:\n' + prompt)
    r = subprocess.run(['codex', 'exec', '--skip-git-repo-check', '-s', 'workspace-write', '-C', str(work), ask],
                       stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=900)
    paths = re.findall(r'(/\S+/generated_images/\S+\.png)', r.stdout + r.stderr)
    if not paths or not Path(paths[-1]).exists():
        return f'{name}: FAILED (exit {r.returncode})'
    ORIG.mkdir(exist_ok=True)
    shutil.copy(paths[-1], ORIG / f'{name}.png')
    shutil.rmtree(work, ignore_errors=True)
    return f'{name}: ok'


def gen(names):
    all_ = scenes()
    todo = {n: p for n, p in all_.items() if not names or n in names}
    with ThreadPoolExecutor(4) as pool:
        for line in pool.map(lambda kv: gen_one(*kv), todo.items()):
            print(line, flush=True)


def shrink():
    from PIL import Image
    OUT.mkdir(parents=True, exist_ok=True)
    for src in sorted(ORIG.glob('*.png')):
        im = Image.open(src).convert('RGB')
        # Every picture is cropped to the same 16:9 frame so the page can reserve its space.
        w, h = im.size
        th = round(w * 9 / 16)
        if th < h:
            top = (h - th) // 2
            im = im.crop((0, top, w, top + th))
        else:
            tw = round(h * 16 / 9)
            left = (w - tw) // 2
            im = im.crop((left, 0, left + tw, h))
        for width, q in ((1200, 74), (640, 70)):
            r = im.resize((width, round(width * 9 / 16)), Image.LANCZOS)
            dst = OUT / f'{src.stem}-{width}.webp'
            r.save(dst, 'WEBP', quality=q, method=6)
            print(f'{dst.relative_to(ROOT)} {dst.stat().st_size // 1024} KB')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'gen':
        gen(sys.argv[2:])
    elif cmd == 'shrink':
        shrink()
    else:
        print(__doc__)
