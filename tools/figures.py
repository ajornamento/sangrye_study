"""圖式 쪽 파일(transcription/pages/p*.md)의 배치 주석과 글 블록을 읽는다.

빈 줄로 나눈 블록 하나가 지면의 글자(묶음) 하나다. 배치 정보는 블록 앞 주석에 적는다.

  <!-- 도: 배치 | 원본: p0126.png | 관련: 襲 | 방위: 上北右東 -->   그림 시작(### 제목 앞)
  <!-- 자리: 행2-3 열4 | 틀: 네모 -->                              배치도의 글자 자리(열1이 오른쪽)
  <!-- 선: 벽 | 행3 -->                                            배치도의 가로선
"""
import re
from dataclasses import dataclass, field

import build

KINDS = ("배치", "그림")
FRAMES = ("네모", "칸")
LINES = ("벽", "휘장")
COMMENT = re.compile(r"<!--(.*?)-->", re.S)
CLOSING_TITLE = re.compile(r"^四禮便覽卷之[三四五六]圖式$")


@dataclass
class Block:
    text: str
    page: int
    row: tuple = None  # (시작 행, 칸 수)
    col: tuple = None  # (시작 열, 칸 수). 열1이 오른쪽
    frame: str = None


@dataclass
class Figure:
    title: Block
    kind: str
    images: list
    related: list
    compass: str = None
    pages: list = field(default_factory=list)
    labels: list = field(default_factory=list)
    lines: list = field(default_factory=list)  # [(종류, 행)]


@dataclass
class Chapter:
    heading: Block = None
    figures: list = field(default_factory=list)
    colophon: Block = None


def _attributes(comment, allowed, page):
    """'키: 값 | 키: 값' 주석을 사전으로 바꾼다. 값이 없는 조각은 첫 키의 나머지로 본다."""
    result = {}
    for part in comment.split("|"):
        key, colon, value = part.partition(":")
        key, value = key.strip(), value.strip()
        if not colon:
            key, value = "행", key.removeprefix("행").strip()
        if key not in allowed:
            raise ValueError(f"p.{page}: 모르는 속성 '{part.strip()}'")
        result[key] = value
    return result


def _span(position, axis, page):
    m = re.search(rf"{axis}(\d+)(?:-(\d+))?", position)
    if not m:
        raise ValueError(f"p.{page}: 자리에 {axis} 번호가 없음 '{position}'")
    first, last = int(m.group(1)), int(m.group(2) or m.group(1))
    if first < 1 or last < first:
        raise ValueError(f"p.{page}: 잘못된 {axis} 범위 '{position}'")
    return first, last - first + 1


def _names(value):
    return [v.strip() for v in value.split(",") if v.strip()]


def _new_figure(attrs, title, page):
    kind = attrs.get("도")
    if kind not in KINDS:
        raise ValueError(f"p.{page}: 모르는 도 종류 '{kind}'")
    images = _names(attrs.get("원본", ""))
    if not images:
        raise ValueError(f"p.{page}: 원본 이미지가 없음 ({title.text})")
    return Figure(title, kind, images, _names(attrs.get("관련", "")), attrs.get("방위"), [page])


def _check_overlap(figure):
    taken = {}
    for label in figure.labels:
        for r in range(label.row[0], sum(label.row)):
            for c in range(label.col[0], sum(label.col)):
                if (r, c) in taken:
                    raise ValueError(
                        f"p.{label.page}: 행{r} 열{c} 에서 '{label.text}' 와 '{taken[r, c]}' 의 자리가 겹침"
                    )
                taken[r, c] = label.text


def parse(pages, numbers):
    """pages {쪽 번호: 파일 내용} 에서 numbers 순서의 圖式 쪽을 읽어 Chapter 를 돌려준다."""
    chapter = Chapter()
    figure = None
    for number in numbers:
        for chunk in re.split(r"\n{2,}", pages[number]):
            opening = position = None
            for m in COMMENT.finditer(chunk):
                comment = m.group(1).strip()
                if comment.startswith("도:"):
                    opening = _attributes(comment, ("도", "원본", "관련", "방위"), number)
                elif comment.startswith("자리:"):
                    position = _attributes(comment, ("자리", "틀"), number)
                elif comment.startswith("선:"):
                    line = _attributes(comment, ("선", "행"), number)
                    if figure is None or line["선"] not in LINES:
                        raise ValueError(f"p.{number}: 모르는 선 '{comment}'")
                    figure.lines.append((line["선"], _span("행" + line.get("행", ""), "행", number)[0]))

            text = build.body_of(chunk)
            if not text:
                continue
            block = Block(text, number)
            if text.startswith("## "):
                chapter.heading = block
            elif text.startswith("### "):
                if opening is None:
                    raise ValueError(f"p.{number}: 그림 제목 앞에 '도:' 주석이 없음 ({text})")
                figure = _new_figure(opening, block, number)
                chapter.figures.append(figure)
            elif CLOSING_TITLE.match(text):
                chapter.colophon = block
            else:
                if figure is None:
                    raise ValueError(f"p.{number}: 그림 밖의 글 '{text[:20]}'")
                if figure.pages[-1] != number:
                    figure.pages.append(number)
                    # 두 쪽에 걸친 그림의 원본은 첫 쪽의 주석에 모두 적는다.
                if figure.kind == "배치":
                    if position is None:
                        raise ValueError(f"p.{number}: 배치도의 글에 자리 주석이 없음 '{text[:20]}'")
                    block.row = _span(position["자리"], "행", number)
                    block.col = _span(position["자리"], "열", number)
                    block.frame = position.get("틀")
                    if block.frame and block.frame not in FRAMES:
                        raise ValueError(f"p.{number}: 모르는 틀 '{block.frame}'")
                elif position is not None:
                    raise ValueError(f"p.{number}: 그림 종류에는 자리를 적지 않음 '{text[:20]}'")
                figure.labels.append(block)
    for fig in chapter.figures:
        if fig.kind == "배치":
            _check_overlap(fig)
    return chapter
