import {evidenceBlock,evidenceStyles} from './guide-evidence.mjs';
import {utmHref,ctaAttrs,priceLabel,productHref,yen} from './note-cta.mjs';
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const readJson = async (path) => JSON.parse(await readFile(resolve(root, path), "utf8"));
const [pages, builds, site, classes, terms, catalog] = await Promise.all([
  readJson("data/seo-pages.json"),
  readJson("data/builds.json"),
  readJson("data/site.json"),
  readJson("data/classes.json"),
  readJson("data/dictionary.json"),
  readJson("data/note-catalog.json")
]);
const base = site.baseUrl;
const publisher = "ca-pub-7738997902416481";
const esc = (value) => String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const absolute = (path) => `${base}${path}`;
const buildUrl = (build) => `/builds/${build.classSlug}/${build.slug}/`;

const header = `<header class="site-header"><a class="brand" href="/" aria-label="POE2ビルドナビ ホーム"><span class="brand-mark" aria-hidden="true">P2</span><span>POE2<br>ビルドナビ</span></a><nav class="site-nav page-nav" aria-label="メインメニュー"><a href="/tier-list/">Tier</a><a href="/league-starter/">スターター</a><a href="/builds/">ビルド</a><a href="/beginner-guide/">初心者ガイド</a></nav></header>`;

function crumbsFor(page) {
  if (page.topLevel) return [{ name: "ホーム", path: "/" }, { name: page.crumb ?? page.h1, path: page.path }];
  if (page.path.startsWith("/dictionary/")) return [{ name: "ホーム", path: "/" }, { name: "用語辞典", path: "/dictionary/" }, { name: page.crumb ?? page.h1, path: page.path }];
  if (page.path.startsWith("/poe2-1-0/")) return [{ name: "ホーム", path: "/" }, { name: "PoE2 1.0", path: "/poe2-1-0/" }, { name: page.h1, path: page.path }];
  return [{ name: "ホーム", path: "/" }, { name: "初心者ガイド", path: "/beginner-guide/" }, { name: page.h1, path: page.path }];
}

// Newest source check date for the page; the site-wide date can be older than a page's own sources.
const checkedDate = (page) => [site.lastUpdated, ...(page.sources ?? []).map((source) => source.checkedAt)].filter(Boolean).sort().at(-1);

function structuredData(page, crumbs) {
  return JSON.stringify([
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: page.h1,
      description: page.description,
      inLanguage: "ja",
      ...(page.publishedAt ? { datePublished: page.publishedAt } : {}),
      // Never before the publish date (the visible "最終確認" stays the source check date).
      dateModified: [checkedDate(page), page.publishedAt].filter(Boolean).sort().at(-1),
      mainEntityOfPage: absolute(page.path),
      // Same file generate-og-images writes for this path.
      image: absolute(`/images/poe2/og/poe2-${page.path.replace(/^\/|\/$/g, "").replaceAll("/", "-")}-og.webp`),
      author: { "@type": "Organization", name: site.operatorName ?? site.siteName, url: absolute("/about/") },
      publisher: { "@type": "Organization", name: site.siteName, url: `${base}/` },
      ...(page.about ? { about: page.about } : {})
    },
    ...(page.term ? [{
      "@context": "https://schema.org",
      "@type": "DefinedTerm",
      name: page.term.name,
      ...(page.term.alternateName ? { alternateName: page.term.alternateName } : {}),
      description: page.answer,
      url: absolute(page.path),
      inDefinedTermSet: { "@type": "DefinedTermSet", name: `${site.siteName} PoE2用語辞典`, url: absolute("/dictionary/") }
    }] : []),
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        item: absolute(item.path)
      }))
    }
  ]).replaceAll("<", "\\u003c");
}

function buildList() {
  return buildCards(builds.filter((build) => build.status === "verified"));
}

