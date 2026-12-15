// Generates smartformat.xml (SmartNews SmartFormat, RSS 2.0) from the built pages.
// Runs last in BUILD_STEPS so it reads the final HTML (after every enhancer that
// changes <main>) and the freshly recorded data/page-dates.json. The feed keeps
// updating with the site: on every build the most recently changed article-like
// pages are picked, so the feed never goes stale while an application is pending.
//
// Selection rules (see the SmartFormat pre-application checklist):
// - Article-like pages only: 1.0 guides, strategy guides, ascendancy / skill /
//   equipment / class explainers. Build pages are excluded: their <main> holds
//   interactive level inputs and forms, which SmartView cannot show.
// - Hubs, tools, meta pages and English pages are excluded.
// - Every item carries its full text (content:encoded), a thumbnail (og:image),
//   a pubDate from data/page-dates.json (never a future date) and a GA4 tag.
// - Note-paid boxes, related-article blocks, source lists and other navigation
//   or self-promotion blocks are removed from the body. Links to note.com are
//   unwrapped (text kept, link removed). All remaining URLs are absolute.
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const site = JSON.parse(await readFile(resolve(root, "data/site.json"), "utf8"));
const pageDates = JSON.parse(await readFile(resolve(root, "data/page-dates.json"), "utf8"));
const base = site.baseUrl.replace(/\/$/, "");
const GA_ID = site.googleAnalyticsMeasurementId;

const MAX_ITEMS = 20;
const MAX_BYTES = 1_000_000; // SmartFormat FAQ: keep the whole feed under 1MB.

// Pages that are hubs, tools, or meta pages rather than articles.
const EXCLUDED_EXACT = new Set([
  "/", "/simulator/", "/en/simulator/", "/community/", "/en/community/",
  "/search/", "/name-index/", "/site-map/", "/about/", "/editorial-policy/",
  "/privacy/", "/terms/", "/issues/", "/class-check/", "/gear-check/",
  "/rating-criteria/", "/builds/", "/classes/", "/guides/", "/skills/",
  "/equipment/", "/ascendancies/", "/dictionary/", "/tier-list/",
  "/best-builds/", "/beginner-builds/", "/league-starter/", "/leveling/",
  "/beginner-guide/", "/articles/",
]);
// Interactive build guides and English pages are not article-like.
const EXCLUDED_PREFIX = ["/en/", "/builds/"];

// Higher priority = picked first when several pages share the same update date.
function priority(path) {
  if (path.startsWith("/poe2-1-0/")) return 100;
  if (path.startsWith("/guides/")) return 80;
  if (path === "/what-is-poe2/") return 70;
  if (path.startsWith("/ascendancies/") || path.startsWith("/skills/")
    || path.startsWith("/equipment/") || path.startsWith("/classes/")) return 60;
  if (path.startsWith("/dictionary/")) return 40;
  return 30;
}

const sitemap = await readFile(resolve(root, "sitemap.xml"), "utf8");
const sitemapPaths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)]
  .map((m) => m[1].replace(base, ""))
  .filter((p) => p.endsWith("/"));

const candidates = [];
for (const path of sitemapPaths) {
  if (EXCLUDED_EXACT.has(path)) continue;
  if (EXCLUDED_PREFIX.some((pre) => path.startsWith(pre))) continue;
  const entry = pageDates[path];
  if (!entry) continue;
  candidates.push({ path, date: entry.date, score: priority(path) });
}
candidates.sort((a, b) =>
  b.date.localeCompare(a.date) || b.score - a.score || a.path.localeCompare(b.path));

const xmlEscape = (v) => String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const stripInvalidXml = (s) => s.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, "");
const cdata = (s) => `<![CDATA[${stripInvalidXml(s).replaceAll("]]>", "]]&gt;")}]]>`;

