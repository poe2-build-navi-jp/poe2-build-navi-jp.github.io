// Idempotent: flags builds whose data `version` differs from the live game version
// (`data/site.json` gameVersion). While they match, this removes every notice (no-op).
// On a major release, set gameVersion (e.g. "1.0") and rerun: each unverified build page
// gets a notice and hub pages get a banner. Titles that name the old version switch to
// "…【1.0対応資料で確認】" (see version-title.mjs); rankings are not touched.
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {esc} from './build-facts.mjs';
import {applyVersionTitle} from './version-title.mjs';
import {insertBlock} from './block-order.mjs';
const root=resolve(import.meta.dirname,'..');
const read=p=>readFile(resolve(root,p),'utf8');
const save=(p,s)=>writeFile(resolve(root,p),s);
const site=JSON.parse(await read('data/site.json'));
const builds=JSON.parse(await read('data/builds.json')).filter(b=>b.status!=='draft');
const game=site.gameVersion;
if(!game)throw new Error('data/site.json: gameVersion missing');
const isOutdated=b=>b.version!==game;
const outdated=builds.filter(isOutdated);
const strip=html=>html.replace(/<!-- version-notice:start -->[\s\S]*?<!-- version-notice:end -->/g,'');

for(const b of builds){
 const path=`builds/${b.classSlug}/${b.slug}/index.html`;
 let html=strip(await read(path));
 html=applyVersionTitle(html,isOutdated(b)?b.version:null,game);
 if(isOutdated(b)){
  const notice=`<!-- version-notice:start --><p class="version-notice" role="note"><b>PoE2 ${esc(game)}対応・資料確認日つき：</b>このページは${esc(b.version)}の資料をもとに書き直した育成手順です。資料の確認日と確認範囲はページ下部に表示しています。このサイト独自のLv別育成ナビで現在Lvの次の一手を確認でき、<a href="/simulator/">ビルドシミュレーター</a>で装備変更の試算もできます。<a href="/poe2-1-0/build-status/">確認範囲の詳細</a></p><!-- version-notice:end -->`;
  if(!html.includes('<div class="build-overview">'))throw new Error(`${path}: build-overview anchor missing`);
  html=html.replace('<div class="build-overview">',`${notice}<div class="build-overview">`);
 }
 await save(path,html);
}

const hubs=['index.html','beginner-builds/index.html','builds/index.html','tier-list/index.html','best-builds/index.html','league-starter/index.html','leveling/index.html','classes/index.html','guides/poe2-0-5-5-builds/index.html',...[...new Set(builds.map(b=>b.classSlug))].map(c=>`classes/${c}/index.html`)];

// Ascendancy pages carry their checked version in the title like build pages do.
// Only the 0.5.5 entries get the "checking" rewrite; the 1.0.0 entries keep their title (no banner: the hub's own caution section states the tier status).
const asc=JSON.parse(await read('data/ascendancies.json'));
for(const a of asc.ascendancies){
 const path=`ascendancies/${a.slug}/index.html`;
 let html=await read(path);
 html=applyVersionTitle(html,(a.version||asc.version)!==game?(a.version||asc.version):null,game);
 await save(path,html);
}
// Hub titles already name the current release (e.g. 【1.0対応】); only a genuinely
// older version string (0.5.5) should be stripped. Builds rewritten for "1.0" still
// count as outdated against gameVersion "1.0.0", so outdated[0] may be "1.0" and
// stripping it would corrupt hub titles.
const hubOldVersion=outdated.map(b=>b.version).find(v=>!game.startsWith(v))||null;
for(const path of hubs){
 let html=strip(await read(path));
 html=applyVersionTitle(html,hubOldVersion,game);
 if(outdated.length){
  const versions=[...new Set(outdated.map(b=>b.version))].join('・');
  const banner=`<!-- version-notice:start --><aside class="version-banner" role="note"><p><b>PoE2 ${esc(game)}対応。</b>掲載${builds.length}ビルドは${esc(versions)}の資料をもとに書き直し済みで、各ページに資料の確認日と確認範囲を表示しています。独自の<a href="/simulator/">ビルドシミュレーター</a>・<a href="/gear-check/">装備診断</a>・<a href="/class-check/">職業診断</a>も使えます。</p><a href="/poe2-1-0/build-status/">確認範囲の詳細を見る</a></aside><!-- version-notice:end -->`;
  const main=html.match(/<main\b[^>]*>/);
  if(!main)throw new Error(`${path}: <main> missing`);
  html=html.replace(main[0],`${main[0]}${banner}`);
 }
 await save(path,html);
}
console.log(`Version notice: game ${game}, ${outdated.length}/${builds.length} builds not verified for it`);

const review=JSON.parse(await read('data/patch-review.json'));
if(review.checkedAt!==site.latestPatchCheckedAt)throw Error('Patch review dates disagree');
for(const patch of review.patches)if(!["www.pathofexile.com","pathofexile2.com"].includes(new URL(patch.url).hostname))throw Error('Patch reviews require official sources');
const patchItem=p=>`<li><a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.version)}</a>（${esc(p.publishedDate)}公開）<p>${esc(p.summary)}</p><p>${esc(p.impact)}</p>${p.remaining?`<p>${esc(p.remaining)}</p>`:''}</li>`;
const reviewHead=`<summary>最新パッチの確認内容：${esc(site.latestPatch)}</summary><p>公式差分の確認：<time datetime="${esc(review.checkedAt)}">${esc(review.checkedAt)}</time>。${esc(review.scope)}</p>`;
const reviewFoot=`<p>掲載ビルドの基準：${esc(review.gameVersion)}の資料（確認日・確認範囲は各ページに表示）。計算エンジンのデータ：${esc(review.engineDataVersion)}。確認した差分だけを反映し、育成資料の原典照合日は各記事に残しています。</p>`;
// Dedup (2026-12-23): the full patch history lives only on /poe2-1-0/. Hub pages show the
// latest patch plus a link, instead of repeating the whole history at the foot of each page.
const reviewBlock=`<!-- patch-review:start --><details class="version-notice patch-review">${reviewHead}<ul>${review.patches.map(patchItem).join('')}</ul>${reviewFoot}</details><!-- patch-review:end -->`;
const reviewShortBlock=`<!-- patch-review:start --><details class="version-notice patch-review">${reviewHead}<ul>${review.patches.slice(0,1).map(patchItem).join('')}</ul><p><a href="/poe2-1-0/">過去のパッチ確認内容をすべて見る</a></p>${reviewFoot}</details><!-- patch-review:end -->`;
for(const path of ['index.html','guides/index.html','simulator/index.html','poe2-1-0/index.html']){
 let html=(await read(path)).replace(/<!-- patch-review:start -->[\s\S]*?<!-- patch-review:end -->/g,'');
 html=insertBlock(html,'</main>','patch-review',path==='poe2-1-0/index.html'?reviewBlock:reviewShortBlock);await save(path,html);
}
