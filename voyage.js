const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const scenes = [...document.querySelectorAll(".scene")];
const dotsBox = document.getElementById("dots");
const countEl = document.getElementById("count");
const prev = document.getElementById("prev");
const next = document.getElementById("next");
const mapOverlay = document.getElementById("mapOverlay");
const mapOpen = document.getElementById("mapOpen");
const mapClose = document.getElementById("mapClose");
let cur = 0;
let locked = false;
let animationId = null;

/* ---- Starfield: original drifting starfield and warp effect ---- */
const c = document.getElementById("stars");
const g = c.getContext("2d");
let W = 0, H = 0, stars = [], warp = 0;

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  c.width = Math.floor(W * ratio);
  c.height = Math.floor(H * ratio);
  c.style.width = W + "px";
  c.style.height = H + "px";
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  stars = Array.from({ length: 170 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    z: Math.random() * .9 + .1
  }));
}

function frame() {
  g.clearRect(0, 0, W, H);
  for (const s of stars) {
    s.x -= (0.12 + warp) * s.z * 2;
    if (s.x < 0) {
      s.x = W;
      s.y = Math.random() * H;
    }
    g.fillStyle = `rgba(191,227,255,${0.25 + s.z * 0.75})`;
    g.fillRect(s.x, s.y, warp > 1 ? s.z * warp * 6 : s.z * 1.8, s.z * 1.8);
  }
  warp *= 0.93;
  if (!reduce) animationId = requestAnimationFrame(frame);
}

window.addEventListener("resize", resize);
resize();
if (!reduce) frame();
else {
  /* Draw one static starfield for reduced-motion preferences. */
  for (const s of stars) {
    g.fillStyle = `rgba(191,227,255,${0.25 + s.z * 0.75})`;
    g.fillRect(s.x, s.y, s.z * 1.8, s.z * 1.8);
  }
}

/* ---- Scene navigation ---- */
scenes.forEach((scene, i) => {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", `Go to destination ${i + 1}`);
  button.title = `Destination ${i + 1}`;
  button.addEventListener("click", () => go(i));
  dotsBox.appendChild(button);
});
const dots = [...dotsBox.children];

function countUp(scene) {
  scene.querySelectorAll("[data-count]").forEach(el => {
    const end = Number(el.dataset.count);
    if (reduce) {
      el.textContent = end;
      return;
    }
    const start = performance.now();
    function tick(now) {
      const progress = Math.min((now - start) / 1000, 1);
      el.textContent = Math.round(end * (1 - Math.pow(1 - progress, 3)));
      if (progress < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
}

function go(index) {
  if (index < 0 || index >= scenes.length || index === cur) return;
  cur = index;

  scenes.forEach((scene, i) => {
    const active = i === index;
    scene.classList.toggle("active", active);
    scene.inert = !active;
    scene.setAttribute("aria-hidden", String(!active));
  });

  dots.forEach((dot, i) => {
    dot.classList.toggle("on", i === index);
    if (i === index) dot.setAttribute("aria-current", "step");
    else dot.removeAttribute("aria-current");
  });

  countEl.textContent =
    String(index + 1).padStart(2, "0") + " / " +
    String(scenes.length).padStart(2, "0");

  prev.disabled = index === 0;
  next.disabled = index === scenes.length - 1;
  warp = reduce ? 0 : 14;
  countUp(scenes[index]);
}

prev.addEventListener("click", () => go(cur - 1));
next.addEventListener("click", () => go(cur + 1));
document.querySelectorAll("[data-next]").forEach(button => {
  button.addEventListener("click", () => go(cur + 1));
});

/* Keyboard navigation. Do not hijack keys while the map is open. */
document.addEventListener("keydown", event => {
  if (mapOverlay.classList.contains("open")) {
    if (event.key === "Escape") closeMap();
    return;
  }
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "ArrowRight" || event.key === "ArrowDown") go(cur + 1);
  if (event.key === "ArrowLeft" || event.key === "ArrowUp") go(cur - 1);
  if (event.key.toLowerCase() === "m") openMap();
});

/* Wheel navigation, with a cooldown to prevent skipping several scenes. */
window.addEventListener("wheel", event => {
  if (mapOverlay.classList.contains("open")) return;
  if (event.target.closest("a, button, .timeline, .projects, .skill-grid, .interest-grid")) return;
  if (locked || Math.abs(event.deltaY) < 35) return;
  locked = true;
  go(cur + (event.deltaY > 0 ? 1 : -1));
  window.setTimeout(() => { locked = false; }, 850);
}, { passive: true });

/* Touch swipe navigation. */
let touchStartY = null;
window.addEventListener("touchstart", event => {
  touchStartY = event.touches[0].clientY;
}, { passive: true });

window.addEventListener("touchend", event => {
  if (touchStartY === null || mapOverlay.classList.contains("open")) return;
  const distance = touchStartY - event.changedTouches[0].clientY;
  if (Math.abs(distance) > 65) go(cur + (distance > 0 ? 1 : -1));
  touchStartY = null;
}, { passive: true });

/* ---- Constellation map ---- */
function openMap() {
  mapOverlay.classList.add("open");
  mapOverlay.setAttribute("aria-hidden", "false");
  mapClose.focus();
}
function closeMap() {
  mapOverlay.classList.remove("open");
  mapOverlay.setAttribute("aria-hidden", "true");
  mapOpen.focus();
}
mapOpen.addEventListener("click", openMap);
mapClose.addEventListener("click", closeMap);
mapOverlay.addEventListener("click", event => {
  if (event.target === mapOverlay) closeMap();
});
mapOverlay.querySelectorAll("[data-go]").forEach(button => {
  button.addEventListener("click", () => {
    go(Number(button.dataset.go));
    closeMap();
  });
});

/* ---- Initial state ---- */
scenes.forEach((scene, i) => {
  scene.inert = i !== 0;
  scene.setAttribute("aria-hidden", String(i !== 0));
});
dots[0].classList.add("on");
dots[0].setAttribute("aria-current", "step");
prev.disabled = true;
next.disabled = scenes.length === 1;
countEl.textContent = `01 / ${String(scenes.length).padStart(2, "0")}`;
