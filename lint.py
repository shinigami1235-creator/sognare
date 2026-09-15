# -*- coding: utf-8 -*-
"""Pull every user-facing string out of the site and fail on the banned shapes.

    python lint.py
    python lint.py --all     also lint the markdown docs

Reads the page sources in site/_pages, the header and footer in site/_layout.html
and site/_parts, and the strings that only exist inside attributes: alt text,
aria-label, placeholder, title, and the data-notes and data-name the bar detail
panel renders from.

A rule that fires on a line which is actually right means the rule is too wide.
Read the line again before loosening it.
"""
import html
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).parent
SITE = HERE / "site"

# Attributes whose value a visitor reads.
ATTR = re.compile(r'\b(?:alt|aria-label|placeholder|title|data-notes|data-name|data-ingredients|data-made|data-weight|data-cattext)="([^"]*)"')
TAG = re.compile(r"<[^>]+>")
COMMENT = re.compile(r"<!--.*?-->", re.S)
SCRIPT = re.compile(r"<(script|style)\b.*?</\1>", re.S | re.I)

# Sentence-ish split that keeps the punctuation.
SENT = re.compile(r"[^.!?]+[.!?]*")

BANNED_WORDS = [
    "crucial", "vital", "pivotal", "robust", "seamless", "leverage", "delve",
    "underscore", "tapestry", "testament", "showcase", "holistic", "nuanced",
    "myriad", "realm", "elevate", "vibrant", "boasts", "nestled", "stands as",
    "serves as", "immersive", "curated", "bespoke", "groundbreaking",
    "meticulous", "intricate", "interplay", "enduring", "garner", "bolstered",
    "deep dive", "align with", "resonate", "fostering", "encompassing",
]
BANNED_ADVERBS = [
    "simply", "merely", "truly", "actually", "essentially", "fundamentally",
    "arguably", "seamlessly", "effortlessly",
]
TICS = [
    "think of it as", "in other words", "the whole point is", "that is what",
    "which is what", "which is why", "the real question is", "at its core",
    "let's dive", "let's explore", "here's what you need to know",
    "without further ado", "it is important to note", "needless to say",
]
GERUND_TAIL = re.compile(
    r",\s+(ensuring|allowing|highlighting|reflecting|symbolizing|contributing|"
    r"showcasing|fostering|encompassing|enhancing|underscoring|emphasizing|"
    r"cementing|solidifying|marking|creating a|making it)\b", re.I)

# Lines a rule fires on that are right anyway. Each one carries the reason, so
# the list is a record of decisions instead of a way to make the count go down.
ALLOW = {
    "Occasion, quantity, and when you need it":
        "three real form fields, not a forced triple",
    "From a box of three to a few thousand pieces, packed in our black and rose gold bags with a ribbon. Tell us the occasion and we start from there.":
        "a real numeric range, three up to a few thousand",
    "From Dreams to Reality":
        "the brand's own tagline",
    "A short piece on why the matcha bar has a shorter shelf life than the others and what that means for how much we make at a time. Draft covers the tea, how it is stored, and when we bring it back after the last batch sold out. Still needs an ending.":
        "a real list of what the post covers",
    "Break the piece cleanly in half and pay attention to the sound. Chocolate that has been tempered well snaps once, sharp and clean, rather than bending or crumbling first. A soft or dull break usually means the bar has softened and reset since it was made, which is common in a hot climate rather than a sign that it has gone bad.":
        "both halves carry information, a badly tempered bar does bend and people do assume it has spoiled",
}

RULES = []


def rule(name, note):
    def deco(fn):
        RULES.append((name, note, fn))
        return fn
    return deco


@rule("dash", "em or en dash. Use a comma, a full stop, or 'to' in a range.")
def _dash(s):
    return "—" in s or "–" in s


@rule("curly", "curly quote or apostrophe. Use the straight one.")
def _curly(s):
    return any(c in s for c in "‘’“”")


@rule("gloss", "demonstrative gloss. A 'That is / This is' sentence that only labels the one before it.")
def _gloss(s):
    return bool(re.search(r"(?:^|[.!?]\s+)(That is|This is|These are|That's|This's)\b", s))


@rule("negparallel", "negative parallelism. State the positive.")
def _negpar(s):
    return bool(re.search(
        r"\bnot only\b|\bnot just\b|\bnot merely\b|\bit is not\b.*\bit is\b|"
        r"\bit's not\b.*\bit's\b|\bis not a\b.*\bbut a\b|,\s*not\s+(?:the|a|an)\b", s, re.I))


@rule("ratherthan", "'rather than'. Fine when both halves carry information. A tell when nobody thought X.")
def _rather(s):
    return bool(re.search(r"\brather than\b", s, re.I))


