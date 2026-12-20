// Runs after the two Vite builds (see package.json "build").
//
// 1. Pre-renders every public page into its own HTML file (e.g. dist/listings/index.html):
//    the same React components the browser uses render the page with live data from
//    Supabase, and the result goes into the HTML together with the page's own <title>,
//    description, canonical address, social-preview tags and JSON-LD. Search engines,
//    SEO tools and link previews see real headings and text without running JavaScript.
//    The React app then loads on top as usual (and reuses the data, so nothing flickers).
//    Pages are only as fresh as the last deploy for visitors without JavaScript; everyone
//    else gets live data. A new listing/bio/story works immediately, and gets its own
//    pre-rendered file on the next deploy.
// 2. Saves the plain app shell as dist/spa.html: served (via vercel.json) for any address
//    without a pre-rendered file, such as the dashboard.
// 3. Writes dist/sitemap.xml and dist/robots.txt.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { servicePages, servicePath, SITE_ORIGIN } from "../src/data/servicePages.js";
import { listingPath } from "../src/lib/slug.js";
import { stateNewsPath } from "../src/data/states.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const template = readFileSync(join(dist, "index.html"), "utf8");
writeFileSync(join(dist, "spa.html"), template);

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// ---------- data for the page list and sitemap ----------
const today = new Date().toISOString().slice(0, 10);
const day = (d) => (d ? String(d).slice(0, 10) : today);

async function fetchRows(table, query, fallbackQuery) {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.warn(`prerender: VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY not set; skipping ${table}`);
    return [];
  }
  try {
    const res = await fetch(`${url.replace(/\/+$/, "")}/rest/v1/${table}?${query}`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      // e.g. a column that a not-yet-run migration adds: try the simpler query.
      if (fallbackQuery) return fetchRows(table, fallbackQuery);
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } catch (e) {
    console.warn(`prerender: couldn't read ${table} (${e.message}); continuing without it`);
    return [];
  }
}

const [listings, team, news, newsStates] = await Promise.all([
  fetchRows("listings", "select=id,address,city,state,updated_date&status=eq.active&order=updated_date.desc"),
  fetchRows("team_members", "select=slug,updated_date&order=sort_order"),
  fetchRows(
    "news_stories",
    "select=slug,publish_date,updated_date,wordpress_path&published=eq.true&order=publish_date.desc&limit=10000",
    "select=slug,publish_date,updated_date&published=eq.true&order=publish_date.desc&limit=10000"
  ),
  fetchRows("news_state_counts", "select=state,stories"), // migration 009
]);

const pages = [
  ...["/", "/listings", "/listings-by-state", "/expertise", "/Team", "/news", "/industry-insights", "/careers", "/privacy-policy"].map((p) => ({ p, lastmod: today })),
  ...servicePages.map((pg) => ({ p: servicePath(pg.slug), lastmod: today })),
  ...listings.map((l) => ({ p: listingPath(l), lastmod: day(l.updated_date) })),
  ...team.filter((t) => t.slug).map((t) => ({ p: `/team/${encodeURIComponent(t.slug)}`, lastmod: day(t.updated_date) })),
  // News pages are looked up by slug, so stories without one have no working page.
  ...news.filter((n) => n.slug).map((n) => ({ p: `/news/${encodeURIComponent(n.slug)}`, lastmod: day(n.updated_date || n.publish_date) })),
  // One page per state that has press releases.
  ...newsStates.filter((st) => st.state && st.stories > 0).map((st) => ({ p: stateNewsPath(st.state), lastmod: today })),
];

// ---------- pre-render ----------
const { render } = await import(pathToFileURL(join(root, "dist-ssr", "entry-server.js")).href);

function replaceTag(html, pattern, replacement) {
  return pattern.test(html) ? html.replace(pattern, replacement) : html;
}

// Elements that fade in when scrolled to are rendered invisible (opacity 0) by the
// animation library; show them in the static HTML so the text is visible without JavaScript.
function showAnimated(html) {
  return html.replace(/ style="([^"]*)"/g, (m, css) => {
    if (!/opacity:\s*0(?![.\d])/.test(css)) return m;
    const kept = css.replace(/opacity:\s*0(?![.\d]);?/, "").replace(/transform:[^;]*;?/, "").trim();
    return kept ? ` style="${kept}"` : "";
  });
}

