// PARSH'S Diner — the moving strip under the hero.
// It runs by itself and can be dragged back or forward (mouse or finger).
// Keyboard: Tab to it and it waits; Left / Right arrows move it.
// With "reduce motion" on, the words stay still. Off screen, it stops.

const strip = document.querySelector("[data-marquee]");
const LOOP = 45000; // ms for one full round

if (strip) {
  const view = strip.querySelector("[data-marquee-window]");
  const track = strip.querySelector("[data-marquee-track]");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // one silent copy of the words, so the loop has no gap
  const copy = track.firstElementChild.cloneNode(true);
  copy.setAttribute("aria-hidden", "true");
  track.append(copy);
  strip.classList.add("is-ready");

  let anim = null;
  let onScreen = true;
  let pointer = null; // the finger or mouse button holding the strip
  let held = false; // keyboard focus is on the strip
  let lastX = 0;
  let lastTime = 0;
  let speed = 0; // px per ms while dragging
  let frame = 0;

  const refresh = () => {
    if (!anim) return;
    if (onScreen && pointer === null && !held && !frame) anim.play();
    else anim.pause();
  };

  // move the words by some pixels (right = back, left = forward)
  const move = (px) => {
    const round = track.scrollWidth / 2;
    const next = anim.currentTime - (px / round) * LOOP;
    anim.currentTime = ((next % LOOP) + LOOP) % LOOP;
  };

  const stopGlide = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  // after letting go, it glides and slows down, then runs again
  const glide = () => {
    let before = performance.now();
    const step = (now) => {
      const ms = Math.min(now - before, 50);
      before = now;
      move(speed * ms);
      speed *= Math.exp(-ms / 260);
      if (Math.abs(speed) > 0.03 && anim) frame = requestAnimationFrame(step);
      else {
        frame = 0;
        refresh();
      }
    };
    frame = requestAnimationFrame(step);
  };

  view.addEventListener("pointerdown", (event) => {
    if (!anim || pointer !== null || event.button !== 0) return;
    stopGlide();
    pointer = event.pointerId;
    view.setPointerCapture(pointer);
    lastX = event.clientX;
    lastTime = event.timeStamp;
    speed = 0;
    strip.classList.add("is-dragging");
    refresh();
  });

  view.addEventListener("pointermove", (event) => {
    if (event.pointerId !== pointer || !anim) return;
    const px = event.clientX - lastX;
    const ms = Math.max(event.timeStamp - lastTime, 1);
    move(px);
    speed = Math.max(-3, Math.min(3, speed * 0.6 + (px / ms) * 0.4));
    lastX = event.clientX;
    lastTime = event.timeStamp;
  });

  const letGo = (event) => {
    if (event.pointerId !== pointer) return;
    pointer = null;
    strip.classList.remove("is-dragging");
    // held still before letting go: no glide
    if (anim && event.type === "pointerup" && event.timeStamp - lastTime < 80) glide();
    refresh();
  };
  view.addEventListener("pointerup", letGo);
  view.addEventListener("pointercancel", letGo);

  view.addEventListener("focus", () => {
    held = view.matches(":focus-visible");
    refresh();
  });
  view.addEventListener("blur", () => {
    held = false;
    refresh();
  });
  view.addEventListener("keydown", (event) => {
    if (!anim || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    held = true;
    refresh();
    move(event.key === "ArrowLeft" ? 80 : -80);
  });

  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    refresh();
  }).observe(strip);

  const setUp = () => {
    stopGlide();
    pointer = null;
    anim?.cancel();
    anim = null;
    if (calm.matches) {
      view.removeAttribute("tabindex");
      view.removeAttribute("role");
      view.removeAttribute("aria-label");
      return;
    }
    view.tabIndex = 0;
    view.setAttribute("role", "group");
    view.setAttribute("aria-label", "Moving text. Use the left and right arrow keys to move it.");
    anim = track.animate([{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }], {
      duration: LOOP,
      iterations: Infinity,
    });
    refresh();
  };
  calm.addEventListener("change", setUp);
  setUp();
}
