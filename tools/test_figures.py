"""figures.py 단위 테스트: python -m unittest discover -s tools"""
import unittest

import figures

PLAN = """<!-- p.126 | 卷三 圖式 1a -->

## 圖式

<!-- 도: 배치 | 원본: p0126.png | 관련: 襲, 小斂 | 방위: 上北右東 -->
### 卒襲爲位之圖

<!-- 자리: 행1 열2 -->
房

<!-- 선: 벽 | 행2 -->

<!-- 자리: 행3-4 열1-3 | 틀: 네모 -->
〔酒〕
〔燭〕〔果〕

<!-- 확인: 度閣 -->
"""


def page(number, body):
    return f"<!-- p.{number} | 卷四 圖式 -->\n\n{body}"


def figure(attrs="도: 배치 | 원본: a.png", body="<!-- 자리: 행1 열1 -->\n房"):
    return page(126, f"<!-- {attrs} -->\n### 圖\n\n{body}")


class ParseFiguresTest(unittest.TestCase):
    def test_reads_figure_attributes_labels_and_lines(self):
        chapter = figures.parse({126: PLAN}, [126])
        self.assertEqual((chapter.heading.text, chapter.heading.page), ("## 圖式", 126))
        (fig,) = chapter.figures
        self.assertEqual(fig.title.text, "### 卒襲爲位之圖")
        self.assertEqual(fig.kind, "배치")
        self.assertEqual(fig.images, ["p0126.png"])
        self.assertEqual(fig.related, ["襲", "小斂"])
        self.assertEqual(fig.compass, "上北右東")
        self.assertEqual(fig.lines, [("벽", 2)])
        first, second = fig.labels
        self.assertEqual((first.text, first.row, first.col, first.frame), ("房", (1, 1), (2, 1), None))
        self.assertEqual(second.text, "〔酒〕\n〔燭〕〔果〕")
        self.assertEqual((second.row, second.col, second.frame), ((3, 2), (1, 3), "네모"))

    def test_figure_continues_onto_the_next_page(self):
        pages = {
            195: page(195, "<!-- 도: 배치 | 원본: a.png, b.png -->\n### 圖\n\n<!-- 자리: 행1 열1 -->\n父"),
            196: page(196, "<!-- 자리: 행1 열2 -->\n母"),
        }
        (fig,) = figures.parse(pages, [195, 196]).figures
        self.assertEqual(fig.pages, [195, 196])
        self.assertEqual([(b.text, b.page) for b in fig.labels], [("父", 195), ("母", 196)])
        self.assertEqual(fig.images, ["a.png", "b.png"])

    def test_picture_labels_need_no_position(self):
        (fig,) = figures.parse({126: figure("도: 그림 | 원본: a.png", "圍九寸\n\n繩纓")}, [126]).figures
        self.assertEqual([b.text for b in fig.labels], ["圍九寸", "繩纓"])

    def test_closing_title_is_kept_apart_from_figures(self):
        chapter = figures.parse({131: page(131, "四禮便覽卷之三圖式")}, [131])
        self.assertEqual(chapter.figures, [])
        self.assertEqual(chapter.colophon.text, "四禮便覽卷之三圖式")

    def assertRejected(self, text, message):
        with self.assertRaisesRegex(ValueError, message):
            figures.parse({126: text}, [126])

    def test_plan_label_without_position_is_rejected(self):
        self.assertRejected(figure(body="房"), "p.126.*자리")

    def test_overlapping_cells_are_rejected(self):
        body = "<!-- 자리: 행1-2 열1 -->\n房\n\n<!-- 자리: 행2 열1 -->\n室"
        self.assertRejected(figure(body=body), "겹")

    def test_unknown_attribute_kind_frame_and_line_are_rejected(self):
        self.assertRejected(figure("도: 배치 | 원본: a.png | 색: 적"), "색")
        self.assertRejected(figure("도: 사진 | 원본: a.png"), "사진")
        self.assertRejected(figure(body="<!-- 자리: 행1 열1 | 틀: 별 -->\n房"), "별")
        self.assertRejected(figure(body="<!-- 선: 강 | 행1 -->"), "강")
        self.assertRejected(figure(body="<!-- 자리: 행1 -->\n房"), "열")

    def test_figure_without_source_image_is_rejected(self):
        self.assertRejected(figure("도: 배치"), "원본")

    def test_label_outside_any_figure_is_rejected(self):
        self.assertRejected(page(126, "房"), "p.126")

    def test_heading_without_figure_attributes_is_rejected(self):
        self.assertRejected(page(126, "### 圖"), "도:")


if __name__ == "__main__":
    unittest.main()
