// Press and hold the verse on the kanga, or tap the share icon, to share or save it as a picture.
(function () {
  "use strict";

  const W = 1080, H = 1350, EDGE = 96;   // the picture, and the width of its border
  let picture = "";                      // PNG as a data URL

  const lang = () => localStorage.getItem("language") === "en" ? "en" : "sw";
  const say  = (sw, en) => lang() === "sw" ? sw : en;
  const text = id => { const el = document.getElementById(id); return el ? el.innerText.trim() : ""; };

  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Could not load " + url));
      img.src = url;
    });
  }

  // From a CSS url(...); null when there is none. An iPhone writes it as url(kanga\/easter\.svg)
  function loadImageOf(css) {
    const url = (css.replace(/\\/g, "").match(/url\(["']?([^"')]+)/) || [])[1];
    return url ? loadImage(url) : null;
  }

  // "linear-gradient(135deg, #a 0%, #b)" from the theme, as a canvas gradient
  function cloth(ctx, css) {
    const angle = (parseFloat((css.match(/(-?[\d.]+)deg/) || [])[1]) || 180) * Math.PI / 180;
    const stops = css.match(/#[0-9a-f]{3,8}(\s+[\d.]+)?/gi).map(stop => ["", ...stop.split(/\s+/)]);
    const x = Math.sin(angle), y = -Math.cos(angle);
    const half = (Math.abs(W * x) + Math.abs(H * y)) / 2;
    const g = ctx.createLinearGradient(W / 2 - x * half, H / 2 - y * half, W / 2 + x * half, H / 2 + y * half);
    stops.forEach((s, i) => g.addColorStop(s[2] ? s[2] / 100 : i / Math.max(1, stops.length - 1), s[1]));
    return g;
  }

  // The border file is three by three squares: corners, and edges to repeat
  function border(ctx, img) {
    const sheet = document.createElement("canvas");
    sheet.width = sheet.height = EDGE * 3;
    sheet.getContext("2d").drawImage(img, 0, 0, EDGE * 3, EDGE * 3);
    const put = (cx, cy, x, y, w, h) => ctx.drawImage(sheet, cx * EDGE, cy * EDGE, EDGE, EDGE, x, y, w, h);

    const across = Math.round((W - 2 * EDGE) / EDGE), stepX = (W - 2 * EDGE) / across;
    const down   = Math.round((H - 2 * EDGE) / EDGE), stepY = (H - 2 * EDGE) / down;
    for (let i = 0; i < across; i++) {
      put(1, 0, EDGE + i * stepX, 0, stepX, EDGE);
      put(1, 2, EDGE + i * stepX, H - EDGE, stepX, EDGE);
    }
    for (let i = 0; i < down; i++) {
      put(0, 1, 0, EDGE + i * stepY, EDGE, stepY);
      put(2, 1, W - EDGE, EDGE + i * stepY, EDGE, stepY);
    }
    put(0, 0, 0, 0, EDGE, EDGE);
    put(2, 0, W - EDGE, 0, EDGE, EDGE);
    put(0, 2, 0, H - EDGE, EDGE, EDGE);
    put(2, 2, W - EDGE, H - EDGE, EDGE, EDGE);
  }

  function wrap(ctx, words, width) {
    const lines = [];
    let line = "";
    words.split(/\s+/).forEach(word => {
      const next = line ? line + " " + word : word;
      if (line && ctx.measureText(next).width > width) { lines.push(line); line = word; }
      else line = next;
    });
    if (line) lines.push(line);
    return lines;
  }

  // Largest size at which the words fit; returns the lines and their size
  function fit(ctx, words, font, width, height, big, small, leading) {
    for (let size = big; ; size -= 2) {
      ctx.font = font(size);
      const lines = wrap(ctx, words, width);
      if (size <= small || lines.length * size * leading <= height) return { lines, size, step: size * leading };
    }
  }

  async function draw() {
    const style = getComputedStyle(document.body);
    const value = name => style.getPropertyValue(name).trim();
    const christmas = /^Christmas/.test(document.body.className);
    const ink = value("--on-cloth") || "#ffffff";

    await Promise.all([
      document.fonts.load("700 60px Andika"), document.fonts.load("400 36px Andika"),
      document.fonts.load("italic 400 60px Gentium")
    ]);
    const [edge, scene] = await Promise.all([
      loadImageOf(value("--kanga")),
      loadImageOf(document.querySelector(".kanga").style.getPropertyValue("--scene"))
    ]);

    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = cloth(ctx, value("--cloth"));
    ctx.fillRect(0, 0, W, H);

    let floor = H - EDGE - 24;
    if (scene) {
      const h = 380, foot = H - EDGE - 66, w = h * scene.width / scene.height;
      ctx.save();
      ctx.beginPath(); ctx.rect(EDGE, EDGE, W - 2 * EDGE, H - 2 * EDGE); ctx.clip();
      ctx.drawImage(scene, (W - w) / 2, foot - h, w, h);
      ctx.restore();
      floor = foot - h;
    }
    border(ctx, edge);

    ctx.fillStyle = ink;
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    const inside = W - 2 * EDGE - 90;

    // Name of the app, then the day
    const app = document.querySelector("header h1").innerText.trim();
    let y = EDGE + 78;
    ctx.font = "700 34px Andika, sans-serif";
    ctx.fillText(app, W / 2, scene ? H - EDGE - 20 : floor - 20);
    if (christmas) ctx.fillStyle = "#ffe45c";
    const day = fit(ctx, text("lit-feast"), s => `700 ${s}px Andika, sans-serif`, inside, 150, 60, 38, 1.2);
    day.lines.forEach(line => { ctx.fillText(line, W / 2, y); y += day.step; });
    ctx.fillStyle = ink;
    ctx.font = "400 34px Andika, sans-serif";
    ctx.fillText(text("lit-date"), W / 2, y);

    // The verse fills the space between the day and the foot of the cloth
    const top = y + 40, bottom = floor - (scene ? 0 : 80);
    const verse = fit(ctx, text("verseText"), s => `italic 400 ${s}px Gentium, serif`, inside, bottom - top - 100, 84, 36, 1.35);
    const block = verse.lines.length * verse.step + 70;
    y = top + (bottom - top - block) * (scene ? 0.5 : 0.42) + verse.size;
    ctx.font = `italic 400 ${verse.size}px Gentium, serif`;
    verse.lines.forEach(line => { ctx.fillText(line, W / 2, y); y += verse.step; });
    ctx.font = "700 42px Andika, sans-serif";
    ctx.fillText(text("verseReference"), W / 2, y + 22);

    return canvas.toDataURL("image/png");
  }

  // ── The two buttons ────────────────────────────────────────────────
  function phone() {
    const cap = window.Capacitor;
    return cap && cap.isNativePlatform && cap.isNativePlatform() && cap.Plugins && cap.Plugins.VerseImage || null;
  }

  function tell(message) { document.getElementById("shareStatus").textContent = message; }

  async function share() {
    tell("");
    const title = say("Shiriki mstari", "Share the verse");
    try {
      if (phone()) { await phone().share({ data: picture.split(",")[1], title }); return; }
      const blob = await (await fetch(picture)).blob();
      const file = new File([blob], "mstari-wa-leo.png", { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
      else await save();
    } catch (err) {
      if (err && err.name === "AbortError") return;   // closed without choosing
      console.warn("[Share]", err);
      tell(say("Imeshindikana kushiriki. Jaribu tena.", "Could not share. Please try again."));
    }
  }

  async function save() {
    tell("");
    try {
      if (phone()) {
        await phone().save({ data: picture.split(",")[1] });
      } else {
        const a = document.createElement("a");
        a.href = picture; a.download = "mstari-wa-leo.png"; a.click();
      }
      tell(say("Picha imehifadhiwa kwenye simu yako.", "The picture is saved on your phone."));
    } catch (err) {
      console.warn("[Share]", err);
      tell(err && err.code === "DENIED"
        ? say("Ruhusu app kuhifadhi picha, kisha jaribu tena.", "Allow the app to save pictures, then try again.")
        : say("Imeshindikana kuhifadhi. Jaribu tena.", "Could not save. Please try again."));
    }
  }

  async function open() {
    const dialog = document.getElementById("shareDialog");
    const preview = document.getElementById("sharePreview");
    const buttons = dialog.querySelectorAll(".share-actions button");
    if (dialog.open) return;
    picture = "";
    preview.removeAttribute("src");
    preview.alt = `${text("verseText")} ${text("verseReference")}`;
    buttons.forEach(b => { b.disabled = true; });
    tell("");
    dialog.showModal();
    try {
      picture = await draw();
      preview.src = picture;
      buttons.forEach(b => { b.disabled = false; });
      document.getElementById("shareBtn").focus({ focusVisible: false });
    } catch (err) {
      console.warn("[Share]", err);
      tell(say("Imeshindikana kutengeneza picha. Jaribu tena.", "Could not make the picture. Please try again."));
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const dialog = document.getElementById("shareDialog");
    // On the verse itself: press and hold. The share icon needs only a tap.
    const verse = document.getElementById("todaysVerse");
    let timer = 0, from = null;
    const stop = () => { clearTimeout(timer); from = null; };
    verse.addEventListener("pointerdown", e => {
      if (e.button) return;
      from = e;
      clearTimeout(timer);
      timer = setTimeout(() => { from = null; if (navigator.vibrate) navigator.vibrate(30); open(); }, 500);
    });
    verse.addEventListener("pointermove", e => { if (from && Math.hypot(e.clientX - from.clientX, e.clientY - from.clientY) > 12) stop(); });
    ["pointerup", "pointercancel", "pointerleave"].forEach(name => verse.addEventListener(name, stop));
    verse.addEventListener("contextmenu", e => e.preventDefault());
    verse.addEventListener("click", e => { if (!e.detail) open(); });   // keyboard and screen reader
    document.getElementById("shareVerse").addEventListener("click", open);
    document.getElementById("shareBtn").addEventListener("click", share);
    document.getElementById("saveImageBtn").addEventListener("click", save);
    document.getElementById("closeShare").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });   // outside
  });
})();
