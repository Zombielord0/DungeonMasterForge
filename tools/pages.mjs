// The public pages outside the app: src/pages/discover.html (for players and DMs), advertise.html (for advertisers)
// and advertise-thanks.html (after the advertiser form is sent). tools/build.mjs calls buildPages().
// The one sponsor spot is filled from data/sponsor.json. With no name there, it says the spot is open.
export const PAGES = ["discover.html", "advertise.html", "advertise-thanks.html"];

const h = t => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function sponsorHTML(s = {}) {
  if (!s.name) {
    return `<p class="spot-label">Sponsor</p><p class="spot-name">This spot is open</p><p class="spot-line">Make something for tabletop players? <a href="/advertise.html">Advertise here</a>.</p>`;
  }
  if (!/^https:\/\//.test(s.url || "")) throw new Error("data/sponsor.json: url must start with https://");
  if (!s.line) throw new Error("data/sponsor.json: a sponsor needs a line saying what they offer");
  if (s.image && !/^[\w-]+\.webp$/.test(s.image)) throw new Error("data/sponsor.json: image must be a .webp file name from src/pages/");
  const pic = s.image ? `<img src="/assets/page-${h(s.image)}" alt="" width="160" height="160" loading="lazy">` : "";
  return `<p class="spot-label">Sponsor</p>${pic}<p class="spot-name"><a href="${h(s.url)}" target="_blank" rel="sponsored noopener">${h(s.name)}</a></p><p class="spot-line">${h(s.line)}</p>`;
}

// text: name -> the file's text; assets: "/assets/ru-x.webp" -> its fingerprinted name
export function buildPages({ text, sponsor, assets }) {
  const spot = sponsorHTML(sponsor), css = text("pages.css"), footer = text("footer.html").trim();
  return Object.fromEntries(PAGES.map(name => {
    let page = text(name).replace("/*PAGES_CSS*/", () => css).replace("<!--SPONSOR-->", () => spot).replace("<!--FOOTER-->", () => footer);
    page = page.replace(/\/assets\/(?:ru|page|backdrop)-[\w-]+\.(?:webp|svg|woff2)/g, src => {
      if (!assets[src]) throw new Error(`src/pages/${name} names ${src}, which the build doesn't make`);
      return assets[src];
    });
    return [name, page];
  }));
}
