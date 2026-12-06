"""Build the web voice catalogue from local game export CSVs and decoded WAVs.

Run with Python + SoundFile and SciPy. Game inputs are not part of this repository.
"""
import argparse
import csv
import hashlib
import json
import re
from collections import Counter, defaultdict
from pathlib import Path

import soundfile as sf
from scipy.signal import resample_poly
from math import gcd

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = {'书籍': 'books', '文件': 'files', '资料与信件': 'letters', '录音': 'audio', '收藏品': 'items', '地标': 'sites'}
SAFE_REVIEW = {'支持对应', '逐字有差异'}


def csv_rows(path):
    with path.open(encoding='utf-8-sig', newline='') as stream:
        return list(csv.DictReader(stream))


def dump(path, contents):
    path.write_text(json.dumps(contents, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def cast_group(label):
    if label.startswith(('初次', '问候', '随机闲聊', '每日随机', '玩家回归', '晴天', '雨天', '深夜', '闲置', '房间')):
        return '见面与日常'
    if label.startswith(('节日', '运营语音')) or '生日' in label or label == 'Title':
        return '节日与特别语音'
    if label.startswith(('出发', '返回', '打开宝箱', '解谜', '摔倒', '救援', '被救援', '采集', '探索', '完美回避')):
        return '随队探索'
    if label.startswith(('编入', '任命', '升级', '升星', '更换装备', '后期解锁')):
        return '编队与成长'
    if label.startswith(('战斗', '技能', '必杀', '轻受击', '重受击', '倒下', '击杀', '结算')):
        return '战斗与结算'
    return '其他情境'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('text_export', type=Path)
    parser.add_argument('voice_export', type=Path)
    args = parser.parse_args()
    v, t = args.voice_export, args.text_export
    manifest = {x['wav_path']: x for x in csv_rows(v / 'manifest.csv')}
    reviews = defaultdict(set)
    for x in csv_rows(t / '复核_整段录音.csv'):
        _, marker, wav = x['WAV相对路径'].partition('/CN/')
        if marker:
            reviews['CN/' + wav].add(x['内容复核'])
    paths = json.loads(re.search(r'id="source-data">([^<]+)', (ROOT/'reader.html').read_text(encoding='utf-8'))[1])
    persons = json.loads((ROOT/'data/characters.json').read_text(encoding='utf-8'))['people']
    notes, cast, archive, exploration = {}, {}, {}, {}
    existing_path = ROOT/'data/voice-sources.json'
    existing = json.loads(existing_path.read_text(encoding='utf8')) if existing_path.exists() else {}
    missing = Counter()

    def encode(wav, slug, *, stereo=False):
        entry = manifest.get(wav)
        if not entry:
            raise ValueError(f'Audio is not in the export manifest: {wav}')
        output = ROOT / 'assets/voice' / (slug + '.mp3')
        output.parent.mkdir(parents=True, exist_ok=True)
        with (v/wav).open('rb') as source:
            actual_hash = hashlib.file_digest(source, 'sha256').hexdigest()
        if actual_hash != entry['sha256']:
            raise ValueError(f'Audio hash mismatch: {wav}')
        provenance = {'asset': entry['asset_path'], 'bundle': entry['bundle_name'],
                      'bundleHash': entry['bundle_hash'], 'wavHash': entry['sha256']}
        old = existing.get(slug, {})
        # Reuse matching build outputs. Catalogues generated before wavHash
        # was recorded are still tied to the exact verified original package.
        reuse = output.is_file() and old and all(
            old.get(k, provenance[k]) == provenance[k] for k in provenance
        )
        if reuse:
            notes[slug] = provenance
            return f'voice/{slug}.mp3'
        signal, rate = sf.read(v/wav, dtype='float32', always_2d=True)
        if not stereo:
            signal = signal.mean(axis=1)
        target = 32000 if stereo else 24000
        factor = gcd(rate, target)
        if rate != target:
            signal = resample_poly(signal, target//factor, rate//factor, axis=0).clip(-1, 1)
        sf.write(output, signal, target, format='MP3', subtype='MPEG_LAYER_III',
                 compression_level=0.82, bitrate_mode='VARIABLE')
        notes[slug] = provenance
        return f'voice/{slug}.mp3'

    def cast_tracks(slug, folder, subdir):
        results = []
        for lang, tag in [('CN', 'zh'), ('JPN', 'ja')]:
            prefix = f'{lang}/角色台词/{folder}/'
            options = {Path(wav).stem: wav for wav in manifest if wav.startswith(prefix) and wav.endswith('.wav')}
            preferred = ('初次见面', '编入队伍', '出发探索')
            labels = sorted(options, key=lambda x: (preferred.index(x) if x in preferred else len(preferred), x))
            summary_label = next((x for x in preferred if x in options), None)
            for label in labels:
                suffix = '' if label == summary_label else '-' + hashlib.sha256(label.encode()).hexdigest()[:12]
                file = encode(options[label], f'{subdir}/{slug}-{tag}{suffix}')
                results.append({'lang': tag, 'label': label, 'src': file,
                                                  'featured': label == summary_label, 'group': cast_group(label)})

        return results

    linked_folders = set()
    unfiled = {}
    for person in persons:
        slug = person['id']
        if person.get('directoryAliasOf'):
            continue
        # Resource folder names are verified independently of speaker aliases.
        folder = {'wil': '威尔沃'}.get(slug, person['name'].replace('·', '-'))
        clips = cast_tracks(slug, folder, 'cast')
        if clips:
            cast[slug] = clips
            linked_folders.add(folder)
    raw_folders = {wav.split('/')[2] for wav in manifest if wav.split('/')[1] == '角色台词'}
    for folder in sorted(raw_folders - linked_folders):
        slug = hashlib.sha256(folder.encode()).hexdigest()[:12]
        unfiled[folder] = cast_tracks(slug, folder, 'cast-unfiled')
    dump(ROOT/'data/unfiled-character-voices.json', unfiled)
    print('unfiled cast', {name:len(clips) for name,clips in unfiled.items()})

    titles = {}
    for group in ARCHIVE:
        key = group if group in paths else ARCHIVE[group]
        if key not in paths:
            raise ValueError(f'Unknown reader volume: {group}')
        text = (ROOT / paths[key]).read_text(encoding='utf-8-sig')
        pairs = re.findall(r'^【(.+)】[ \t]+(\d+)[ \t]*$', text, re.M)
        titles[group] = key, dict((ident, name) for name, ident in pairs)
        if len(pairs) != len(titles[group][1]):
            raise ValueError(f'Duplicate reader ID: {group}')

    for row in csv_rows(t/'收集文本索引.csv'):
        group, ident, name, voice = (row[k] for k in ('类别', '记录ID', '物品名', '语音资源'))
        if group not in titles:
            continue
        key, reader_titles = titles[group]
        if reader_titles.get(ident) != name:
            missing[group, 'reader title/id'] += 1
            continue
        wav = f'CN/{voice}.wav'
        if not voice or wav not in manifest:
            missing[group, 'audio unavailable'] += 1
            continue
        # A reliable content review is required in addition to the game's pointer.
        if not reviews[wav] or not reviews[wav] <= SAFE_REVIEW:
            missing[group, 'content unconfirmed'] += 1
            continue
        if ident in archive.get(key, {}):
            raise ValueError(f'Duplicate audio ID: {key}/{ident}')
        src = encode(wav, f'archive/{ident}', stereo=group == '录音')
        archive.setdefault(key, {})[ident] = src

    # Exploration tables have a separate ID namespace from collection pages.
    # Never match landmark/resource discovery to a prose record by name alone.
    kinds = {'7': '传送地标', '8': '传送地标', '9': '景点与照片', '10': '发现水晶',
             '11': '区域装置', '14': '探索教程', '15': '采集提示', '16': '景点与照片',
             '18': '道具观察'}
    mapped_assets = {value['asset'] for value in notes.values()}
    exploration_rows = defaultdict(list)
    for row in csv_rows(t/'复核_字幕与时间.csv'):
        group = kinds.get(row['表分组'])
        if not group or row['游戏标注说话人'] not in {'菲', '引导员 菲'}:
            continue
        _, marker, rel = row['WAV相对路径'].partition('/CN/')
        wav = 'CN/' + rel
        if not marker or wav not in manifest or not reviews[wav] or not reviews[wav] <= SAFE_REVIEW:
            continue
        if manifest[wav]['asset_path'] in mapped_assets:
            continue
        if row['整段录音复核（非分段判定）'] in SAFE_REVIEW:
            exploration_rows[wav].append((group, row))
    for wav, rows in sorted(exploration_rows.items()):
        group = next(group for group in kinds.values() if any(row[0] == group for row in rows))
        candidates = [row for kind, row in rows if kind == group]
        first = min((row['表分组'], row['记录ID']) for row in candidates)
        labels = list(dict.fromkeys(row['游戏原字幕'].strip() for row in sorted(
            (row for row in candidates if (row['表分组'], row['记录ID']) == first),
            key=lambda row: int(row['分段序号'] or 0))))
        identity = hashlib.sha256(wav.encode()).hexdigest()[:16]
        file = encode(wav, f'explore/{identity}')
        exploration.setdefault(group, []).append({
            'region': wav.split('/')[1], 'label': Path(wav).stem,
            'src': file, 'text': ' '.join(x for x in labels if x),
        })
    dump(ROOT/'data/fei-exploration-voices.json', exploration)
    print('Fei exploration', {k:len(values) for k,values in exploration.items()})
    dump(ROOT/'data/character-voices.json', cast)
    dump(ROOT/'data/voice-sources.json', notes)
    js = 'window.overfieldArchiveVoices = ' + json.dumps(archive, ensure_ascii=False, separators=(',', ':')) + ';\n'
    (ROOT/'assets/archive-voices.js').write_text(js, encoding='utf-8')
    print('cast', len(cast), sum(map(len, cast.values())), 'archive', {k:len(v) for k,v in archive.items()})
    print('excluded', dict(missing))


if __name__ == '__main__':
    main()
