import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const guides=JSON.parse(readFileSync('data/strategy-guides.json','utf8'));
for(const slug of ['atlas-progression','atlas-passive-trees']){
 const guide=guides.find(g=>g.slug===slug);
 const section=guide.sections.find(s=>s.id==='all-atlas-points');
 assert(section);
 const copy=JSON.stringify(section);
 // 1.0.0: Fortress完了によるポイント付与は廃止。ポイントはアイコン付きMapの完了とクエスト目標から得る。
 for(const term of ['3回','非クエスト版','クエスト版','専用ポイント','灰のアービター','アイコン付き'])assert(copy.includes(term),term);
 for(const [,n] of copy.matchAll(/\[source:(\d+)\]/g))assert.equal(guide.sources[+n-1].url,'https://pathofexile2.com/community/post/683');
 const html=readFileSync(`guides/${slug}/index.html`,'utf8');
 assert(html.includes('id="all-atlas-points"'));
 assert(html.includes('3回という累計回数が条件ではありません'));
}
console.log('Atlas completion conditions: passed');
