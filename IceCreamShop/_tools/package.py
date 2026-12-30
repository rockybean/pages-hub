"""Run python3 _tools/package.py after editing files in IceCreamShop.
Use --single /path/to/game.html to also export a standalone, offline copy.
The website itself runs directly from the static files, with no build step.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent

def refresh_cache():
    paths = sorted(
        file.relative_to(ROOT).as_posix()
        for folder in [ROOT, ROOT / 'art']
        for file in folder.iterdir()
        if file.is_file() and file.name != 'sw.js'
        and file.suffix in {'.html', '.css', '.png', '.webp', '.js', '.mp3', '.webmanifest'}
    )
    version = hashlib.sha256()
    for name in paths:
        version.update(name.encode() + b'\0' + (ROOT / name).read_bytes())
    sw = ROOT / 'sw.js'
    text = sw.read_text(encoding='utf-8')
    start = text.index('const cacheName=')
    end = text.index('const files=', start)
    lines = ("const cacheName=prefix+'" + version.hexdigest()[:14] + "';\n"
             "const paths=" + json.dumps(paths, indent=1) + ";\n")
    sw.write_text(text[:start] + lines + text[end:], encoding='utf-8')
    print('Updated the offline cache for', len(paths), 'files')

def data(file):
    mime = {'.png': 'image/png', '.webp': 'image/webp', '.mp3': 'audio/mpeg'}[file.suffix]
    return 'data:' + mime + ';base64,' + base64.b64encode(file.read_bytes()).decode('ascii')

def standalone(output):
    if ROOT in output.resolve().parents:
        raise SystemExit('Save the standalone file outside IceCreamShop.')
    text = (ROOT / 'index.html').read_text(encoding='utf-8')
    text = re.sub(r'<link rel="(?:apple-touch-icon|manifest|preload|icon)"[^>]*>\n', '', text)
    text = text.replace('</title>', '</title>\n<link rel="icon" href="' + data(ROOT / 'icon-32.png') + '">')
    text = re.sub(r'<link rel="stylesheet" href="\./([^"]+)">',
                  lambda match: '<style>\n' + (ROOT / match[1]).read_text(encoding='utf-8') + '</style>', text)
    art = {file.stem: data(file) for file in sorted((ROOT / 'art').glob('*.webp'))}
    text = re.sub(r'\./art/(\w+)\.webp', lambda m: art[m[1]], text)
    # The two large backgrounds are already embedded in the picture element.
    for key in ['wide', 'portrait']:
        del art[key]

    def inline(match):
        code = (ROOT / match[1]).read_text(encoding='utf-8')
        if match[1] == 'foundation.js':
            code = ("const $=id=>document.getElementById(id);\nconst embeddedApp=true;\n"
                    "const sprites=" + json.dumps(art, separators=(',', ':')) + ";\n"
                    "const art=key=>sprites[key];\n"
                    "const appIcon='" + data(ROOT / 'apple-touch-icon.png') + "';\n"
                    "const voiceTracks=" + json.dumps([data(ROOT / f'voice-{i}.mp3') for i in range(3)]) + ";\n"
                    "const song='" + data(ROOT / 'sea-breeze.mp3') + "';\n"
                    "const effectsTrack='" + data(ROOT / 'foley.mp3') + "';\n")
        return '<script>\n' + code + '</script>'

    text = re.sub(r'<script src="\./([^"]+)"></script>', inline, text)
    output.write_text(text, encoding='utf-8')
    print('Saved', output, output.stat().st_size, 'bytes')

if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--single', type=Path)
    args = parser.parse_args()
    refresh_cache()
    if args.single:
        standalone(args.single)
