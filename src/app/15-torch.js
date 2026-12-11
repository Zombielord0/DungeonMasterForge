/* Animate the light already painted into each room. Positions are fractions of
   the cover image, measured separately for portrait and landscape artwork. */
(function () {
  "use strict";
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const COARSE = matchMedia("(pointer: coarse)").matches;
  const L = (x, y, k = "torch") => ({ x, y, k });
  const WARROOM_WIDE = { w: 1672, h: 941, lights: [L(.075, .2), L(.933, .2), L(.903, .677, "lantern")] };
  const BACKDROPS = {
    corridor: {
      wide: { w: 2560, h: 1429, lights: [L(.284, .322), L(.716, .322)] },   /* laptops, TVs, phones on their side */
      tall: { w: 1080, h: 1935, lights: [L(.179, .392), L(.824, .392)] },   /* phones held upright */
    },
    warroom: { wide: WARROOM_WIDE, tall: { w: 1080, h: 1920, lights: [L(.047, .33), L(.947, .33), L(.035, .739, "lantern")] } },
    library: {
      wide: { w: 1672, h: 941, lights: [L(.133, .186, "crystal"), L(.14, .35, "candle"), L(.04, .58, "candle"), L(.115, .65, "crystal"),
        L(.978, .126, "candle"), L(.96, .53, "candle"), L(.89, .75, "crystal"), L(.845, .78, "candle")] },
      tall: { w: 1080, h: 1920, lights: [L(.21, .22, "candle"), L(.066, .355, "crystal"), L(.874, .39, "candle"), L(.895, .7, "crystal"), L(.04, .87, "candle")] },
    },
    beasthall: { wide: { w: 1672, h: 941, lights: [L(.955, .25, "fire")] }, tall: { w: 1080, h: 1920, lights: [L(.91, .59, "fire")] } },
    armoury: { wide: { w: 1672, h: 941, lights: [L(.083, .12), L(.933, .12)] }, tall: { w: 1080, h: 1920, lights: [L(.105, .17), L(.934, .27)] } },
    tavern: {
      wide: { w: 1672, h: 941, lights: [L(.18, .205, "lantern"), L(.82, .18, "lantern"), L(.82, .33, "lantern"), L(.033, .47, "candle"), L(.97, .195, "candle"), L(.965, .6, "fire")] },
      tall: { w: 941, h: 1672, lights: [L(.081, .23, "lantern"), L(.17, .32, "lantern"), L(.83, .25, "lantern"), L(.07, .555, "candle"), L(.92, .6, "fire")] },
    },
    /* no wide picture yet: laptops show the war room */
    maproom: { wide: WARROOM_WIDE, tall: { w: 941, h: 1672, lights: [L(.02, .2, "candle"), L(.013, .47, "candle"), L(.96, .32, "candle")] } },
  };
  // Radii in image heights. The tall artwork has smaller lights relative to its height.
  const firelightGain = 1.30;
  const radius = { torch: .092, fire: .135, candle: .047, lantern: .085, crystal: .063 };
  const reach = (kind, unit) => radius[kind] * unit * (scene === "tall" ? .61 : 1);
  const cv = document.createElement("canvas");
  cv.id = "bgScene";
  cv.setAttribute("aria-hidden", "true");
  document.body.prepend(cv);
  const ctx = cv.getContext("2d");
  let W, H, visible, scene, room, torches, frames = 0, patches = [], request, last = 0, revision = 0;

  // Read each small crop once. Use the illustration's own highlights as a
  // feathered mask so ironwork, black mortar and unlit stone stay untouched.
  function sample(image, light, scale, ox, oy) {
    const { x, y, kind, unit } = light;
    const r = reach(kind, unit);
    const flame = kind === "torch" || kind === "fire";
    const violet = kind === "crystal";
    const left = x - r, top = y - r * (flame ? 1.18 : 1);
    const tile = document.createElement("canvas");
    const n = tile.width = tile.height = Math.min(256, Math.ceil(2 * r * cv.width / W));
    const g = tile.getContext("2d");
    g.drawImage(image, (left - ox) / scale, (top - oy) / scale, 2*r / scale, 2*r / scale, 0, 0, n, n);
    const pixels = g.getImageData(0, 0, n, n), data = pixels.data;
    const weights = new Float32Array(n*n);
    const phase = light.ph;
    const strength = violet ? .31 : firelightGain * (flame ? .46 : .31);
    const ripple = flame ? .23 : kind === "lantern" ? .13 : 0;
    for (let i = 0; i < weights.length; i++) {
      const j = 4*i, red = data[j], green = data[j+1], blue = data[j+2];
      const u = (i % n + .5)*2/n - 1, v = (Math.floor(i/n) + .5)*2/n - 1;
      const edge = Math.max(0, 1 - u*u - v*v);
      const warmth = violet ? blue - green : red - blue;
      const lit = Math.max(0, Math.min(1, (warmth + .55*red - 78) / 135));
      weights[i] = data[j+3] * edge*edge * lit * strength;
      // A brighter exposure of the same pigment, with minimal lift in blue.
      data[j] = red * 1.38;
      data[j+1] = green * 1.34;
      data[j+2] = blue * (violet ? 1.4 : 1.1);
    }
    return t => {
      const time = t * (violet ? .35 : 1);
      const pulse = .5 + .21*Math.sin(time*5.3 + phase) + .13*Math.sin(time*9.7 + 2*phase)
        + .09*Math.sin(time*2.1 + phase);
      // Light travels upward through the painted tips. Enclosed lights stay steadier.
      for (let row = 0; row < n; row++) {
        const amount = pulse + ripple*Math.sin(row*14/n + time*12 + phase);
        for (let i = row*n; i < (row+1)*n; i++) data[4*i+3] = Math.min(148, weights[i] * amount);
      }
      g.putImageData(pixels, 0, 0);
      ctx.drawImage(tile, left, top, 2*r, 2*r);
    };
  }

  function draw() {
    frames++;
    ctx.clearRect(0, 0, W, H);
    const time = performance.now()/1000;
    for (const paint of patches) paint(time);
  }
  function loop(now) {
    if (now - last >= (COARSE ? 48 : 31)) { last = now; draw(); }
    request = requestAnimationFrame(loop);
  }
  function resize() {
    const id = ++revision;
    cancelAnimationFrame(request); request = 0;
    patches = [];
    W = innerWidth; H = innerHeight;
    const dpr = COARSE ? 1 : Math.min(1.5, devicePixelRatio || 1);
    cv.width = W*dpr; cv.height = H*dpr;
    cv.style.width = W + "px"; cv.style.height = H + "px";
    ctx.setTransform(cv.width/W, 0, 0, cv.height/H, 0, 0);
    const html = document.documentElement;
    room = !html.classList.contains("gate-home") && BACKDROPS[html.dataset.room] ? html.dataset.room : "corridor";
    scene = matchMedia("(max-aspect-ratio: 3/4)").matches ? "tall" : "wide";
    const pic = BACKDROPS[room][scene];
    const scale = Math.max(W/pic.w, H/pic.h);
    const ox = (W - pic.w*scale)/2, oy = (H - pic.h*scale)/2;
    torches = pic.lights.map(({ x, y, k }, i) => ({
      x: ox + x*pic.w*scale, y: oy + y*pic.h*scale, kind: k, unit: pic.h*scale, ph: i*2.4 + x
    })).filter(t => {
      // A cropped lantern can still show part of its glass at the viewport edge.
      const pad = t.kind === "lantern" ? reach(t.kind, t.unit) : 0;
      return t.x >= -pad && t.x <= W + pad && t.y >= -pad && t.y <= H + pad;
    });
    visible = !!cv.clientWidth;
    if (motion.matches || document.hidden || !torches.length || !visible) return;
    // Follow the actual CSS asset, including the map room's wide fallback.
    const url = getComputedStyle(cv).backgroundImage.match(/^url\("(.+)"\)$/);
    if (!url) return;
    const image = new Image();
    image.onload = () => {
      if (id !== revision) return;
      patches = torches.map(t => sample(image, t, scale, ox, oy));
      request = requestAnimationFrame(loop);
    };
    image.src = url[1];
  }
  addEventListener("resize", () => { clearTimeout(resize.t); resize.t = setTimeout(resize, 120); });
  addEventListener("forge-room", resize);
  document.addEventListener("visibilitychange", resize);
  motion.addEventListener("change", resize);
  new ResizeObserver(() => {
    if (!!cv.clientWidth !== visible) resize();
  }).observe(cv);
  Object.defineProperty(window, "__forgeBg", { configurable: true, get: () => ({ scene, room, torches, W, H, frames, draw }) });
  resize();
})();
