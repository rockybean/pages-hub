"""Check local publication artifacts and record the hashes outside dist."""
from pathlib import Path
import subprocess as sp, json
import xml.etree.ElementTree as xml
from hashlib import sha256
root=Path('dist')
app=json.loads((root/'version.json').read_bytes())
assert app['version']==json.loads(Path('package.json').read_text())['version']
assert app['build']==sp.check_output(['git','rev-parse','HEAD'],text=True).strip()
assert any(app['build'] in p.read_text() for p in (root/'assets').glob('index-*.js'))
titles='star ode bach elise minuet farmer arabesque moonlight minor melody candour rain turca leaf dream sonata'.split()
for key in titles:
 cover=xml.parse(root/'covers'/(key+'.svg')).getroot()
 assert cover.get('width')=='240' and cover.get('height')=='320'
 assert not list(cover.iter('{http://www.w3.org/2000/svg}text'))
 assert xml.parse(root/'scores'/(key+'.musicxml')).find('part/measure/note') is not None
for p in root.rglob('*.svg'):xml.parse(p)
audio=list((root/'audio').glob('*.mp3'))
assert len(audio)==90
for p in audio:
 sp.run(['ffmpeg','-v','error','-xerror','-i',str(p),'-f','null','-'],check=True)
for p in Path('public').rglob('*'):
 if p.is_file():assert p.read_bytes()==(root/p.relative_to('public')).read_bytes()
print('Verified',app['build'],len(titles),'scores and covers,',len(audio),'audio files, all SVG and public assets')
print('HTML SHA-256',sha256((root/'index.html').read_bytes()).hexdigest())
