import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {JSDOM} from 'jsdom';
// Visible copy shows English game names as 「日本語（English）」 (tools/localize-japanese-names.mjs).
import {formatJapaneseNames} from '../tools/japanese-names.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const robots=read('robots.txt');
const groups=[];let current;
for(const raw of robots.split('\n')){const line=raw.split('#')[0].trim();const m=line.match(/^(User-agent|Allow|Disallow):\s*(.*)$/i);if(!m)continue;if(m[1].toLowerCase()==='user-agent'){current={agent:m[2].toLowerCase(),rules:[]};groups.push(current);}else{assert(current);current.rules.push({allow:m[1].toLowerCase()==='allow',path:m[2]});}}
const allowed=(agent,path)=>{const group=groups.find(g=>g.agent===agent.toLowerCase())||groups.find(g=>g.agent==='*');const rules=group.rules.filter(r=>r.path&&path.startsWith(r.path)).sort((a,b)=>b.path.length-a.path.length||Number(b.allow)-Number(a.allow));return rules[0]?.allow??true;};
const excluded=['/company/','/docs/','/tools/','/scripts/','/tests/','/.github/','/.claude/','/NOTE_CONTENT_MAP.md','/ASSET_SOURCES.md','/package.json','/package-lock.json'];
for(const agent of ['Googlebot','bingbot','OAI-SearchBot','OtherBot']){
 for(const path of ['/','/guides/tier-16-waystones/','/images/poe2/tier-16-waystones/tier16-tooltip.webp','/assets/styles.css'])assert(allowed(agent,path),`${agent} ${path}`);
 for(const path of excluded)assert(!allowed(agent,path),`${agent} ${path}`);
}
assert(groups.some(g=>g.agent==='oai-searchbot'));
for(const path of ['/','/guides/','/images/poe2/a.webp',...excluded])assert(!allowed('GPTBot',path));
assert.equal((robots.match(/^Sitemap:/gm)||[]).length,1);
const guides=JSON.parse(read('data/strategy-guides.json'));
const targets=['sorceress-builds','minion-builds','poison-bow-build','lightning-spear-build','lineage-supports','weapon-set-passives','runic-ward','flameblast','rite-of-passage','arbiter-of-divinity','tame-beast-guide','druid-shapeshift','external-tools','persistent-buffs','bosses','passive-respec','multiplayer','leagues','corruption','bodach','ritual','breach','delirium','abyss','map-events','mausoleum-hidden-switch','ailments','build-tier-list','atlas-progression','beginner-currency-farming','build-gear-buying-order','campaign-progression','conquerors-troops-gold','full-release-improvements','idle-hands-boss-afk','currency-guide','expedition','loot-filter','mageblood-acquisition','mageblood-legacies','runeseekers-call','simulator-boots-comparison','simulator-ring-comparison','stuck-at-level-90','tangmazu','atziri-temple','tier-16-waystones','trade','trial-of-chaos','twister-gemling-transition','waystones-tablets','xesht','act-1-walkthrough','act-2-walkthrough','act-3-walkthrough','act-4-walkthrough','interlude-walkthrough','endgame-contents','endgame-items','atlas-passive-trees','ascendancy-trials','permanent-rewards','budget-gear-crafting','pinnacle-bosses','assassin-prospero-coins','doryani-boss','ketzuli-boss','prisoner-boss','arastas-golden-bells','benedictus-boss','ring-of-statues','magnus-boss','expensive-uniques','orb-farming-endgame','patch-1-0-1','poison-spiral-volley-deadeye-act'];
assert.deepEqual(guides.filter(g=>g.verification).map(g=>g.slug).sort(),targets.slice().sort());
for(const g of guides){const d=new JSDOM(read(`guides/${g.slug}/index.html`)).window.document;const block=d.querySelector('.guide-verification');assert(block,`${g.slug}: review panel`);if(!targets.includes(g.slug))continue;
 // The review panel also shows scope and dates; the three evidence rows must always be there.
 const labels=[...block.querySelectorAll('dt')].map(dt=>dt.textContent.trim());
 for(const label of ['確認方法','確認した範囲','対象外の範囲'])assert(labels.includes(label),`${g.slug}: ${label}`);
 for(const key of ['method','confirmed','unverified'])assert(block.textContent.includes(formatJapaneseNames(g.verification[key])),`${g.slug}: ${key}`);
 assert(d.querySelector('.guide-direct-answer'));
 assert(d.querySelector('.content-action').compareDocumentPosition(block)&4);
 assert(block.compareDocumentPosition(d.querySelector('#sources'))&4);
 assert.equal(d.querySelectorAll('#verification-title').length,1);
 assert(d.querySelector('.guide-meta').textContent.includes(formatJapaneseNames(g.version)),`${g.slug}: version`);
 for(const source of g.sources)assert(d.querySelector('#sources').textContent.includes(source.checkedAt));
}
assert.equal(new JSDOM(read('guides/arbiter-of-divinity/index.html')).window.document.querySelectorAll('.guide-record-image').length,15);
assert.equal(new JSDOM(read('guides/tier-16-waystones/index.html')).window.document.querySelectorAll('.guide-record-image').length,1);
console.log(`PASS: crawler access matrix, retained exclusions, ${targets.length} scoped strategy evidence blocks and published screenshots`);

const legacyTargets=['after-campaign','equipment-basics','skill-gems','support-gems','passive-tree','resistance','increase-damage','why-i-die','mapping','mana-problem','cant-beat-boss','gear-upgrade','slow-mapping'];
const legacy=[...JSON.parse(read('data/guides.json')),...JSON.parse(read('data/seo-pages.json'))].filter(g=>g.evidence);
assert.equal(legacy.length,13);
for(const record of legacy){
 const g={...record,slug:record.slug||record.path.split('/')[2]};
 assert(legacyTargets.includes(g.slug));
 const d=new JSDOM(read(`guides/${g.slug}/index.html`)).window.document;
 const block=d.querySelector('.guide-verification');assert(block);
 assert.equal(block.querySelectorAll('dt').length,4);
 for(const key of ['method','confirmed','unverified','version'])assert(block.textContent.includes(formatJapaneseNames(g.evidence[key])),`${g.slug}: ${key}`);
 assert(d.querySelector('.guide-direct-answer'));
 assert(d.querySelector('.content-action').compareDocumentPosition(block)&4);
 assert(block.compareDocumentPosition(d.querySelector('#guide-evidence-sources'))&4);
 assert.equal(d.querySelectorAll('#verification-title').length,1);
 assert(d.querySelector('link[href^="/assets/guide-verification.css"]'));
}
console.log('PASS: thirteen individually scoped legacy guides, source anchors and evidence order');
