// Ascendancy hub (/ascendancies/) and one page per ascendancy, from data/ascendancies.json.
// Node names/effects are from PoE2DB's Japanese pages (unofficial game data); tiers from Maxroll and PathofExile.gg.
// Node facts for all 27 are checked against 1.0.0 (official patch notes + PoE2DB Japanese pages, 2026-12-14).
// Tier ratings are older opinions: Maxroll 0.5.5 / PathofExile.gg 0.5 (data.version); the 5 added in 1.0 have no tier yet.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {FOOTER,ICON_BLOCK} from './site-chrome.mjs';
const root=resolve(import.meta.dirname,'..');
const read=async p=>JSON.parse(await readFile(resolve(root,p),'utf8'));
const [data,builds,classes,site]=await Promise.all(['data/ascendancies.json','data/builds.json','data/classes.json','data/site.json'].map(read));
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const image='/images/poe2/og/poe2-beginner-guide-og.webp';
// The version the tier ratings were checked for (not the live game version).
const version=data.tierVersion;
if(!version)throw Error('data/ascendancies.json: tierVersion missing');
// Per-entry node-check version and date; the tier version otherwise.
const av=a=>a.version||'1.0.0';
const ac=a=>a.checkedAt||data.checkedAt;
// Added in 1.0: no tier evaluation from either site yet (both tiers null).
const isNew=a=>a.maxrollTier==null&&a.pathofexileggTier==null;
const PATCH_NOTES='https://pathofexile2.com/community/post/683';
const head=(title,description,url,schema)=>`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="index,follow,max-image-preview:large"><link rel="canonical" href="${url}"><meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${site.baseUrl}${image}"><meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="/assets/styles.css"><link rel="stylesheet" href="/assets/mobile.css"><link rel="stylesheet" href="/assets/strategy-articles.css">${ICON_BLOCK}<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script></head><body><a class="skip-link" href="#main">本文へ移動</a><header class="site-header"><a class="brand" href="/"><span class="brand-mark" aria-hidden="true">P2</span><span>POE2<br>ビルドナビ</span></a><nav class="site-nav page-nav" aria-label="メインメニュー"><a href="/guides/">攻略ガイド</a><a href="/builds/">ビルド</a><a href="/leveling/">レベリング</a><a href="/search/">全体検索</a></nav></header><main id="main" class="page-main">`;
const crumbs=items=>({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))});
const TIERS=['S','A','B','C','D'];
const list=data.ascendancies;
if(list.length!==27)throw Error('Expected 27 ascendancies');
// Class info: classes.json covers the 8 pre-1.0 classes; Duelist/Shadow carry their own display info on the entry.
const classInfo=a=>{
 const c=classes.find(x=>x.slug===a.classSlug);
 if(c)return{slug:c.slug,name:c.name,tagline:c.tagline,description:c.description,page:`/classes/${c.slug}/`,pageLabel:`${c.name}のビルド`,hubLabel:`${c.name}のビルド一覧`};
 if(!(a.className&&a.classTagline&&a.classDescription&&a.classPage))throw Error('Unknown class '+a.classSlug);
 return{slug:a.classSlug,name:a.className,tagline:a.classTagline,description:a.classDescription,page:a.classPage,pageLabel:`${a.className}の1.0情報`,hubLabel:`${a.className}の1.0情報`};
};
for(const a of list){
 if(!/^[a-z0-9-]+$/.test(a.slug)||a.nodes.length<6||(a.maxrollTier!==null&&a.maxrollTier!==undefined&&!TIERS.includes(a.maxrollTier))||(a.pathofexileggTier!==null&&a.pathofexileggTier!==undefined&&!TIERS.includes(a.pathofexileggTier)))throw Error('Invalid ascendancy '+a.slug);
 classInfo(a);
}
// Site builds are matched by the ascendancy name in data/builds.json, so new builds appear without a manual list.
const verified=builds.filter(b=>b.status==='verified');
for(const b of verified)if(list.filter(a=>[a.name,a.alias].includes(b.ascendancy)).length!==1)throw Error(`Build ${b.id}: ascendancy ${b.ascendancy} must match exactly one ascendancy`);
const label=a=>a.alias?`${a.name}（${a.alias}）`:a.name;
const path=a=>`/ascendancies/${a.slug}/`;
const siteBuilds=a=>verified.filter(b=>[a.name,a.alias].includes(b.ascendancy));
const buildLink=b=>`<a href="/builds/${b.classSlug}/${b.slug}/">${esc(b.name)}</a>`;
const sources=a=>isNew(a)?[
 {name:`PoE2DB日本語版：${a.name}（${a.englishName}）のノード（非公式ゲームデータ）`,url:a.poe2db,supports:'日本語のノード名と効果の要約。'},
 {name:'GGG公式：Path of Exile 2 1.0.0パッチノート',url:PATCH_NOTES,supports:'1.0で追加されたアセンダンシーと新要素の公式発表。'},
 {name:'PoE2 Wiki：Ascension trials（二次資料）',url:'https://www.poe2wiki.net/wiki/Trial',supports:'試練は4段階で、各段階2ポイント。',checkedAt:'2026-10-10'}
]:[
 {name:`PoE2DB日本語版：${a.name}（${a.englishName}）のノード（非公式ゲームデータ）`,url:a.poe2db,supports:'日本語のノード名と効果の要約。'},
 {name:'GGG公式：Path of Exile 2 1.0.0パッチノート',url:PATCH_NOTES,supports:'1.0.0でのアセンダンシーノードの変更。'},
 {name:`Maxroll：League Starter Ascendancy Tier List（${version}）`,url:data.sources.maxrollAscendancy,supports:'リーグスタートでのアセンダンシー評価（S〜D）。'},
 {name:`Maxroll：League Starter Build Tier List（${version}、2026年11月3日更新）`,url:data.sources.maxrollBuilds,supports:'このアセンダンシーを使うビルドの評価。'},
 {name:'PathofExile.gg：Path of Exile 2 Class and Ascendancy Tier List（0.5、2026年6月22日）',url:data.sources.pathofexilegg,supports:'別サイトでのアセンダンシー評価（比較用）。'},
 {name:'PoE2 Wiki：Ascension trials（二次資料）',url:'https://www.poe2wiki.net/wiki/Trial',supports:'試練は4段階で、各段階2ポイント。',checkedAt:'2026-10-10'}
];
const en=v=>`<span class="name-en" lang="en">${esc(v)}</span>`;
const tierBadge=t=>t===null||t===undefined?'—':`<b>${t}</b>`;

