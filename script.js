const KEYS_STORE = "currents-keys";

function formatDate(iso) {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

const PALETTES = [
  "linear-gradient(135deg, #e8c547, #b8c94a 55%, #7fcf7a)",
  "linear-gradient(135deg, #f3e08a, #d1b836 50%, #9fbf5a)",
  "linear-gradient(135deg, #a8d58a, #d6cf5a 60%, #e8b547)",
  "linear-gradient(135deg, #cfe3a0, #8fc77a 50%, #d1b836)",
];
const GLYPHS = { "video": "▶", "web app": "◎", "game": "✚", "gift": "✿", "music": "♪", "writing": "✎" };
function hash(t) { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

function makeCard(p, secret) {
  const a = document.createElement("a");
  a.className = "card" + (secret ? " secret" : "");
  a.href = p.link;
  a.innerHTML = `
    ${secret ? '<span class="new">NEW</span>' : ""}
    <div class="thumb"></div>
    <div class="body">
      <div class="meta"><span class="tag"></span><span class="date"></span></div>
      <h2></h2>
      <p></p>
    </div>`;
  const th = a.querySelector(".thumb");
  const pal = PALETTES[hash(p.title) % PALETTES.length];
  th.style.setProperty("--tg", pal);
  th.innerHTML = `<span class="glyph"></span><i></i><b></b>`;
  th.querySelector(".glyph").textContent = GLYPHS[(p.tag || "").toLowerCase()] || "✦";
  th.querySelector("i").textContent = p.tag || "";
  th.querySelector("b").textContent = p.title;
  a.querySelector(".tag").textContent = p.tag || "";
  a.querySelector(".date").textContent = p.date ? formatDate(p.date) : "";
  a.querySelector("h2").textContent = p.title;
  a.querySelector("p").textContent = p.desc || "";
  return a;
}

function renderPublic() {
  const box = document.getElementById("public");
  [...PROJECTS].sort((a, b) => b.date.localeCompare(a.date)).forEach((p) => box.appendChild(makeCard(p, false)));
}

function fromB64(s) {
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

async function decryptEntry(entry, password) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: fromB64(entry.s), iterations: 150000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(entry.i) }, key, fromB64(entry.d));
  return JSON.parse(new TextDecoder().decode(plain));
}

const shown = new Set();

async function tryKey(password) {
  const found = [];
  for (let i = 0; i < LOCKED.length; i++) {
    if (shown.has(i)) continue;
    try {
      found.push({ i, p: await decryptEntry(LOCKED[i], password) });
    } catch (e) {}
  }
  const box = document.getElementById("unlocked");
  found.sort((a, b) => b.p.date.localeCompare(a.p.date)).forEach(({ i, p }) => {
    shown.add(i);
    box.appendChild(makeCard(p, true));
  });
  return found.length;
}

function savedKeys() {
  try { return JSON.parse(localStorage.getItem(KEYS_STORE) || "[]"); } catch (e) { return []; }
}

function saveKey(k) {
  try {
    const keys = savedKeys();
    if (!keys.includes(k)) keys.push(k);
    localStorage.setItem(KEYS_STORE, JSON.stringify(keys));
  } catch (e) {}
}

document.getElementById("keyform").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = document.getElementById("key");
  const msg = document.getElementById("keymsg");
  const k = input.value.trim();
  if (!k) return;
  msg.textContent = "checking...";
  const n = await tryKey(k);
  if (n > 0) {
    saveKey(k);
    msg.textContent = n === 1 ? "something new appeared ✦" : n + " new things appeared ✦";
    input.value = "";
    document.getElementById("unlocked").scrollIntoView({ behavior: "smooth", block: "center" });
  } else {
    msg.textContent = "nothing here for that key.";
    const f = document.getElementById("keyform");
    f.classList.remove("shake");
    void f.offsetWidth;
    f.classList.add("shake");
  }
});

