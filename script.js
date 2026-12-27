// Set where each link goes: a section id ("#about"), a page or a full URL.
const LINKS = {
  home: "#home",
  about: "#about",
  projects: "#projects",
  contact: "#contact",
};

document.querySelectorAll("[data-link]").forEach((el) => {
  el.href = LINKS[el.dataset.link];
});

// Add each project's case study or live URL here.
const PROJECT_LINKS = { audio: "", rono: "", f4c: "" };

document.querySelectorAll("[data-project]").forEach((el) => {
  const url = PROJECT_LINKS[el.dataset.project];
  if (url) el.href = url;
});

const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Photos fade in as they enter the viewport. Text other than headings stays still.
const photos = document.querySelector(".about__photos");
if (photos && "IntersectionObserver" in window && !reduceMotion) {
  photos.classList.add("reveal");
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    photos.classList.add("is-visible");
    observer.disconnect();
  }, { threshold: 0.15 }).observe(photos);
}

// Headings are written letter by letter, following the scroll position.
if (!reduceMotion) {
  const SPEED = 20; // most letters written per second, so fast scrolling still looks calm
  const headings = [...document.querySelectorAll(".intro h1, .about h2, .work h2, .foot h2")].map((el) => {
    el.setAttribute("aria-label", el.textContent.replace(/\s+/g, " ").trim());
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const chars = [];
    nodes.forEach((node) => {
      const parts = document.createDocumentFragment();
      for (const letter of node.textContent) {
        if (!letter.trim()) { parts.append(letter); continue; }
        const span = document.createElement("w-c"); // custom tag, so heading span styles do not apply
        span.className = "char";
        span.setAttribute("aria-hidden", "true");
        span.textContent = letter;
        parts.append(span);
        chars.push(span);
      }
      node.replaceWith(parts);
    });
    // Gradient words: give each letter its own shade of the same gradient.
    el.querySelectorAll(".accent").forEach((accent) => {
      const from = el.closest(".work") ? [59, 185, 75] : [68, 222, 91], to = [54, 170, 69];
      const letters = accent.querySelectorAll(".char");
      accent.style.background = "none";
      letters.forEach((c, i) => {
        const t = i / Math.max(1, letters.length - 1);
        c.style.color = `rgb(${from.map((v, k) => Math.round(v + (to[k] - v) * t))})`;
      });
    });
    return { el, chars, target: 0, shown: 0 };
  });

  let frame = 0, last = 0;
  const write = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    let busy = false;
    headings.forEach((h) => {
      if (h.shown >= h.target) return;
      h.shown = Math.min(h.target, h.shown + SPEED * dt);
      h.chars.forEach((c, i) => { if (i < h.shown) c.classList.add("is-written"); });
      busy = busy || h.shown < h.target;
    });
    frame = busy ? requestAnimationFrame(write) : 0;
  };
  const follow = () => {
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
    headings.forEach((h) => {
      const top = h.el.getBoundingClientRect().top;
      // Starts near the bottom edge and is complete once the heading is 30% further up.
      let progress = Math.max(0, Math.min(1, (innerHeight * 0.95 - top) / (innerHeight * 0.3)));
      if (h.el.closest(".hero") || (atEnd && top < innerHeight)) progress = 1;
      h.target = Math.max(h.target, progress * h.chars.length);
    });
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(write); }
  };
  addEventListener("scroll", follow, { passive: true });
  addEventListener("resize", follow);
  document.fonts.ready.then(follow);
}

// Smooth scrolling is handled by one library (Lenis). Touch screens keep their native momentum.
const lenis = !reduceMotion && window.Lenis ? new Lenis({ autoRaf: true, lerp: 0.09 }) : null;

document.addEventListener("click", (e) => {
  const link = e.target.closest('a[href^="#"]');
  if (!lenis || !link || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const target = document.getElementById(link.getAttribute("href").slice(1));
  if (!target) return;
  e.preventDefault();
  lenis.scrollTo(target, { duration: 1.2, easing: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2) });
  try { history.pushState(null, "", link.getAttribute("href")); } catch {}
  target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
});

// The logos come out from behind the portrait once it is on screen.
const portrait = document.querySelector(".portrait");
if (portrait && "IntersectionObserver" in window && !reduceMotion) {
  portrait.classList.add("will-emerge");
  new IntersectionObserver(([entry], observer) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    Promise.all([...portrait.querySelectorAll("img")].map((img) => img.decode().catch(() => {})))
      .then(() => portrait.classList.add("is-out"));
  }, { threshold: 0.35 }).observe(portrait);
}

// Line the dark footer grid up with the page grid, so it continues without a jump.
const foot = document.querySelector(".foot");
const alignGrid = () => foot.style.setProperty("--foot-top", `${foot.getBoundingClientRect().top + scrollY}px`);
alignGrid();
addEventListener("resize", alignGrid);
addEventListener("load", alignGrid);
if ("ResizeObserver" in window) new ResizeObserver(alignGrid).observe(document.body);

// Add your profile URLs here.
const SOCIAL_LINKS = { linkedin: "", behance: "" };

document.querySelectorAll("[data-social]").forEach((el) => {
  const url = SOCIAL_LINKS[el.dataset.social];
  if (!url) return;
  el.href = url;
  el.target = "_blank";
  el.rel = "noopener";
});


// Lets the pressed state show on touch screens.
document.addEventListener("touchstart", () => {}, { passive: true });
