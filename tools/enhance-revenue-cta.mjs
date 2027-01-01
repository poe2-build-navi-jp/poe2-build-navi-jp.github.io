// Idempotent. Revenue placements that sit on top of the generated pages:
// 1. Mobile sticky CTA on the 40 build pages (JA + EN) only, replacing the old
//    "current level" sticky bar (kept as a small link inside the new bar).
// 2. The English purchase guide (/en/note-guide/), mirroring /note-guide/.
// 3. A revisit box (next scheduled update + Twitch Drops deadline + bookmark /
//    follow prompt) on the league guide and the 1.0 hub pages.
// Runs after enhance-note-links and before generate-sitemap, so the new page and
// the changed pages get page dates, OG images and analytics from the later steps.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {insertBlock} from './block-order.mjs';
import {utmHref,ctaAttrs,priceLabel,productHref,buildProduct,NOTE_BASE} from './note-cta.mjs';
import {FOOTER,ICON_BLOCK} from './site-chrome.mjs';
const root=resolve(import.meta.dirname,'..');
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const builds=JSON.parse(await readFile(resolve(root,'data/builds.json'),'utf8'));
const catalog=JSON.parse(await readFile(resolve(root,'data/note-catalog.json'),'utf8'));
const site=JSON.parse(await readFile(resolve(root,'data/site.json'),'utf8'));

// --- 1. Sticky CTA on build pages -------------------------------------------
const stickyBar=(build,lang)=>{
 const {product,own}=buildProduct(catalog,build.id);
 const href=productHref(product);
 const label=lang==='en'
  ? (own?`Act guide for this build`:`Start here: Beginner guide`)
  : (own?`このビルドのAct攻略`:`Act攻略の入口：初心者完全ガイド`);
 const price=priceLabel(product,lang);
 const note=lang==='en'?'Japanese article on note':'note有料記事';
 const now=lang==='en'?'Current level':'現在Lv';
 const close=lang==='en'?'Close':'閉じる';
 return `<!-- note-sticky:start --><div class="note-sticky-cta" role="complementary" aria-label="${esc(label)}"><a class="note-sticky-main" href="${esc(utmHref(href,'sticky'))}" target="_blank" rel="noopener noreferrer" ${ctaAttrs(href,'sticky')}><span>${esc(label)} ${esc(price)}</span><small>${esc(note)}</small></a><a class="note-sticky-now" href="#now">${esc(now)}</a><button type="button" class="note-sticky-close" aria-label="${esc(close)}">×</button></div><!-- note-sticky:end -->`;
};
let sticky=0;
for(const build of builds){
 for(const lang of ['ja','en']){
  const file=resolve(root,lang==='en'?'en':'','builds',build.classSlug,build.slug,'index.html');
  let html;
  try{html=await readFile(file,'utf8');}catch{continue;}
  html=html.replace(/<!-- note-sticky:start -->[\s\S]*?<!-- note-sticky:end -->/g,'');
  // Replace the previous level-only sticky bar so two fixed bars never stack.
  html=html.replace(/<nav class="mobile-sticky-nav"[^>]*>[\s\S]*?<\/nav>/,'');
  html=html.replace(/<a class="mobile-sticky" href="#now">[^<]*<\/a>/,'');
  if(!html.includes('</body>'))throw new Error(`revenue-cta: build page has no </body>: ${build.id} ${lang}`);
  html=html.replace('</body>',`${stickyBar(build,lang)}</body>`);
  await writeFile(file,html);sticky++;
 }
}

