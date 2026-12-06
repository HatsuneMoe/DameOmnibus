"""Link OverField archive entries to their original game art (local inputs only)."""
import argparse
import csv
import functools
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

import UnityPy
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
BASE = 'Assets/Development/Arts/UI/Atlas/CN/ResBundle/Texture/Collection/'
CATS = {'文件': 1, '收藏品': 2, '书籍': 3, '录音': 4, '资料与信件': 6}
ART = {'资料与信件': '资料', '收藏品': '收集品'}


def fields(buf):
    i = 0
    def vint():
        nonlocal i
        n = 0
        for shift in range(0, 70, 7):
            if i >= len(buf):
                raise ValueError('truncated value')
            b = buf[i]
            i += 1
            n |= (b & 127) << shift
            if b < 128:
                return n
        raise ValueError('invalid value')
    while i < len(buf):
        tag = vint()
        key, wire = tag >> 3, tag & 7
        if not key:
            raise ValueError('invalid field')
        if wire == 0:
            yield key, vint()
            continue
        n = vint() if wire == 2 else {1: 8, 5: 4}[wire]
        if i + n > len(buf):
            raise ValueError('truncated field')
        yield key, buf[i:i+n]
        i += n


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('manifest', type=Path)
    ap.add_argument('bundle_dirs', type=Path, nargs='+', help='streaming packages and/or CacheFiles')
    ap.add_argument('--limit', type=int, help='limit new extractions for local previews')
    args = ap.parse_args()
    manifest = args.manifest.read_bytes()

    @functools.lru_cache(maxsize=None)
    def locate(name):
        b = name.encode()
        hashes = set()
        for match in re.finditer(re.escape(b), manifest):
            i = match.end()
            if manifest[i+4:i+6] == b'\x20\x00' and re.fullmatch(rb'[0-9a-f]{32}', manifest[i+6:i+38]):
                hashes.add(manifest[i+6:i+38].decode())
        if len(hashes) != 1:
            return None, None
        digest = hashes.pop()
        for base in args.bundle_dirs:
            for f in (base / (digest + '.bundle'), base / digest[:2] / digest / '__data'):
                if f.is_file():
                    return f, digest
        return None, digest

    @functools.lru_cache(maxsize=4)
    def load(f):
        return UnityPy.load(str(f))

    config, _ = locate('assets_development_excel_scripts_pbstaticconfigure_resbundle_pbstaticconfigure.bundle')
    if config is None:
        raise FileNotFoundError('CollectionItem bundle')
    entries = [obj.read() for name,obj in load(config).container.items() if name.endswith('/collectionitem.bytes') and obj.type.name == 'TextAsset']
    if len(entries) != 1:
        raise ValueError('CollectionItem config is ambiguous')
    raw = entries[0].m_Script
    if isinstance(raw,str):
        raw = raw.encode('utf8', 'surrogateescape')
    records = defaultdict(set)
    for _,whole in fields(raw):
        if not isinstance(whole, bytes):
            continue
        for _,item in fields(whole):
            if not isinstance(item, bytes):
                continue
            row = dict(fields(item))
            if row.get(1) == row.get(2) and row.get(4) in set(CATS.values()):
                records[row[1]].add((row[4], row.get(3)))

    artpaths = set(manifest[hit.start():hit.end()].decode() for hit in re.finditer(
        re.escape(BASE.encode())+rb'[^\x00-\x1f]{1,240}?\.(?:png|jpg)', manifest))
    images = defaultdict(set)
    for path in artpaths:
        type_, *region, leaf = path.removeprefix(BASE).split('/')
        images[type_, Path(leaf).stem].add((tuple(region), path))

    def choose(category, picture, voice):
        if category == '书籍':
            possibles = images['书籍', str(picture)] if picture else set()
            if len(possibles) == 1:
                return next(iter(possibles))[1]
            if voice:
                region = tuple(voice.split('/')[:-2])
                # The client also keeps named backup versions under subfolders.
                # Use only the shelf's direct asset when both editions share a basename.
                primary = {path for folder,path in possibles if folder == region}
                if len(primary) == 1:
                    return primary.pop()
            return None
        if category not in ART or not voice:
            return None
        *region, _type, leaf = voice.split('/')
        opts = images[ART[category], leaf]
        exact = {path for place,path in opts if place == tuple(region)}
        if len(exact) == 1:
            return exact.pop()
        if region[:1] == ['F07'] and len(region) == 2 and category == '资料与信件':
            corrected = ('F07', {'上':'逆','下':'正'}.get(region[1],region[1]))
            annotated = {path for place,path in opts if place == corrected}
            if len(annotated) == 1:
                return annotated.pop()
        return None

    published = defaultdict(list)
    with (ROOT/'data/client-art.csv').open(encoding='utf-8-sig', newline='') as f:
        for link, texture, _, digest in list(csv.reader(f))[1:]:
            image = ROOT/'assets'/link
            if image.is_file():
                published[texture, digest].append(link)

    path_text = json.loads(re.search(r'id="source-data">([^<]+)', (ROOT/'reader.html').read_text(encoding='utf8'))[1])
    catalog = {}
    current = ROOT/'data/archive-art.json'
    prior = json.loads(current.read_text(encoding='utf8')) if current.exists() else {}
    report = Counter()
    for category, code in CATS.items():
        text = (ROOT/path_text[category]).read_text(encoding='utf-8-sig')
        parts = re.split(r'^【([^\n]+)】[ \t]+(\d+)[ \t]*$', text, flags=re.M)
        for title, ident, content in zip(parts[1::3],parts[2::3],parts[3::3]):
            row = {v for v in records[int(ident)] if v[0] == code}
            if len(row) != 1:
                report[category, 'config unconfirmed'] += 1
                continue
            (_, picture), = row
            voice = next((ln.strip() for ln in content.splitlines() if re.search(r'/(收藏品|资料|书籍|文件|录音)/[^/]+$',ln.strip())), None)
            asset = choose(category, picture, voice)
            if not asset:
                report[category, 'no unique per-entry image'] += 1
                continue
            name = asset.rsplit('/',1)[0].lower().replace('/','_')+'.bundle'
            bundle, digest = locate(name)
            if bundle is None:
                report[category, 'bundle unavailable'] += 1
                continue
            texture = Path(asset).stem
            with_size = []
            for prev in published[texture,digest]:
                with Image.open(ROOT/'assets'/prev) as img:
                    w,h = img.size
                with_size.append((w*h,prev,w,h))
            old = prior.get(category, {}).get(ident, {})
            if with_size:
                # Existing full-size export beats a secondary cropped cast avatar.
                _,link,w,h = max(with_size)
            elif old.get('asset') == asset and old.get('bundleHash') == digest and (ROOT/'assets'/old['src']).is_file():
                link = old['src']
                with Image.open(ROOT/'assets'/link) as img:
                    w,h = img.size
            else:
                if args.limit is not None and report['new files','total'] >= args.limit:
                    report[category,'preview limit'] += 1
                    continue
                # Exact localized path in the same bundle, not a bare texture-name search.
                container = {key.lower(): value for key,value in load(bundle).container.items()}
                obj = container.get(asset.lower())
                if obj is None or obj.type.name not in ('Texture2D','Sprite'):
                    report[category,'container mismatch'] += 1
                    continue
                img = obj.read().image.convert('RGBA')
                bbox = img.getchannel('A').getbbox()
                if not bbox:
                    report[category,'empty image'] += 1
                    continue
                img = img.crop(bbox)
                img.thumbnail((1720,1720), Image.Resampling.LANCZOS)
                w,h = img.size
                link = f'archive-art/{ident}.webp'
                out = ROOT/'assets'/link
                out.parent.mkdir(parents=True, exist_ok=True)
                img.save(out,'WEBP',quality=86,method=4)
                report['new files','total'] += 1
            catalog.setdefault(category,{})[ident] = dict(id='item-'+ident, title=title, src=link, width=w, height=h,
                alt='「'+title+'」的游戏条目配图', asset=asset, bundleHash=digest,
                evidence='CollectionItem 图号' if category == '书籍' else 'CollectionItem 条目及同章节同名资源')
            report[category,'linked'] += 1
    (ROOT/'data/archive-art.json').write_bytes((json.dumps(catalog, ensure_ascii=False, indent=2)+'\n').encode())
    js = 'window.overfieldArchiveArt = '+json.dumps(catalog,ensure_ascii=False,separators=(',',':'))+';\n'
    (ROOT/'assets/archive-art.js').write_bytes(js.encode())
    for k,n in sorted(report.items()): print(*k, n, flush=True)


if __name__=='__main__':
    main()
