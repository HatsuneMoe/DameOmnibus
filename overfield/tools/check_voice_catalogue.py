"""Check build-time links and evidence for the OverField voice pages."""
from collections import Counter
from html.parser import HTMLParser
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]


def load(name):
    return json.loads((ROOT / 'data' / name).read_text(encoding='utf-8'))


class SoundPlayers(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = []

    def handle_starttag(self, tag, attrs):
        if tag != 'audio':
            return
        values = dict(attrs)
        assert 'controls' in values and 'autoplay' not in values
        assert values.get('preload') == 'none' and values.get('aria-label')
        assert values['src'].startswith('../assets/')
        self.paths.append(values['src'].removeprefix('../assets/'))


def verify_page(slug, paths):
    parser = SoundPlayers()
    parser.feed((ROOT / 'characters' / f'{slug}.html').read_text(encoding='utf-8'))
    assert Counter(parser.paths) == Counter(paths), f'Wrong player(s) on {slug}'


def main():
    cast = load('character-voices.json')
    unfiled = load('unfiled-character-voices.json')
    exploration = load('fei-exploration-voices.json')
    sources = load('voice-sources.json')
    script = (ROOT / 'assets/archive-voices.js').read_text(encoding='utf-8').strip()
    prefix = 'window.overfieldArchiveVoices = '
    assert script.startswith(prefix) and script.endswith(';')
    archive = json.loads(script[len(prefix):-1])
    reader = (ROOT / 'reader.html').read_text(encoding='utf-8')
    paths = json.loads(re.search(r'id="source-data">([^<]+)', reader)[1])
    archive_files = set()
    for key, entries in archive.items():
        text = (ROOT / paths[key]).read_text(encoding='utf-8-sig')
        ids = set(re.findall(r'^【.+】[ \t]+(\d+)[ \t]*$', text, re.M))
        assert set(entries) <= ids, f'Unknown reader record in {key}'
        archive_files.update(entries.values())

    cast_files = set()
    for slug, clips in cast.items():
        tracks = [clip['src'] for clip in clips]
        assert len(tracks) == len(set(tracks))
        featured = [clip['lang'] for clip in clips if clip['featured']]
        assert len(featured) == len(set(featured))
        verify_page(slug, tracks)
        cast_files.update(tracks)
    unfiled_files = [clip['src'] for clips in unfiled.values() for clip in clips]
    verify_page('voices-unfiled', unfiled_files)
    exploration_files = [clip['src'] for clips in exploration.values() for clip in clips]
    verify_page('fei-voice-notes', exploration_files)
    wanted = archive_files | cast_files | set(exploration_files) | set(unfiled_files)
    assert set(sources) == {src.removeprefix('voice/').removesuffix('.mp3') for src in wanted}
    assert wanted == {f.relative_to(ROOT/'assets').as_posix() for f in (ROOT/'assets/voice').rglob('*.mp3')}
    for src in wanted:
        assert (ROOT / 'assets' / src).stat().st_size > 0, f'Empty MP3: {src}'
    print(f"{len(wanted)} verified links; {len(cast)} attached profiles, {len(unfiled)} unfiled game character folders")
    print('Fei profile:', dict(Counter(x['lang'] for x in cast['fei'])))
    print('Fei exploration:', len(exploration_files))
    print('Archive records:', sum(map(len, archive.values())))
    print('MP3 bytes:', sum((ROOT/'assets'/src).stat().st_size for src in wanted))


if __name__ == '__main__':
    main()
