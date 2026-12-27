"""Prepare the GitHub Pages copy with storage keys separate from standalone LuoZhi."""
from pathlib import Path
import base64

def page_bytes():
    src=Path('release/WHUHome.html').read_bytes()
    from split_luo import embedded
    luo=embedded('browser')
    assert luo.count(b"'whu.'+k")==2 and src.count(base64.b64encode(luo))==1
    src=src.replace(base64.b64encode(luo),base64.b64encode(luo.replace(b"'whu.'+k",b"'whuhome.web.whu.'+k")))
    for method in ('getItem','setItem','removeItem'):
        token=('localStorage.'+method+'(k').encode()
        if src.count(token)!=1 or src.count(token[:-1])!=1:
            raise ValueError("Use the shared read/write/removeLocal helpers for Pages storage: "+method)
        src=src.replace(token,token[:-1]+b"'whuhome.web.'+k")
    return src

def prepare():
    Path('docs').mkdir(exist_ok=True)
    Path('docs/index.html').write_bytes(page_bytes())
    Path('docs/.nojekyll').touch()

    from zipfile import ZipFile, ZIP_DEFLATED
    with ZipFile('docs/WHUHome-Sync.zip','w',ZIP_DEFLATED) as archive:
        for file in ['extension/manifest.json','extension/home.js','extension/worker.js','extension/detect.js','schedule-table.js']:
            archive.write(file,Path(file).name)

if __name__=='__main__':
    prepare()
