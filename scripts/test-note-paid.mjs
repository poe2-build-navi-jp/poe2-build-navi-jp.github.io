// The note article boxes come from data/note-paid.json through the build, so a full rebuild keeps them.
import assert from 'node:assert/strict';
import {readFile,mkdtemp,cp,symlink,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {join,resolve} from 'node:path';
import {BUILD_STEPS} from '../tools/build-steps.mjs';
const root=resolve(import.meta.dirname,'..');
const entries=JSON.parse(await readFile(join(root,'data/note-paid.json'),'utf8'));
const at=name=>BUILD_STEPS.indexOf(name);
assert(at('enhance-note-links')>at('localize-japanese-names')&&at('enhance-note-links')<at('generate-sitemap'),'note links run after localization and before page dates are recorded');
assert(entries.length>=1);
for(const e of entries){
 const html=await readFile(join(root,'.'+e.path,'index.html'),'utf8');
 const blocks=html.match(/<!-- note-paid:start -->[\s\S]*?<!-- note-paid:end -->/g)||[];
 assert.equal(blocks.length,1,`${e.path}: exactly one note box`);
 for(const l of [e,...(e.more||[])])
  assert(blocks[0].includes(`href="${l.href}?utm_source=poe2-build-navi&amp;utm_medium=referral&amp;utm_campaign=note_cta&amp;utm_content=`)&&blocks[0].includes(l.linkText)&&blocks[0].includes('data-cta-position="box_'),`${e.path}: note box matches data with UTM + CTA attrs (${l.href})`);
 assert(blocks[0].includes('href="/note-guide/"'),`${e.path}: note box points at the purchase guide`);
 const main=html.match(/<main[\s\S]*<\/main>/)?.[0]||'';
 assert(main.includes(blocks[0]),`${e.path}: note box is inside <main>`);
 if(e.placement==='end'){
  assert(main.indexOf(blocks[0])>main.length*0.5,`${e.path}: end note box sits in the latter part of <main>`);
 }else if(e.placement==='result'){
  const result=main.indexOf('id="class-check-result"');
  assert(result!==-1&&main.indexOf(blocks[0])>result,`${e.path}: note box sits after the diagnosis result`);
 }else{
  const one=main.indexOf('<!-- one-link:end -->');assert(one===-1||main.indexOf(blocks[0])<one,`${e.path}: note box sits up top, before the 1.0 box`);
  const limit=e.path.startsWith('/builds/')?0.4:0.7;assert(main.indexOf(blocks[0])<main.length*limit,`${e.path}: note box is in the first part of <main> (right after the hero)`);
 }
 const trouble=html.match(/<!-- note-trouble:start -->[\s\S]*?<!-- note-trouble:end -->/g)||[];
 if(e.trouble?.length){
  assert.equal(trouble.length,1,`${e.path}: exactly one trouble note box`);
  for(const l of e.trouble)
   assert(trouble[0].includes(`href="${l.href}?utm_source=poe2-build-navi`)&&trouble[0].includes(l.linkText)&&trouble[0].includes('data-cta-position="box_trouble"'),`${e.path}: trouble box matches data with UTM (${l.href})`);
  const card=main.indexOf('<section class="trouble-card"');
  assert(card!==-1&&main.indexOf(trouble[0])>card,`${e.path}: trouble box sits after the 困ったとき section`);
  assert(e.placement==='end'?main.indexOf(trouble[0])<main.indexOf(blocks[0]):main.indexOf(blocks[0])<main.indexOf(trouble[0]),`${e.path}: note box order matches placement`);
 }else{
  assert.equal(trouble.length,0,`${e.path}: no trouble note box without data`);
 }
}
// Repeatable: rerunning the step changes nothing.
const tmp=await mkdtemp('/tmp/poe2-note-');
try{
 await cp(root,tmp,{recursive:true,filter:p=>!/(^|\/)(node_modules|\.git)$/.test(p)});
 await symlink(join(root,'node_modules'),join(tmp,'node_modules'),'dir');
 for(let i=0;i<2;i++)execFileSync('node',[join(tmp,'tools/enhance-note-links.mjs')],{cwd:tmp,stdio:'ignore'});
 for(const e of entries)assert.equal(await readFile(join(tmp,'.'+e.path,'index.html'),'utf8'),await readFile(join(root,'.'+e.path,'index.html'),'utf8'),`${e.path}: rerun is stable`);
}finally{await rm(tmp,{recursive:true,force:true});}
console.log(`PASS: ${entries.length} note boxes come from data, sit at their placement (build pages at the end), run before page dates and are stable on rebuild.`);
