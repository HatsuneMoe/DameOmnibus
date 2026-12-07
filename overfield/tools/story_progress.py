#!/usr/bin/env python3
"""Generate the OverField narrative progress report without dependencies."""
from __future__ import annotations

import argparse
from collections import Counter
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.parse import parse_qs, quote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
HEADER = re.compile(r"^【(.+)】\s*$")
SCOPES = (
    ("主线", tuple(f"C{i:02d}" for i in range(10))),
    ("外传", tuple(f"S{i:02d}" for i in range(1, 5))),
    ("活动与玩法", ("Activity", "Gameplay")),
)
KINDS = {"key": "关键", "context": "补充", "blocked": "待证"}
PAGES = ("index.html", "story.html")
ARCHIVED_CITATIONS = "data/story-citations-archive.json"
READER = "https://hatsunemoe.github.io/DameOmnibus/overfield/reader.html"


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.links = []
        self.catalog = []
        self.in_catalog = False
        self.feed(source)
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "script" and attrs.get("id") == "source-data":
            self.in_catalog = True
        if tag == "a" and attrs.get("href"):
            self.links.append(attrs["href"])

    def handle_endtag(self, tag):
        if tag == "script":
            self.in_catalog = False

    def handle_data(self, data):
        if self.in_catalog:
            self.catalog.append(data)


def read(relative):
    return (ROOT / relative).read_text(encoding="utf-8-sig")


def unique_object(pairs):
    result = {}
    for k, v in pairs:
        if k in result:
            raise ValueError(f"JSON 键重复：{k}")
        result[k] = v
    return result


def unique_json(source):
    return json.loads(source, object_pairs_hook=unique_object)


def parse_scenes(source, book):
    result = {}
    active = None
    for line in source.splitlines():
        match = HEADER.fullmatch(line)
        if match:
            active = match.group(1)
            if active in result:
                raise ValueError(f"原文场景 ID 重复：{book}/{active}")
            result[active] = []
        elif active is not None and line.strip():
            result[active].append(line.strip())
    if not result or any(not lines for lines in result.values()):
        raise ValueError(f"原文没有场景，或有空场景：{book}")
    return result


def cite_links(inventory):
    found = {book: set() for book in inventory}
    errors = []
    sources = [(page, Page(read(page)).links) for page in PAGES]
    sources.append((ARCHIVED_CITATIONS, [row["href"] for row in unique_json(read(ARCHIVED_CITATIONS))["citations"]]))
    for page, links in sources:
        for href in links:
            url = urlsplit(href)
            if url.scheme or url.netloc or url.path not in {"reader.html", "./reader.html"}:
                continue
            params = parse_qs(url.fragment, keep_blank_values=True)
            book = params.get("file", [None])[0]
            scene = params.get("scene", [None])[0]
            if book not in inventory or scene is None:
                continue  # Whole-book and non-dialogue collections are not this metric.
            lines = inventory[book].get(scene)
            prefix = params.get("quote", [""])[0].lstrip()
            if lines is None or (prefix and sum(line.startswith(prefix) for line in lines) != 1):
                errors.append((page, book, scene))
                continue
            found[book].add(scene)
    return found, errors


