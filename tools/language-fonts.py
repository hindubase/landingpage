"""Regenerate the local Noto subsets from the actual landing page copy.
Run from the project root with Python fontTools, Node and fonts-noto-core.
"""
import hashlib
import json
import re
import unicodedata
from pathlib import Path
import subprocess
from fontTools import subset
from fontTools.ttLib import TTFont

fonts=Path('/usr/share/fonts/truetype/noto')
dest=Path('dist/fonts')
css=[line for line in (dest/'type.css').read_text().splitlines() if 'Raleway' in line or 'Cormorant Garamond' in line]
def versioned(path):
    digest=hashlib.sha256(path.read_bytes()).hexdigest()[:12]
    return f'{path.name}?v={digest}'

raw=subprocess.check_output(['node','-e',"""
const fs=require('fs'),vm=require('vm');
const code=['greetings','translations'].map(f=>fs.readFileSync('dist/'+f+'.js','utf8')).join('\\n')
console.log(JSON.stringify(vm.runInNewContext(code+'\\n({greetings,translations})')));
"""])
data=json.loads(raw)
scripts={}
for locale in data['greetings']:
    tag=locale['tag']
    script=locale['font']
    sample=scripts.setdefault(script,{'title':' ','regular':' ','button':' '})
    sample['title']+=locale['native']+locale['greeting']
    sample['regular']+=locale['native']
    entries=data['translations'].get(tag)
    assert entries and len(entries)==6 and all(entries),tag
    head,body,*buttons=entries
    sample['title']+=head
    sample['regular']+=body
    sample['button']+=''.join(buttons)

def write(family,weight,original,filename,chars):
    options=subset.Options()
    options.recalc_timestamp=False
    options.flavor='woff'
    options.layout_features=['*']
    options.name_IDs=['*']
    font=subset.load_font(original,options)
    ignored={0x200c,0x200d,0x200e,0x200f}
    # Tamil and Kannada vowel signs can split into several marks during
    # shaping. Include intermediate forms too (e.g. Kannada long O).
    required={ord(c) for c in chars}-ignored
    pending=list(required)
    while pending:
        mapping=unicodedata.decomposition(chr(pending.pop()))
        if not mapping or mapping.startswith('<'):
            continue
        for value in mapping.split():
            mark=int(value,16)
            if mark not in required:
                required.add(mark)
                pending.append(mark)
    # Raleway supplies Latin punctuation in the text and controls.
    fallback='Raleway_400Regular.woff' if weight==400 else 'Raleway_700Bold.woff'
    with TTFont(dest/fallback) as latin:
        fallback_points={c for c in latin.getBestCmap() if c<128 or c==0x2019}
    required-=fallback_points-set(font.getBestCmap())
    missing=required-set(font.getBestCmap())
    assert not missing,(original,[f'{chr(c)} {hex(c)}' for c in missing])
    subsetter=subset.Subsetter(options)
    subsetter.populate(unicodes=required)
    subsetter.subset(font)
    subset.save_font(font,dest/(filename+'.woff'),options)
    with TTFont(dest/(filename+'.woff')) as check:
        assert required<=set(check.getBestCmap())
    css.append("@font-face{font-family:'%s';font-weight:%d;font-style:normal;font-display:swap;src:url('%s') format('woff')}"%(family,weight,versioned(dest/(filename+'.woff'))))

for script,parts in scripts.items():
    plain='NotoSans'+script
    title='NotoSerif'+script
    if not (fonts/(title+'-Bold.ttf')).exists(): title=plain
    if script=='Arabic': title=plain='NotoNaskhArabic'
    write(script,700,fonts/(title+'-Bold.ttf'),script,parts['title'])
    write(script+'Sans',400,fonts/(plain+'-Regular.ttf'),script+'Sans',parts['regular'])
    write(script+'Sans',700,fonts/(plain+'-Bold.ttf'),script+'UI',parts['button'])
(dest/'type.css').write_text('\n'.join(css)+'\n')
# Keep the preloaded fonts and the stylesheet in sync across cached visits.
page=Path('dist/index.html')
html=page.read_text()
for filename in ('Tamil.woff','TamilSans.woff','TamilUI.woff','type.css'):
    html=re.sub(r'fonts/'+re.escape(filename)+r'(?:[?]v=[a-f0-9]+)?', 'fonts/'+versioned(dest/filename), html)
page.write_text(html)
print('Subsets validated for',len(scripts),'scripts')
