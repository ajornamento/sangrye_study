"""transcription/site/ 를 인터넷 없이 보는 배포본(폴더 + zip)으로 dist/ 에 묶는다.

  python tools/build_html.py
  python tools/package_offline.py
"""
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "transcription" / "site"
NAME = "사례편람_상례편"
START = """<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<title>사례편람(四禮便覽) 상례편 전자본</title>
<meta http-equiv="refresh" content="0; url=vol3.html">
</head>
<body>
<p><a href="vol3.html">사례편람 상례편 전자본 열기</a></p>
</body>
</html>
"""


def package(site=SITE, dist=ROOT / "dist"):
    """dist/NAME/ 을 새로 만들고 zip 경로를 돌려준다."""
    target = Path(dist) / NAME
    if target.exists():
        shutil.rmtree(target)
    shutil.copytree(site, target)
    (target / "여기서_시작.html").write_text(START, encoding="utf-8")
    return Path(shutil.make_archive(str(target), "zip", root_dir=dist, base_dir=NAME))


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    archive = package()
    print(f"배포본 생성: {archive.with_suffix('')}\n압축 파일: {archive} ({archive.stat().st_size / 1e6:.1f}MB)")