@rule("balanced", "balanced state-declaration. 'X and nothing Y', or two halves weighed against each other with no instruction in them.")
def _balanced(s):
    if re.search(r"\band nothing\b", s, re.I):
        return True
    # "A came first and B came after", "A is X and B is Y" with the same verb both sides
    return bool(re.search(r"\b(\w+)\s+came\s+\w+\s+and\s+the\s+\w+\s+\1?\s*came\b", s, re.I)) or \
           bool(re.search(r"^\s*The\s+\w+\s+came\s+first\b", s, re.I))


@rule("splitcontrast", "contrast split into two clipped sentences. Join with while, and, since or rather than.")
def _split(s):
    return bool(re.search(r"[a-z]{3,}\.\s+[A-Z][\w\s]{0,30}\b(?:was|were|is|are|does|do|did|has|have)\s+not\b", s))


@rule("falserange", "false range. 'from X to Y' where X and Y sit on no scale.")
def _range(s):
    return bool(re.search(r"\bfrom\s+\w[\w\s]{0,24}\s+to\s+\w", s, re.I)) and \
           not re.search(r"\b(?:from\s+)?\d|\bTuesday\b|\bMonday\b|\b10am\b|\bfrom\s+the\b|\bfrom\s+our\b|\bfrom\s+farms\b", s, re.I)


@rule("gerundtail", "decorative gerund tail bolted onto a finished clause.")
def _gerund(s):
    return bool(GERUND_TAIL.search(s))


@rule("banned", "AI vocabulary.")
def _banned(s):
    low = s.lower()
    return [w for w in BANNED_WORDS if re.search(r"\b" + re.escape(w) + r"\b", low)]


@rule("adverb", "filler adverb.")
def _adverb(s):
    low = s.lower()
    return [w for w in BANNED_ADVERBS if re.search(r"\b" + w + r"\b", low)]


@rule("tic", "AI tic phrase.")
def _tic(s):
    low = s.lower()
    return [t for t in TICS if t in low]


@rule("three", "possible rule of three. Check whether the third item earns its place.")
def _three(s):
    return bool(re.search(r"\b\w+,\s+\w[\w\s]{0,18},\s+and\s+\w", s))


@rule("copula", "copula avoidance. Use is or has.")
def _copula(s):
    return bool(re.search(r"\b(serves as|stands as|represents a|features a|offers a|boasts)\b", s, re.I))


# ── The verdict tail ────────────────────────────────────────────────────────
# A description says what the thing is, then a short sentence is bolted on the
# end that only passes judgement on it. Every one of these was rejected:
#   "The kaitafi stays crisp."
#   "Tart and sharp, and it finishes clean."
#   "Smoky, and milder than the dark bars."
#   "Bitter first, and the sweetness comes through behind it."
# These were kept, because the second sentence carries a fact instead:
#   "An Italian classic, learned in Asti."
#   "The fruit is carandas, grown here in Iloilo."
# So the test is not length. It is whether the tail is a taste word or a fact.
SENSORY = (r"crisp|crispy|crunchy|smoky|smokey|bitter|sweet|sweeter|tart|sharp|"
           r"rich|richer|smooth|creamy|silky|bright|clean|mild|milder|intense|"
           r"delicate|buttery|nutty|fruity|floral|earthy|balanced|complex|"
           r"velvety|luscious|decadent|indulgent|moreish|heavenly|divine|"
           r"perfect|exquisite|unforgettable")
STATIVE = (r"is|are|was|were|stays|stay|remains|remain|feels|feel|tastes|taste|"
           r"finishes|finish|comes through|goes down|lingers")


def tail_sentences(s):
    """Every sentence after the first. An opening description is allowed to
    use a taste word while it names the thing."""
    parts = [p.strip() for p in SENT.findall(s) if p.strip()]
    return parts[1:]


@rule("openadj", "verdict tail. A sentence opening on a taste word is a judgement. Name what is in it, or stop.")
def _openadj(s):
    return any(re.match(r"(?:" + SENSORY + r")\b", t, re.I) for t in tail_sentences(s))


@rule("verdicttail", "verdict tail. A taste word hung off a stative verb. Give the reader a new fact or end the description.")
def _verdicttail(s):
    pat = r"\b(?:" + STATIVE + r")\s+(?:\w+ly\s+)?(?:" + SENSORY + r")\b"
    return any(re.search(pat, t, re.I) for t in tail_sentences(s))


@rule("guarantee", "reassurance. Saying you handle it personally tells the reader nothing they can act on.")
def _guarantee(s):
    return bool(re.search(
        r"\b(?:myself|personally|rest assured|you can be sure|we promise|we guarantee)\b|"
        r"\bwe\s+\w+(?:\s+(?:it|them))?\s+ourselves\b", s, re.I))


