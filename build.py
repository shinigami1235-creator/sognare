# Builds the site and stamps a content hash into the address of the stylesheet
# and the script, so a browser holding an old copy has never seen the new
# address and there is nothing stale for it to serve.
#
# Run it after editing anything:
#     python build.py
#
# Edit page content in site/_pages/. Edit the header, the nav and the footer in
# site/_layout.html, once, and every page picks the change up. The files this
# writes out (index.html, collection/index.html and so on) are generated, so an
# edit made directly to one of them is lost on the next run.

import hashlib
import pathlib
import re

HERE = pathlib.Path(__file__).parent
site = HERE / "site"
if not site.is_dir():
    site = HERE

PAGES = [
    dict(src="index", out="index.html", rel="./", path="", nav=None,
         title="Sognare | Artisanal chocolate from our own cacao farm, Cabatuan, Iloilo",
         desc="Bean to bar chocolate from our own cacao farm in Cabatuan, Iloilo. "
              "Made by hand in small batches by an Ilongga chocolatier trained in Asti, Italy."),

    dict(src="collection", out="collection/index.html", rel="../", path="collection/",
         nav="collection", shop=True, head=" past-hero",
         title="The Collection | Sognare Artisanal Chocolate",
         desc="Twelve bars, truffles, chocolate salami, cacao powder, tablea and drip coffee, "
              "made by hand in Cabatuan, Iloilo."),

    dict(src="story", out="story/index.html", rel="../", path="story/",
         nav="story", head=" past-hero",
         title="Our Story | Sognare Artisanal Chocolate",
         desc="The family cacao farm in Cabatuan, the training in Asti, and the four steps "
              "between a pod on the tree and a wrapped bar."),

    dict(src="gifting", out="gifting/index.html", rel="../", path="gifting/",
         nav="gifting", head=" past-hero",
         title="Gift Boxes and Wholesale | Sognare Artisanal Chocolate",
         desc="Gift boxes any size, corporate hampers from 10,000 pesos, and wholesale "
              "supply for hotels, cafes and shops in Iloilo."),

    dict(src="visit", out="visit/index.html", rel="../", path="visit/",
         nav="visit", head=" past-hero",
         title="Visit the Shop | Sognare Artisanal Chocolate",
         desc="Come and taste it in Cabatuan, Iloilo. Open Tuesday to Sunday, 10am to 6pm, "
              "closed Mondays. Farm visits by arrangement."),

    dict(src="journal", out="journal/index.html", rel="../", path="journal/",
         nav=None, head=" past-hero",
         title="Journal | Sognare Artisanal Chocolate",
         desc="Notes from the kitchen in Cabatuan, Iloilo."),

    dict(src="tasting", out="tasting/index.html", rel="../", path="tasting/",
         nav=None, head=" past-hero",
         title="How to Taste a Bar | Sognare Artisanal Chocolate",
         desc="Five steps that show you more of a chocolate bar than eating it "
              "straight off the shelf."),

    # Pages serves this for any address that does not exist, including deep
    # ones, so its links have to be absolute rather than relative.
    dict(src="404", out="404.html", rel="/sognare/", path="", nav=None, head=" past-hero",
         title="Page not found | Sognare",
         desc="Nothing at this address."),
]


def build():
    layout = (site / "_layout.html").read_text(encoding="utf-8")
    shop = (site / "_parts" / "shop.html").read_text(encoding="utf-8")

    for page in PAGES:
        body = (site / "_pages" / (page["src"] + ".html")).read_text(encoding="utf-8")
        html = layout
        for key, value in (
            ("{{TITLE}}", page["title"]),
            ("{{DESC}}", page["desc"]),
            ("{{PATH}}", page["path"]),
            ("{{REL}}", page["rel"]),
            ("{{HEADCLASS}}", page.get("head", "")),
            ("{{BODYCLASS}}", page.get("bodyclass", "")),
            ("{{HEADEXTRA}}", page.get("headextra", "")),
            ("{{BODYEXTRA}}", shop if page.get("shop") else ""),
            ("{{BODY}}", body),
        ):
            html = html.replace(key, value)

        # aria-current marks the nav item for the page you are on.
        for name in ("collection", "story", "gifting", "visit"):
            mark = ' aria-current="page"' if page.get("nav") == name else ""
            html = html.replace("{{A_" + name.upper() + "}}", mark)

        target = site / page["out"]
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(html, encoding="utf-8")
        print("  built", page["out"])


def stamp():
    digest = {}
    for name in ("style.css", "site.js"):
        digest[name] = hashlib.sha256((site / name).read_bytes()).hexdigest()[:8]
        print(name, digest[name])

    for page in PAGES:
        target = site / page["out"]
        text = target.read_text(encoding="utf-8")
        for name, h in digest.items():
            text = re.sub(r"(\.\./|/sognare/)?" + re.escape(name) + r"\?v=[A-Za-z0-9]+",
                          lambda m, n=name, hh=h: (m.group(1) or "") + n + "?v=" + hh,
                          text)
        target.write_text(text, encoding="utf-8")


if __name__ == "__main__":
    build()
    stamp()
    print("done")