for(const a of list){
 const url=site.baseUrl+path(a);
 const cls=classInfo(a);
 const own=siteBuilds(a);
 const siblings=list.filter(x=>x.classSlug===a.classSlug&&x.slug!==a.slug);
 // Short enough not to be cut in search results; the English name stays in the lead and the 英語名 line.
 const title=`PoE2 ${a.name}｜特徴・主なノード・おすすめビルド（${av(a)}）`;
 const description=isNew(a)
  ?`PoE2のアセンダンシー「${a.name}」（${cls.name}）の特徴と主なノード${a.nodes.length}つ、1.0で追加されたアセンダンシーをまとめています。Tier表にはまだ載っていません。`
  :`PoE2のアセンダンシー「${a.name}」（${cls.name}）の特徴と主なノード${a.nodes.length}つ、MaxrollのTier評価${a.maxrollTier}・PathofExile.ggの評価${a.pathofexileggTier}、${own.length?`育成ガイド${own.length}本と`:''}このアセンダンシーを使うビルドをまとめています。`;
 const schema=[{'@context':'https://schema.org','@type':'Article',headline:title,description,inLanguage:'ja',mainEntityOfPage:url,image:site.baseUrl+image,datePublished:ac(a),dateModified:ac(a),author:{'@type':'Organization',name:site.operatorName,url:site.baseUrl+'/about/'},publisher:{'@type':'Organization',name:site.siteName,url:site.baseUrl+'/'}},crumbs([['ホーム',site.baseUrl+'/'],['アセンダンシー一覧',site.baseUrl+'/ascendancies/'],[a.name,url]])];
 const src=sources(a);
 const cite=n=>`<sup><a href="#source-${n}" aria-label="資料${n}">[${n}]</a></sup>`;
 const toc=[['overview','どんなアセンダンシーか'],['compare',`${cls.name}のほかのアセンダンシーとの比較`],['tier','Tier評価'],['nodes','主なノード'],['builds','おすすめビルド'],['acquire','取得方法と注意'],['faq','よくある質問'],['sources','出典・確認した範囲']];
 const sameClass=list.filter(x=>x.classSlug===a.classSlug);
 // Citation numbers differ: new entries have 3 sources (PoE2DB, patch notes, trials); older ones have 6.
 const compareCites=isNew(a)?`${cite(1)}${cite(2)}`:`${cite(1)}${cite(3)}${cite(5)}`;
 const trialsCite=isNew(a)?cite(3):cite(6);
 const maxrollCite=isNew(a)?'':cite(4);
 const faq=[[`${a.name}のおすすめビルドは？`,own.length?`このサイトでは${own.map(b=>b.name).join('、')}の育成ガイドを掲載しています。Lv1からエンドゲームまでの手順を確認できます。`:a.maxrollBuilds.length?`このサイトの育成ガイドはまだありません。MaxrollのビルドTier表（${version}）では${a.maxrollBuilds.map(b=>`${b.name}（${b.tier}）`).join('、')}が載っています。`:`このサイトの育成ガイドはまだなく、MaxrollのビルドTier表（${version}）にも載っていません。`],[`${a.name}は強い？`,isNew(a)?`Maxroll（0.5.5）とPathofExile.gg（0.5）のTier表は、1.0で追加されたアセンダンシーに対応していないため、Tier評価は載っていません。`:`MaxrollのリーグスタートのTier表（${version}）では${a.maxrollTier}、PathofExile.ggのTier表（0.5）では${a.pathofexileggTier}です。評価は各サイトの意見で、組み合わせるスキルと装備で変わります。`],[`${a.name}になるには？`,`${cls.name}で始め、試練をクリアして得たアセンダンシーポイントで${a.name}を選びます。試練は4段階で、各段階2ポイント、合計8ポイントです。`]];
 const tierSection=isNew(a)
  ?`<section id="tier" class="strategy-section"><h2>Tier評価（${av(a)}）</h2><p>Maxroll（0.5.5）とPathofExile.gg（0.5）のTier表は、1.0で追加されたアセンダンシーに対応していないため、Tier評価は載っていません。全アセンダンシーの比較は<a href="/guides/build-tier-list/#ascendancy">最強ビルドTier表</a>で確認できます。</p></section>`
  :`<section id="tier" class="strategy-section"><h2>Tier評価（${version}）</h2><div class="table-scroll"><table class="entity-stages"><thead><tr><th scope="col">評価元</th><th scope="col">評価</th><th scope="col">対象</th></tr></thead><tbody><tr><th scope="row">Maxroll${cite(3)}</th><td data-label="評価">${tierBadge(a.maxrollTier)}</td><td data-label="対象">${version}のリーグスタート</td></tr><tr><th scope="row">PathofExile.gg${cite(5)}</th><td data-label="評価">${tierBadge(a.pathofexileggTier)}</td><td data-label="対象">0.5時点のクラス・アセンダンシー評価</td></tr></tbody></table></div><p>評価は各サイトの意見で、公式の強さ順ではありません。${a.maxrollTier!==a.pathofexileggTier?'2つのサイトで評価が分かれています。評価時期と前提（リーグスタートか、装備がそろった後か）が違うためです。':'2つのサイトの評価は同じです。'}全アセンダンシーの比較は<a href="/guides/build-tier-list/#ascendancy">最強ビルドTier表</a>で確認できます。</p></section>`;
 const acquireNote=isNew(a)
  ?`<li>ノードの効果は${av(a)}のゲームデータを基にした要約です。実プレイでの確認はこれからです。</li>`
  :`<li>ノードの効果は${av(a)}の公式パッチノートとPoE2DB日本語版で確認しています。Tier評価は${version}（PathofExile.ggは0.5）時点の各サイトの意見です。<a href="/poe2-1-0/balance-changes/">1.0のバランス変更</a>も確認してください。</li>`;
 const html=head(title,description,url,schema)+`<nav class="breadcrumbs" aria-label="パンくず"><ol><li><a href="/">ホーム</a></li><li><a href="/ascendancies/">アセンダンシー一覧</a></li><li>${esc(a.name)}</li></ol></nav><article class="article-page strategy-article"><h1>${esc(title)}</h1><p class="lead">${esc(a.name)}（${en(a.englishName)}）は${esc(cls.name)}のアセンダンシー（上位職）です。${esc(a.theme)}</p><p>英語名：${en(a.englishName)}${a.alias?` ／ 別の表記：${esc(a.alias)}`:''} ／ 職業：<a href="${cls.page}">${esc(cls.name)}</a></p><p>資料確認 <time datetime="${ac(a)}">${ac(a)}</time> · <a href="#sources">確認範囲と出典</a></p><nav class="guide-toc" aria-label="この記事の目次"><ul>${toc.map(([id,l])=>`<li><a href="#${id}">${l}</a></li>`).join('')}</ul></nav>`
 +`<section id="overview" class="strategy-section"><h2>どんなアセンダンシーか</h2><p>${esc(a.theme)}${cite(1)}</p></section>`
 +`<section id="compare" class="strategy-section"><h2>${esc(cls.name)}のほかのアセンダンシーとの比較</h2><p>${esc(cls.name)}は「${esc(cls.tagline)}」の職業です。${esc(cls.description)}${esc(cls.name)}には${sameClass.length}つのアセンダンシーがあり、選んだものによって得意な戦い方が変わります。</p><div class="table-scroll"><table class="entity-stages"><thead><tr><th scope="col">アセンダンシー</th><th scope="col">特徴</th><th scope="col">Maxroll／PoE.gg</th><th scope="col">育成ガイド</th></tr></thead><tbody>${sameClass.map(x=>`<tr><th scope="row">${x.slug===a.slug?`${esc(x.name)}（このページ）`:`<a href="${path(x)}">${esc(x.name)}</a>`}</th><td data-label="特徴">${esc(x.theme)}</td><td data-label="Maxroll／PoE.gg">${tierBadge(x.maxrollTier)}／${tierBadge(x.pathofexileggTier)}</td><td data-label="育成ガイド">${siteBuilds(x).length?`${siteBuilds(x).length}本`:'なし'}</td></tr>`).join('')}</tbody></table></div><p>職業の選び方は<a href="${cls.page}">${esc(cls.name)}のページ</a>で確認できます。${compareCites}</p></section>`
 +tierSection
 +`<section id="nodes" class="strategy-section"><h2>主なノード</h2><p>PoE2DB日本語版にあるノードのうち、特徴が分かりやすいものを挙げます。効果は要約です。正確な数値はゲーム内の表示で確認してください。${cite(1)}</p>${a.nodesNote?`<p>${esc(a.nodesNote)}</p>`:``}<div class="table-scroll"><table class="entity-stages"><thead><tr><th scope="col">ノード</th><th scope="col">効果（要約）</th></tr></thead><tbody>${a.nodes.map(n=>`<tr><th scope="row">${esc(n.ja)}${n.en?`<br><small class="name-en" lang="en">${esc(n.en)}</small>`:''}</th><td data-label="効果（要約）">${esc(n.effect)}</td></tr>`).join('')}</tbody></table></div></section>`
 +`<section id="builds" class="strategy-section"><h2>おすすめビルド</h2>${own.length?`<h3>このサイトの育成ガイド（${own.length}本）</h3><p>どれもLv1からエンドゲームまでの手順を、現在Lvから確認できます。強みと弱みは各ガイドの原典に基づく要約です。</p>${own.map(b=>`<h4>${buildLink(b)}</h4><dl class="entity-usage">${[['主力スキル',b.mainSkill],['向いている人',b.audience],['強み',b.strengths?.[0]],['弱み',b.weaknesses?.[0]],['操作の難しさ',b.difficulty]].filter(([,v])=>v).map(([l,v])=>`<div><dt>${l}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p><a href="/builds/${b.classSlug}/${b.slug}/#roadmap">${esc(b.name)}のLv別の育成手順へ</a></p>`).join('')}`:`<p>このサイトには、${esc(a.name)}の育成ガイドはまだありません。</p>`}${a.maxrollBuilds.length?`<h3>MaxrollのビルドTier表にあるビルド</h3><ul>${a.maxrollBuilds.map(b=>`<li>${tierBadge(b.tier)} ${esc(b.name)}</li>`).join('')}</ul><p>Maxrollのリーグスタート向けビルドTier表（${version}）から、${esc(a.name)}を使うビルドを抜き出しました。${maxrollCite}</p>`:`<p>MaxrollのビルドTier表（${version}）には、${esc(a.name)}を使うビルドは載っていません。${maxrollCite}</p>`}</section>`
 +`<section id="acquire" class="strategy-section"><h2>取得方法と注意</h2><ul><li>アセンダンシーは、試練（セケマの試練・混沌の試練）をクリアして得るポイントで振ります。試練は4段階で、各段階2ポイント、合計8ポイントです。${trialsCite}手順は<a href="/guides/ascendancy-trials/">転職・試練攻略</a>で解説しています。</li><li>あとから別のアセンダンシーに変えることもできます。条件と費用は<a href="/guides/passive-respec/#ascendancy">パッシブの振り直し方</a>で確認できます。</li>${acquireNote}${a.selectabilityNote?`<li>${esc(a.selectabilityNote)}</li>`:''}<li>ノードの名前は日本語版の翻訳に合わせています。英語名で探すときは、各ノードの下の英語表記を使ってください。</li></ul></section>`
 +`<section id="faq" class="strategy-section"><h2>よくある質問</h2>${faq.map(([q,ans])=>`<h3>${esc(q)}</h3><p>${esc(ans)}</p>`).join('')}</section>`
 +`<section id="sources" class="sources"><h2>出典・確認した範囲</h2><p>ノードの名前と効果はPoE2DB日本語版（非公式のゲームデータ）の要約です。${isNew(a)?'Tier表にはまだ載っていません。':'Tier評価は各サイトの意見をそのまま載せています。'}</p><ol>${src.map((s,i)=>`<li id="source-${i+1}"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">資料${i+1}：${esc(s.name)}</a>（確認 ${s.checkedAt||ac(a)}）<p>${esc(s.supports)}</p></li>`).join('')}</ol></section>`
 +`<aside class="next-box"><h2>次に確認する</h2><div class="related-links"><a href="/ascendancies/">アセンダンシー一覧</a><a href="${cls.page}">${esc(cls.pageLabel)}</a><a href="/guides/build-tier-list/">最強ビルドTier表</a><a href="/guides/ascendancy-trials/">転職・試練攻略</a></div></aside></article></main>${FOOTER}</body></html>`;
 await mkdir(resolve(root,path(a).slice(1)),{recursive:true});
 await writeFile(resolve(root,path(a).slice(1),'index.html'),html);
}

// Hub
{
 const url=site.baseUrl+'/ascendancies/';
 const title=`PoE2 アセンダンシー一覧｜全31枠の特徴とTier評価`;
 const description=`PoE2の全10職業・31枠（名称あり27種）のアセンダンシー（上位職）の一覧です。それぞれの特徴とMaxroll・PathofExile.ggのTier評価、おすすめビルドへのリンクを職業別にまとめています。`;
 const schema=[{'@context':'https://schema.org','@type':'CollectionPage',name:title,url,mainEntity:{'@type':'ItemList',itemListElement:list.map((a,i)=>({'@type':'ListItem',position:i+1,name:a.name,url:site.baseUrl+path(a)}))}},crumbs([['ホーム',site.baseUrl+'/'],['アセンダンシー一覧',url]])];
 const classOrder=[...classes.map(c=>c.slug),'duelist','shadow'];
 const groups=classOrder.map(slug=>{
  const l=list.filter(a=>a.classSlug===slug);
  if(!l.length)return null;
  return[classInfo(l[0]),l];
 }).filter(Boolean);
 const nodeChecked=list.map(ac).sort().at(-1);
 const html=head(title,description,url,schema)+`<nav class="breadcrumbs" aria-label="パンくず"><ol><li><a href="/">ホーム</a></li><li>アセンダンシー一覧</li></ol></nav><article class="article-page strategy-article"><h1>${esc(title)}</h1><p class="lead">アセンダンシーは職業ごとに選ぶ上位職です。1.0では10職業に合計31枠あり、うち名称が公開されているのは27種です。名称のない第3枠が4つ（デュエリスト・シャドウ・レンジャー・ドルイド）あります。下の表で特徴と評価を比べ、気になるものは個別ページで主なノードとビルドを確認してください。</p><p>ノードの資料確認 <time datetime="${nodeChecked}">${nodeChecked}</time>（1.0.0）・Tier評価はMaxroll（0.5.5）・PathofExile.gg（0.5） · 評価：<a href="${esc(data.sources.maxrollAscendancy)}" target="_blank" rel="noopener noreferrer">Maxroll</a>・<a href="${esc(data.sources.pathofexilegg)}" target="_blank" rel="noopener noreferrer">PathofExile.gg</a> · ノード：PoE2DB日本語版（非公式）</p><p>転職の手順は<a href="/guides/ascendancy-trials/">転職・試練攻略</a>、ビルドの強さは<a href="/guides/build-tier-list/">最強ビルドTier表</a>で確認できます。</p><nav class="guide-toc" aria-label="職業"><ul>${groups.map(([c])=>`<li><a href="#${c.slug}">${esc(c.name)}</a></li>`).join('')}</ul></nav>`
 +groups.map(([c,l])=>`<section id="${c.slug}" class="strategy-section"><h2>${esc(c.name)}のアセンダンシー</h2><div class="table-scroll"><table class="entity-stages"><thead><tr><th scope="col">アセンダンシー</th><th scope="col">特徴</th><th scope="col">Maxroll</th><th scope="col">PoE.gg</th></tr></thead><tbody>${l.map(a=>`<tr><th scope="row"><a href="${path(a)}">${esc(label(a))}</a><br><small class="name-en" lang="en">${esc(a.englishName)}</small></th><td data-label="特徴">${esc(a.theme)}${siteBuilds(a).length?`<br>育成ガイド：${siteBuilds(a).map(buildLink).join('、')}`:''}</td><td data-label="Maxroll">${tierBadge(a.maxrollTier)}</td><td data-label="PoE.gg">${tierBadge(a.pathofexileggTier)}</td></tr>`).join('')}</tbody></table></div><p><a href="${c.page}">${esc(c.hubLabel)}</a></p></section>`).join('')
 +`<section id="caution" class="strategy-section"><h2>評価を見るときの注意</h2><ul><li>Tierは各サイトの意見です。Maxrollは${version}のリーグスタート、PathofExile.ggは0.5時点の評価で、時期と前提が違います。</li><li>アセンダンシーの強さは、組み合わせるスキルと装備で大きく変わります。低い評価でも、特定のビルドでは強いことがあります。</li><li>1.0で追加された5種は、Maxroll（0.5.5）とPathofExile.gg（0.5）のTier表に対応していないため、Tier評価は載っていません。ノードの効果は1.0.0の公式パッチノートとPoE2DB日本語版で確認しています。<a href="/poe2-1-0/balance-changes/">1.0のバランス変更</a>も確認してください。</li></ul></section></article></main>${FOOTER}</body></html>`;
 await mkdir(resolve(root,'ascendancies'),{recursive:true});
 await writeFile(resolve(root,'ascendancies/index.html'),html);
}

// Class pages: a compact block linking that class's ascendancies (idempotent).
for(const c of classes){
 const file=resolve(root,`classes/${c.slug}/index.html`);let html;try{html=await readFile(file,'utf8');}catch{continue;}
 const own=list.filter(a=>a.classSlug===c.slug);if(!own.length)continue;
 html=html.replace(/<!-- ascendancy-links:start -->[\s\S]*?<!-- ascendancy-links:end -->/g,'');
 const block=`<!-- ascendancy-links:start --><section class="content-section" id="ascendancies"><h2>${esc(c.name)}のアセンダンシー</h2><ul>${own.map(a=>`<li><a href="${path(a)}">${esc(label(a))}</a>：${esc(a.theme)}</li>`).join('')}</ul><p><a href="/ascendancies/">アセンダンシー一覧（全31枠）とTier評価</a></p></section><!-- ascendancy-links:end -->`;
 html=html.replace('</main>',block+'</main>');await writeFile(file,html);
}
console.log(`Generated ${list.length} ascendancy pages and the hub.`);
