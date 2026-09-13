# Stamp a content hash into the address of every stylesheet and script, so a
# browser holding an old copy has never seen the new address.
import hashlib, re, pathlib
site = pathlib.Path(__file__).parent / "site"
html = (site / "index.html").read_text(encoding="utf-8")
for name in ("style.css", "site.js"):
    h = hashlib.sha256((site / name).read_bytes()).hexdigest()[:8]
    html = re.sub(re.escape(name) + r"\?v=[A-Za-z0-9]+", name + "?v=" + h, html)
    print(name, h)
(site / "index.html").write_text(html, encoding="utf-8")
