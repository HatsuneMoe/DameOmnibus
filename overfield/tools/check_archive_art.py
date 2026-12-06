"""Verify archive image bindings and reusable reader asset output."""
from collections import Counter
import hashlib
import json
from pathlib import Path
import re
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
raw = (ROOT/'assets/archive-art.js').read_text(encoding='utf-8').strip()
assert raw.startswith('window.overfieldArchiveArt = ') and raw.endswith(';')
data = json.loads(raw.split(' = ',1)[1][:-1])
assert data == json.loads((ROOT/'data/archive-art.json').read_text(encoding='utf8'))
sources = json.loads(re.search(r'id="source-data">([^<]+)',(ROOT/'reader.html').read_text(encoding='utf8'))[1])
hashes = Counter()
for book, rows in data.items():
    text = (ROOT/sources[book]).read_text(encoding='utf-8-sig')
    records = {i:t for t,i in re.findall(r'^【([^\n]+)】[ \t]+(\d+)[ \t]*$',text,re.M)}
    for k, row in rows.items():
        assert re.fullmatch('[0-9]+', k) and row['id'] == 'item-'+k
        assert records[k] == row['title']
        if book == '书籍':
            assert re.fullmatch(r'107\d{5}',Path(row['asset']).stem)
        path = ROOT/'assets'/row['src']
        with Image.open(path) as im:
            assert im.format=='WEBP' and im.size==(row['width'],row['height']) and min(im.size)>0
            im.verify()
        hashes[hashlib.sha256(path.read_bytes()).digest()] += 1
    print(book,len(rows))
assert data['收藏品']['10201003']['src']=='cast/tornare-family.webp'
assert data['书籍']['10301016']['asset'].endswith('/10701016.png')
print('total',sum(map(len,data.values())), 'shared exact-image rows',sum(n for n in hashes.values() if n>1))