function buildCards(items) {
  return `<div class="seo-build-list">${items.map((build) => `<article><p>${esc(build.className)} / ${esc(build.ascendancy)}</p><h3>${esc(build.name)}</h3><span>主力：${esc(build.mainSkill)}</span><a href="${buildUrl(build)}">現在Lvから育てる</a></article>`).join("")}</div>`;
}

// 1.0 status of every listed build, derived from builds.json so it never goes stale.
function buildStatus() {
  const next = site.nextGameVersion;
  const released = site.gameVersion === next;
  const listed = builds.filter((build) => build.status === "verified");
  const done = listed.filter((build) => build.version === next);
  const waiting = listed.filter((build) => build.version !== next);
  const card = (build) => {
    const state = build.version === next ? `${next}で資料で裏付けた（${build.updatedAt}）` : released ? `${next}では資料で確認` : `${next}公開後に確認`;
    return `<article><p>${esc(build.className)} / ${esc(build.ascendancy)}</p><h3>${esc(build.name)}</h3><span>作成時の版：${esc(build.version)}／${esc(state)}</span><a href="${buildUrl(build)}">ビルドを見る</a></article>`;
  };
  const summary = `<p class="build-status-summary"><b>${next}で資料で裏付けた：${done.length} / ${listed.length}ビルド</b>${!released && !done.length ? `（${next}は未公開のため、資料で裏付けたのビルドはまだありません）` : ""}</p>`;
  const doneHtml = done.length ? `<h3>${next}で資料で裏付けた</h3><div class="seo-build-list">${done.map(card).join("")}</div>` : "";
  const waitingHtml = waiting.length ? `<h3>確認待ち</h3><div class="seo-build-list">${waiting.map(card).join("")}</div>` : "";
  return `${summary}${doneHtml}${waitingHtml}`;
}

// Builds whose data matches a section's buildMatch: {"field":"ssf","equals":true} or {"text":"regex"}.
function matchBuilds(match) {
  const listed = builds.filter((build) => build.status === "verified");
  if (match.field) return listed.filter((build) => build[match.field] === match.equals);
  const pattern = new RegExp(match.text, "i");
  return listed.filter((build) => pattern.test(JSON.stringify([build.mainSkill, build.strengths, build.weaknesses, build.gearPriorities, build.levelingStages])));
}

function factTable(rows) {
  return `<div class="comparison-scroll"><table class="comparison-table facts-table"><tbody>${rows.map(([label, value]) => `<tr><th scope="row">${esc(label)}</th><td data-label="${esc(label)}">${esc(value)}</td></tr>`).join("")}</tbody></table></div>`;
}

