/* Firelight uses the illustrated flame itself, never a second flame sprite. */
(() => {
  "use strict";
  // [x, y, width, height] are fractions of the original art. Width/height
  // include the lit surface immediately around the source for a soft falloff.
  const wideWar = [1672, 941, [[.068,.182,.14,.30],[.936,.179,.14,.30],[.91,.667,.12,.22]]];
  const homeWideLights = [[.039,.181,.14,.29],[.969,.216,.13,.28],[.237,.61,.115,.23]];
  const art = {
    "backdrop-wide": [2560,1429,[[.284,.30,.12,.26],[.716,.30,.12,.26]]],
    "backdrop-tall": [1080,1935,[[.179,.371,.29,.19],[.824,.371,.29,.19]]],
    "backdrop-room-warroom-wide": wideWar,
    "backdrop-room-warroom-tall": [1080,1920,[[.047,.335,.26,.16],[.945,.335,.26,.16],[.04,.72,.21,.16]]],
    "backdrop-room-armoury-wide": [1672,941,[[.068,.075,.14,.32],[.934,.12,.14,.30]]],
    "backdrop-room-armoury-tall": [1080,1920,[[.104,.153,.29,.17],[.936,.269,.28,.17]]],
    "backdrop-room-beasthall-wide": [1672,941,[[.951,.167,.16,.35]]],
    "backdrop-room-beasthall-tall": [1080,1920,[[.915,.561,.38,.22]]],
    "backdrop-room-tavern-wide": [1672,941,[[.18,.204,.10,.18],[.813,.171,.10,.18],[.817,.342,.105,.17],[.033,.46,.11,.18],[.962,.19,.105,.18],[.955,.57,.19,.35]]],
    "backdrop-room-tavern-tall": [941,1672,[[.08,.22,.21,.15],[.17,.32,.19,.14],[.83,.25,.21,.15],[.07,.555,.20,.13],[.92,.6,.32,.23]]],
    "backdrop-room-library-wide": [1672,941,[[.14,.35,.10,.18],[.04,.58,.11,.18],[.978,.126,.10,.18],[.96,.53,.10,.18],[.845,.78,.10,.18]]],
    "backdrop-room-library-tall": [1080,1920,[[.21,.22,.20,.13],[.874,.39,.20,.13],[.895,.7,.20,.13],[.04,.87,.20,.13]]],
    "backdrop-room-maproom-tall": [941,1672,[[.02,.2,.19,.12],[.013,.47,.19,.12],[.96,.32,.19,.12]]],
    "ru-hero-wide": [2560,1440,homeWideLights],
    "ru-hero-wide-compact": [1648,928,homeWideLights],
    "ru-hero-medium": [1100,619,homeWideLights],
    "ru-hero-tall-compact": [720,1280,[[.021,.20,.24,.19],[.327,.447,.24,.17]]],
    "ru-roster-left": [238,206,[[.38,.48,.47,.58],[.543,.655,.27,.35]]],
    "ru-roster-right": [399,206,[[.111,.37,.27,.44],[.255,.37,.23,.39],[.825,.66,.32,.56]]],
  };
  const room = document.createElement("div");
  room.id = "bgScene"; room.setAttribute("aria-hidden", "true");
  const home = document.createElement("div");
  home.id = "ruHomeFire"; home.setAttribute("aria-hidden", "true");
  document.body.prepend(room, home);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const surfaces = [room, home, ...document.querySelectorAll(".ru-collection-hero,.ru-roster-heading")];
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
      Object.assign(room.style, { width: W + "px", height: H + "px" });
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