// RFC822, e.g. "Sat, 12 Dec 2026 00:00:00 +0900". The date is a JST calendar
// date: shift the instant by +9h first so getUTC* reads the JST wall clock
// (a plain getUTCDate on 2026-12-12T00:00:00+09:00 would wrongly say Dec 11).
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function rfc822(date, time = "00:00:00") {
  const d = new Date(new Date(`${date}T${time}+09:00`).getTime() + 9 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${DAYS[d.getUTCDay()]}, ${pad(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} ${time} +0900`;
}
function rfc822Now() {
  const now = new Date(Date.now() + 9 * 60 * 60 * 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return `${DAYS[now.getUTCDay()]}, ${pad(now.getUTCDate())} ${MONTHS[now.getUTCMonth()]} ${now.getUTCFullYear()} ${pad(now.getUTCHours())}:${pad(now.getUTCMinutes())}:${pad(now.getUTCSeconds())} +0900`;
}

// Blocks removed from the article body: navigation, related links, source lists,
// update stamps, credits and any self-promotion. Matched on a class token.
const REMOVE_CLASS = new Set([
  "breadcrumbs", "page-updated", "guide-toc", "reading-toc", "related",
  "related-links", "seo-related", "next-box", "content-action",
  "editorial-credit", "update-strip", "guide-record-scroll-hint",
  "section-kicker", "guide-meta", "guide-review-dates", "guide-review-detail",
  "guide-evidence", "guide-verification", "sources", "source-list",
  "trouble-guides", "guide-decision-links", "term-links-block",
]);
// Element names dropped entirely (with their contents).
const DROP_TAGS = new Set(["script", "style", "form", "button", "input", "select",
  "textarea", "iframe", "noscript", "template", "svg", "link", "meta"]);
// Attributes kept per tag; everything else (class, data-*, aria-*, event handlers) is dropped.
const KEEP_ATTRS = {
  a: new Set(["href", "title"]),
  img: new Set(["src", "alt", "width", "height"]),
  td: new Set(["colspan", "rowspan"]),
  th: new Set(["colspan", "rowspan"]),
  time: new Set(["datetime"]),
  blockquote: new Set(["cite"]),
  ol: new Set(["start", "type"]),
  li: new Set(["value"]),
};
const VOID_TAGS = new Set(["img", "br", "hr", "meta", "link", "input", "col"]);
const UNWRAP_HOSTS = ["note.com", "apps.apple.com"];

function absolutize(url) {
  if (!url) return url;
  if (url.startsWith("/")) return base + url;
  return url;
}
function isExternalUnwrap(href) {
  if (!href) return false;
  if (href.startsWith("mailto:") || href.startsWith("#")) return true;
  try {
    const u = new URL(href, base + "/");
    return u.hostname !== new URL(base).hostname
      && UNWRAP_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith(`.${h}`));
  } catch { return false; }
}

// Minimal HTML sanitizer: drops removed blocks/tags, unwraps self-promotion links,
// absolutizes URLs and strips non-whitelisted attributes. Keeps the article text.
function cleanMain(main) {
  let html = main.replace(/<!-- note-(?:paid|trouble):start -->[\s\S]*?<!-- note-(?:paid|trouble):end -->/g, "");
  html = html.replace(/<!--[\s\S]*?-->/g, "");
  const tokens = html.split(/(<[^>]*>)/g);
  const out = [];
  let skipDepth = 0; // inside a removed block/tag
  const unwrapped = []; // open tags whose start tag was dropped (their end tag is dropped too)
  for (const token of tokens) {
    if (!token.startsWith("<")) {
      if (skipDepth === 0) out.push(token);
      continue;
    }
    const m = token.match(/^<\/?([a-zA-Z][a-zA-Z0-9-]*)/);
    if (!m) { if (skipDepth === 0) out.push(token); continue; }
    let tag = m[1].toLowerCase();
    const isClose = token.startsWith("</");
    const selfClose = token.endsWith("/>") || VOID_TAGS.has(tag);
    if (isClose && unwrapped.length && unwrapped[unwrapped.length - 1] === tag) {
      unwrapped.pop();
      continue;
    }
    if (skipDepth > 0) {
      if (!isClose && !selfClose) skipDepth++;
      if (isClose) skipDepth--;
      continue;
    }
    if (DROP_TAGS.has(tag)) {
      if (!isClose && !selfClose) skipDepth = 1;
      continue;
    }
    // details/summary (mobile disclosure) become plain div/p so the text stays visible.
    if (tag === "details") tag = "div";
    if (tag === "summary") tag = "p";
    const cls = token.match(/class="([^"]*)"/)?.[1] || "";
    if (!isClose && cls.split(/\s+/).some((c) => REMOVE_CLASS.has(c))) {
      if (!selfClose) skipDepth = 1;
      continue;
    }
    if (isClose) {
      out.push(`</${tag}>`);
      continue;
    }
    if (tag === "img") {
      const src = token.match(/src="([^"]*)"/)?.[1] || "";
      if (src.endsWith(".svg") || src.includes("#icon-")) continue; // icon sprites do not render in SmartView
    }
    if (tag === "a") {
      const href = token.match(/href="([^"]*)"/)?.[1] || "";
      if (isExternalUnwrap(href)) { unwrapped.push("a"); continue; } // unwrap: keep the link text, drop the link
    }
    const keep = KEEP_ATTRS[tag] || new Set();
    const attrs = [];
    for (const am of token.matchAll(/([a-zA-Z-]+)="([^"]*)"/g)) {
      const name = am[1].toLowerCase();
      if (!keep.has(name)) continue;
      let value = am[2];
      if ((name === "href" || name === "src") && value.startsWith("/")) value = base + value;
      attrs.push(`${name}="${xmlEscape(value)}"`);
    }
    out.push(`<${tag}${attrs.length ? " " + attrs.join(" ") : ""}${selfClose ? " /" : ""}>`);
  }
  return out.join("");
}

function pageMeta(html) {
  const unesc = (v) => v.replaceAll("&quot;", '"').replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&");
  const title = unesc(html.match(/<title>([^<]*)<\/title>/)?.[1] || "");
  const description = unesc(html.match(/<meta name="description" content="([^"]*)"/)?.[1] || "");
  const ogImage = html.match(/<meta property="og:image" content="([^"]*)"/)?.[1] || "";
  const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1] || "";
  return { title, description, ogImage, canonical };
}

const items = [];
const includedDates = [];
for (const { path, date } of candidates) {
  if (items.length >= MAX_ITEMS) break;
  const html = await readFile(resolve(root, `${path.slice(1)}index.html`), "utf8");
  const { title, description, ogImage, canonical } = pageMeta(html);
  if (!title || !ogImage) continue;
  const mainMatch = html.match(/<main[^>]*>([\s\S]*?)<\/main>/);
  if (!mainMatch) continue;
  const body = cleanMain(mainMatch[1]);
  const textLen = body.replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim().length;
  if (textLen < 200) continue; // too thin to be a SmartFormat article
  const url = canonical || `${base}${path}`;
  const lead = `<figure><img src="${xmlEscape(ogImage)}" alt="${xmlEscape(title)}"></figure>`;
  const analytics = `<snf:analytics>${cdata(`<script async src="https://www.googletagmanager.com/gtag/js?id=${GA_ID}"></script>\n<script>\nwindow.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());\ngtag('config', '${GA_ID}', {'page_path': '${path}', 'page_referrer': 'http://www.smartnews.com/', 'campaign_source': 'SmartNews', 'campaign_medium': 'app'});\n</script>`)}</snf:analytics>`;
  items.push(`    <item>\n      <title>${xmlEscape(title)}</title>\n      <link>${xmlEscape(url)}</link>\n      <guid>${xmlEscape(url)}</guid>\n      <description>${xmlEscape(description)}</description>\n      <pubDate>${rfc822(date)}</pubDate>\n      <content:encoded>${cdata(lead + body)}</content:encoded>\n      <category>ゲーム</category>\n      <dc:creator>${xmlEscape(site.operatorName)}</dc:creator>\n      <dc:language>ja</dc:language>\n      <media:thumbnail url="${xmlEscape(ogImage)}" />\n${analytics}\n    </item>`);
  includedDates.push(date);
  console.log(`  + ${date} ${path} (${textLen} chars)`);
}
if (items.length < 5) throw new Error(`smartformat: only ${items.length} items, need at least 5`);

const channelDate = rfc822(includedDates.sort().at(-1));
const buildFeed = (list) => `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/" xmlns:snf="http://www.smartnews.be/snf">\n  <channel>\n    <title>${xmlEscape(site.siteName)}</title>\n    <link>${base}/</link>\n    <description>PoE2日本語ビルドガイド</description>\n    <language>ja</language>\n    <copyright>© ${xmlEscape(site.operatorName)}</copyright>\n    <pubDate>${channelDate}</pubDate>\n    <lastBuildDate>${rfc822Now()}</lastBuildDate>\n    <ttl>60</ttl>\n    <snf:logo>${base}/images/snf-logo.png</snf:logo>\n    <snf:darkModeLogo>${base}/images/snf-logo-dark.png</snf:darkModeLogo>\n${list.join("\n")}\n  </channel>\n</rss>\n`;
// Keep the whole feed under 1MB (SmartFormat FAQ); drop the lowest-priority items first.
let feed = buildFeed(items);
while (Buffer.byteLength(feed, "utf8") > MAX_BYTES && items.length > 5) {
  items.pop();
  feed = buildFeed(items);
}
await writeFile(resolve(root, "smartformat.xml"), feed);
console.log(`Generated smartformat.xml with ${items.length} items (${Buffer.byteLength(feed, "utf8")} bytes).`);
