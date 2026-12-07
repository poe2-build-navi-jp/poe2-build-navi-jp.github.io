// Free-form PoE2 articles (news, columns, explainers) written as Markdown in data/articles/*.md.
// Shared by generate-articles.mjs (pages), generate-sitemap.mjs and enhance-one-hub.mjs (paths).
// Front matter (between --- lines), all required unless noted:
//   title: 記事の題名（「PoE2 」は自動で付かない。付けたいときは自分で書く）
//   description: 検索結果に出る説明文（70〜120字目安）
//   publishedAt: 2026-12-07
//   updatedAt: 2026-12-07（任意。省略すると publishedAt）
//   category: ニュース（任意。省略すると「記事」）
//   sources:
//     - 資料名 | https://... | 2026-12-07（確認日）
// The body is a small, safe Markdown subset; raw HTML is escaped, images are not supported
// (see ASSET_SOURCES.md for why game images are not added).
import {readdir,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

export const ARTICLE_DIR='data/articles';
const DATE=/^\d{4}-\d{2}-\d{2}$/;
const SLUG=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export function parseArticle(text,slug){
 const fail=m=>{throw new Error(`${ARTICLE_DIR}/${slug}.md: ${m}`);};
 if(!SLUG.test(slug))fail('file name must be lowercase letters, digits and hyphens (例: poe2-1-0-start-time.md)');
 const m=text.replace(/\r\n/g,'\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
 if(!m)fail('front matter (--- で囲んだ設定) is missing');
 const meta={sources:[]};let inSources=false;
 for(const line of m[1].split('\n')){
  if(!line.trim())continue;
  if(inSources&&/^\s+-\s+/.test(line)){
   const [name,url,checkedAt]=line.replace(/^\s+-\s+/,'').split('|').map(s=>s.trim());
   if(!name||!/^https:\/\//.test(url||'')||!DATE.test(checkedAt||''))fail(`source must be "資料名 | https://... | YYYY-MM-DD": ${line.trim()}`);
   meta.sources.push({name,url,checkedAt});continue;
  }
  const kv=line.match(/^([a-zA-Z]+):\s*(.*)$/);if(!kv)fail(`cannot read setting: ${line}`);
  inSources=kv[1]==='sources';if(!inSources)meta[kv[1]]=kv[2].trim();
 }
 for(const k of ['title','description','publishedAt'])if(!meta[k])fail(`${k} is required`);
 meta.updatedAt||=meta.publishedAt;meta.category||='記事';
 for(const k of ['publishedAt','updatedAt'])if(!DATE.test(meta[k]))fail(`${k} must be YYYY-MM-DD`);
 if(meta.updatedAt<meta.publishedAt)fail('updatedAt is before publishedAt');
 if(!meta.sources.length)fail('at least one source is required (載せるのは出典で確認できた事実だけ)');
 const body=m[2].trim();if(!body)fail('the article body is empty');
 return {slug,path:`/articles/${slug}/`,...meta,body};
}

export async function loadArticles(root){
 let files=[];try{files=(await readdir(resolve(root,ARTICLE_DIR))).filter(f=>f.endsWith('.md')).sort();}catch{return [];}
 const list=await Promise.all(files.map(async f=>parseArticle(await readFile(resolve(root,ARTICLE_DIR,f),'utf8'),f.slice(0,-3))));
 return list.sort((a,b)=>b.publishedAt.localeCompare(a.publishedAt)||a.slug.localeCompare(b.slug));
}

const inline=(text,slug)=>esc(text)
 .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>')
 .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(_,label,url)=>{
  const raw=url.replaceAll('&amp;','&');
  if(/^https:\/\//.test(raw))return `<a href="${esc(raw)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  if(/^\/[a-z0-9\-/#]*$/i.test(raw))return `<a href="${esc(raw)}">${label}</a>`;
  throw new Error(`${ARTICLE_DIR}/${slug}.md: links must start with https:// or / : ${raw}`);
 });

// Markdown subset: ## / ### headings, paragraphs, - and 1. lists, > notes, | tables |, **bold**, [links](url).
export function renderMarkdown(md,slug){
 const out=[],toc=[];const lines=md.replace(/\r\n/g,'\n').split('\n');let i=0,n=0;
 while(i<lines.length){
  const line=lines[i];
  if(!line.trim()){i++;continue;}
  if(/^!\[/.test(line))throw new Error(`${ARTICLE_DIR}/${slug}.md: images are not supported in articles`);
  let h=line.match(/^(#{2,3})\s+(.+)$/);
  if(h){const text=h[2].trim();if(h[1]==='##'){const id=`s${++n}`;toc.push([id,text]);out.push(`<h2 id="${id}">${inline(text,slug)}</h2>`);}else out.push(`<h3>${inline(text,slug)}</h3>`);i++;continue;}
  if(/^#\s/.test(line))throw new Error(`${ARTICLE_DIR}/${slug}.md: use ## for headings (the title is the page's only #)`);
  if(/^\|/.test(line)){
   const rows=[];while(i<lines.length&&/^\|/.test(lines[i]))rows.push(lines[i++]);
   const cells=r=>r.replace(/^\||\|$/g,'').split('|').map(c=>c.trim());
   if(rows.length<3||!/^\|?\s*:?-{3,}/.test(rows[1]))throw new Error(`${ARTICLE_DIR}/${slug}.md: a table needs a header row, a --- row and at least one row`);
   const head=cells(rows[0]);
   out.push(`<div class="table-scroll"><table class="entity-stages"><thead><tr>${head.map(c=>`<th scope="col">${inline(c,slug)}</th>`).join('')}</tr></thead><tbody>${rows.slice(2).map(r=>`<tr>${cells(r).map((c,k)=>k===0?`<th scope="row">${inline(c,slug)}</th>`:`<td data-label="${esc(head[k]||'')}">${inline(c,slug)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);continue;
  }
  const list=line.match(/^(-|\d+\.)\s+/);
  if(list){const ordered=list[1]!=='-';const items=[];while(i<lines.length&&(ordered?/^\d+\.\s+/:/^-\s+/).test(lines[i]))items.push(lines[i++].replace(/^(-|\d+\.)\s+/,''));out.push(`<${ordered?'ol':'ul'}>${items.map(t=>`<li>${inline(t,slug)}</li>`).join('')}</${ordered?'ol':'ul'}>`);continue;}
  if(/^>\s?/.test(line)){const parts=[];while(i<lines.length&&/^>\s?/.test(lines[i]))parts.push(lines[i++].replace(/^>\s?/,''));out.push(`<p class="guide-evidence">${inline(parts.join(''),slug)}</p>`);continue;}
  const para=[];while(i<lines.length&&lines[i].trim()&&!/^(#{1,3}\s|-\s|\d+\.\s|>|\||!\[)/.test(lines[i]))para.push(lines[i++].trim());
  out.push(`<p>${inline(para.join(''),slug)}</p>`);
 }
 return {html:out.join(''),toc};
}
