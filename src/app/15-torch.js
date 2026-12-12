/* Animate the light already painted into each room. Positions are fractions of
   the cover image, measured separately for portrait and landscape artwork. */
(function () {
  "use strict";
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const COARSE = matchMedia("(pointer: coarse)").matches;
  const L = (x, y, k = "torch") => ({ x, y, k });
  const WARROOM_WIDE = { w: 1672, h: 941, lights: [L(.075, .2), L(.933, .2), L(.903, .677, "lantern")] };
  // The illustrated headers are reused as cover art in these two rooms.
  const journal = { w: 1680, h: 560, lights: [] };
  const chat = { w: 1680, h: 560, lights: [L(.768, .668, "lantern")] };
  const maproom = { w: 941, h: 1672, lights: [L(.02, .2, "candle"), L(.013, .47, "candle"), L(.96, .32, "candle")] };
  const BACKDROPS = {
    journal: { wide: journal, tall: { w: 768, h: 1024, lights: [] } },
    chat: { wide: chat, tall: { w: 768, h: 1024, lights: [L(.656, .52, "lantern")] } },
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
    maproom: { wide: { w: 768, h: 512, lights: [L(.095, .33, "lantern"), L(.906, .333, "lantern")] }, tall: maproom },
  };
  // Radii in image heights. The tall artwork has smaller lights relative to its height.
  const firelightGain = 1.30; // Keep crystal lighting unchanged.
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
    // Follow the actual cover position so off-center mobile crops still
    // light the painted lantern instead of a neighboring patch of scenery.
    const css = getComputedStyle(cv);
    const anchor = value => value.endsWith("%") ? parseFloat(value)/100 : .5;
    const ox = (W - pic.w*scale)*anchor(css.backgroundPositionX);
    const oy = (H - pic.h*scale)*anchor(css.backgroundPositionY);
    torches = pic.lights.map(({ x, y, k }, i) => ({
      x: ox + x*pic.w*scale, y: oy + y*pic.h*scale, kind: k, unit: pic.h*scale, ph: i*2.4 + x
    })).filter(t => {
      // A cropped lantern can still show part of its glass at the viewport edge.
      const pad = t.kind === "lantern" ? reach(t.kind, t.unit) : 0;
      return t.x >= -pad && t.x <= W + pad && t.y >= -pad && t.y <= H + pad;
    });
    visible = !!cv.clientWidth;
    if (motion.matches || document.hidden || !torches.length || !visible) return;
    // Follow the actual CSS asset, including the room's responsive crop.
    const url = css.backgroundImage.match(/^url\("(.+)"\)$/);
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

// Home, collection banners and the roster have independent background crops.
/* Firelight uses the illustrated flame itself, never a second flame sprite. */
(() => {
  "use strict";
  // [x, y, width, height] are fractions of the original art. Width/height
  // include the lit surface immediately around the source for a soft falloff.
  const wideWar = [1672, 941, [[.068,.182,.14,.30],[.936,.179,.14,.30],[.903,.677,.12,.22]]];
  const homeWideLights = [[.039,.181,.14,.29],[.969,.216,.13,.28],[.237,.61,.115,.23]];
  const art = {
    "backdrop-room-warroom-wide": wideWar,
    "backdrop-room-armoury-wide": [1672,941,[[.068,.075,.14,.32],[.934,.12,.14,.30]]],
    "backdrop-room-beasthall-wide": [1672,941,[[.951,.167,.16,.35]]],
    "backdrop-room-chat-header": [1680,560,[[.768,.668,.113,.33]]],
    "ru-feedback-banner": [1440,495,[[.952,.035,.121,.20]]],
    "backdrop-room-tavern-wide": [1672,941,[[.18,.204,.10,.18],[.813,.171,.10,.18],[.817,.342,.105,.17],[.033,.46,.11,.18],[.962,.19,.105,.18],[.955,.57,.19,.35]]],
    "backdrop-room-library-wide": [1672,941,[[.14,.35,.10,.18],[.04,.58,.11,.18],[.978,.126,.10,.18],[.96,.53,.10,.18],[.845,.78,.10,.18]]],
    "backdrop-room-maproom-wide": [768,512,[[.095,.33,.12,.22],[.906,.333,.12,.22]]],
    "ru-hero-wide": [2560,1440,homeWideLights],
    "ru-hero-wide-compact": [1648,928,homeWideLights],
    "ru-hero-medium": [1100,619,homeWideLights],
    "ru-hero-tall-compact": [720,1280,[[.021,.20,.24,.19],[.327,.447,.24,.17]]],
    "ru-roster-left": [238,206,[[.38,.48,.47,.58],[.543,.655,.27,.35]]],
    "ru-roster-right": [399,206,[[.111,.37,.27,.44],[.255,.37,.23,.39],[.825,.66,.32,.56]]],
  };
  const home = document.createElement("div");
  home.id = "ruHomeFire"; home.setAttribute("aria-hidden", "true");
  document.body.prepend(home);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const surfaces = [home, ...document.querySelectorAll(".ru-collection-hero,.ru-roster-heading")];
  const layers = new Map();
  for (const surface of surfaces) {
    const layer = document.createElement("div");
    layer.className = "ru-fire-layer"; layer.setAttribute("aria-hidden", "true");
    surface.prepend(layer); layers.set(surface, layer);
  }
  const ratio = v => ({left:0,top:0,center:.5,right:1,bottom:1}[v] ?? (parseFloat(v) / 100 || 0));
  function box(w, h, W, H, size, posX, posY) {
    const [sx, sy = "auto"] = size.split(/\s+/);
    const percent = (v, n) => v.endsWith("%") ? n * parseFloat(v) / 100 : parseFloat(v);
    const k = sx === "cover" ? Math.max(W / w, H / h) : sx === "contain" ? Math.min(W / w, H / h) :
      sx !== "auto" ? percent(sx, W) / w : sy !== "auto" ? percent(sy, H) / h : 1;
    const iw = w * k, ih = h * k;
    return [iw, ih, (W - iw) * ratio(posX), (H - ih) * ratio(posY)];
  }
  // Computed gradients contain nested color functions as well as layer commas.
  function backgroundLayers(value) {
    const list = []; let depth = 0, start = 0;
    for (let i = 0; i < value.length; i++) {
      if (value[i] === "(") depth++;
      if (value[i] === ")") depth--;
      if (value[i] === "," && depth === 0) { list.push(value.slice(start,i).trim()); start = i+1; }
    }
    list.push(value.slice(start).trim());
    return list;
  }
  const paintKeys = new WeakMap();
  function paint(surface) {
    const layer = layers.get(surface), isHome = surface === home;
    const W = layer.clientWidth, H = layer.clientHeight;
    if (!W || !H || motion.matches) { paintKeys.delete(surface); layer.replaceChildren(); return; }
    const cs = getComputedStyle(isHome ? document.body : surface);
    const sizes = cs.backgroundSize.split(", "), xs = cs.backgroundPositionX.split(", "), ys = cs.backgroundPositionY.split(", ");
    const patches = [];
    const artHeight = isHome && cs.backgroundAttachment === "scroll" ? document.body.clientHeight : H;
    const key = [W,H,artHeight,cs.backgroundImage,sizes,xs,ys].join("|");
    if (paintKeys.get(surface) === key) return;
    paintKeys.set(surface,key);
    const images = backgroundLayers(cs.backgroundImage);
    images.forEach((image, i) => {
      const match = image.match(/^url\("?(?:[^"]*\/)?([\w-]+)\.[0-9a-f]{10}\.webp"?\)$/);
      const pic = match && art[match[1]];
      if (!pic) return;
      const [w,h,lights] = pic;
      const [iw,ih,ox,oy] = box(w,h,W,artHeight,sizes[i] || "cover",xs[i] || "50%",ys[i] || "50%");
      lights.forEach(([fx,fy,fw,fh], j) => {
        const width = iw * fw, height = ih * fh, cx = ox + iw * fx, cy = oy + ih * fy;
        if (cx + width/2 <= 0 || cx - width/2 >= W || cy + height/2 <= 0 || cy - height/2 >= H) return;
        const x = cx - width/2, y = cy - height/2, el = document.createElement("i");
        el.className = "ru-fire-patch";
        Object.assign(el.style, {
          left: x + "px", top: y + "px", width: width + "px", height: height + "px",
          backgroundImage: image, backgroundSize: iw + "px " + ih + "px",
          backgroundPosition: (ox-x) + "px " + (oy-y) + "px",
          animationDuration: (2.4 + .37 * ((j * 3 + i) % 5)) + "s",
          animationDelay: (-.43 * (j * 3 + i + 1)) + "s",
        });
        patches.push(el);
      });
    });
    layer.replaceChildren(...patches);
  }
  let pending;
  function refresh() {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      const W = document.documentElement.clientWidth, H = innerHeight;

      // Cover the visible top of the Home painting without adding scroll height.
      // Match the actual attachment, including the compact desktop artwork.
      const scrolls = getComputedStyle(document.body).backgroundAttachment === "scroll";
      Object.assign(home.style, { width: W + "px", height: H + "px", position: scrolls ? "absolute" : "fixed" });
      surfaces.forEach(paint);
    });
  }
  const resize = new ResizeObserver(refresh);
  surfaces.forEach(el => resize.observe(layers.get(el)));
  addEventListener("resize", refresh);
  addEventListener("forge-room", refresh);
  addEventListener("hashchange", refresh);
  motion.addEventListener("change", refresh);
  // Drop offscreen work and pause the CSS animation in background tabs.
  const view = new IntersectionObserver(entries => entries.forEach(e => {
    e.target.classList.toggle("ru-fire-in-view", e.isIntersecting);
  }));
  surfaces.forEach(el => view.observe(el));
  document.addEventListener("visibilitychange", () => document.documentElement.classList.toggle("ru-fire-paused", document.hidden));
  refresh();
})();
