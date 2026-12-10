"""권별 페이지로 나눈 전자본(build_html.generate_site) 테스트: python -m unittest discover -s tools"""
import html
import json
import re
import tempfile
import unittest
from pathlib import Path

import build
import build_html
from test_build_html import StrictTagValidator

ROOT = Path(__file__).resolve().parent.parent / "transcription"
VOLS = ("vol3", "vol4", "vol5", "vol6")


class SiteTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = {
            int(p.stem[1:]): p.read_text(encoding="utf-8")
            for p in sorted((ROOT / "pages").glob("p*.md"))
        }
        cls.files = build_html.generate_site(cls.pages)

    def test_makes_one_page_per_volume_plus_guide_and_shared_assets(self):
        self.assertEqual(
            set(self.files),
            {f"{v}.html" for v in VOLS} | {"guide.html", "app.css", "app.js", "search-index.js"},
        )

    def test_each_page_holds_only_its_own_volume_and_is_valid(self):
        seen = []
        for vol in VOLS:
            doc = self.files[f"{vol}.html"]
            validator = StrictTagValidator()
            validator.feed(doc)
            self.assertEqual((validator.errors, validator.stack), ([], []), vol)
            ids = re.findall(r'<span class="page-mark[^"]*" id="p(\d+)"', doc)
            seen += ids
            self.assertEqual(len(re.findall(r'class="volume-section', doc)), 1, vol)
            self.assertEqual(len(ids), len(set(ids)))
            # 같은 페이지 안의 #링크는 모두 그 페이지에 있는 요소를 가리킨다
            all_ids = set(re.findall(r'id="([^"]+)"', doc))
            for target in re.findall(r'href="#([^"]+)"', doc):
                self.assertIn(target, all_ids, f"{vol}: {target}")
        self.assertEqual(len(seen), len(self.pages))
        self.assertEqual(len(set(seen)), len(self.pages))
        self.assertIn('id="p132"', self.files["vol3.html"])
        self.assertNotIn('id="p132"', self.files["vol4.html"])

    def test_tabs_and_sidebar_link_across_volumes(self):
        doc = self.files["vol3.html"]
        self.assertIn('<a class="vol-tab active" href="vol3.html">', doc)
        self.assertIn('<a class="vol-tab" href="vol4.html">', doc)
        self.assertIn('<a class="vol-tab" href="guide.html">', doc)
        self.assertNotIn('data-target="all"', doc)
        # 다른 권의 목차 항목은 그 권 파일로 연결한다
        self.assertRegex(doc, r'<a class="toc-link" href="vol4\.html#[^"]+"')
        self.assertNotIn('href="vol3.html#', doc)
        # 현재 권만 펼쳐 두고, 다른 권은 접어 둔다
        for vol in VOLS:  # 처음에는 목차를 모두 접어 둔다
            self.assertIn(f'<div class="toc-vol-group collapsed" data-vol-id="{vol}">', doc)
        self.assertRegex(doc, r'<li class="toc-item lvl-3 sec-closed"')
        self.assertIn('aria-expanded="false"', doc)
        self.assertNotIn("toc-ko-badge", doc.split("</aside>")[0])

    def test_guide_links_into_the_right_volume_files(self):
        doc = self.files["guide.html"]
        self.assertNotRegex(doc, r'href="#p\d+"')
        self.assertRegex(doc, r'href="vol\d\.html#p\d+"')
        self.assertNotIn("guide-section hidden-vol", doc)
        self.assertIn('<a class="vol-tab active" href="guide.html">', doc)

    def test_pages_share_external_assets_instead_of_inlining_them(self):
        for name in ("vol3.html", "guide.html"):
            doc = self.files[name]
            self.assertIn('<link rel="stylesheet" href="app.css">', doc)
            self.assertIn('<script src="app.js"></script>', doc)
            self.assertNotIn("<style>", doc)
            self.assertNotIn("IntersectionObserver", doc)
        self.assertEqual(self.files["app.css"], build_html.CSS_STYLES)
        self.assertEqual(self.files["app.js"], build_html.JS_SCRIPT)
        # 다른 권의 쪽 번호로 가기 위한 쪽→파일 표
        self.assertIn("window.SARYE", self.files["vol4.html"])
        self.assertIn('[132,193,"vol3.html"]', self.files["vol4.html"].replace(" ", ""))

    def test_translated_labels_in_figures_have_their_own_colour(self):
        css = build_html.CSS_STYLES
        rule = css.split('.fig-cell .ko-block [class*="cartouche"] {')[1].split("}")[0]
        self.assertIn("color: var(--ink-supp)", rule)
        self.assertIn("border-color: var(--ink-supp)", rule)

    def test_figure_images_are_files_not_base64(self):
        doc = self.files["vol3.html"]
        self.assertNotIn("data:image", doc)
        self.assertRegex(doc, r'<img class="fig-img" src="figures/p0126[^"]*\.png"')

    def test_search_index_has_a_plain_text_entry_for_every_page(self):
        index = json.loads(self.files["search-index.js"].removeprefix("window.SARYE_INDEX=").rstrip(";\n"))
        self.assertEqual({e["p"] for e in index}, set(self.pages))
        by_page = {e["p"]: e for e in index}
        self.assertEqual(by_page[132]["v"], "vol3.html")
        self.assertEqual(by_page[126]["v"], "vol3.html")  # 圖式도 그 권에
        self.assertEqual(by_page[212]["v"], "vol4.html")
        for e in index:
            self.assertNotRegex(e["t"], r"[<>]")
            if "빈 면" not in self.pages[e["p"]]:  # 빈 면(괘선만 있는 쪽)은 글이 없다
                self.assertTrue(e["t"].strip(), e["p"])
        self.assertIn("疾病", by_page[132]["t"])
        self.assertIn("정침", by_page[132]["t"])  # 국역도 색인에 들어 있다

    def test_pairs_split_at_goods_and_at_circles_of_long_blocks(self):
        long_note = "甲" * build_html.PAIR_SPLIT_LENGTH
        pairs = build_html.split_pairs(
            f"【牀】〈{long_note}○乙〉【席】〈丙○丁〉", "【평상】〈가○나〉【돗자리】〈다○라〉", jegu=True
        )
        self.assertEqual(
            [ko for _, ko in pairs], ["【평상】〈가", "○나〉", "【돗자리】〈다○라〉"]
        )
        # 나눔 자리 수가 다르면 나누지 않는다
        self.assertEqual(len(build_html.split_pairs(long_note + "○乙", "가")), 1)

    def test_every_editor_note_is_shown_under_its_heading(self):
        for (vol, _, anchor), note in build_html.editor_notes().items():
            doc = self.files[f"{build_html.VOLUME_META[vol]['id']}.html"]
            self.assertIn(build_html.editor_note_html(note), doc, f"{vol} {anchor}: 원문에서 찾지 못했습니다")

    def test_viewer_script_handles_page_mode(self):
        script = build_html.JS_SCRIPT
        self.assertIn("button.vol-tab", script)  # 링크 탭에는 전환 코드를 붙이지 않는다
        self.assertIn("window.SARYE", script)
        self.assertIn("search-index.js", script)
        self.assertNotIn("fetch(", script)  # file:// 로 열어도 동작해야 한다
        self.assertIn("location.hash", script)

    def test_write_site_writes_files_images_and_old_url_redirect(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "site"
            build_html.write_site(self.pages, out)
            for name in ("vol3.html", "app.js", "search-index.js"):
                self.assertTrue((out / name).is_file(), name)
            self.assertTrue((out / "figures" / "p0126.png").is_file())
            old = (Path(tmp) / "sarye_pyeollam.html").read_text(encoding="utf-8")
            self.assertIn("site/", old)
            self.assertIn("location.hash", old)

    def test_old_and_root_entry_points_redirect_to_the_first_volume(self):
        root = build_html.DEFAULT_OUT.parent.parent
        target = build_html.DEFAULT_OUT.relative_to(root).as_posix() + "/vol3.html"
        index = (root / "index.html").read_text(encoding="utf-8")
        self.assertIn(f'content="0; url={target}"', index)
        self.assertIn(f'location.replace("{target}" + location.hash)', index)


if __name__ == "__main__":
    unittest.main()
