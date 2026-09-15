# Working on the site, and pushing it

Live at **https://shinigami1235-creator.github.io/sognare/**
Repo `shinigami1235-creator/sognare`, public, Pages serving `main` from the root.

## Read this before you edit anything

**Never use GitHub's "Add file, Upload files" button.** The browser uploader
flattens folders, and this site keeps images in `assets\products\` and
`assets\site\`. Using it would 404 every product photograph and the logo. Push
with git, every time, including for a one word change.

**The pages are generated.** `index.html`, `collection\index.html` and the rest
are written by `build.py` and overwritten every time it runs. An edit made
straight into one of them is gone on the next build.

## Where to change what

| To change | Edit |
|---|---|
| Words on a page | `_pages\<page>.html` |
| The menu, the logo, the footer | `_layout.html`, once, and every page picks it up |
| Colours, type, spacing, motion | `style.css` |
| How the page behaves | `site.js` |
| A page title or description | the `PAGES` list near the top of `build.py` |
| The gift box bar and the bar detail panel | `_parts\shop.html` |

Then run these two in the site folder:

```
python lint.py
python build.py
```

`lint.py` reads every line a visitor sees, in the pages and in `site.js`, and
fails on the writing shapes
you have rejected before: em dashes, balanced state-declarations, negative
parallelisms, demonstrative glosses, AI vocabulary, gerund tails. It checks
itself against known-bad and known-good lines each run, so a rule cannot rot
into one that matches nothing. A line it flags that is actually right goes in
the ALLOW list at the top of the file, with the reason written next to it.

It rewrites the pages and puts a fresh content hash in the addresses of the
stylesheet and the script, so a browser holding an old copy fetches the new one
instead of serving what it already has. Skip it and your change may not show up.

## Pushing

```
cd "C:\Users\User\Documents\Sognare Website\site"
```
```
python build.py
```
```
git add -A
git commit -m "say what changed"
git push
```

Two or three minutes later the live site has it. The first push of a session
may open a browser window asking you to sign in to GitHub.

**If a command prints something red, stop and read it before running the next
one.** A pasted block keeps going after a line fails, which is how a broken
state gets committed with git output that looks clean.

## Checking it worked

A clean push only proves the files reached GitHub. Open the live site and check:

1. The photographs in the collection appear.
2. The logo appears in the header.
3. The menu opens when you make the window narrow.

## Before you tell anyone the address

`_layout.html` carries this line, so it is on every page:

```html
<meta name="robots" content="noindex, nofollow">
```

It keeps the site out of Google while four of the photographs are borrowed
stock and the inquiry form still posts to `YOUR_FORM_ID`. Delete that one line
and rebuild once both of those are real.

The form needs a free account at https://formspree.io. It gives you an id that
looks like `xyzabcde`, which replaces `YOUR_FORM_ID` in `_pages\gifting.html`.

Until you put that id in, pressing Send keeps what the visitor typed on screen
and points them at Messenger and the email address instead of posting to a
dead address. Putting the id in switches that off on its own, and the form
starts sending, showing Sending, then Sent, without leaving the page.

## The pages

```
/                  the hero, three bars, and one line each on the farm,
                   gifting and the shop
/collection/       twelve bars, the filter, the pantry, the gift box
/story/            the farm, the four steps, Asti, the awards
/gifting/          gift boxes, corporate, wholesale, the inquiry form
/visit/            address, hours, map, stockists
/journal/          drafts, not written yet
/tasting/          finished
404.html           served for any address that does not exist
```
