// /articles/ (記事一覧) and one page per data/articles/<slug>.md. Same chrome and styles as the strategy
// articles, so the existing site design is untouched. With no articles yet, the list page stays out of
// search (noindex), out of the sitemap and unlinked; adding the first .md file turns all of that on.
// How to write an article: docs/articles-guide.md (template: docs/templates/article-template.md).
import {readFile,writeFile,mkdir,rm,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {FOOTER,ICON_BLOCK} from './site-chrome.mjs';
import {esc,loadArticles,renderMarkdown} from './articles.mjs';
const root=resolve(import.meta.dirname,'..');
const site=JSON.parse(await readFile(resolve(root,'data/site.json'),'utf8'));
const articles=await loadArticles(root);
const image='/images/poe2/og/poe2-beginner-guide-og.webp';
const head=(title,description,url,schema,robots)=>`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><meta name="description" content="${esc(description)}"><meta name="robots" content="${robots}"><link rel="canonical" href="${url}"><meta property="og:type" content="article"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${site.baseUrl}${image}"><meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="/assets/styles.css"><link rel="stylesheet" href="/assets/mobile.css"><link rel="stylesheet" href="/assets/strategy-articles.css">${ICON_BLOCK}<script type="application/ld+json">${JSON.stringify(schema).replaceAll('<','\\u003c')}</script></head><body><a class="skip-link" href="#main">本文へ移動</a><header class="site-header"><a class="brand" href="/"><span class="brand-mark" aria-hidden="true">P2</span><span>POE2<br>ビルドナビ</span></a><nav class="site-nav page-nav" aria-label="メインメニュー"><a href="/guides/">攻略ガイド</a><a href="/builds/">ビルド</a><a href="/leveling/">レベリング</a><a href="/search/">全体検索</a></nav></header><main id="main" class="page-main">`;
const crumbs=items=>({'@context':'https://schema.org','@type':'BreadcrumbList',itemListElement:items.map(([name,item],i)=>({'@type':'ListItem',position:i+1,name,item}))});
const publisher={'@type':'Organization',name:site.siteName,url:site.baseUrl+'/'};
const author={'@type':'Organization',name:site.operatorName,url:site.baseUrl+'/about/'};

// Remove pages of articles whose .md file was deleted or renamed.
const keep=new Set(articles.map(a=>a.slug));
try{for(const d of await readdir(resolve(root,'articles'),{withFileTypes:true}))if(d.isDirectory()&&!keep.has(d.name))await rm(resolve(root,'articles',d.name),{recursive:true,force:true});}catch{}

for(const a of articles){
 const url=site.baseUrl+a.path;
 const {html:body,toc}=renderMarkdown(a.body,a.slug);
 const schema=[{'@context':'https://schema.org','@type':'Article',headline:a.title,description:a.description,inLanguage:'ja',mainEntityOfPage:url,image:site.baseUrl+image,datePublished:a.publishedAt,dateModified:a.updatedAt,author,publisher},crumbs([['ホーム',site.baseUrl+'/'],['記事一覧',site.baseUrl+'/articles/'],[a.title,url]])];
 const html=head(a.title,a.description,url,schema,'index,follow,max-image-preview:large')
  +`<nav class="breadcrumbs" aria-label="パンくず"><ol><li><a href="/">ホーム</a></li><li><a href="/articles/">記事一覧</a></li><li>${esc(a.title)}</li></ol></nav><article class="article-page strategy-article"><p class="eyebrow">${esc(a.category)}</p><h1>${esc(a.title)}</h1><p class="lead">${esc(a.description)}</p><p>公開 <time datetime="${a.publishedAt}">${a.publishedAt}</time>${a.updatedAt!==a.publishedAt?` · 更新 <time datetime="${a.updatedAt}">${a.updatedAt}</time>`:''} · <a href="#sources">出典</a></p>`
  +(toc.length>1?`<nav class="guide-toc" aria-label="この記事の目次"><ul>${toc.map(([id,t])=>`<li><a href="#${id}">${esc(t)}</a></li>`).join('')}</ul></nav>`:'')
  +`<div class="article-body">${body}</div>`
  +`<section id="sources" class="sources"><h2>出典・確認した範囲</h2><p>記事の内容は、次の資料で確認できた範囲です。確認日より後の変更は反映していません。</p><ol>${a.sources.map((s,i)=>`<li id="source-${i+1}"><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">資料${i+1}：${esc(s.name)}</a>（確認 ${s.checkedAt}）</li>`).join('')}</ol></section>`
  +`<aside class="next-box"><h2>次に読む</h2><div class="related-links"><a href="/articles/">記事一覧</a><a href="/guides/">攻略ガイド</a><a href="/poe2-1-0/">PoE2 1.0の確定情報</a></div></aside></article></main>${FOOTER}</body></html>`;
 await mkdir(resolve(root,'articles',a.slug),{recursive:true});
 await writeFile(resolve(root,'articles',a.slug,'index.html'),html);
}

// List page.
{
 const url=site.baseUrl+'/articles/';
 const title='PoE2の記事一覧｜ニュース・コラム・解説';
 const description='PoE2（Path of Exile 2）のニュース・コラム・解説記事の一覧です。攻略ガイドやビルド記事に入らない話題を、公式情報などの出典付きで新しい順にまとめています。';
 const schema=[{'@context':'https://schema.org','@type':'CollectionPage',name:title,url,mainEntity:{'@type':'ItemList',itemListElement:articles.map((a,i)=>({'@type':'ListItem',position:i+1,name:a.title,url:site.baseUrl+a.path}))}},crumbs([['ホーム',site.baseUrl+'/'],['記事一覧',url]])];
 const list=articles.length?`<ul class="article-list">${articles.map(a=>`<li><h2><a href="${a.path}">${esc(a.title)}</a></h2><p><span class="eyebrow">${esc(a.category)}</span> <time datetime="${a.publishedAt}">${a.publishedAt}</time></p><p>${esc(a.description)}</p></li>`).join('')}</ul>`:'<p>記事はまだありません。攻略は<a href="/guides/">攻略ガイド</a>、ビルドは<a href="/builds/">ビルド一覧</a>で確認できます。</p>';
 const html=head(title,description,url,schema,articles.length?'index,follow':'noindex,follow')
  +`<nav class="breadcrumbs" aria-label="パンくず"><ol><li><a href="/">ホーム</a></li><li>記事一覧</li></ol></nav><article class="article-page strategy-article"><h1>${esc(title)}</h1><p class="lead">攻略ガイドやビルド記事に入らないPoE2の話題（ニュース・コラム・解説）をまとめています。どの記事にも出典を載せています。</p>${list}</article></main>${FOOTER}</body></html>`;
 await mkdir(resolve(root,'articles'),{recursive:true});
 await writeFile(resolve(root,'articles/index.html'),html);
}

// The guide hub links the list only once there is something to read (idempotent).
{
 const file=resolve(root,'guides/index.html');let html;try{html=await readFile(file,'utf8');}catch{html=null;}
 if(html){
  html=html.replace(/<!-- articles-links:start -->[\s\S]*?<!-- articles-links:end -->/g,'');
  if(articles.length)html=html.replace('</main>',`<!-- articles-links:start --><section class="content-section" id="articles"><h2>ニュース・コラム</h2><ul>${articles.slice(0,5).map(a=>`<li><a href="${a.path}">${esc(a.title)}</a>（${a.publishedAt}）</li>`).join('')}</ul><p><a href="/articles/">記事一覧を見る</a></p></section><!-- articles-links:end --></main>`);
  await writeFile(file,html);
 }
}
console.log(`Articles: ${articles.length} (${articles.length?'listed':'list page kept out of search until the first article'})`);
