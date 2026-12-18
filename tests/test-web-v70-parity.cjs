const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('calendar-stats.js','utf8');
const app=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
const css=fs.readFileSync('parity-v70.css','utf8');
function fn(text,name){const start=text.indexOf('function '+name+'(');assert.ok(start>=0);const lineStart=text.lastIndexOf('\n',start)+1;const indent=text.slice(lineStart,start);const end=text.indexOf('\n'+indent+'}',start);assert.ok(end>start);return text.slice(start,end+indent.length+2);}
const ctx={state:{favorites:new Set(['fav'])},RETENTION_DAYS:90};vm.createContext(ctx);
vm.runInContext(fn(source,'resultOutcome')+'\n'+fn(app,'retainedRows')+'\n'+fn(app,'formatDate'),ctx);
test('home/away outcomes and invalid scores',()=>{
 const r=(matchup,score,played=true)=>ctx.resultOutcome({matchup,score,played});
 assert.equal(r('Asisa Joventut – Burgos','92–80'),'win');
 assert.equal(r('Burgos – Asisa Joventut','86-78'),'loss');
 assert.equal(r('Burgos – Asisa Joventut','78–86'),'win');
 assert.equal(r('Asisa Joventut – Burgos','77–81'),'loss');
 for(const score of ['','Final','80–80','80–70 (OT)'])assert.equal(r('Joventut – Burgos',score),'');
 assert.equal(r('Burgos – Girona','80–70'),'');
 assert.equal(r('Joventut – Burgos','80–70',false),'');
});
test('retention keeps only old favorites',()=>{
 const old='2026-01-01T10:00:00Z',now=Date.parse('2026-12-08T10:00:00Z');
 assert.deepEqual(Array.from(ctx.retainedRows([{id:'fav',published_at:old},{id:'old',published_at:old},{id:'recent',published_at:'2026-12-07T10:00:00Z'}],now),x=>x.id),['fav','recent']);
});
test('Madrid winter and summer',()=>{
 assert.equal(ctx.formatDate('2026-12-08T10:00:00Z'),'2026-12-08 11:00');
 assert.equal(ctx.formatDate('2026-07-08T10:00:00Z'),'2026-07-08 12:00');
});
test('parity links and adaptive CSS',()=>{
 assert.match(source,/acb\.com\/es\/liga\/clasificacion/);
 assert.match(source,/championsleague\.basketball\/en\/standings/);
 assert.match(source,/PROPER PARTIT/);
 assert.match(css,/height:auto;max-height:210px/);
 assert.match(css,/-webkit-line-clamp:5/);
 assert.match(html,/href="\/privacitat\/"/);
 require('./check-web-revision.cjs')(html, 'parity-v70.css');
 require('./check-web-revision.cjs')(html, 'calendar-stats.js');
});
