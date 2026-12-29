/* Sognare.
 *
 * One scroll listener, rAF gated, feeding every scroll driven effect. Nothing
 * here animates a layout property, so no frame costs a reflow.
 *
 * Nothing pins the page any more. An earlier build held the farm section still
 * for four screen heights while its steps advanced, which took the scroll away
 * from the reader. The steps now advance on a timer and on a click, and the
 * gallery is the browser's own horizontal scrolling.
 *
 * Every effect checks `reduce` first. When the visitor has asked for reduced
 * motion the page is drawn in its finished state and none of this runs.
 */
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine   = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var doc    = document.documentElement;
  var $  = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  /* ══ 1. LOADER ══════════════════════════════════════════════ */

  (function loader() {
    var el = $("#loader");
    if (!el) return;
    if (reduce) { el.parentNode.removeChild(el); return; }

    var seen = false;
    try { seen = sessionStorage.getItem("sognare-seen") === "1"; } catch (e) {}
    if (seen) { el.parentNode.removeChild(el); return; }

    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () { el.classList.add("filling"); });

    var done = false;
    function finish() {
      if (done) return;
      done = true;
      el.classList.add("done");
      document.body.style.overflow = "";
      try { sessionStorage.setItem("sognare-seen", "1"); } catch (e) {}
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1100);
      start();
    }
    // The timeout is the one that matters. A slow connection must never trap
    // anyone behind the panel.
    window.addEventListener("load", function () { setTimeout(finish, 420); });
    setTimeout(finish, 2200);
  })();

  /* ══ 2. CACAO POD CURSOR ════════════════════════════════════ */

  (function cursor() {
    if (reduce || !fine) return;

    // Tip at the top of the box, at (17, 2), body hanging below it. The CSS
    // margin puts that tip on the pointer and rotates the drawing about it.
    var pod = document.createElement("div");
    pod.className = "cursor-pod";
    pod.innerHTML =
      '<div class="pod-art">' +
        '<svg viewBox="0 0 34 46" aria-hidden="true">' +
          '<path class="pod-body" d="M17 2 C25 12 28 26 24 36 C22 41 12 41 10 36 C6 26 9 12 17 2 Z"/>' +
          '<path class="pod-rib" d="M17 5 C14 17 14 28 17 38"/>' +
          '<path class="pod-rib" d="M11.5 13 C9.5 24 11 32 14 38"/>' +
          '<path class="pod-rib" d="M22.5 13 C24.5 24 23 32 20 38"/>' +
          '<path class="pod-stem" d="M17 39 L17 44"/>' +
        '</svg>' +
      '</div><span class="pod-label"></span>';
    var label = $(".pod-label", pod);

    document.body.appendChild(pod);
    document.body.classList.add("cursor-on");

    var mx = innerWidth / 2, my = innerHeight / 2, raf = 0;

    // No easing toward the pointer. The pod is the cursor, so any lag reads as
    // the pointer being somewhere the pod is not.
    function frame() {
      raf = 0;
      pod.style.transform = "translate3d(" + mx + "px," + my + "px,0)";
    }
    function queue() { if (!raf) raf = requestAnimationFrame(frame); }

    document.addEventListener("pointermove", function (e) {
      mx = e.clientX; my = e.clientY; queue();
      // Any move puts the pod back. A stray leave event, from crossing the map
      // iframe or from the page reflowing, used to strand the page with no
      // cursor drawn on it at all until the next real leave and enter.
      if (!document.body.classList.contains("cursor-on")) {
        document.body.classList.add("cursor-on");
      }
    }, { passive: true });

    document.addEventListener("pointerover", function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var read = t.closest(".product-media, .swipe-img, .post-media, .strip-photo, .farm-photo, .hero-photo");
      var over = t.closest("a, button, input, textarea, select, summary, .chip");
      pod.classList.toggle("read", !!read);
      pod.classList.toggle("over", !read && !!over);
      label.textContent = read ? "Look" : "";
    });

    // Only a real departure hides it: another window taking focus, or the
    // pointer going out through the edge of the viewport.
    function hide() { document.body.classList.remove("cursor-on"); }
    addEventListener("blur", hide);
    document.documentElement.addEventListener("mouseleave", function (e) {
      if (!e.relatedTarget) hide();      // null means it left the window
    });
  })();

  /* ══ 3. MENU ════════════════════════════════════════════════ */

  var burger = $("#burger"), nav = $("#nav");
  function closeNav() {
    if (!nav) return;
    nav.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
  }
  if (burger && nav) {
    burger.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      burger.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A" && innerWidth <= 1080) closeNav();
    });
    document.addEventListener("click", function (e) {
      if (nav.classList.contains("open") && !nav.contains(e.target) && !burger.contains(e.target)) closeNav();
    });
  }
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeNav(); });

  /* ══ 4. TICKER ══════════════════════════════════════════════ */

  if (!reduce) $$(".tick-track").forEach(function (t) { t.innerHTML += t.innerHTML; });

  /* ══ 5. REVEALS AND COUNTERS ════════════════════════════════ */

  /* Driven from the scroll loop rather than from an IntersectionObserver. An
   * observer coalesces its callbacks, so a fast scroll can carry an element
   * past the viewport without ever delivering an entry, and a reveal that
   * never fires leaves the content invisible for good. A rect check cannot
   * skip one. */
  var pendingReveal = $$("[data-reveal], [data-wipe], .rise-group");
  var pendingCount  = $$("[data-count]");

  if (reduce) {
    pendingReveal.forEach(function (t) { t.classList.add("in"); });
    pendingReveal = [];
    pendingCount = [];
  }

  function runCount(el) {
    var target = parseFloat(el.getAttribute("data-count"));
    var pre  = el.getAttribute("data-prefix") || "";
    var post = el.getAttribute("data-suffix") || "";
    var t0 = 0, dur = 1400;
    function step(t) {
      if (!t0) t0 = t;
      var p = clamp((t - t0) / dur, 0, 1);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = pre + Math.round(target * e).toLocaleString("en-US") + post;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function sweepReveals(vh) {
    var i, r;
    for (i = pendingReveal.length - 1; i >= 0; i--) {
      r = pendingReveal[i].getBoundingClientRect();
      if (r.top < vh * 0.92) { pendingReveal[i].classList.add("in"); pendingReveal.splice(i, 1); }
    }
    for (i = pendingCount.length - 1; i >= 0; i--) {
      r = pendingCount[i].getBoundingClientRect();
      if (r.top < vh * 0.8 && r.bottom > 0) { runCount(pendingCount[i]); pendingCount.splice(i, 1); }
    }
  }

  /* ══ 6. FILTER, WITH A FLIP RE-LAYOUT ═══════════════════════ */

  (function filter() {
    var bar = $("#filter");
    if (!bar) return;
    var grid  = $("#grid");
    var count = $("#filter-count");
    var cards = $$(".product", grid);

    function apply(want) {
      // Measure where everything is, change what is shown, measure again, then
      // put each card back where it was and let it travel to its new place.
      var first = {};
      cards.forEach(function (c) {
        if (!c.classList.contains("gone")) first[c.dataset.key] = c.getBoundingClientRect();
      });

      var shown = 0;
      cards.forEach(function (c) {
        var ok = want === "all" || (c.dataset.cat || "").split(" ").indexOf(want) > -1;
        c.classList.toggle("gone", !ok);
        if (ok) shown++;
      });
      count.textContent = shown + (shown === 1 ? " bar showing" : " bars showing");

      if (reduce) return;

      cards.forEach(function (c) {
        if (c.classList.contains("gone")) return;
        var last = c.getBoundingClientRect();
        var prev = first[c.dataset.key];
        if (prev) {
          var dx = prev.left - last.left, dy = prev.top - last.top;
          if (!dx && !dy) return;
          c.style.transition = "none";
          c.style.transform = "translate(" + dx + "px," + dy + "px)";
        } else {
          c.style.transition = "none";
          c.style.transform = "translateY(18px)";
          c.style.opacity = "0";
        }
        requestAnimationFrame(function () {
          c.style.transition = "transform .6s var(--ease), opacity .4s var(--ease)";
          c.style.transform = "";
          c.style.opacity = "";
        });
      });
    }

    bar.addEventListener("click", function (e) {
      var b = e.target.closest("button");
      if (!b) return;
      $$("button", bar).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
      apply(b.dataset.filter);
    });

    count.textContent = cards.length + " bars showing";
  })();

  /* ══ 7. PRODUCT SHEET ═══════════════════════════════════════ */

  (function sheet() {
    var dlg = $("#sheet");
    if (!dlg || !dlg.showModal) return;
    var media = $("#sheet-img"), body = $("#sheet-body");

    document.addEventListener("click", function (e) {
      var open = e.target.closest(".product-open");
      if (open) { fill(open.closest(".product")); dlg.showModal(); return; }
      if (e.target.closest(".sheet-close")) dlg.close();
    });

    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });

    function row(term, value) {
      return value ? '<div class="sheet-row"><dt>' + term + "</dt><dd>" + value + "</dd></div>" : "";
    }

    function fill(card) {
      var d = card.dataset;
      var img = $("img", card);
      media.src = img.currentSrc || img.src;
      media.alt = img.alt;
      body.innerHTML =
        '<span class="label">' + d.cattext + "</span>" +
        "<h3>" + d.name + "</h3>" +
        "<p>" + d.notes + "</p>" +
        '<dl class="sheet-rows">' +
          row("Price", d.price) +
          row("Ingredients", d.ingredients) +
          row("Weight", d.weight) +
          row("Made", d.made) +
        "</dl>" +
        '<div class="sheet-actions">' +
          '<a class="btn btn-dark" href="https://m.me/Sognareph.ilo" target="_blank" rel="noopener">' +
          "<span>Ask about this bar on Messenger</span></a>" +
        "</div>";
    }
  })();

  /* ══ 8. GIFT BOX ════════════════════════════════════════════ */

  (function box() {
    var bar = $("#box");
    if (!bar) return;
    var countEl = $("#box-count"), listEl = $("#box-list"), sendEl = $("#box-send");
    var picked = [];

    function render() {
      countEl.textContent = String(picked.length);
      bar.classList.toggle("show", picked.length > 0);
      listEl.textContent = picked.map(function (p) { return p.name; }).join(", ");
      $("#box-note").textContent =
        picked.length < 3 ? "A box of three is the smallest we make"
      : picked.length < 8 ? "A good size for a single gift"
      : "Tell us the headcount and we will price it";

      var lines = picked.map(function (p) { return "- " + p.name + " (" + p.price + ")"; }).join("\n");
      var subject = "Gift box inquiry, " + picked.length + " item" + (picked.length === 1 ? "" : "s");
      var msg = "Hello Sognare,\n\nI would like a gift box with:\n\n" + lines +
                "\n\nOccasion:\nHow many boxes:\nWhen I need them:\n\nThank you.";
      sendEl.href = "mailto:sognare.iloph@gmail.com?subject=" +
        encodeURIComponent(subject) + "&body=" + encodeURIComponent(msg);
    }

    document.addEventListener("click", function (e) {
      var btn = e.target.closest(".add");
      if (btn) {
        var card = btn.closest(".product");
        var key = card.dataset.key;
        var at = picked.map(function (p) { return p.key; }).indexOf(key);
        if (at > -1) { picked.splice(at, 1); btn.setAttribute("aria-pressed", "false"); btn.textContent = "Add to my box"; }
        else { picked.push({ key: key, name: card.dataset.name, price: card.dataset.price });
               btn.setAttribute("aria-pressed", "true"); btn.textContent = "Remove from my box"; }
        render();
        return;
      }
      if (e.target.closest("#box-clear")) {
        picked = [];
        $$(".add").forEach(function (b) { b.setAttribute("aria-pressed", "false"); b.textContent = "Add to my box"; });
        render();
      }
    });
  })();

  /* ══ 9. FARM STEPS ══════════════════════════════════════════ */

  var farm = (function () {
    var nav = $("#step-nav");
    if (!nav) return null;
    var tabs = $$("button", nav);
    var panes = $$(".step-pane");
    var shots = $$(".farm-shot");
    var current = 0, held = 0, timer = 0;

    function show(i) {
      if (i === current) return;
      current = i;
      tabs.forEach(function (b, n) { b.setAttribute("aria-selected", String(n === i)); });
      panes.forEach(function (p, n) {
        p.classList.toggle("on", n === i);
        if (n === i) p.removeAttribute("hidden"); else p.setAttribute("hidden", "");
      });
      // The photograph is the step, so it changes with it.
      shots.forEach(function (s, n) { s.classList.toggle("on", n === i); });
    }

    tabs.forEach(function (b, i) {
      b.addEventListener("click", function () {
        show(i);
        // A click wins over the timer for a while, so the panel does not move
        // on its own under someone who is reading it.
        held = Date.now() + 14000;
      });
      b.addEventListener("keydown", function (e) {
        var n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : -1;
        if (n < 0 || n >= tabs.length) return;
        e.preventDefault();
        show(n); tabs[n].focus(); held = Date.now() + 14000;
      });
    });

    if (!reduce) {
      timer = setInterval(function () {
        if (document.hidden || Date.now() < held) return;
        var r = nav.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;   // off screen, leave it
        show((current + 1) % panes.length);
      }, 5200);
    }
    return { stop: function () { clearInterval(timer); } };
  })();

  /* ══ 10. ONE SCROLL LOOP ════════════════════════════════════ */

  var head     = $("#head");
  var hero     = $("#top");
  var heroImg  = $(".hero-photo img");
  var progress = $("#progress");
  var grounds  = $$("[data-ground]");
  var lastY = 0, ticking = false;

  function onScroll() {
    ticking = false;
    var y = window.scrollY || window.pageYOffset;
    var vh = window.innerHeight;

    if (pendingReveal.length || pendingCount.length) sweepReveals(vh);

    if (progress) {
      var max = doc.scrollHeight - vh;
      progress.style.transform = "scaleX(" + (max > 0 ? clamp(y / max, 0, 1) : 0) + ")";
    }

    // The header turns light once the dark hero has gone by. Inner pages have
    // no hero and start light already.
    if (head) {
      if (hero) head.classList.toggle("past-hero", y > hero.offsetHeight - head.offsetHeight);
      var down = y > lastY && y > vh * 1.2;
      head.classList.toggle("hide", down && !(nav && nav.classList.contains("open")));
    }
    lastY = y;

    if (heroImg && !reduce && y < vh * 1.5) {
      heroImg.style.transform = "translate3d(0," + (y * -0.11) + "px,0)";
    }

    for (var i = 0; i < grounds.length; i++) {
      var r = grounds[i].getBoundingClientRect();
      if (r.top <= vh * 0.5 && r.bottom >= vh * 0.5) {
        var g = grounds[i].dataset.ground;
        doc.style.setProperty("--ground", "var(--" + g + ")");
        doc.classList.toggle("on-dark-zone", g === "night" || g === "night-deep");
        break;
      }
    }
  }

  /* ══ 9b. THE INQUIRY FORM ═══════════════════════════════════ */

  (function inquiry() {
    var form = $("#inquiry");
    if (!form) return;
    var status = $("#inquiry-status");
    var live = form.action.indexOf("YOUR_FORM_ID") === -1;

    function say(text, bad) {
      status.innerHTML = text;
      status.classList.toggle("bad", !!bad);
      status.hidden = false;
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      // No Formspree id yet. Sending would hand the page to a 404 and lose
      // what they typed, so say where to send it instead.
      if (!live) {
        say('The form is not connected yet. Send the same thing to ' +
            '<a href="https://m.me/Sognareph.ilo" target="_blank" rel="noopener">Messenger</a> ' +
            'or <a href="mailto:sognare.iloph@gmail.com">sognare.iloph@gmail.com</a> ' +
            'and we will pick it up there.', true);
        return;
      }

      form.classList.add("sending");
      say("Sending.");
      fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" }
      }).then(function (r) {
        form.classList.remove("sending");
        if (!r.ok) throw new Error(r.status);
        form.reset();
        say("Sent. We will reply on Messenger or by email.");
      }).catch(function () {
        form.classList.remove("sending");
        say('That did not send. Try ' +
            '<a href="https://m.me/Sognareph.ilo" target="_blank" rel="noopener">Messenger</a> ' +
            'or <a href="mailto:sognare.iloph@gmail.com">sognare.iloph@gmail.com</a>.', true);
      });
    });
  })();

  /* ══ 9c. LIVE BARS ══════════════════════════════════════════
     The renderer is 600KB, which is more than the rest of the site put together, so it is not
     part of site.js and it is not fetched on page load. It arrives when a panel is within a
     screen of the viewport, and never at all on a page that has none. Until then the panel is
     its poster image, which is also what it stays as if the fetch fails. */

  (function liveBars() {
    var panels = $$("[data-bar3d]");
    if (!panels.length || !("IntersectionObserver" in window)) return;

    var asked = false;
    function fetchRenderer() {
      if (asked) return;
      asked = true;
      var base = document.body.getAttribute("data-bar3d-base");
      var s = document.createElement("script");
      s.src = (base === null ? "assets/3d/" : base) + "bars3d.js";
      s.defer = true;
      document.body.appendChild(s);
    }

    var io = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) { fetchRenderer(); io.disconnect(); return; }
      }
    }, { rootMargin: "100% 0px" });

    for (var i = 0; i < panels.length; i++) io.observe(panels[i]);
  })();

  function queueScroll() { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }

  function start() {
    window.addEventListener("scroll", queueScroll, { passive: true });
    window.addEventListener("resize", queueScroll, { passive: true });
    onScroll();
    // Images settling can move things into view without a scroll event.
    window.addEventListener("load", queueScroll);
    setTimeout(queueScroll, 700);
  }

  if (!$("#loader")) start();
})();