def render():
    catalog = unique_json("".join(Page(read("reader.html")).catalog))
    inventory = {
        book: parse_scenes(read(catalog[book]), book)
        for _, books in SCOPES for book in books
    }
    cited, errors = cite_links(inventory)
    ledger = unique_json(read("data/story-review.json"))
    focus = ledger["focus"]
    if focus not in inventory:
        raise ValueError(f"试点篇目不在范围内：{focus}")
    reviews = {book: {} for book in inventory}
    for full_id, entry in ledger["reviews"].items():
        book, delimiter, scene = full_id.partition("/")
        lines = inventory.get(book, {}).get(scene)
        if not delimiter or lines is None:
            raise ValueError(f"台账有不存在的场景：{full_id}")
        kind = entry.get("kind")
        note = entry.get("note", "").strip()
        anchor = entry.get("anchor", "").strip()
        if kind not in KINDS or not note:
            raise ValueError(f"台账缺有效分类或说明：{full_id}")
        if anchor and sum(anchor in line for line in lines) != 1:
            raise ValueError(f"台账原文锚点不能唯一定位：{full_id}")
        if kind != "blocked" and not anchor:
            raise ValueError(f"已分拣场景缺原文锚点：{full_id}")
        reviews[book][scene] = entry

    def counts(book):
        return Counter(entry["kind"] for entry in reviews[book].values())

    def columns(n, c, state):
        return f"{n} | {c} | {state['key'] + state['context']}/{n} | {state['blocked']} | {n - sum(state.values())}"

    output = [
        "# OverField 剧情整理进度",
        "",
        "<!-- 由 tools/story_progress.py 生成；别手改。 -->",
        "",
        f"**最近复核：{focus}。**",
        "",
        "这里量的是当前仓库的对白导出，不是原游戏完整度。",
        "「已有引用」包含现行页面与旧剧情整理归档中能定位的场景，不等于已在页面展示或完成分拣。",
        "「已分拣」指有逐段判断、说明和可定位原文。待证另列，不计入已分拣。",
        "未登记表示没有台账记录，不代表此前没人读过。",
        "",
        "| 范围 | 导出场景 | 已有引用 | 已分拣 | 待证 | 未登记 |",
        "| --- | ---: | ---: | ---: | ---: | ---: |",
    ]
    for group, books in SCOPES:
        combined = sum((counts(book) for book in books), Counter())
        output.append(f"| **{group}** | {columns(sum(len(inventory[b]) for b in books), sum(len(cited[b]) for b in books), combined)} |")
        for book in books:
            output.append(f"| [{book}]({READER}#file={book}) | {columns(len(inventory[book]), len(cited[book]), counts(book))} |")
    reviewed_books = [book for book in inventory if reviews[book]]
    if reviewed_books:
        output += ["", "逐段台账：" + " · ".join(f"[{book}](#{book.lower()}逐段台账)" for book in reviewed_books)]
    for book in reviewed_books:
        output += [
            "",
            f"## {book}：逐段台账",
            "",
            "原文顺序不等于游戏中的解锁或触发顺序。",
            "",
            "| 场景 | 分拣 | 被引用 | 说明 |",
            "| --- | --- | --- | --- |",
        ]
        for scene in inventory[book]:
            if scene not in reviews[book]:
                continue
            entry = reviews[book][scene]
            label = KINDS[entry["kind"]]
            note = entry["note"].replace("|", "&#124;").replace("\n", " ")
            output.append(f"| [{scene}]({READER}#file={book}&scene={quote(scene, safe='')}) | {label} | {'是' if scene in cited[book] else ''} | {note} |")
    if errors:
        output += ["", "## 现有引用需要核对", ""]
        output += [f"- {page} → `{book}/{scene}`：找不到场景或引句不能唯一定位。" for page, book, scene in sorted(set(errors))]
    output += [
        "",
        "## 怎么更新",
        "",
        "只改 [分拣台账](data/story-review.json)，不重复抄对白。以 `篇目/场景 ID` 为键：",
        "`key` 为关键情节，`context` 为补充内容，两者都要有 `note` 和足以定位的一段 `anchor`；",
        "`blocked` 的 `note` 写清缺什么证据。没有判断的场景不要提前占位。",
        "",
        "在仓库根目录运行 `python3 overfield/tools/story_progress.py` 重建；",
        "加 `--check` 检查提交的报告是否仍与原文、引用和台账一致。",
        "书籍、录音、人物和映像各有自己的计数方式，不塞进这一张表的分母。",
        "",
    ]
    return "\n".join(output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="check without writing")
    options = parser.parse_args()
    output = ROOT / "PROGRESS.md"
    try:
        report = render()
    except (KeyError, ValueError, OSError) as exc:
        parser.exit(1, f"进度检查失败：{exc}\n")
    if options.check:
        if not output.exists() or read("PROGRESS.md") != report:
            parser.exit(1, "PROGRESS.md 已过期；请重建。\n")
    else:
        with output.open("w", encoding="utf-8", newline="\n") as handle:
            handle.write(report)


if __name__ == "__main__":
    main()
