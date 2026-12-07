// Free-form articles (data/articles/*.md): parsing rules, page generation in a throwaway copy, and the
// live state (no articles: list page noindex and out of the sitemap; with articles: listed and linked).
import assert from 'node:assert/strict';
import {cp,mkdtemp,readFile,rm,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {loadArticles,parseArticle,renderMarkdown} from '../tools/articles.mjs';
const root=resolve(import.meta.dirname,'..');
const template=await readFile(join(root,'docs/templates/article-template.md'),'utf8');
const sample=parseArticle(template,'sample-article');
assert.equal(sample.path,'/articles/sample-article/');
assert.equal(sample.sources.length,1);
assert.throws(()=>parseArticle(template.replace(/sources:[\s\S]*?\n---/,'---'),'x'),/source is required/);
assert.throws(()=>parseArticle(template,'Bad_Name'),/file name/);
assert.throws(()=>parseArticle(template.replace('publishedAt: 2026-12-10','publishedAt: 12/10'),'x'),/YYYY-MM-DD/);
assert.throws(()=>renderMarkdown('![x](/a.png)','x'),/images/);
assert.throws(()=>renderMarkdown('[x](javascript:alert(1))','x'),/links must start/);
const {html,toc}=renderMarkdown('<script>x</script>\n\n## 見出し\n\n- a\n- b\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n> 注意','x');
assert.ok(html.includes('&lt;script&gt;')&&!html.includes('<script>'),'raw HTML is escaped');
assert.ok(html.includes('<h2 id="s1">見出し</h2>')&&html.includes('<ul><li>a</li><li>b</li></ul>')&&html.includes('<td data-label="B">2</td>')&&html.includes('class="guide-evidence"'));
assert.deepEqual(toc,[['s1','見出し']]);

// Live state.
const live=await loadArticles(root);
const sitemap=await readFile(join(root,'sitemap.xml'),'utf8');
const hub=await readFile(join(root,'articles/index.html'),'utf8');
const guides=await readFile(join(root,'guides/index.html'),'utf8');
if(live.length){
 assert.ok(hub.includes('content="index,follow"')&&sitemap.includes('/articles/</loc>')&&guides.includes('href="/articles/"'));
 for(const a of live)assert.ok(sitemap.includes(`${a.path}</loc>`)&&hub.includes(`href="${a.path}"`),a.slug);
}else{
 assert.ok(hub.includes('content="noindex,follow"'),'empty list page stays out of search');
 assert.ok(!sitemap.includes('/articles/</loc>'),'empty list page is not in the sitemap');
 assert.ok(!guides.includes('<!-- articles-links:start -->'),'guide hub does not link an empty list');
}

// Generation with one article in a throwaway copy.
const dir=await mkdtemp(join(tmpdir(),'poe2-articles-'));
try{
 for(const p of ['data','tools','guides','articles'])await cp(join(root,p),join(dir,p),{recursive:true});
 await writeFile(join(dir,'data/articles/sample-article.md'),template);
 execFileSync(process.execPath,[join(dir,'tools/generate-articles.mjs')],{stdio:'pipe'});
 const page=await readFile(join(dir,'articles/sample-article/index.html'),'utf8');
 assert.ok(page.includes(`<h1>${sample.title}</h1>`)&&page.includes('<link rel="canonical" href="https://poe2-build-navi-jp.github.io/articles/sample-article/">'));
 assert.ok(page.includes('"@type":"Article"')&&page.includes('id="sources"')&&page.includes(sample.sources[0].url));
 const list=await readFile(join(dir,'articles/index.html'),'utf8');
 assert.ok(list.includes('content="index,follow"')&&list.includes('href="/articles/sample-article/"'));
 assert.ok((await readFile(join(dir,'guides/index.html'),'utf8')).includes('href="/articles/sample-article/"'));
 const again=await readFile(join(dir,'guides/index.html'),'utf8');
 execFileSync(process.execPath,[join(dir,'tools/generate-articles.mjs')],{stdio:'pipe'});
 assert.equal(await readFile(join(dir,'guides/index.html'),'utf8'),again,'regeneration is stable');
 await rm(join(dir,'data/articles/sample-article.md'));
 execFileSync(process.execPath,[join(dir,'tools/generate-articles.mjs')],{stdio:'pipe'});
 await assert.rejects(readFile(join(dir,'articles/sample-article/index.html')),'deleted article page is removed');
}finally{await rm(dir,{recursive:true,force:true});}
console.log(`PASS: articles (${live.length} published): parsing, safe Markdown, generation, listing and removal`);
