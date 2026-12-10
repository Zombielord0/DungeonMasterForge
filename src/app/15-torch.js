/* 15-torch.js: Live torchlight on the background picture, and the header torches. */

/* ======================= Torchlight on the corridor picture + realistic flames ======================= */
(function () {
  "use strict";
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COARSE = window.matchMedia && matchMedia("(pointer: coarse)").matches; /* phones and tablets */
  const rand = (a, b) => a + Math.random() * (b - a);

  /* ---------- flame sprite cache ---------- */
  // soft round sprites in the colours a real flame passes through, drawn additively
  const STAGES = [[255, 250, 225], [255, 236, 170], [255, 205, 110], [255, 168, 64], [250, 128, 36], [224, 88, 22], [176, 52, 14], [110, 26, 8]];
  const SPR = STAGES.map(([r, g, b]) => {
    const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d");
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, `rgba(${r},${g},${b},1)`); gr.addColorStop(.35, `rgba(${r},${g},${b},.55)`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c;
  });
  const SPR_BLUE = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(120,160,255,1)"); gr.addColorStop(1, "rgba(80,120,255,0)"); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c; })();
  const GLOW = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
    const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, "rgba(255,170,80,.9)"); gr.addColorStop(.18, "rgba(255,130,50,.45)"); gr.addColorStop(.5, "rgba(200,80,30,.12)"); gr.addColorStop(1, "rgba(160,60,20,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 256, 256); return c;
  })();
  const GLOW_VIOLET = (() => { /* the library's crystals */
    const c = document.createElement("canvas"); c.width = c.height = 256; const x = c.getContext("2d");
    const gr = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, "rgba(200,120,255,.8)"); gr.addColorStop(.25, "rgba(150,70,240,.35)"); gr.addColorStop(1, "rgba(90,30,180,0)");
    x.fillStyle = gr; x.fillRect(0, 0, 256, 256); return c;
  })();

  /* ---------- particle flame ---------- */
  function Flame(size, rate = 70) { this.size = size; this.rate = rate; this.p = []; this.sparks = []; this.t = Math.random() * 100; this.acc = 0; }
  Flame.prototype.update = function (dt) {
    this.t += dt;
    const s = this.size, rate = this.rate; // particles per second
    this.acc += dt * rate;
    // wind sway: slow, layered noise
    this.sway = Math.sin(this.t * 1.7) * .35 + Math.sin(this.t * 4.3 + 1) * .2 + Math.sin(this.t * 9.1) * .08;
    while (this.acc >= 1) {
      this.acc--;
      const life = rand(.45, .95);
      this.p.push({ x: rand(-.26, .26) * s, y: rand(-.05, .06) * s, vx: rand(-.12, .12) * s, vy: -rand(2.2, 3.4) * s, r: rand(.2, .32) * s, life, age: 0 });
    }
    if (Math.random() < dt * 2.2) this.sparks.push({ x: rand(-.2, .2) * s, y: -s * .4, vx: rand(-.6, .6) * s, vy: -rand(2.5, 4.5) * s, life: rand(.6, 1.4), age: 0 });
    for (const q of this.p) {
      q.age += dt; const k = q.age / q.life;
      q.vx += (this.sway * s * 1.8 - q.x * 5) * dt * (0.5 + k * 1.5);   // pulled inward and swayed, more as it rises
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy *= (1 - dt * .6);
    }
    for (const q of this.sparks) { q.age += dt; q.vx += this.sway * s * dt * 2; q.x += q.vx * dt; q.y += q.vy * dt; q.vy *= (1 - dt * .8); }
    this.p = this.p.filter(q => q.age < q.life); this.sparks = this.sparks.filter(q => q.age < q.life);
  };
  Flame.prototype.draw = function (ctx, x, y, alpha = 1) {
    ctx.save(); ctx.globalCompositeOperation = "lighter";
    for (const q of this.p) {
      const k = q.age / q.life;
      const st = Math.min(STAGES.length - 1, 1 + Math.floor(k * 1.3 * (STAGES.length - 1) + Math.abs(q.x) / this.size * 4));
      const r = q.r * (1 - k * .7) * (k < .12 ? .6 + k * 3.3 : 1);
      ctx.globalAlpha = alpha * (k < .1 ? k * 10 : 1) * (1 - k) * .3;
      ctx.drawImage(SPR[st], x + q.x - r, y + q.y - r * 1.6, r * 2, r * 3.2);
    }
    // hot core
    ctx.globalAlpha = alpha * .4;
    const c = this.size * .2; ctx.drawImage(SPR[0], x - c + this.sway * this.size * .08, y - c * 2.4, c * 2, c * 3.2);
    // faint blue base where the fuel burns hottest
    ctx.globalAlpha = alpha * .12; ctx.drawImage(SPR_BLUE, x - c * 1.2, y - c * 1.1, c * 2.4, c * 1.4);
    for (const q of this.sparks) {
      const k = q.age / q.life; ctx.globalAlpha = alpha * (1 - k);
      const r = Math.max(.6, this.size * .05);
      ctx.drawImage(SPR[2 + Math.floor(k * 4)], x + q.x - r, y + q.y - r, r * 2, r * 2);
    }
    ctx.restore();
  };

  /* ---------- the background pictures' lights ----------
     Each room is a picture (src/backdrop/, shown by #bgScene's CSS as a "50% 50% / cover" background, chosen by
     <html data-room>, set by roomSet in 14-boot.js). This canvas, on top of it and otherwise see-through, draws live
     flames and a flickering glow on the picture's torches, fires, candles, lanterns and crystals. Positions are fractions
     of the picture's width and height, measured from the picture: change them here when a picture is swapped (see
     tools/make-backdrop.py). Kinds: torch and fire get a flame and a glow; candle, lantern and crystal (violet) a glow. */
  const L = (x, y, k = "torch") => ({ x, y, k });
  const WARROOM_WIDE = { w: 1672, h: 941, lights: [L(.075, .2), L(.933, .2), L(.905, .65, "lantern")] };
  const BACKDROPS = {
    corridor: {
      wide: { w: 2560, h: 1429, lights: [L(.284, .322), L(.716, .322)] },   /* laptops, TVs, phones on their side */
      tall: { w: 1080, h: 1935, lights: [L(.179, .392), L(.824, .392)] },   /* phones held upright */
    },
    warroom: { wide: WARROOM_WIDE, tall: { w: 1080, h: 1920, lights: [L(.047, .33), L(.947, .33), L(.04, .71, "lantern")] } },
    library: {
      wide: { w: 1672, h: 941, lights: [L(.133, .186, "crystal"), L(.14, .35, "candle"), L(.04, .58, "candle"), L(.115, .65, "crystal"),
        L(.978, .126, "candle"), L(.96, .53, "candle"), L(.89, .75, "crystal"), L(.845, .78, "candle")] },
      tall: { w: 1080, h: 1920, lights: [L(.21, .22, "candle"), L(.066, .355, "crystal"), L(.874, .39, "candle"), L(.895, .7, "crystal"), L(.04, .87, "candle")] },
    },
    beasthall: { wide: { w: 1672, h: 941, lights: [L(.955, .25, "fire")] }, tall: { w: 1080, h: 1920, lights: [L(.91, .59, "fire")] } },
    armoury: { wide: { w: 1672, h: 941, lights: [L(.083, .12), L(.933, .12)] }, tall: { w: 1080, h: 1920, lights: [L(.105, .17), L(.934, .27)] } },
    tavern: {
      wide: { w: 1672, h: 941, lights: [L(.18, .205, "lantern"), L(.82, .18, "lantern"), L(.82, .33, "lantern"), L(.033, .47, "candle"), L(.97, .195, "candle"), L(.965, .6, "fire")] },
      tall: { w: 941, h: 1672, lights: [L(.08, .22, "lantern"), L(.17, .32, "lantern"), L(.83, .25, "lantern"), L(.07, .555, "candle"), L(.92, .6, "fire")] },
    },
    /* no wide picture yet: laptops show the war room */
    maproom: { wide: WARROOM_WIDE, tall: { w: 941, h: 1672, lights: [L(.02, .2, "candle"), L(.013, .47, "candle"), L(.96, .32, "candle")] } },
  };
  const KIND = { /* flame size and glow, as fractions of the picture's height */
    torch: { flame: .034, glow: 4.5, a: .35 }, fire: { flame: .07, glow: 4, a: .4 },
    candle: { flame: 0, glow: .045, a: .3 }, lantern: { flame: 0, glow: .07, a: .32 }, crystal: { flame: 0, glow: .06, a: .28, violet: true },
  };
  const TALL_MQ = "(max-aspect-ratio: 3/4)"; /* the same query as the tall pictures' CSS */
  const roomName = () => { const h = document.documentElement; return h.classList.contains("gate-home") ? "corridor" : BACKDROPS[h.dataset.room] ? h.dataset.room : "corridor"; };
  const sceneName = () => matchMedia(TALL_MQ).matches ? "tall" : "wide";
  function coverBox(pic, W, H) {
    const s = Math.max(W / pic.w, H / pic.h);
    return { s, ox: (W - pic.w * s) / 2, oy: (H - pic.h * s) / 2 };
  }
  const cv = document.createElement("canvas"); cv.id = "bgScene"; cv.setAttribute("aria-hidden", "true");
  document.body.prepend(cv);
  const ctx = cv.getContext("2d");
  let W = 0, H = 0, DPR = 1, scene = "wide", room = "corridor", torches = [], frames = 0;
  function resize() {
    W = innerWidth; H = innerHeight; DPR = COARSE ? 1 : Math.min(1.5, window.devicePixelRatio || 1); /* phones draw at normal resolution */
    cv.width = W * DPR; cv.height = H * DPR;
    /* the box (and so the CSS picture) is exactly W x H: on phones 100vh is taller than innerHeight while the toolbar
       shows, which would put the flames beside the painted torches */
    cv.style.width = W + "px"; cv.style.height = H + "px";
    scene = sceneName(); room = roomName();
    const pic = BACKDROPS[room][scene], { s, ox, oy } = coverBox(pic, W, H);
    torches = pic.lights.map(t => ({ x: ox + t.x * pic.w * s, y: oy + t.y * pic.h * s, kind: t.k, unit: pic.h * s }))
      .filter(T => T.x >= 0 && T.x <= W && T.y >= 0 && T.y <= H)
      .map(T => { const k = KIND[T.kind]; T.size = (k.flame || .034) * T.unit; return Object.assign(T, { ph: Math.random() * 10, flame: k.flame ? new Flame(T.size) : null }); });
    if (reduce) ctx.clearRect(0, 0, cv.width, cv.height); /* the still picture only */
    else draw(0);
  }
  function draw(dt) {
    frames++;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const t = performance.now() / 1000;
    for (const T of torches) {
      const k = KIND[T.kind];
      const fl = .82 + Math.sin(t * 7.3 + T.ph) * .07 + Math.sin(t * 13.1 + T.ph * 2) * .05 + Math.sin(t * 2.1 + T.ph) * .06;
      /* the glow on the stone around the light breathes with the flame */
      const R = (k.flame ? k.glow * T.size : k.glow * T.unit) * fl;
      ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = k.a * fl;
      ctx.drawImage(k.violet ? GLOW_VIOLET : GLOW, T.x - R, T.y - R * (k.flame ? 1.15 : 1), R * 2, R * 2);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
      if (T.flame) { T.flame.update(Math.min(.05, dt)); T.flame.draw(ctx, T.x, T.y, 1); }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }

  /* ---------- header torches ---------- */
  const heads = [...document.querySelectorAll("header .torch")].map(sp => {
    const c = document.createElement("canvas"); c.className = "flame-cv"; c.width = 140; c.height = 160; sp.appendChild(c);
    const x = c.getContext("2d"); x.scale(2, 2); return { x, f: new Flame(23, 130) };
  });

  /* The scene is redrawn at most 30 times a second (20 on phones), not at the screen's 60+: flames look the same and it
     saves battery. The header torches are skipped while the header is scrolled away (hdr-away on phones). */
  const FRAME_MS = COARSE ? 50 : 33;
  let last = performance.now(), running = !reduce;
  function loop(now) {
    if (running && now - last < FRAME_MS - 2) { requestAnimationFrame(loop); return; }
    const dt = Math.min(.06, (now - last) / 1000); last = now;
    if (!reduce) draw(dt);
    if (!document.documentElement.classList.contains("hdr-away")) for (const h of heads) { h.x.clearRect(0, 0, 70, 80); h.f.update(dt); h.f.draw(h.x, 35, 72, 1); }
    if (running) requestAnimationFrame(loop);
  }
  addEventListener("resize", () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 120); });
  addEventListener("forge-room", () => { if (roomName() !== room) resize(); }); /* another tab, another room */
  document.addEventListener("visibilitychange", () => { if (reduce) return; if (document.hidden) running = false; else if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } });
  // read-only view of scene state, used by the automated background checks
  Object.defineProperty(window, "__forgeBg", { configurable: true, get: () => ({ scene, room, torches, W, H, frames, draw }) });
  resize();
  if (reduce) { for (let i = 0; i < 40; i++) { heads.forEach(h => h.f.update(.03)); } loop(performance.now()); }
  else requestAnimationFrame(loop);
})();
