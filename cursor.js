// Custom cursor for mouse and trackpad only. Touch screens keep their normal behaviour.
(() => {
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const cursor = document.createElement("div");
  cursor.className = "cursor";
  cursor.setAttribute("aria-hidden", "true");
  // Seven rays, leaving the bottom open, as in the reference "Click" state.
  const rays = [0, 51, 102, 153, -153, -102, -51].filter((a) => Math.abs(a) < 160)
    .map((a) => `<rect x="33" y="0" width="6" height="14" transform="rotate(${a} 36 36)"/>`).join("");
  cursor.innerHTML = `<span class="cursor__shape"></span><svg class="cursor__burst" viewBox="0 0 72 72">${rays}</svg><span class="cursor__label"></span>`;
  document.body.append(cursor);
  const label = cursor.querySelector(".cursor__label");

  // The first match wins, so a button inside a card reads CLICK. Cards react without a word.
  const TARGETS = [
    [".foot__tags li", "DRAG"],
    [".btn, button", "CLICK"],
    ["a", "OPEN"],
    [".card", ""],
  ];

  let x = 0, y = 0, cx = 0, cy = 0, frame = 0, last = 0, burstTimer, leaveTimer;

  const follow = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const k = calm ? 1 : 1 - Math.exp(-28 * dt);
    cx += (x - cx) * k;
    cy += (y - cy) * k;
    cursor.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    frame = Math.abs(x - cx) + Math.abs(y - cy) > 0.1 ? requestAnimationFrame(follow) : 0;
  };

  const setState = (element) => {
    const match = TARGETS.find(([selector]) => element.closest?.(selector));
    const text = match ? match[1] : "";
    clearTimeout(leaveTimer);
    // Wait a moment before fading back, so crossing a small gap does not blink.
    if (!match) {
      leaveTimer = setTimeout(() => { cursor.dataset.state = ""; label.textContent = ""; }, 90);
      return;
    }
    cursor.dataset.state = "hover";
    const changed = label.textContent !== text;
    label.textContent = text;
    if (changed && text && !calm) label.animate([{ opacity: 0, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], { duration: 300, easing: "ease-out" });
  };

  const hide = () => {
    cursor.classList.remove("is-on");
    document.documentElement.classList.remove("has-cursor");
  };

  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || !fine.matches) return hide();
    x = e.clientX;
    y = e.clientY;
    if (!cursor.classList.contains("is-on")) {
      cx = x; cy = y;
      cursor.classList.add("is-on");
      document.documentElement.classList.add("has-cursor");
      setState(e.target);
    }
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(follow); }
  }, { passive: true });
  // Also fires when the page scrolls something new under a still mouse.
  addEventListener("pointerover", (e) => { if (e.pointerType === "mouse") setState(e.target); });
  addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return hide();
    clearTimeout(burstTimer);
    cursor.classList.add("is-click");
  });
  addEventListener("pointerup", () => { burstTimer = setTimeout(() => cursor.classList.remove("is-click"), 220); });
  addEventListener("pointercancel", () => cursor.classList.remove("is-click"));
  document.documentElement.addEventListener("pointerleave", hide);
  addEventListener("blur", () => cursor.classList.remove("is-click"));
})();

// Only the parts of letters inside the cursor circle take the accent colour. Desktop only.
(() => {
  const fine = matchMedia("(hover: hover) and (pointer: fine)");
  const cursor = document.querySelector(".cursor");
  const shape = cursor.querySelector(".cursor__shape");
  const TEXT = ".btn, .brand, .menu a, h1, h2, h3, p, .roles li, .card__tag, .badge__text, .tag__label";
  const split = new WeakMap();
  let lit = new Set(), frame = 0;

  // Wrap each letter the first time the circle reaches its block. Nothing visible changes.
  const lettersOf = (element) => {
    if (split.has(element)) return split.get(element);
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (walker.currentNode.textContent.trim()) nodes.push(walker.currentNode);
    const letters = [];
    nodes.forEach((node) => {
      // Heading letters are already wrapped by the writing animation.
      if (node.parentElement.tagName === "W-C") return letters.push(node.parentElement);
      const group = document.createElement("t-x");
      for (const char of node.textContent) {
        if (!char.trim()) { group.append(char); continue; }
        const letter = document.createElement("t-c");
        letter.textContent = char;
        group.append(letter);
        letters.push(letter);
      }
      node.replaceWith(group);
    });
    split.set(element, letters);
    return letters;
  };

  const touches = (r, x, y, radius) => Math.hypot(x - Math.max(r.left, Math.min(x, r.right)), y - Math.max(r.top, Math.min(y, r.bottom))) < radius;

  const restore = (letter) => {
    letter.classList.remove("in-lens");
    letter.style.removeProperty("background-image");
  };

  const paint = () => {
    const next = new Set();
    const on = cursor.classList.contains("is-on") && fine.matches;
    if (on) {
      const { left: x, top: y } = cursor.getBoundingClientRect();
      const radius = shape.offsetWidth / 2;
      const blocks = [...document.querySelectorAll(TEXT)].filter((el) => touches(el.getBoundingClientRect(), x, y, radius));
      const hits = [];
      blocks.flatMap(lettersOf).forEach((letter) => {
        if (letter.closest(".accent")) return; // already in the accent colour
        const r = letter.getBoundingClientRect();
        if (!touches(r, x, y, radius)) return;
        // Place the circle in the letter's own coordinates, allowing for tilted footer badges.
        const badge = letter.closest(".foot__tags li");
        const angle = parseFloat(badge?.style.transform.match(/rotate\((.+)rad\)/)?.[1]) || 0;
        const dx = x - (r.left + r.width / 2), dy = y - (r.top + r.height / 2);
        const lx = letter.offsetWidth / 2 + dx * Math.cos(angle) + dy * Math.sin(angle);
        const ly = letter.offsetHeight / 2 - dx * Math.sin(angle) + dy * Math.cos(angle);
        const accent = letter.closest(".badge__text") ? "#123d1a" : letter.closest(".foot h2, .foot__lead") ? "#6bcb77" : "#36aa45";
        hits.push([letter, `radial-gradient(circle at ${lx}px ${ly}px, ${accent} ${radius}px, ${getComputedStyle(letter).color} ${radius + 0.5}px)`]);
      });
      hits.forEach(([letter, image]) => {
        letter.style.backgroundImage = image;
        letter.classList.add("in-lens");
        next.add(letter);
      });
    }
    lit.forEach((letter) => { if (!next.has(letter)) restore(letter); });
    lit = next;
    // Keeps following the circle while it moves, grows, or the page scrolls beneath it.
    frame = on ? requestAnimationFrame(paint) : 0;
  };

  addEventListener("pointermove", () => { if (!frame) frame = requestAnimationFrame(paint); }, { passive: true });
})();
