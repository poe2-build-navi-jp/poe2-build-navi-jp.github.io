const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),entities=JSON.parse(read('data/core-entities.json')),builds=JSON.parse(read('data/builds.json'));
assert(entities.length>=6);const urls=new Set();
for(const e of entities){const route=`/${e.kind==='skill'?'skills':'equipment'}/${e.slug}/`;assert(!urls.has(route));urls.add(route);const d=new JSDOM(read(route.slice(1)+'index.html')).window.document;
 assert.equal(d.querySelectorAll('h1').length,1);assert.equal(d.querySelector('link[rel=canonical]').href,'https://poe2-build-navi-jp.github.io'+route);assert(d.title.includes(e.name));assert(d.body.textContent.includes(e.englishName));assert(!d.body.textContent.includes('[source:'));assert(d.querySelector('meta[property="og:image"]').content.endsWith('/poe2-beginner-guide-og.webp'));
 for(const id of ['effect','requirements','acquisition','cautions','builds','sources'])assert(d.getElementById(id));
 for(const id of e.buildIds){const b=builds.find(b=>b.id===id);assert(b);const p=`/builds/${b.classSlug}/${b.slug}/`;const bd=new JSDOM(read(p.slice(1)+'index.html')).window.document;assert(bd.querySelector(`a[href="${route}"]`));for(const a of d.querySelectorAll(`a[href^="${p}#"]`))assert(bd.getElementById(a.getAttribute('href').split('#')[1]));}
 for(const s of e.sources){assert(s.checkedAt&&s.supports);assert(/^https:\/\//.test(s.url));}
 for(const a of d.querySelectorAll('a[href]')){const h=a.getAttribute('href');if(!h.startsWith('/')&&!h.startsWith('#'))continue;const u=new URL(h,'https://poe2-build-navi-jp.github.io'+route);const file=u.pathname.slice(1)+(u.pathname.endsWith('/')?'index.html':'');assert(fs.existsSync(path.join(root,file)),file);if(u.hash){const td=u.pathname===route?d:new JSDOM(read(file)).window.document;assert(td.getElementById(decodeURIComponent(u.hash.slice(1))),h);}}
 assert(read('sitemap.xml').includes(route));const schemas=[...d.querySelectorAll('script[type="application/ld+json"]')].flatMap(x=>JSON.parse(x.textContent));assert(schemas.some(x=>x['@type']==='Article'));assert(schemas.some(x=>x['@type']==='BreadcrumbList'));
}
for(const p of ['skills/','equipment/']){assert(read('sitemap.xml').includes('/'+p));assert(fs.existsSync(path.join(root,p,'index.html')));}
// The name index is a content page and belongs in the sitemap; the site search page is a tool,
// so it stays out of the sitemap and is noindex (2026-12-15 index audit, data/noindex.json).
assert(read('sitemap.xml').includes('/name-index/'));assert(fs.existsSync(path.join(root,'name-index/index.html')));
assert(!read('sitemap.xml').includes('/search/'));assert(fs.existsSync(path.join(root,'search/index.html')));
assert(read('search/index.html').includes('<meta name="robots" content="noindex,follow">'));
console.log(`PASS: ${entities.length} sourced entities, conditions/acquisition, reciprocal build links and metadata`);
(async()=>{for(const e of entities){const route=`${e.kind==='skill'?'skills':'equipment'}/${e.slug}/index.html`;const dom=new JSDOM(read(route),{runScripts:'outside-only'});dom.window.eval(require('axe-core').source);const result=await dom.window.axe.run(dom.window.document,{rules:{'color-contrast':{enabled:false}}});assert.equal(result.violations.length,0,JSON.stringify(result.violations.map(x=>({id:x.id,nodes:x.nodes.map(n=>n.target)}))));dom.window.close();}console.log('PASS: entity DOM axe (render-dependent contrast excluded)');})().catch(e=>{console.error(e);process.exitCode=1});
