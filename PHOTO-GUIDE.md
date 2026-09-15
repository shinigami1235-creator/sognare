# Photographs still to take

Four photographs on the site are borrowed stock and three of your own are worth
reshooting. Each one below gives the shot, the filename it has to be saved as,
and the line to change in `index.html`.

Shoot with a phone. Every shot on this list works on a phone in daylight and
none of them needs a studio.

## The rules that apply to all of them

1. Shoot in daylight, beside a window, with the light coming from the side.
   Direct sun makes a hard shadow with a sharp edge and the wrapper goes white
   where the light hits it.
2. Turn the flash off. A flash flattens the chocolate and puts a bright spot on
   the wrapper.
3. Hold the phone upright for everything on this list except the farm shot, and
   fill the frame with the subject.
4. Wipe the bar or the plate first. The camera picks up fingerprints and cacao
   dust that the eye skips over.
5. Shoot each one five or six times and pick afterwards. One frame is always
   soft.
6. Save as JPEG, at least 1200px on the short side, under 1MB.

## The shots

### 1. The 80% bar, snapped in half

Save as `assets/products/80-dark.jpg`

Break the bar across the middle and stand the two halves up so the broken edge
faces the camera. The rough edge is the shot. Put a dark cloth or a plain dark
tray underneath so the chocolate does not disappear into the background. Get
close enough that the two halves fill most of the frame.

### 2. Chocolate salami, sliced

Save as `assets/products/chocolate-salami.jpg`

Cut three or four rounds and lay them beside the roll with the cut faces
turned toward the camera, so the biscuit and the nuts show. Shoot from a little
above rather than straight down. A plain white or cream plate keeps the
attention on the cut face.

### 3. Truffles, dusted

Save as `assets/products/truffles.jpg`

A small pile in a bowl with three or four loose in front of it. Get close
enough to see the cacao dust sitting on them, which is the part that says they
were rolled by hand.

### 4. Cacao pods on the tree

Save as `assets/farm-pods.jpg`

Shoot this one landscape. Go in the morning before the light gets hard. One or
two pods filling the frame with leaves behind them.

If you can, split a pod open and get the white beans inside with your hands in
the shot. Hands make it read as your farm rather than any farm, and this is the
one photograph on the page that is carrying a claim about who grew the cacao.

This slot currently shows a borrowed photograph with a small caption over the
bottom left corner reading "Stock photograph. Ours goes here." The caption is
there so nothing on the page claims to be your farm while it is not. It is
removed in the same edit that puts your photograph in.

### 4b. The four steps, one photograph each

On the story page, the big picture beside the four steps changes when the step
changes. Three of the four are borrowed and carry the same caption.

Save as, in this order:

```
assets/farm-harvest.jpg    01 Harvest
assets/farm-ferment.jpg    02 Ferment and dry
assets/farm-roast.jpg      03 Roast, winnow, grind
```

All three landscape, the same crop as shot 4.

- **Harvest.** The knife against the trunk, or a cut pod in a hand. If you get
  shot 4 with hands in it, one frame can serve both.
- **Ferment and dry.** The wooden boxes with the beans in them, or the beans
  out in the sun on the drying bed. Shoot down at them so the frame fills.
- **Roast, winnow, grind.** The nibs coming out of the roaster, or the stone
  grinder turning. If the grinder is running, a slower shutter blurs the wheel
  and the rest stays sharp.

Step 04 already uses your own photograph of the matcha bars out of the mould,
so it carries no caption. Reshoot 5 replaces it there too.

### 5. Matcha, reshoot

Save as `assets/products/matcha.jpg`, replacing the file already there

The current photograph is four bare bars on a speckled granite counter under a
flash. The speckles compete with the bar and the flash has flattened the
green. Reshoot it wrapped, beside a window, on a plain surface, the same way as
the other bars.

### 6 and 7. Carrisa Carandas and Hojicha, real bars

Save as `assets/products/carrisa-carandas.jpg` and
`assets/products/hojicha.jpg`, replacing the files already there

Both of these are currently the flat wrapper artwork rather than a photograph
of the bar. They look good and they can stay for now. A photograph of the
wrapped bar standing on a surface will sit better beside the pistachio shot,
which is a real photograph and is the strongest image on the page.

## The crop

Every product image on the page is cropped to 4:5, taller than it is wide.
Shoot with room around the subject so the crop has something to take. The crop
happens in the browser, so you do not have to crop the file yourself.

## Putting a photograph in

Open `index.html` and find the line above the slot, which names the file:

```html
<!-- PLACEHOLDER PHOTO. Replace with assets/products/80-dark.jpg. See photo-guide. -->
```

Below it is an `<img>` tag with a long `https://images.unsplash.com/...`
address in `src` and another in `srcset`. Delete that whole `<img>` tag and put
this in its place, changing the filename and the description to match the shot:

```html
<img src="assets/products/80-dark.jpg" alt="An 80% dark bar snapped in half" width="900" height="1125" loading="lazy">
```

Then delete the comment line above it and the `data-placeholder="80-dark"` from
the `<article>` tag.

**Back up `index.html` before you edit it.** Copy it to `index-backup.html`
first. An edit that removes one character too many stops the page rendering
from that point down, and the copy is how you get back.

After any edit, run `python build.py` in the site folder. It puts a new content
hash in the address of the stylesheet and the script, so a browser holding an
old copy fetches the new one instead of serving what it already has.

## The reviews

The old design carried three empty review slots. They are off the page for now,
because a made up review on a chocolate site is worse than no review at all.

When you have three real ones, send me the screenshots with a first name and a
town for each. Pick one from a bulk order, one from a walk in, and one about a
particular bar.