// --- 2. English purchase guide ----------------------------------------------
const enLink=(product,position,label)=>`<a href="${esc(utmHref(productHref(product),position))}" target="_blank" rel="noopener noreferrer" ${ctaAttrs(productHref(product),position)}>${esc(label)}</a>`;
const {beginner,defense,economy}=catalog.products;
const enFlow=[
 ['Stuck in the Acts / build not decided yet','The entry guide: class choice, Act 1-6 stuck points and an endgame introduction in one article.',beginner,'Read the Beginner Complete Guide'],
 ['Dying all the time / stuck on a boss','Stage-by-stage targets for resistances, life and ES, plus a procedure for finding why you die.',defense,'Read the Defense Check'],
 ['Build already decided','Each build has its own complete guide (¥980 each). Pick yours from the list below: required passives and order, gear options by slot, and Act-by-Act stuck-point fixes.',beginner,'Not decided? Start with the Beginner Guide'],
 ['Want to earn currency / unsure how to price gear','The three trade methods, pricing judgement, farming routes and crafting steps for the endgame.',economy,'Read the Endgame Economy Guide']
].map(([symptom,desc,product,label])=>`<div class="note-flow-card"><b>${esc(symptom)}</b><p>${esc(desc)}</p>${enLink(product,'guide_flow_en',`${label} (${priceLabel(product,'en')})`)}</div>`).join('');
const enRow=(name,product,who)=>`<tr><th scope="row">${enLink(product,'guide_compare_en',name)}</th><td data-label="Price">${esc(priceLabel(product,'en'))}</td><td data-label="Paid section">about ${product.paidChars.toLocaleString('en-US')} characters</td><td data-label="Covers">${esc(product.acts)}</td><td data-label="For">${esc(who)}</td></tr>`;
const enCompare=`<div class="comparison-scroll"><table class="note-compare"><thead><tr><th scope="col">Article</th><th scope="col">Price</th><th scope="col">Paid section</th><th scope="col">Covers</th><th scope="col">For</th></tr></thead><tbody>${[
 enRow('Beginner Complete Guide',beginner,'Stuck in the Acts / build not decided'),
 enRow('Defense Check for players who keep dying',defense,'Dying often / stuck on a boss'),
 `<tr><th scope="row"><a href="#build-list">Per-build complete guides (${Object.keys(catalog.builds).length} builds)</a></th><td data-label="Price">¥980 each (sale items shown in the list below)</td><td data-label="Paid section">about ${Math.min(...Object.values(catalog.builds).map(product=>product.paidChars)).toLocaleString('en-US')}–${Math.max(...Object.values(catalog.builds).map(product=>product.paidChars)).toLocaleString('en-US')} characters</td><td data-label="Covers">Act 1-6 + endgame introduction</td><td data-label="For">Build decided (choose below)</td></tr>`,
 `<tr><th scope="row"><a href="https://note.com/fresh_okapi3816/membership" target="_blank" rel="noopener noreferrer">Membership (poe2 plan)</a></th><td data-label="Price">¥500/month</td><td data-label="Paid section">All paid PoE2 articles in the plan</td><td data-label="Covers">Act guides to endgame</td><td data-label="For">Read everything / keep receiving updates</td></tr>`,
 enRow('Endgame Economy Complete Guide',economy,'Earning currency / pricing gear')
].join('')}</tbody></table></div><p>Prices and paid-section lengths are the note listing figures as of ${esc(catalog.checkedAt)}. Sale prices return to the regular price after the sale end date. The articles are written in Japanese.</p>`;
const enBuildRows=builds.filter(b=>catalog.builds[b.id]).map(b=>{const product=catalog.builds[b.id];
 return `<tr><th scope="row"><a href="/en/builds/${b.classSlug}/${b.slug}/">${esc(b.name)}</a></th><td data-label="Complete guide">${enLink(product,'guide_builds_en',product.title)}</td><td data-label="Price">${esc(priceLabel(product,'en'))}</td><td data-label="Paid section">about ${product.paidChars.toLocaleString('en-US')} characters</td><td data-label="Covers">${esc(product.acts)}</td></tr>`;}).join('');