const jsonForScript = (v) =>
  JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");

// Listing lists (Listings page, by state, homepage, broker and service pages) only need
// what the property cards show. The full rows (descriptions, every photo and resized
// copy) made the Listings page ~800 KB of hidden data, so search tools rated it as
// almost no text. The app fetches the full rows again as soon as the page loads.
const CARD_DROP = ["description", "highlights", "nda_text", "om_url", "nda_om_path", "nda_om_filename",
  "buildout_id", "buildout_locked", "buildout_synced_at", "sold_cleanup", "sold_cleaned_at", "created_by"];
function slimListing(l) {
  if (!l || typeof l !== "object") return l;
  const out = { ...l };
  for (const k of CARD_DROP) delete out[k];
  const main = (Array.isArray(l.images) && l.images[0]) || l.image_url;
  out.images = main ? [main] : [];
  out.image_variants = main && l.image_variants?.[main] ? { [main]: l.image_variants[main] } : {};
  return out;
}
function slimState(state) {
  if (!state?.queries) return state;
  return {
    ...state,
    queries: state.queries.map((q) => {
      const key = q.queryKey || [];
      const data = q.state?.data;
      if (key[0] !== "listings" || key[1] === "detail" || !Array.isArray(data)) return q;
      return { ...q, state: { ...q.state, data: data.map(slimListing) } };
    }),
  };
}

function pageHtml(head, body, state) {
  state = slimState(state);
  let html = template;
  html = replaceTag(html, /<title>[\s\S]*?<\/title>/, `<title>${esc(head.title)}</title>`);
  if (head.description) {
    html = replaceTag(html, /<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(head.description)}" />`);
    html = replaceTag(html, /<meta property="og:description" content="[^"]*"\s*\/?>/, `<meta property="og:description" content="${esc(head.description)}" />`);
    html = replaceTag(html, /<meta name="twitter:description" content="[^"]*"\s*\/?>/, `<meta name="twitter:description" content="${esc(head.description)}" />`);
  }
  html = replaceTag(html, /<meta property="og:title" content="[^"]*"\s*\/?>/, `<meta property="og:title" content="${esc(head.title)}" />`);
  html = replaceTag(html, /<meta name="twitter:title" content="[^"]*"\s*\/?>/, `<meta name="twitter:title" content="${esc(head.title)}" />`);
  if (head.canonical) {
    html = replaceTag(html, /<link rel="canonical" href="[^"]*"\s*\/?>/, `<link rel="canonical" href="${esc(head.canonical)}" />`);
    html = replaceTag(html, /<meta property="og:url" content="[^"]*"\s*\/?>/, `<meta property="og:url" content="${esc(head.canonical)}" />`);
  }
  if (head.image) {
    html = replaceTag(html, /<meta property="og:image" content="[^"]*"\s*\/?>/, `<meta property="og:image" content="${esc(head.image)}" />`);
    html = replaceTag(html, /<meta name="twitter:image" content="[^"]*"\s*\/?>/, `<meta name="twitter:image" content="${esc(head.image)}" />`);
  }
  const extra = [];
  if (head.jsonLd) extra.push(`<script type="application/ld+json" data-page-jsonld>${jsonForScript(head.jsonLd)}</script>`);
  // The data this page was rendered with; the app starts from it instead of a loading spinner.
  if (state?.queries?.length) extra.push(`<script>window.__RQ_STATE__=${jsonForScript(state)}</script>`);
  if (extra.length) html = html.replace("</head>", `  ${extra.join("\n    ")}\n  </head>`);
  html = html.replace('<div id="root"></div>', `<div id="root">${showAnimated(body)}</div>`);
  return html;
}

const ALIASES = { "/Team": ["/team"], "/listings": ["/Listings"], "/": ["/Home"] };

