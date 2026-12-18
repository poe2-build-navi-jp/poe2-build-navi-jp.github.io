// Idempotent. Adds the "note" article box (data/note-paid.json) right after the page's hero
// (the first <section> in <main>, which holds the <h1> and the intro) on the listed pages,
// so the funnel is visible without scrolling to the end of the article.
// It runs after localize-japanese-names so the copy is exactly as written,
// and before generate-sitemap so a change to the box is recorded as a content change.
// An entry may add `more` links in the same paragraph, a `trouble` list of one-line links
// placed right after the build page's 困ったとき section, and a `placement` of "end"
// (before </main>) or "result" (right after the class-check result section).
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {insertBlock} from './block-order.mjs';
import {utmHref,ctaAttrs} from './note-cta.mjs';
const root=resolve(import.meta.dirname,'..');
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const entries=JSON.parse(await readFile(resolve(root,'data/note-paid.json'),'utf8'));
const strip=html=>html.replace(/<!-- note-(?:paid|trouble):start -->[\s\S]*?<!-- note-(?:paid|trouble):end -->/g,'');
const link=(l,position)=>`<a href="${esc(utmHref(l.href,position))}" target="_blank" rel="noopener noreferrer" ${ctaAttrs(l.href,position)}>${esc(l.linkText)}</a>`;
// Every box also points at the purchase guide, the one page that sorts all paid articles by symptom.
const guideLink='<p class="note-guide-link">どれを買えばいいか迷ったら、症状別に選べる<a href="/note-guide/">有料note購入ガイド</a>で価格と内容を比べてください。</p>';
export const noteBlock=e=>{const position=e.placement==='end'?'box_end':e.placement==='result'?'box_result':'box_hero';return `<!-- note-paid:start --><aside class="next-box note-paid" aria-label="${esc(e.title)}"><b>${esc(e.title)}</b><p>${esc(e.lead)}${link(e,position)}${esc(e.tail||'')}${(e.more||[]).map(m=>`${esc(m.text||'')}${link(m,position)}${esc(m.tail||'')}`).join('')}</p>${guideLink}</aside><!-- note-paid:end -->`;};
export const troubleBlock=e=>`<!-- note-trouble:start --><aside class="next-box note-paid" aria-label="困ったときのnote記事">${e.trouble.map(t=>`<p>${esc(t.lead)}${link(t,'box_trouble')}${esc(t.tail||'')}</p>`).join('')}</aside><!-- note-trouble:end -->`;
// Index just past the first <section>...</section> inside <main> (the hero), or -1.
const heroEnd=html=>{
 const mainAt=html.indexOf('<main');
 if(mainAt===-1)return -1;
 const start=html.indexOf('<section',mainAt);
 if(start===-1)return -1;
 let depth=0;
 for(const m of html.slice(start).matchAll(/<section\b|<\/section>/g)){
  depth+=m[0]==='</section>'?-1:1;
  if(depth===0)return start+m.index+m[0].length;
 }
 return -1;
};
// Index just past the </section> that closes the section opened at `start`, or -1.
const sectionEnd=(html,start)=>{
 let depth=0;
 for(const m of html.slice(start).matchAll(/<section\b|<\/section>/g)){
  depth+=m[0]==='</section>'?-1:1;
  if(depth===0)return start+m.index+m[0].length;
 }
 return -1;
};
const seen=new Set();
for(const e of entries){
 if(!/^\/(?:[a-z0-9/-]*\/)?$/.test(e.path)||seen.has(e.path))throw new Error(`note-paid: bad or duplicate path ${e.path}`);
 seen.add(e.path);
 for(const l of [e,...(e.more||[]),...(e.trouble||[])]){
  const url=new URL(l.href);
  if(url.protocol!=='https:'||url.hostname!=='note.com')throw new Error(`note-paid: ${e.path} must link to https://note.com/`);
  if(!String(l.linkText||'').trim())throw new Error(`note-paid: ${e.path} needs linkText`);
 }
 for(const key of ['title','lead'])if(!String(e[key]||'').trim())throw new Error(`note-paid: ${e.path} needs ${key}`);
 const file=resolve(root,'.'+e.path,'index.html');
 let html=strip(await readFile(file,'utf8'));
 if(!html.includes('</main>'))throw new Error(`note-paid: ${e.path} has no </main>`);
 if(e.trouble?.length){
  const at=html.indexOf('<section class="trouble-card"');
  const end=at===-1?-1:sectionEnd(html,at);
  if(end===-1)throw new Error(`note-paid: ${e.path} has no trouble section for its trouble links`);
  html=html.slice(0,end)+troubleBlock(e)+html.slice(end);
 }
 let out;
 if(e.placement==='end'){
  out=insertBlock(html,'</main>','note-paid',noteBlock(e));
 }else if(e.placement==='result'){
  const at=html.indexOf('<section id="class-check-result"');
  const end=at===-1?-1:sectionEnd(html,at);
  if(end===-1)throw new Error(`note-paid: ${e.path} has no class-check result section`);
  out=html.slice(0,end)+noteBlock(e)+html.slice(end);
 }else{
  const at=heroEnd(html);
  out=at===-1?insertBlock(html,'</main>','note-paid',noteBlock(e)):html.slice(0,at)+noteBlock(e)+html.slice(at);
 }
 await writeFile(file,out);
}
// Diagnosis pages render one result-matched article in JS (assets/class-check.js),
// so no static box may remain there from an older data entry.
for(const path of ['class-check/index.html']){
 const file=resolve(root,path);
 const html=await readFile(file,'utf8');
 const out=strip(html);
 if(out!==html)await writeFile(file,out);
}
console.log(`note links: ${entries.length} pages`);
