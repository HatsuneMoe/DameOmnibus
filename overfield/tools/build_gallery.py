"""Build the static album from reviewed client captions and the public asset index."""
from argparse import ArgumentParser
import csv
import html
import json
from pathlib import Path
import re
from urllib.parse import parse_qs, urlencode, urlsplit

BASE = Path(__file__).resolve().parents[1]
MAIN_GROUP = ('main', '主线')
SIDE_GROUP = ('side', '外传与活动')
OTHER_GROUP = ('other', '未标剧情出处')


def render():
    album = json.loads((BASE/'data'/'gallery-posters.json').read_text(encoding='utf-8'))
    catalog=album['posters']
    latest=set(album.get('latestBatch', []))
    sources=json.loads((BASE/'data'/'gallery-sources.json').read_text(encoding='utf-8'))['entries']
    reader=(BASE/'reader.html').read_text(encoding='utf-8')
    plates=json.loads(re.search(r'id="plate-data">([\s\S]*?)</script>',reader)[1])
    books=json.loads(re.search(r'id="source-data">(.*?)</script>',reader,re.S)[1])
    sections={}
    for key, path in books.items():
        text=(BASE/path).read_text(encoding='utf-8-sig')
        sections[key]=re.findall(r'^【(.+)】(?:[ \t]+\d+)?[ \t]*$',text,re.M)
    with (BASE/'data'/'client-art.csv').open(encoding='utf-8-sig', newline='') as source:
        files = {row[0]: (row[1], row[2], row[3]) for row in list(csv.reader(source))[1:] if len(row) == 4}
    story = json.loads((BASE/'data'/'story-citations-archive.json').read_text(encoding='utf-8'))['citations']
    story_refs = {}
    for entry in story:
        if not entry['art_source']:
            continue
        href = entry['href']
        parsed = urlsplit(href)
        keys = parse_qs(parsed.fragment)
        if parsed.path=='reader.html' and keys.get('scene') and keys.get('art'):
            story_refs.setdefault(keys['art'][0], (href, keys['file'][0]))
    posters = []
    found = set()
    for entry in sorted(catalog, key=lambda item: item['poster']):
        n = entry['poster']
        assert n not in found, f'duplicate poster: {n}'
        found.add(n)
        asset = entry['asset']
        assert re.fullmatch(r'(?:[a-z0-9-]+/)*[a-z0-9-]+\.webp',asset), asset
        assert (BASE/'assets'/asset).is_file(), asset
        actual = files.get(asset)
        assert actual and actual[:2] == (f'poster{n}_1', f'poster_{n}'), (asset, actual)
        assert entry['localeId']==10000+n*10, entry
        assert entry['title'].strip() and entry['caption'].strip(), n
        source = story_refs.get(Path(asset).stem)
        if entry.get('reader'):
            parsed = urlsplit(entry['reader'])
            args = parse_qs(parsed.fragment)
            assert parsed.path=='reader.html' and args.get('file') and args.get('scene'), entry
            source = (entry['reader'],args['file'][0])
        group = OTHER_GROUP
        if source:
            if re.fullmatch(r'C\d{2}',source[1]):
                group = MAIN_GROUP
            else:
                group = SIDE_GROUP
        groupid, groupname = group
        chapter = groupname
        if source and re.fullmatch('[CS]\\d{2}',source[1]):
            chapter = ('主线 ' if source[1][0] == 'C' else '外传 ')+source[1][1:]
        if source and source[1]=='Activity':
            chapter='活动'
        title, caption = html.escape(entry['title']), html.escape(entry['caption'],quote=True)
        label = html.escape('看大图：'+entry['title'],quote=True)
        if source:
            # A gallery visit shouldn't send the reader's Back link to the story-guide origin.
            href = source[0].split('&from=',1)[0]
            href += f'&album=poster-{n:03}'
            kind=entry.get('linkNote') or '场景原文'
            links = f'<a href="{html.escape(href,quote=True)}">{html.escape(kind)} ↗</a>'
        elif entry.get('note'):
            note=entry['note']
            assert re.fullmatch(r'(?:index|story|characters)\.html#[\w-]+',note), note
            page, anchor=note.split('#',1)
            assert 'id="'+anchor+'"' in (BASE/page).read_text(encoding='utf-8'), note
            links=f'<a href="{html.escape(note)}">看手记旁页 ↗</a>'
        else:
            links='<span>映像与配文</span>'
        clue=sources.get(str(n))
        details=''
        if clue:
            rows=[]
            refs=clue.get('clientRefs', [])
            assert refs or clue.get('context'), n
            for ref in refs:
                label=html.escape(ref['kind'])
                assert isinstance(ref['record'],int)
                # Keep the client record in the source index without repeating
                # the boilerplate on the public card.
                if (ref.get('table') == 'Shop' and ref['kind'] == '商店配置'
                        and ref['detail'] == '眼下的资料不能确认实际开放时间'):
                    continue
                detail=html.escape(ref['detail'])
                rows.append(f'<li><b>{label}：</b>{detail}</li>')
            if context := clue.get('context'):
                key, section=context['book'], context['section']
                assert sections[key].count(section)==1,(n,key,section)
                params=dict(file=key,scene=section,album=f'poster-{n:03}')
                if art := context.get('art'):
                    assert sum(p['id']==art for p in plates[key][section])==1,(n, art)
                    params['art']=art
                href='reader.html#'+urlencode(params)
                label=html.escape(context['label'])
                rows.append(f'<li><a href="{html.escape(href,quote=True)}">{label} ↗</a><br>{html.escape(context["basis"])}</li>')
            if rows:
                details='<details class="album-clue"><summary>出处与对读</summary><ul>'+''.join(rows)+'</ul></details>'
        image = 'assets/'+asset
        thumb = f'assets/gallery/thumb/{n:03}.webp'
        assert (BASE/thumb).is_file(), thumb
        flag=" data-source-checked" if clue else ""
        card = f'''<li id="poster-{n:03}" data-group="{groupid}" class="album-card"{flag}>
  <a class="game-image-link" href="{image}" data-album-image data-image-title="{title}" data-image-official="{caption}" aria-haspopup="dialog" aria-label="{label}">
    <img src="{thumb}" loading="lazy" decoding="async" width="{entry.get('width',1080)}" height="{entry.get('height',763)}" alt="{title}"><span class="game-image-badge" aria-hidden="true">放大</span>
  </a>
  <p class="album-meta"><span>{chapter}</span><span>№ {n:03}</span></p>
  <h2>{title}</h2>
  <p class="album-links">{links}</p>
{("  "+details+chr(10)) if details else ""}</li>'''
        posters.append(card)
    assert latest <= found, 'New-batch poster missing'
    assert set(map(int,sources)) <= found, 'Source poster missing'
    return '\n'.join(posters)+'\n'


def main():
    parser=ArgumentParser()
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    p=BASE/'gallery.html'
    old=p.read_text(encoding='utf-8')
    start,end='<!-- gallery:start -->\n','<!-- gallery:end -->'
    a, rest=old.split(start)
    _, b=rest.split(end)
    new=a+start+render()+end+b
    if args.check:
        if old!=new:
            raise SystemExit('gallery.html is stale: run build_gallery.py')
    else:
        p.write_bytes(new.encode())
    print(f"Gallery: {new.count('data-album-image')} posters")


if __name__ == '__main__':
    main()
