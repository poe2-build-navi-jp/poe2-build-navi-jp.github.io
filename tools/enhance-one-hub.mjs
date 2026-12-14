// Idempotent. (1) Adds a short "PoE2 1.0" box linking to the /poe2-1-0/ pages on every
// sitemap page except the home page, the 1.0 pages themselves and site/legal pages.
// The home page instead gets a "PoE2とは" link under its hero.
// (2) Adds FAQPage structured data to /poe2-1-0/ pages and every seo-pages.json page with a FAQ, built from the visible
// "よくある質問" <details> so the markup can never drift from what readers see.
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { insertBlock } from "./block-order.mjs";

const root = resolve(import.meta.dirname, "..");
const read = (p) => readFile(resolve(root, p), "utf8");
const site = JSON.parse(await read("data/site.json"));
const sitemap = await read("sitemap.xml");
// seo-pages.json too: this runs before generate-sitemap, so a newly added page is not in sitemap.xml yet.
const seoPaths = JSON.parse(await read("data/seo-pages.json")).map((page) => page.path.replace(/^\//, ""));
// Pages kept out of search (data/noindex.json) are still visited from internal links,
// and dictionary/guide pages may be (re)listed after this runs, so include them explicitly.
const noindexPaths = JSON.parse(await read("data/noindex.json")).paths.map((path) => path.replace(/^\//, ""));
const contentPaths = [
  "search/","name-index/","skills/","equipment/",
  ...JSON.parse(await read("data/core-entities.json")).map(e=>`${e.kind==='skill'?'skills':'equipment'}/${e.slug}/`),
  "ascendancies/",...JSON.parse(await read("data/ascendancies.json")).ascendancies.map((a) => `ascendancies/${a.slug}/`),
  "articles/",...(await (await import("./articles.mjs")).loadArticles(root)).map((a) => a.path.slice(1)),
  ...JSON.parse(await read("data/dictionary.json")).map((term) => `dictionary/${term.slug}/`),
  ...JSON.parse(await read("data/guides.json")).map((guide) => `guides/${guide.slug}/`),
  ...JSON.parse(await read("data/strategy-guides.json")).map((guide) => `guides/${guide.slug}/`),
  "classes/",...JSON.parse(await read("data/classes.json")).map((c) => `classes/${c.slug}/`),
  ...JSON.parse(await read("data/builds.json")).filter((b) => b.status === "verified").map((b) => `builds/${b.classSlug}/${b.slug}/`)
];
const paths = [...new Set([...[...sitemap.matchAll(/<loc>https:\/\/poe2-build-navi-jp\.github\.io\/([^<]*)<\/loc>/g)].map((m) => m[1]), ...seoPaths, ...noindexPaths, ...contentPaths])];

const released = site.gameVersion === site.nextGameVersion;
const [y, m, d] = (site.nextGameVersionReleaseDateJapan || site.nextGameVersionReleaseDate).split("-").map(Number);
const heading = released ? "PoE2 正式版1.0の情報" : `PoE2 1.0は${y}年${m}月${d}日（日本時間）公開予定`;
// Home hero: one line about 1.0 that switches by itself on release day (data/site.json gameVersion).
// The patch-notes summary is linked only once that page exists in data/seo-pages.json.
const homeReleaseLinks = released
  ? [["/poe2-1-0/how-to-start/", "始め方"], ...(seoPaths.includes("poe2-1-0/patch-notes/") ? [["/poe2-1-0/patch-notes/", "パッチノート要約"]] : []), ["/poe2-1-0/balance-changes/", "1.0の変更点"], ["/poe2-1-0/build-status/", "掲載ビルドの1.0対応状況"]]
  : [["/poe2-1-0/how-to-start/", "始め方"], ["/poe2-1-0/carry-over/", "キャラの引き継ぎ"], ["/poe2-1-0/pre-registration/", "事前登録"], ["/poe2-1-0/build-status/", "掲載ビルドの1.0対応状況"]];
const releaseNotice = `<p class="hero-intro hero-release"><b>${released ? "PoE2 正式版1.0が公開されました" : `PoE2 1.0は${m}月${d}日（日本時間）公開予定`}</b>：${homeReleaseLinks.map(([href, label]) => `<a href="${href}">${label}</a>`).join("・")}</p>`;
export const ONE_LINK_MARKER = "<!-- one-link:start -->";
const box = `${ONE_LINK_MARKER}<aside class="next-box one-link" aria-label="PoE2 1.0の情報"><b>${heading}</b><p><a href="/what-is-poe2/">PoE2とは</a>・<a href="/poe2-1-0/">1.0の確定情報</a>・<a href="/poe2-1-0/how-to-start/">始め方</a>・<a href="/poe2-1-0/system-requirements/">必要スペック</a></p></aside><!-- one-link:end -->`;

const skip = (path) => path === "" || path.startsWith("en/") || path.startsWith("poe2-1-0/") || /^(about|privacy|terms|editorial-policy|rating-criteria|site-map|simulator)\//.test(path);
const unescape = (v) => v.replace(/<[^>]+>/g, "").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&").trim();

let linked = 0;
let faqPages = 0;
// Index of the </section> that closes the <section> starting at `start`, counting nested sections.
function sectionEnd(html, start) {
  if (start === -1) return -1;
  const tags = /<section\b|<\/section>/g;
  tags.lastIndex = start;
  let depth = 0;
  for (let m; (m = tags.exec(html));) {
    depth += m[0] === "</section>" ? -1 : 1;
    if (depth === 0) return m.index;
  }
  return -1;
}
for (const path of paths) {
  const file = `${path}index.html`;
  let html = await read(file);
  html = html.replace(/<!-- one-link:start -->[\s\S]*?<!-- one-link:end -->/g, "");
  html = html.replace(/<!-- one-faq:start -->[\s\S]*?<!-- one-faq:end -->/g, "");
  html = html.replace(/<!-- poe2-intro:start -->[\s\S]*?<!-- poe2-intro:end -->/g, "");
  if (path === "") {
    // Home: first-time visitors get a link to the "PoE2とは" explainer right under the hero.
    // The hero can contain nested <section>s (the simulator card), so find its own closing tag.
    const at = sectionEnd(html, html.lastIndexOf("<section", html.indexOf('class="hero-actions"')));
    if (at === -1) throw new Error("index.html: hero section not found");
    html = `${html.slice(0, at - "</div>".length)}<!-- poe2-intro:start --><p class="hero-intro"><a href="/what-is-poe2/">はじめての方へ：PoE2とは？どんなゲームかを見る</a></p>${releaseNotice}<!-- poe2-intro:end --></div>${html.slice(at)}`;
  }
  if (!skip(path)) {
    html = insertBlock(html, "</main>", "one-link", box);
    linked++;
  }
  if (path.startsWith("poe2-1-0/") || seoPaths.includes(path)) {
    const section = html.match(/<h2\b[^>]*>よくある質問<\/h2>([\s\S]*?)<\/section>/)?.[1] ?? "";
    const items = [...section.matchAll(/<details><summary>([\s\S]*?)<\/summary><p>([\s\S]*?)<\/p><\/details>/g)].map(([, q, a]) => ({ q: unescape(q), a: unescape(a) }));
    if (items.length) {
      const schema = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: items.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } }))
      }).replaceAll("<", "\\u003c");
      html = insertBlock(html, "</head>", "one-faq", `<!-- one-faq:start --><script type="application/ld+json">${schema}</script><!-- one-faq:end -->`);
      faqPages++;
    }
  }
  await writeFile(resolve(root, file), html);
}
console.log(`1.0 hub: link box on ${linked} pages, FAQPage on ${faqPages} pages.`);
