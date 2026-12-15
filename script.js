const KEYS_STORE = "currents-keys";

function formatDate(iso) {
  const d = new Date(iso + "T12:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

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
  if (p.thumb) a.querySelector(".thumb").style.backgroundImage = `url("${p.thumb}")`;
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
    hue: [190, 255, 325][i % 3],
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
      ctx.strokeStyle = `hsla(${l.hue}, 90%, 70%, 0.07)`;
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    requestAnimationFrame(draw);
  }
  size();
  addEventListener("resize", size);
  requestAnimationFrame(draw);
})();

renderPublic();
savedKeys().forEach((k) => tryKey(k));
