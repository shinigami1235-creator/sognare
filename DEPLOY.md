# Putting the site on GitHub Pages

The site ends up at **https://shinigami1235-creator.github.io/sognare/**

You have eleven repos already and none of them is called `sognare`, so this
makes a new one.

## Before anything, read this

**Never use GitHub's "Add file, Upload files" button for this site.** The
browser uploader flattens folders. This site keeps images in
`assets\products\` and `assets\site\`, and the uploader would dump those files
into the root instead, which 404s every product photograph and the logo. Push
with git, every time, including for a one line change later.

**The repo is public.** All eleven of your others are, and GitHub Pages needs a
public repo on a free account. Anything you put in the `site` folder goes on
the internet where anyone can read it, so keep the questionnaire PDF, the
original photos and anything else private in the parent folder rather than in
`site`.

**Nothing below deletes or moves any of your files.** `git init` adds one
hidden folder called `.git` inside `site` and changes nothing else. The rest
either reads files or uploads copies.

---

## Step 1. Check git is installed

Open Command Prompt. Press the Windows key, type `cmd`, press Enter. Paste
this:

```
git --version
```

A version number means you have it, so go to step 2.

`'git' is not recognized` means you do not. Download it from
https://git-scm.com/download/win, run the installer, and click Next through
every screen without changing anything. Close Command Prompt, open a new one,
and run the check again.

## Step 2. Tell git who you are

Only needed once on this machine. Skip it if you have pushed from here before.

```
git config --global user.name "Gid"
git config --global user.email "shinigami1235@gmail.com"
```

## Step 3. Make the empty repo on GitHub

1. Go to https://github.com/new
2. Repository name: `sognare`
3. Leave it **Public**
4. Do **not** tick "Add a README file", and leave .gitignore and licence set to
   None. A repo with a file already in it makes the first push fail.
5. Click **Create repository**
6. Leave that page open

## Step 4. Push

Paste these one at a time rather than all at once, and read what each one says
before running the next.

```
cd "C:\Users\User\Documents\Sognare Website\site"
```

```
dir
```

You should see `index.html`, `style.css`, `site.js`, `build.py`,
`PHOTO-GUIDE.md`, `DEPLOY.md` and an `assets` folder. If you do not, you are in
the wrong folder and the `cd` line did not work.

```
dir assets\products
```

You should see four jpg files. **If this comes back empty, stop here.** A
pasted block keeps running even after a line fails, so carrying on from a wrong
folder commits a broken site while git prints nothing red at all.

```
git init
git branch -M main
git add -A
git commit -m "Sognare site, first build"
git remote add origin https://github.com/shinigami1235-creator/sognare.git
git push -u origin main
```

The first push opens a browser window asking you to sign in to GitHub. That is
normal. Sign in, allow it, and the push finishes on its own.

## Step 5. Turn on Pages

1. Go to https://github.com/shinigami1235-creator/sognare/settings/pages
2. Under **Source**, choose **Deploy from a branch**
3. Branch: `main`, folder: `/ (root)`
4. Click **Save**

Give it two or three minutes, then open
https://shinigami1235-creator.github.io/sognare/

## Step 6. Check it actually worked

A clean push only proves the files reached GitHub. Look at the live page and
check three things:

1. The photographs in the collection appear. If the boxes are empty, the
   `assets` folders did not upload in the right shape.
2. The logo appears in the header.
3. The menu opens when you make the window narrow.

---

## Pushing a change later

Once the repo exists, every future update is three lines:

```
cd "C:\Users\User\Documents\Sognare Website\site"
git add -A
git commit -m "say what changed"
git push
```

If you edited `index.html`, `style.css` or `site.js` by hand, run `python
build.py` first. It puts a new content hash in the addresses of the stylesheet
and the script, so a browser holding an old copy fetches the new one instead of
serving what it already has.

## One thing to do before you tell anyone the address

`index.html` currently carries this line near the top:

```html
<meta name="robots" content="noindex, nofollow">
```

It keeps the page out of Google while four of the photographs are borrowed
stock and the inquiry form still posts to `YOUR_FORM_ID`. Delete that line once
the real photographs are in and the form has a real Formspree id.

The form needs a free account at https://formspree.io. It gives you an id that
looks like `xyzabcde`, and you put it in place of `YOUR_FORM_ID` in
`index.html`. Until then the form looks fine and sends nowhere.
