from pathlib import Path
import argparse,re

ROOT=Path(__file__).resolve().parents[1]
START='<!-- fei-album:inline:start -->'
END='<!-- fei-album:inline:end -->'

def inline(source):
    blocks=re.search(r'<header class="fei-cover">.*?<p class="fei-footer">.*?</p>',source,re.S).group()
    blocks=blocks.replace('<header class="fei-cover">','<div class="fei-cover">',1).replace('</header>','</div>',1)
    blocks=blocks.replace('<h1>','<h4 id="fei-album-title">',1).replace('</h1>','</h4>',1)
    blocks=re.sub(r'<h2 (id="[^"]+" tabindex="-1">.*?)</h2>',r'<h5 \1</h5>',blocks)
    for name in ('hello','reflection','camera','company'):
        blocks=blocks.replace(f'href="#{name}"',f'href="#fei-inline-{name}"')
        blocks=blocks.replace(f'id="{name}"',f'id="fei-inline-{name}"')
        blocks=blocks.replace(f'{name}-title"',f'fei-inline-{name}-title"')
    blocks=blocks.replace('from=fei-album-','from=fei-inline-')
    blocks=blocks.replace(' fetchpriority="high"','')
    blocks=blocks.replace(' decoding="async"',' loading="lazy" decoding="async"')
    def thumb(m):
        url,alt,caption,number=m[1],m[2],m[3],m[4]
        title=re.search(r'<strong>(.*?)</strong>',caption).group(1)
        return (f'<a class="game-image-link" href="{url}" data-image-title="{title}" aria-label="{title}" aria-haspopup="dialog">'
                f'<img src="assets/gallery/thumb/{number}.webp" width="480" height="339" alt="{alt}" loading="lazy" decoding="async">'
                f'<span class="game-image-badge" aria-hidden="true">\u653e\u5927</span></a><figcaption>{caption}</figcaption>')
    blocks,count=re.subn(r'<img src="([^"]+)" width="1600" height="1131" alt="([^"]+)" loading="lazy" decoding="async"><figcaption>((?:[^<]|<(?!/figcaption))*?poster-(\d+).*?)</figcaption>',
                  thumb,blocks)
    if count!=4: raise ValueError(f"Expected four album photos, found {count}")
    return f'{START}\n<section class="fei-album fei-album-inline" id="fei-album" aria-labelledby="fei-album-title">\n{blocks}\n</section>\n{END}'

def main():
    parser=argparse.ArgumentParser(description='Synchronize the inline Fei album with its legacy page.')
    parser.add_argument('--check',action='store_true')
    args=parser.parse_args()
    target=ROOT/'index.html'
    raw=target.read_bytes()
    text=raw.decode('utf-8')
    assert text.count(START)==text.count(END)==1
    before,rest=text.split(START,1)
    _,after=rest.split(END,1)
    eol='\r\n' if b'\r\n' in raw else '\n'
    output=before+inline((ROOT/'fei-album.html').read_text(encoding='utf-8')).replace('\n',eol)+after
    if args.check:
        if output!=text: raise SystemExit('Inline album is stale: run tools/build_fei_album.py')
    else: target.write_bytes(output.encode('utf-8'))

if __name__=='__main__': main()
