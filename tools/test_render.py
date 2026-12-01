"""render.py 단위 테스트: python -m unittest discover -s tools"""
import unittest

from PIL import Image

import render


class EnhanceTest(unittest.TestCase):
    def test_paper_becomes_white_ink_black_and_tones_are_few(self):
        img = Image.new("L", (256, 1))
        img.putdata(list(range(256)))
        out = render.enhance(img, black=60, white=170)
        values = list(out.convert("L").tobytes())
        self.assertEqual(values[:61], [0] * 61)
        self.assertEqual(values[170:], [255] * 86)
        self.assertLessEqual(len(set(values)), 4)
        self.assertEqual(values, sorted(values))


if __name__ == "__main__":
    unittest.main()
