"""Prepare the GitHub Pages copy with storage keys separate from standalone LuoZhi."""
from pathlib import Path
import base64
src=Path('release/WHUHome.html').read_bytes()
from split_luo import embedded
luo=embedded('browser')
assert luo.count(b"'whu.'+k")==2 and src.count(base64.b64encode(luo))==1
src=src.replace(base64.b64encode(luo),base64.b64encode(luo.replace(b"'whu.'+k",b"'whuhome.web.whu.'+k")))
for method in ('getItem','setItem'):
    token=('localStorage.'+method+'(k').encode()
    assert src.count(token)==1
    src=src.replace(token,token[:-1]+b"'whuhome.web.'+k")
Path('docs').mkdir(exist_ok=True)
Path('docs/index.html').write_bytes(src)
Path('docs/.nojekyll').touch()