// Table of listed builds with chosen columns, e.g. [{"label":"主力スキル","field":"mainSkill"}].
function buildTable(columns) {
  const listed = builds.filter((build) => build.status === "verified");
  return `<div class="comparison-scroll"><table class="comparison-table facts-table"><thead><tr><th scope="col">ビルド</th>${columns.map((column) => `<th scope="col">${esc(column.label)}</th>`).join("")}</tr></thead><tbody>${listed.map((build) => `<tr><th scope="row"><a href="${buildUrl(build)}">${esc(build.name)}</a></th>${columns.map((column) => `<td data-label="${esc(column.label)}">${esc(build[column.field])}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

// Per build, the strengths/weaknesses sentences matching a regex (buildNotes) or the first
// n gear priorities (buildGear), each linked to the build page.
function buildNoteList(items) {
  return `<ul class="build-notes">${items.map(([build, lines]) => `<li><a href="${buildUrl(build)}">${esc(build.name)}</a><ul>${lines.map((line) => `<li>${esc(line)}</li>`).join("")}</ul></li>`).join("")}</ul>`;
}
function buildNotes(regex) {
  const pattern = new RegExp(regex);
  return buildNoteList(builds.filter((build) => build.status === "verified").map((build) => [build, [...build.strengths, ...build.weaknesses].filter((line) => pattern.test(line))]).filter(([, lines]) => lines.length));
}
function buildGear(count) {
  return buildNoteList(builds.filter((build) => build.status === "verified").map((build) => [build, build.gearPriorities.slice(0, count)]));
}

function classCards() {
  return `<div class="seo-build-list">${classes.map((item) => `<article><p>${esc([].concat(item.combatStyle ?? []).join("・"))}</p><h3>${esc(item.name)}</h3><span>${esc(item.tagline)}</span><a href="/classes/${item.slug}/">${esc(item.name)}のビルドを見る</a></article>`).join("")}</div>`;
}

function termLinks(slugs) {
  const items = slugs.map((slug) => terms.find((term) => term.slug === slug)).filter(Boolean);
  return `<ul class="term-links">${items.map((term) => `<li><a href="/dictionary/${term.slug}/">${esc(term.term)}</a>：${esc(term.oneLine)}</li>`).join("")}</ul>`;
}


// Purchase guide (/note-guide/): symptom flowchart, main comparison and the per-build
// list, all rendered from data/note-catalog.json so prices stay in one place.
const noteLink=(product,position,label)=>`<a href="${esc(utmHref(productHref(product),position))}" target="_blank" rel="noopener noreferrer" ${ctaAttrs(productHref(product),position)}>${esc(label)}</a>`;
function noteGuide(kind){
 const {beginner,defense,economy}=catalog.products;
 if(kind==="flow"){
  const card=(symptom,desc,product,label)=>`<div class="note-flow-card"><b>${esc(symptom)}</b><p>${esc(desc)}</p>${noteLink(product,"guide_flow",`${label}（${priceLabel(product)}）`)}</div>`;
  return `<div class="note-flow">${[
   card("Actの途中で詰まっている・進め方が分からない","クラス選びからAct1〜6の詰まり対策、エンドゲーム入門までを1本にまとめた入口の1冊です。ビルドがまだ決まっていない方もここから。",beginner,"初心者完全ガイドを読む"),
   card("すぐ死ぬ・ボスで止まる","耐性・ライフ・ESの段階別目安表と、死因の切り分け手順です。火力の前に防御の穴を潰したい方へ。",defense,"防御チェックを読む"),
   card("ビルドは決まっている","そのビルド専用の完全攻略（各¥980）があります。下のビルド別一覧から自分のビルドを選んでください。必須パッシブと取る順番、部位別の装備オプション、Act別の詰まり対策入りです。",beginner,"ビルドが未定なら初心者完全ガイドへ"),
   card("通貨で稼ぎたい・装備の値付けが分からない","取引の3方式、値付けの判断、周回とクラフトの手順をまとめたエンドゲーム向けの1冊です。",economy,"エンドゲーム経済完全攻略を読む")
  ].join("")}</div>`;
 }
 if(kind==="compare"){
  const row=(name,product,who)=>`<tr><th scope="row">${noteLink(product,"guide_compare",name)}</th><td data-label="価格">${esc(priceLabel(product))}</td><td data-label="有料部分">約${product.paidChars.toLocaleString("ja-JP")}字</td><td data-label="対象">${esc(product.acts)}</td><td data-label="こんな人">${esc(who)}</td></tr>`;
  const perBuild=Object.values(catalog.builds);
  const chars=perBuild.map(product=>product.paidChars);
  const buildRow=`<tr><th scope="row"><a href="#build-list">各ビルド完全攻略（${perBuild.length}ビルド分）</a></th><td data-label="価格">各¥980（セール対象は下の一覧で個別表示）</td><td data-label="有料部分">約${Math.min(...chars).toLocaleString("ja-JP")}〜${Math.max(...chars).toLocaleString("ja-JP")}字</td><td data-label="対象">Act1〜6＋エンドゲーム入門</td><td data-label="こんな人">ビルドが決まっている（下の一覧から選択）</td></tr>`;
  const membershipRow=`<tr><th scope="row"><a href="https://note.com/fresh_okapi3816/membership" target="_blank" rel="noopener noreferrer">メンバーシップ（poe2プラン）</a></th><td data-label="価格">月額¥500</td><td data-label="有料部分">poe2有料記事32件が読み放題</td><td data-label="対象">Act攻略〜エンドゲーム</td><td data-label="こんな人">全部読んで比べたい／更新を受け取り続けたい</td></tr>`;
  return `<div class="comparison-scroll"><table class="note-compare"><thead><tr><th scope="col">記事</th><th scope="col">価格</th><th scope="col">有料部分</th><th scope="col">対象Act</th><th scope="col">こんな人</th></tr></thead><tbody>${[
   row("初心者完全ガイド",beginner,"Actで詰まっている／ビルドが未定"),
   row("すぐ死ぬ人の防御チェック",defense,"すぐ死ぬ／ボスで止まる"),
   buildRow,
   row("エンドゲーム経済完全攻略",economy,"通貨で稼ぎたい／値付けで迷う"),
   membershipRow
  ].join("")}</tbody></table></div><p>価格と有料部分の文字数は${esc(catalog.checkedAt)}時点のnote掲載情報です。セール中の記事は終了日を過ぎると通常価格に戻ります。</p>`;
 }
 if(kind==="builds"){
  const rows=builds.filter(b=>catalog.builds[b.id]).map(b=>{const product=catalog.builds[b.id];
   return `<tr><th scope="row"><a href="/builds/${b.classSlug}/${b.slug}/">${esc(b.name)}</a></th><td data-label="完全攻略">${noteLink(product,"guide_builds",product.title)}</td><td data-label="価格">${esc(priceLabel(product))}</td><td data-label="有料部分">約${product.paidChars.toLocaleString("ja-JP")}字</td><td data-label="対象">${esc(product.acts)}</td></tr>`;}).join("");
  const rest=builds.filter(b=>!catalog.builds[b.id]);
  return `<div class="comparison-scroll"><table class="note-compare"><thead><tr><th scope="col">ビルド</th><th scope="col">完全攻略（note）</th><th scope="col">価格</th><th scope="col">有料部分</th><th scope="col">対象Act</th></tr></thead><tbody>${rows}</tbody></table></div><p>専用の完全攻略がない${rest.length}ビルド（${rest.map(b=>`<a href="/builds/${b.classSlug}/${b.slug}/">${esc(b.name)}</a>`).join("、")}）は、${noteLink(beginner,"guide_builds",`初心者完全ガイド（${priceLabel(beginner)}）`)}のAct攻略の進め方を土台に、各ビルドページの育成手順と組み合わせて進めるのが近道です。</p>`;
 }
 return "";
}

function renderSection(section) {
  const paragraphs = (section.paragraphs ?? []).map((paragraph) => `<p>${esc(paragraph)}</p>`).join("");
  const bullets = section.bullets?.length ? `<ul>${section.bullets.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>` : "";
  const selectedBuilds = (section.buildIds ?? []).map((id) => builds.find((build) => build.id === id)).filter((build) => build?.status === "verified");
  const matched = section.buildMatch ? matchBuilds(section.buildMatch) : [];
  const buildsHtml = section.buildStatus ? buildStatus() : section.buildList === "all" ? buildList() : selectedBuilds.length ? buildCards(selectedBuilds) : matched.length ? buildCards(matched) : "";
  const matchedNote = section.buildMatch && section.matchedNote ? `<p>${esc(section.matchedNote.replace("{count}", matched.length).replace("{total}", builds.filter((build) => build.status === "verified").length))}</p>` : "";
  const table = section.table ? factTable(section.table) : "";
  const classHtml = section.classList ? classCards() : "";
  const notesHtml = section.buildNotes ? buildNotes(section.buildNotes) : section.buildGear ? buildGear(section.buildGear) : "";
  const buildTableHtml = section.buildTable ? buildTable(section.buildTable) : "";
  const termHtml = section.termLinks ? `${section.termIntro ? `<p>${esc(section.termIntro)}</p>` : ""}${termLinks(section.termLinks)}` : "";
  const noteGuideHtml = section.noteGuide ? noteGuide(section.noteGuide) : "";
  const links = section.links?.length ? `<div class="related-links">${section.links.map((item) => `<a href="${item.url}">${esc(item.label)}</a>`).join("")}</div>` : "";
  return `<section${section.id ? ` id="${esc(section.id)}"` : ""}><h2>${esc(section.heading)}</h2>${paragraphs}${table}${bullets}${matchedNote}${buildsHtml}${buildTableHtml}${notesHtml}${classHtml}${termHtml}${noteGuideHtml}${links}</section>`;
}

for (const page of pages) {
  const crumbs = crumbsFor(page);
  const url = absolute(page.path);
  const breadcrumbs = crumbs.map((item, index) => `<li>${index === crumbs.length - 1 ? esc(item.name) : `<a href="${item.path}">${esc(item.name)}</a>`}</li>`).join("");
  const actions = page.quickActions.map((action, index) => `<li><b>${["最優先", "次", "その次"][index]}</b><span>${esc(action)}</span></li>`).join("");
  const related = page.related.map((item) => `<a href="${item.url}">${esc(item.label)}</a>`).join("");
  const faq = page.faq?.length ? `<section class="seo-faq"><h2>よくある質問</h2>${page.faq.map((item) => `<details><summary>${esc(item.q)}</summary><p>${esc(item.a)}</p></details>`).join("")}</section>` : "";
  const sources = page.sources.length ? `<section class="seo-sources"${page.evidence?' id="guide-evidence-sources"':''}><h2>確認した情報源</h2><ul>${page.sources.map((source) => `<li><a href="${esc(source.url)}" target="_blank" rel="noopener noreferrer">${esc(source.name)}</a><span>確認：${esc(source.checkedAt)}</span>${source.supports?`<p>${esc(source.supports)}</p>`:''}</li>`).join("")}</ul></section>` : "";
  const html = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(page.title)}</title><meta name="description" content="${esc(page.description)}"><meta name="robots" content="index,follow,max-image-preview:large"><meta name="google-adsense-account" content="${publisher}"><link rel="canonical" href="${url}"><meta property="og:type" content="article"><meta property="og:locale" content="ja_JP"><meta property="og:site_name" content="${esc(site.siteName)}"><meta property="og:title" content="${esc(page.title)}"><meta property="og:description" content="${esc(page.description)}"><meta property="og:url" content="${url}"><meta name="twitter:card" content="summary"><link rel="stylesheet" href="/assets/styles.css?v=seo-1"><link rel="stylesheet" href="/assets/mobile.css?v=seo-1">${evidenceStyles(page.evidence)}<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${publisher}" crossorigin="anonymous"></script><script type="application/ld+json">${structuredData(page, crumbs)}</script></head><body><a class="skip-link" href="#main">本文へ移動</a>${header}<main id="main" class="page-main"><nav class="breadcrumbs" aria-label="パンくず"><ol>${breadcrumbs}</ol></nav><article class="article-page seo-landing"><p class="section-kicker">${esc(page.kicker)}</p><h1>${esc(page.h1)}</h1><p class="seo-answer">${esc(page.answer)}</p><div class="update-strip">${page.evidence?`<span>参照範囲：${esc(page.evidence.version)}</span><a href="#guide-evidence-sources">資料別の確認日</a>`:`<span>${page.path.startsWith("/poe2-1-0/") ? "対象：1.0発表情報（2026年12月12日公開済み）" : `対応：${esc(site.siteVersion)}`}</span><span>最終確認：${esc(checkedDate(page))}</span>`}</div><section class="content-action"><h2>${esc(page.actionsHeading ?? "まずやること3つ")}</h2><ol>${actions}</ol></section>${evidenceBlock(page.evidence)}${page.sections.map(renderSection).join("")}${faq}${sources}<section class="related seo-related"><h2>次に見るページ</h2><div class="related-links">${related}</div></section></article></main></body></html>`;
  const dir = resolve(root, page.path.slice(1));
  await mkdir(dir, { recursive: true });
  await writeFile(resolve(dir, "index.html"), html);
}

console.log(`Generated ${pages.length} search landing pages.`);