# Lines that must fail, and lines that must pass. A rule that stops matching
# anything is worse than no rule, because the count still reads zero.
KNOWN_BAD = [
    "Pistachio paste and shredded kaitafi in white and milk chocolate. The kaitafi stays crisp.",
    "Philippine cranberry in dark chocolate. Tart and sharp, and it finishes clean.",
    "Roasted green tea in milk chocolate. Smoky, and milder than the dark bars.",
    "Our own beans, roasted in small batches. Bitter first, and the sweetness comes through behind it.",
    "Rolled by hand and turned in cacao powder we press ourselves.",
    "Messages come to me and I answer them myself.",
    "The farm came first and the training came after.",
    "We ship nationwide, ensuring your chocolate arrives in perfect condition.",
    "This is not just chocolate, it is a testament to our craft.",
    "Our meticulous process is a seamless blend of tradition and innovation.",
]
KNOWN_GOOD = [
    "Dark chocolate rolled up with broken biscuit and nuts, chilled, then cut into rounds. An Italian classic, learned in Asti.",
    "Philippine cranberry in dark chocolate. The fruit is carandas, grown here in Iloilo.",
    "We build every box to order.",
    "Tuesday to Sunday, 10am to 6pm. Closed Mondays.",
    "Come in, taste a few, take home what you like.",
    "Cash works at the shop. GCash, Maya or a bank transfer covers anything we send out.",
    "The wet beans sit in wooden boxes for five or six days and we turn them by hand.",
]


def selftest():
    bad = 0
    for line in KNOWN_BAD:
        if not any(fn(line) for _, _, fn in RULES):
            print("SELFTEST: nothing caught a known-bad line:\n  " + line)
            bad += 1
    for line in KNOWN_GOOD:
        if line in ALLOW:
            continue
        hit = [n for n, _, fn in RULES if fn(line)]
        if hit:
            print("SELFTEST: %s fired on a known-good line:\n  %s" % (", ".join(hit), line))
            bad += 1
    return bad


def strings_from_html(path):
    raw = path.read_text(encoding="utf-8")
    out = []
    for m in ATTR.finditer(raw):
        line = raw[:m.start()].count("\n") + 1
        out.append((line, html.unescape(m.group(1)).strip()))
    body = SCRIPT.sub(" ", raw)
    body = COMMENT.sub(" ", body)
    for i, src_line in enumerate(body.split("\n"), 1):
        text = html.unescape(TAG.sub(" ", src_line))
        text = re.sub(r"\s+", " ", text).strip()
        if len(text) > 2:
            out.append((i, text))
    return out


JS_STRING = re.compile(r'"((?:[^"\\\n]|\\.){12,})"')


def strings_from_js(path):
    """Text the script writes into the page. These are read by a visitor the
    same as anything in the markup, and they were escaping the check because
    they do not live in an HTML file."""
    out = []
    for i, line in enumerate(path.read_text(encoding="utf-8").split("\n"), 1):
        if line.lstrip().startswith(("//", "*", "/*")):
            continue
        for m in JS_STRING.finditer(line):
            s = m.group(1)
            if re.search(r"[<>{}]|^[.#\[]|querySelector|addEventListener", s):
                continue          # a selector or a markup fragment, not prose
            if " " in s:
                out.append((i, html.unescape(s)))
    return out


def strings_from_md(path):
    out = []
    for i, line in enumerate(path.read_text(encoding="utf-8").split("\n"), 1):
        if line.strip().startswith(("```", "|", "    ")):
            continue
        t = re.sub(r"[`*_#>\[\]()]", " ", line)
        t = re.sub(r"\s+", " ", t).strip()
        if len(t) > 2:
            out.append((i, t))
    return out


def main():
    do_md = "--all" in sys.argv
    broken = selftest()
    files = sorted((SITE / "_pages").glob("*.html"))
    files += [SITE / "_layout.html", SITE / "_parts" / "shop.html", SITE / "site.js"]
    if do_md:
        files += [SITE / "DEPLOY.md", SITE / "PHOTO-GUIDE.md"]

    hits = 0
    for path in files:
        if not path.exists():
            continue
        if path.suffix == ".md":
            items = strings_from_md(path)
        elif path.suffix == ".js":
            items = strings_from_js(path)
        else:
            items = strings_from_html(path)
        shown = False
        for line, text in items:
            if text in ALLOW:
                continue
            for name, note, fn in RULES:
                got = fn(text)
                if not got:
                    continue
                if not shown:
                    print("\n" + str(path.relative_to(HERE)))
                    shown = True
                extra = "" if got is True else "  " + ", ".join(got)
                print("  %-13s line %-4d %s%s" % (name, line, text[:96], extra))
                print("  %-13s          %s" % ("", note))
                hits += 1
    print("\n%d hit(s), %d broken rule(s)" % (hits, broken))
    return 1 if (hits or broken) else 0


if __name__ == "__main__":
    sys.exit(main())
