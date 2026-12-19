"""Rebuild the self-contained HTML after editing the source files."""
from pathlib import Path
root = Path(__file__).resolve().parent
src = root / "src"
html = (src / "ui.html").read_text(encoding="utf-8")
for marker, filename in [("/* CORE */", "core.js"), ("/* APP */", "app.js")]:
    assert html.count(marker) == 1
    html = html.replace(marker, (src / filename).read_text(encoding="utf-8"))
(root / "index.html").write_text(html, encoding="utf-8")