let written = 0;
const skipped = [];
for (const { p } of pages) {
  let result;
  try {
    result = await render(decodeURIComponent(p));
  } catch (e) {
    skipped.push(`${p} (render error: ${e.message})`);
    continue;
  }
  const { html, head, state, failed } = result;
  // Never publish a broken or empty snapshot: those addresses fall back to the normal app.
  if (failed.length) { skipped.push(`${p} (data didn't load)`); continue; }
  if (!head || head.noindex || !html) { skipped.push(`${p} (page not found)`); continue; }
  const out = p === "/" ? join(dist, "index.html") : join(dist, decodeURIComponent(p), "index.html");
  mkdirSync(dirname(out), { recursive: true });
  const page = pageHtml(head, html, state);
  writeFileSync(out, page);
  written++;
  // Other spellings of the same address that links or search tools may use. Vercel's
  // addresses are case-sensitive, so without a copy these showed the empty app shell
  // (no heading, the homepage's title). The canonical tag in the copy points to the
  // main address, so search engines count them as one page.
  for (const alias of ALIASES[p] || []) {
    const aliasOut = join(dist, alias, "index.html");
    mkdirSync(dirname(aliasOut), { recursive: true });
    writeFileSync(aliasOut, page);
  }
}
if (skipped.length) console.warn(`prerender: not pre-rendered (served by the app as usual):\n  ${skipped.join("\n  ")}`);

// ---------- old WordPress addresses → new news pages ----------
// Posts imported from WordPress remember their old address (e.g. /some-post-title/).
// Once farislee.com points at this site, those links land on a tiny page that forwards
// straight to /news/<slug> (search engines treat an instant forward like a redirect).
let forwards = 0;
for (const n of news) {
  if (!n.slug || !n.wordpress_path) continue;
  const from = n.wordpress_path.replace(/\/+$/, "");
  const to = `/news/${encodeURIComponent(n.slug)}`;
  if (!from || from === to || /^\/(news|listings|team|services|assets|videos)(\/|$)/i.test(from)) continue;
  const out = join(dist, decodeURIComponent(from), "index.html");
  if (existsSync(out)) continue; // never replace a real page
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(
    out,
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Moved</title>` +
      `<link rel="canonical" href="${esc(SITE_ORIGIN + to)}"><meta http-equiv="refresh" content="0; url=${esc(to)}">` +
      `<script>location.replace(${JSON.stringify(to)} + location.search + location.hash)</script></head>` +
      `<body><p>This article has moved to <a href="${esc(to)}">${esc(SITE_ORIGIN + to)}</a>.</p></body></html>\n`
  );
  forwards++;
}
if (forwards) console.log(`prerender: ${forwards} old WordPress addresses forward to their new /news/ pages`);

// ---------- sitemap ----------
const xmlEsc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
writeFileSync(
  join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    pages.map((e) => `  <url><loc>${xmlEsc(SITE_ORIGIN + e.p)}</loc><lastmod>${e.lastmod}</lastmod></url>`).join("\n") +
    `\n</urlset>\n`
);

// ---------- robots.txt ----------
//   /*?nda=          personal NDA access links (sent to approved leads by email)
//   /listings?term=  on-site search results (thin duplicates of /listings)
// SEO-tool crawlers (Moz, Semrush, Ahrefs, Majestic, etc.) are blocked from the whole site.
// To block another crawler, add its name to BLOCKED_BOTS.
const BLOCKED_BOTS = ["rogerbot", "SemrushBot", "AhrefsBot", "DotBot", "MJ12bot", "BLEXBot"];
const robots = [
  "User-agent: *",
  "Disallow: /*?nda=",
  "Disallow: /listings?term=",
  "Allow: /",
  "",
  ...BLOCKED_BOTS.flatMap((bot) => [`User-agent: ${bot}`, "Disallow: /", ""]),
  `Sitemap: ${SITE_ORIGIN}/sitemap.xml`,
  "",
].join("\n");
writeFileSync(join(dist, "robots.txt"), robots);

console.log(`prerendered ${written} of ${pages.length} pages; sitemap.xml: ${pages.length} URLs (${listings.length} properties, ${team.filter((t) => t.slug).length} team bios, ${news.filter((n) => n.slug).length} news articles, ${newsStates.length} state news pages); robots.txt`);
if (!existsSync(join(dist, "spa.html"))) throw new Error("prerender: spa.html missing");
