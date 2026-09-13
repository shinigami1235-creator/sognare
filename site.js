/* Sognare. Three jobs and nothing else.
 *
 * There is no scroll reveal here on purpose. Marou, To'ak, Mirzam and
 * Dandelion all ship a fade-up system in their stylesheets and all four have
 * it switched off in the live DOM, so every section on this page is fully
 * drawn the moment it enters the viewport.
 */
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* 1. The header turns over from the dark hero to the light page. */
  var head = document.getElementById("head");
  var hero = document.getElementById("top");
  var pending = false;

  function headState() {
    pending = false;
    var limit = hero ? hero.offsetHeight - head.offsetHeight : 80;
    head.classList.toggle("past-hero", window.scrollY > limit);
  }
  function queueHead() {
    if (!pending) { pending = true; requestAnimationFrame(headState); }
  }
  window.addEventListener("scroll", queueHead, { passive: true });
  window.addEventListener("resize", queueHead, { passive: true });
  headState();

  /* 2. The menu, below 1080px. */
  var burger = document.getElementById("burger");
  var nav = document.getElementById("nav");

  function closeNav() {
    nav.classList.remove("open");
    burger.setAttribute("aria-expanded", "false");
  }

  burger.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    burger.setAttribute("aria-expanded", open ? "true" : "false");
  });

  nav.addEventListener("click", function (e) {
    if (e.target.tagName === "A" && window.innerWidth <= 1080) closeNav();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeNav();
  });

  document.addEventListener("click", function (e) {
    if (!nav.classList.contains("open")) return;
    if (!nav.contains(e.target) && !burger.contains(e.target)) closeNav();
  });

  /* 3. The ticker needs its content twice over to loop without a seam. */
  var tick = document.getElementById("tick");
  if (tick && !reduce) tick.innerHTML += tick.innerHTML;
})();