const enRest=builds.filter(b=>!catalog.builds[b.id]);
const enBuilds=`<div class="comparison-scroll"><table class="note-compare"><thead><tr><th scope="col">Build</th><th scope="col">Complete guide (note, Japanese)</th><th scope="col">Price</th><th scope="col">Paid section</th><th scope="col">Covers</th></tr></thead><tbody>${enBuildRows}</tbody></table></div><p>The other ${enRest.length} builds (${enRest.map(b=>`<a href="/en/builds/${b.classSlug}/${b.slug}/">${esc(b.name)}</a>`).join(', ')}) do not have a dedicated guide yet; pair the ${enLink(beginner,'guide_builds_en',`Beginner Complete Guide (${priceLabel(beginner,'en')})`)} Act route with each build page's leveling steps.</p>`;
const enFaq=[
 ['If I buy only one, which should it be?','If you are stuck in the Acts or have not decided on a build, the Beginner Complete Guide (¥500 on sale until Dec 25, regular ¥980). If your build is decided, that build\u2019s own complete guide (¥980 each) is the shortest route.'],
 ['What if I keep dying?','The Defense Check (¥500): stage-by-stage targets for resistances, life and ES, and a procedure for finding the cause of death before raising damage.'],
 ['How long do the sales run?','The Beginner Complete Guide, Ice Shot Deadeye and Minion Infernalist guides are ¥500 until December 25, 2026. The Storm Wave Invoker guide is ¥500 until January 17, 2027. After that they return to ¥980.'],
 ['Are the articles in English?','The note articles are written in Japanese. This page and the English build pages summarise what each article covers so you can judge before buying.']
];
const enSchema=JSON.stringify([
 {'@context':'https://schema.org','@type':'Article',headline:'PoE2 Paid Note Guide: Choose by Your Problem',description:'Choose a PoE2 paid note guide by symptom: Beginner Complete Guide, Defense Check, per-build complete guides and the Endgame Economy guide, with prices and paid-section lengths.',inLanguage:'en',datePublished:'2026-12-18',dateModified:catalog.checkedAt,mainEntityOfPage:`${site.baseUrl}/en/note-guide/`,author:{'@type':'Organization',name:site.operatorName,url:`${site.baseUrl}/about/`},publisher:{'@type':'Organization',name:site.siteName,url:`${site.baseUrl}/`}},
 {'@context':'https://schema.org','@type':'FAQPage',mainEntity:enFaq.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))},
 {'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:[{'@type':'ListItem',position:1,name:'Home',item:`${site.baseUrl}/`},{'@type':'ListItem',position:2,name:'Paid note guide',item:`${site.baseUrl}/en/note-guide/`}]}
]).replaceAll('<','\\u003c');
const enHtml=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PoE2 Paid Note Guide｜Choose a Complete Guide by Your Problem</title><meta name="description" content="Choose a PoE2 paid note guide by symptom: stuck in the Acts, dying often, build decided, or earning currency. Prices, paid-section lengths and covered Acts compared."><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="${site.baseUrl}/en/note-guide/"><link rel="alternate" hreflang="ja" href="${site.baseUrl}/note-guide/"><link rel="alternate" hreflang="en" href="${site.baseUrl}/en/note-guide/"><link rel="alternate" hreflang="x-default" href="${site.baseUrl}/note-guide/"><meta property="og:type" content="article"><meta property="og:locale" content="en_US"><meta property="og:site_name" content="${esc(site.siteName)}"><meta property="og:title" content="PoE2 Paid Note Guide: Choose by Your Problem"><meta property="og:description" content="Beginner, defense, per-build and economy guides compared by price and coverage."><meta property="og:url" content="${site.baseUrl}/en/note-guide/"><meta name="twitter:card" content="summary"><link rel="stylesheet" href="/assets/styles.css"><link rel="stylesheet" href="/assets/mobile.css">${ICON_BLOCK.replace('POE2ビルドナビの更新情報','POE2 Build Navi updates (Japanese)')}<script type="application/ld+json">${enSchema}</script></head><body><a class="skip-link" href="#main">Skip to content</a><header class="site-header"><a class="brand" href="/" aria-label="POE2 Build Navi home"><span class="brand-mark" aria-hidden="true">P2</span><span>POE2<br>ビルドナビ</span></a><nav class="site-nav page-nav" aria-label="Main menu"><a href="/guides/">Guides (Japanese)</a><a href="/beginner-builds/">Starter builds (Japanese)</a><a href="/tier-list/">Beginner tier (Japanese)</a><a href="/league-starter/">League starter (Japanese)</a><a href="/builds/">Browse builds (Japanese)</a><a href="/gear-check/">Gear check (Japanese)</a><a href="/beginner-guide/">Beginner guide (Japanese)</a><a href="/leveling/">Leveling (Japanese)</a><a href="/dictionary/">Glossary (Japanese)</a><a href="/search/">Site search (Japanese)</a><a href="/en/simulator/">Simulator</a><a href="/en/simulator/#sim-resume">Saved builds</a></nav></header><main id="main" class="page-main"><nav class="breadcrumbs" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li>Paid note guide</li></ol></nav><article class="article-page seo-landing"><p class="section-kicker">NOTE GUIDE / WHICH ONE TO BUY</p><h1>PoE2 Paid Note Guide: Choose by Your Problem</h1><p class="editorial-credit">Edited by <a href="/about/" rel="author">POE2 Build Navi editorial team</a> · <a href="/editorial-policy/">Editorial policy</a></p><p class="seo-answer">Stuck in the Acts: Beginner Complete Guide (¥500 on sale until Dec 25). Dying often: Defense Check (¥500). Build decided: that build\u2019s complete guide (¥980 each). Earning currency: Endgame Economy Complete Guide (${priceLabel(economy,'en')}).</p><section><h2>Symptom flowchart: which problem do you have?</h2><p>These paid articles save the work of digging through overseas run guides and ladder data, so an Act wall does not end your run. Pick the closest problem. The articles themselves are in Japanese.</p><div class="note-flow">${enFlow}</div></section><section><h2>Comparison: price, paid-section length, coverage</h2>${enCompare}</section><section><h2 id="build-list">Per-build complete guides (${Object.keys(catalog.builds).length} builds)</h2>${enBuilds}</section><section class="seo-faq"><h2>Frequently asked questions</h2>${enFaq.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section><section class="related seo-related"><h2>Next pages</h2><div class="related-links"><a href="/en/builds/">English build guides</a><a href="/note-guide/">Japanese purchase guide</a><a href="/en/simulator/">Build simulator</a></div></section></article></main>${FOOTER}</body></html>`;
await mkdir(resolve(root,'en/note-guide'),{recursive:true});
await writeFile(resolve(root,'en/note-guide/index.html'),enHtml);
// hreflang pair on the Japanese guide.
{
 const file=resolve(root,'note-guide/index.html');
 let html=await readFile(file,'utf8');
 html=html.replace(/<!-- note-guide-hreflang:start -->[\s\S]*?<!-- note-guide-hreflang:end -->/g,'');
 const links=`<!-- note-guide-hreflang:start --><link rel="alternate" hreflang="ja" href="${site.baseUrl}/note-guide/"><link rel="alternate" hreflang="en" href="${site.baseUrl}/en/note-guide/"><link rel="alternate" hreflang="x-default" href="${site.baseUrl}/note-guide/"><!-- note-guide-hreflang:end -->`;
 html=html.replace('</head>',`${links}</head>`);
 await writeFile(file,html);
}

// --- 3. Revisit box on league / update pages ---------------------------------
// Twitch Drops week 2 (Bell Shrine Portal Effect): Dec 19 3:00 AM - Dec 26 2:59 AM PST
// (GGG official announcement), i.e. Dec 19 20:00 - Dec 26 19:59 JST.
const updateBox=`<!-- revenue-update:start --><aside class="next-box revenue-update" aria-label="次回更新予定と期限のある話題"><b>次回更新予定：2026年12月26日</b><p>Twitch Drops第2週（Bell Shrine Portal Effect、3時間視聴で獲得）は日本時間2026年12月19日午後8時から12月26日午後7時59分までです。12月25日で終わるセール（初心者完全ガイド・アイスショット・ミニオンは¥500）の価格表示の戻しと合わせて、12月26日にこのページの期限情報を更新します。ブックマークしておくと、期限前に戻ってこられます。</p><p>新着記事の通知は<a href="${esc(utmHref(NOTE_BASE,'update_box'))}" target="_blank" rel="noopener noreferrer" ${ctaAttrs(NOTE_BASE,'update_box')}>noteでフォロー</a>、サイトの更新は<a href="/feed.xml">更新フィード（Atom）</a>でも受け取れます。どれを買えばいいか迷ったら<a href="/note-guide/">有料note購入ガイド</a>へどうぞ。</p></aside><!-- revenue-update:end -->`;
let updates=0;
for(const path of ['guides/leagues','poe2-1-0','poe2-1-0/launch-checklist']){
 const file=resolve(root,path,'index.html');
 let html=await readFile(file,'utf8');
 html=html.replace(/<!-- revenue-update:start -->[\s\S]*?<!-- revenue-update:end -->/g,'');
 html=insertBlock(html,'</main>','revenue-update',updateBox);
 await writeFile(file,html);updates++;
}
// --- 4. Membership box on home / beginner pages (JA only) -------------------
// poe2 plan: ¥500/month, paid PoE2 articles readable while subscribed. The
// article count is deliberately not stated (it changes as guides are added).
const membershipHref=`${NOTE_BASE}/membership`;
const membershipBox=(position)=>`<!-- membership-cta:start --><aside class="next-box membership-cta" aria-label="noteメンバーシップ（poe2プラン）の案内"><b>有料記事をまとめて読むなら、メンバーシップ（poe2プラン）月額¥500</b><p>Act攻略からエンドゲームまでの有料記事が、加入中は読み放題です。ビルドを比べながら読みたい人、更新を受け取り続けたい人はこちらが向いています。1本だけ読みたい人は、各記事の単品購入（¥980など）で十分です。どちらが得かは<a href="/note-guide/">有料note購入ガイド</a>で比べられます。</p><p><a href="${esc(utmHref(membershipHref,position))}" target="_blank" rel="noopener noreferrer" data-cta-destination="membership" data-cta-position="${position}">メンバーシップ（poe2プラン・月額¥500）を見る</a></p></aside><!-- membership-cta:end -->`;
let membership=0;
for(const [path,position] of [['index.html','home_membership'],['beginner-guide/index.html','beginner_guide_membership'],['beginner-builds/index.html','beginner_builds_membership']]){
 const file=resolve(root,path);
 let html=await readFile(file,'utf8');
 html=html.replace(/<!-- membership-cta:start -->[\s\S]*?<!-- membership-cta:end -->/g,'');
 const box=membershipBox(position);
 const noteEnd=html.indexOf('<!-- note-paid:end -->');
 if(noteEnd!==-1){
  const at=noteEnd+'<!-- note-paid:end -->'.length;
  html=`${html.slice(0,at)}${box}${html.slice(at)}`;
 }else{
  html=insertBlock(html,'</main>','membership-cta',box);
 }
 await writeFile(file,html);membership++;
}
console.log(`revenue cta: sticky bars on ${sticky} build pages, EN purchase guide, revisit box on ${updates} pages, membership box on ${membership} pages`);
