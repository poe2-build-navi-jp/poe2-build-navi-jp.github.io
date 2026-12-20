// Revenue placements: CTA measurement, mobile sticky CTA (build pages only),
// purchase guide (JA/EN), diagnosis-matched paid article, revisit box.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {BUILD_STEPS} from '../tools/build-steps.mjs';
const root=resolve(import.meta.dirname,'..');
const read=p=>readFile(resolve(root,p),'utf8');
const builds=JSON.parse(await read('data/builds.json'));
const catalog=JSON.parse(await read('data/note-catalog.json'));
assert(BUILD_STEPS.indexOf('enhance-revenue-cta')>BUILD_STEPS.indexOf('enhance-note-links')
  &&BUILD_STEPS.indexOf('enhance-revenue-cta')<BUILD_STEPS.indexOf('generate-sitemap'),'revenue cta runs after note links, before sitemap');

// Catalog: 29 build guides + beginner/defense/economy, sale prices recorded.
assert.equal(Object.keys(catalog.builds).length,29,'29 per-build paid guides');
assert.equal(catalog.products.beginner.salePrice,500);
assert.equal(catalog.products.defense.price,500);
assert.equal(catalog.products.economy.price,1480);
for(const p of [...Object.values(catalog.products),...Object.values(catalog.builds)]){
 assert(/^n[0-9a-f]+$/.test(p.key)&&p.price>0&&p.paidChars>0,`catalog entry complete: ${p.key}`);
}

// Sticky CTA: every JA/EN build page, sale price shown, close button, UTM + attrs.
let stickyCount=0;
for(const b of builds){
 const product=catalog.builds[b.id]||catalog.products.beginner;
 for(const prefix of ['','en/']){
  const html=await read(`${prefix}builds/${b.classSlug}/${b.slug}/index.html`);
  const bars=html.match(/<!-- note-sticky:start -->[\s\S]*?<!-- note-sticky:end -->/g)||[];
  assert.equal(bars.length,1,`${prefix}${b.id}: exactly one sticky CTA`);
  assert(bars[0].includes(`note.com/fresh_okapi3816/n/${product.key}?utm_source=poe2-build-navi`),`${prefix}${b.id}: sticky links to ${product.key} with UTM`);
  assert(bars[0].includes('data-cta-position="sticky"')&&bars[0].includes('note-sticky-close'),`${prefix}${b.id}: sticky has CTA attrs + close button`);
  if(product.salePrice)assert(bars[0].includes('¥500'),`${prefix}${b.id}: sale price shown`);
  assert(!html.includes('mobile-sticky" href="#now"'),`${prefix}${b.id}: old level-only sticky bar replaced`);
  stickyCount++;
 }
}
assert.equal(stickyCount,84,'sticky CTA on 42 JA + 42 EN build pages');
// Not on non-build pages.
for(const page of ['index.html','guides/index.html','tier-list/index.html','best-builds/index.html','beginner-guide/index.html']){
 const html=await read(page);
 assert(!html.includes('note-sticky-cta'),`${page}: no sticky CTA outside build pages`);
}

// Purchase guide JA + EN: flowchart, comparison, per-build list, hreflang pair.
for(const [page,flow] of [['note-guide/index.html','症状別フローチャート'],['en/note-guide/index.html','Symptom flowchart']]){
 const html=await read(page);
 assert(html.includes(flow),`${page}: symptom flowchart`);
 assert(html.includes('note-compare'),`${page}: comparison table`);
 for(const key of [catalog.products.beginner.key,catalog.products.defense.key,catalog.products.economy.key])
  assert(html.includes(`/n/${key}?utm_source=poe2-build-navi`),`${page}: links ${key} with UTM`);
 assert((html.match(/data-cta-position="guide_/g)||[]).length>=30,`${page}: per-build guide links carry CTA attrs`);
 assert(html.includes('hreflang="en"')&&html.includes('hreflang="ja"'),`${page}: hreflang pair`);
 assert(html.includes('¥1,480')&&html.includes('¥500'),`${page}: prices shown`);
}
const sitemap=await read('sitemap.xml');
assert(sitemap.includes('/note-guide/</loc>')&&sitemap.includes('/en/note-guide/</loc>'),'both purchase guides in sitemap');

// Diagnosis: one matched article, shadow/duelist included in class profiles.
const classCheck=await read('assets/class-check.js');
assert(classCheck.includes('shadow:{')&&classCheck.includes('duelist:{'),'class diagnosis covers all 10 classes');
assert(classCheck.includes('diagnosis_class')&&classCheck.includes('note-catalog.json'),'class diagnosis renders one matched paid article');
const gearCheck=await read('assets/gear-check.js');
assert(gearCheck.includes('diagnosis_gear')&&gearCheck.includes('products.defense')&&gearCheck.includes('products.economy'),'gear diagnosis matches concern to one paid article');
const classPage=await read('class-check/index.html');
assert(!classPage.includes('note-paid:start'),'class-check has no static note box (result-matched only)');

// Revisit box: next update date, Twitch Drops week 2 deadline, bookmark/follow.
for(const page of ['guides/leagues/index.html','poe2-1-0/index.html','poe2-1-0/launch-checklist/index.html']){
 const html=await read(page);
 assert(html.includes('次回更新予定：2026年12月26日'),`${page}: next update date`);
 assert(html.includes('12月19日午後8時から12月26日午後7時59分'),`${page}: Twitch Drops week 2 window in JST`);
 assert(html.includes('ブックマーク'),`${page}: bookmark prompt`);
}

// Measurement: GA4 event with page type x destination x position.
const events=await read('assets/analytics-events.js');
assert(events.includes('note_cta_click')&&events.includes('cta_destination')&&events.includes('cta_position')&&events.includes('page_type'),'note_cta_click event shape');
console.log('PASS: revenue CTA measurement, sticky bars (80 build pages), purchase guides, diagnosis match, revisit box.');