(function currents() {
  const c = document.getElementById("bg");
  const ctx = c.getContext("2d");
  const lines = Array.from({ length: 7 }, (_, i) => ({
    y: 0.12 + i * 0.13,
    amp: 18 + Math.random() * 30,
    freq: 0.002 + Math.random() * 0.003,
    speed: 0.15 + Math.random() * 0.3,
    hue: [50, 75, 110][i % 3],
  }));
  function size() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = innerWidth * dpr;
    c.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function draw(t) {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    for (const l of lines) {
      ctx.beginPath();
      for (let x = 0; x <= innerWidth; x += 8) {
        const y = l.y * innerHeight + Math.sin(x * l.freq + t * 0.001 * l.speed) * l.amp + Math.sin(x * l.freq * 2.3 - t * 0.0007) * l.amp * 0.3;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `hsla(${l.hue}, 70%, 65%, 0.08)`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    requestAnimationFrame(draw);
  }
  size();
  addEventListener("resize", size);
  requestAnimationFrame(draw);
})();

(function title() {
  const h = document.querySelector("h1");
  const text = h.textContent;
  h.textContent = "";
  const chars = [...text].map((c, i) => {
    const s = document.createElement("span");
    s.className = "ch";
    s.textContent = c;
    s.style.animationDelay = (-i * 0.25) + "s";
    h.appendChild(s);
    return { el: s, x: 0, y: 0, vx: 0, vy: 0, i };
  });
  let mx = -9999, my = -9999;
  addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; });
  addEventListener("pointerleave", () => { mx = my = -9999; });
  addEventListener("touchend", () => setTimeout(() => { mx = my = -9999; }, 300));
  function step(t) {
    for (const c of chars) {
      const r = c.el.getBoundingClientRect();
      const cx = r.left + r.width / 2 - c.x, cy = r.top + r.height / 2 - c.y;
      let fx = -c.x * 0.06, fy = -c.y * 0.06;
      const dx = cx + c.x - mx, dy = cy + c.y - my, d = Math.hypot(dx, dy);
      if (d < 120) { const f = (120 - d) / 120 * 3.2; fx += dx / (d || 1) * f; fy += dy / (d || 1) * f; }
      c.vx = (c.vx + fx) * 0.82; c.vy = (c.vy + fy) * 0.82;
      c.x += c.vx; c.y += c.vy;
      const bob = Math.sin(t / 700 + c.i * 0.7) * 4;
      c.el.style.transform = `translate(${c.x}px, ${c.y + bob}px) rotate(${c.vx * 1.5}deg)`;
    }
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
})();

(function bubbles() {
  const words = ["ideas", "late nights", "math", "code", "doodles", "volt", "tea", "small things", "currents", "✦", "⚡"];
  const n = innerWidth < 600 ? 7 : 12;
  let mx = -9999, my = -9999;
  addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; });
  const B = Array.from({ length: n }, (_, i) => {
    const el = document.createElement("div");
    el.className = "bub";
    el.textContent = words[i % words.length];
    document.body.appendChild(el);
    return { el, x: Math.random() * innerWidth, y: Math.random() * innerHeight, vx: (Math.random() - .5) * .6, vy: (Math.random() - .5) * .6, p: Math.random() * 6 };
  });
  function step(t) {
    for (const b of B) {
      const w = b.el.offsetWidth, h = b.el.offsetHeight;
      const dx = b.x + w / 2 - mx, dy = b.y + h / 2 - my, d = Math.hypot(dx, dy);
      if (d < 160) { const f = (160 - d) / 160 * 0.9; b.vx += dx / (d || 1) * f; b.vy += dy / (d || 1) * f; }
      b.vx = b.vx * 0.96 + (Math.random() - .5) * 0.04; b.vy = b.vy * 0.96 + (Math.random() - .5) * 0.04;
      const sp = Math.hypot(b.vx, b.vy);
      if (sp < 0.25) { b.vx *= 1.05; b.vy *= 1.05; }
      b.x += b.vx; b.y += b.vy;
      if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); }
      if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy); }
      if (b.x > innerWidth - w) { b.x = innerWidth - w; b.vx = -Math.abs(b.vx); }
      if (b.y > innerHeight - h) { b.y = innerHeight - h; b.vy = -Math.abs(b.vy); }
      const sq = 1 + Math.min(0.25, sp * 0.05);
      b.el.style.transform = `translate(${b.x}px, ${b.y + Math.sin(t / 900 + b.p) * 5}px) scale(${sq}, ${2 - sq})`;
    }
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
})();

(function tune() {
  const box = document.createElement("div");
  box.id = "tune";
  box.innerHTML = `<div class="player"></div><button aria-label="music">♪</button>`;
  document.body.appendChild(box);
  box.querySelector("button").onclick = () => {
    const on = box.classList.toggle("on");
    const p = box.querySelector(".player");
    if (on && !p.firstChild) p.innerHTML = `<iframe src="https://open.spotify.com/embed/track/1jrQcPLhcRWI6LUWojOOp0?utm_source=generator&theme=0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy"></iframe>`;
  };
})();

renderPublic();
savedKeys().forEach((k) => tryKey(k));
