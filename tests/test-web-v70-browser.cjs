const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const now=new Date().toISOString();
const base={source:'L’Esportiu de Catalunya',source_id:'lesportiu',section:'Partits',tag:'Crònica',type:'noticia',importance:'Normal',published_at:now,detected_at:now,published:true};
const news=[
 {...base,id:'short',title:'La Penya torna a la feina',context:'Una línia de resum.',url:'https://example.test/short'},
 {...base,id:'three',title:'La Penya prepara el proper partit',context:'Una frase de prova. '.repeat(5),url:'https://example.test/three'},
 {...base,id:'long',title:'Una notícia amb un titular molt llarg per comprovar el límit de dues línies a la pantalla de Sempre Penya',context:'Text de prova per al resum llarg. '.repeat(40),url:'https://example.test/long'},
 {...base,id:'none',title:'Sense resum',context:'',url:'https://example.test/none'},
 {...base,id:'multi',title:'Entrevista de la setmana',section:'Media',context:'Amb vídeo i àudio.',url:'https://example.test/video',media_links:[{kind:'video',url:'https://example.test/video'},{kind:'audio',url:'https://example.test/audio'},{kind:'x',url:'https://x.com/penya/status/123'},{kind:'instagram',url:'https://instagram.com/p/example/'}]}
];
const today=new Date().toISOString().slice(0,10),past=new Date(Date.now()-86400000).toISOString().slice(0,10);
const players=Array.from({length:24},(_,i)=>({game_key:'a',game_date:past,competition:'ACB',player_key:'p'+i,player_name:'Jugador '+String(i+1).padStart(2,'0'),minutes_seconds:600,points:24-i,valuation:24-i}));
const matches=[
 {game_key:'a',game_date:past,date_text:past,matchup:'Joventut – Burgos',competition:'Liga Endesa',score:'92–80',played:true,stats_url:'https://example.test/box',sort_order:1,visible:true},
 {game_key:'b',game_date:today,date_text:today,matchup:'Burgos – Joventut',competition:'Liga Endesa',score:'86–78',played:true,sort_order:2,visible:true},
 {game_key:'c',game_date:today,date_text:today,matchup:'Joventut – València',competition:'Liga Endesa',score:'',played:false,sort_order:3,visible:true}
];
(async()=>{
 const browser=await chromium.launch({headless:true});
 try {
 for(const width of [320,390,1280]){
  const page=await browser.newPage({viewport:{width,height:844},deviceScaleFactor:1});
  await page.route('https://busuaaaamcojjtavhrne.supabase.co/**',route=>{
    const url=new URL(route.request().url());
    const headers={'access-control-allow-origin':'*','access-control-allow-headers':'*','access-control-allow-methods':'GET,OPTIONS,POST,PATCH'};
    if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers});
    let body=[];
    if(url.pathname.endsWith('/news'))body=news;
    if(url.pathname.endsWith('/calendar_results'))body=matches;
    if(url.pathname.endsWith('/season_player_game_stats'))body=players;
    return route.fulfill({status:200,contentType:'application/json',headers,body:JSON.stringify(body)});
  });
  await page.goto('http://127.0.0.1:8765/');
  await page.locator('.news-card').first().waitFor();
  for (const selector of ['.toolbar-download-button', '#download-side']) {
    assert.equal(await page.locator(selector).getAttribute('href'), 'https://play.google.com/store/apps/details?id=cat.penyafeed.app');
  }
  await page.waitForFunction(()=>document.querySelectorAll('.news-card').length===5);
  const sizes=await page.locator('.news-card').evaluateAll(cards=>Object.fromEntries(cards.map(c=>[c.querySelector('.news-title').textContent,{
    h:c.getBoundingClientRect().height,
    bottom:c.getBoundingClientRect().bottom,
    action:c.querySelector('.news-media-actions')?.getBoundingClientRect().bottom
  }])));
  const short=sizes['La Penya torna a la feina'],long=sizes[news[2].title];
  assert.ok(short.h<long.h,`width ${width}: short ${short.h} not shorter than long ${long.h}`);
  for(const [title,size] of Object.entries(sizes)){
    assert.ok(size.h<=211,`${title} too tall ${size.h}`);
    assert.ok(!size.action||size.action<=size.bottom+1,`${title} action clipped at width ${width}: ${JSON.stringify(size)}`);
  }
  assert.equal(await page.locator('.news-card').filter({hasText:'Entrevista de la setmana'}).locator('.read-button').count(),4);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'Horizontal page overflow');
  // Measure the exact v70 header geometry by temporarily restoring the
  // previous two-button layout and original responsive gap.
  const headerMetrics=await page.evaluate(()=>{
    const header=document.querySelector('.header-inner');
    const actions=header.querySelector('.header-actions');
    const button=document.querySelector('#standings-open');
    const refresh=document.querySelector('#refresh');
    const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom};};
    const measure=()=>({header:rect(header),actions:rect(actions),refresh:rect(refresh),brand:rect(header.querySelector('.brand-copy')),standings:rect(button)});
    const current=measure();
    button.style.display='none';
    // Isolate the standings button. Changing the column width as well
    // would force the old narrow-screen refresh label onto two lines.
    const previous=measure();
    button.style.removeProperty('display');
    return {previous,current};
  });
  console.log('HEADER_GEOMETRY '+width+' '+JSON.stringify(headerMetrics));
  assert.ok(headerMetrics.current.header.h<=headerMetrics.previous.header.h+1,'Header became taller');
  assert.ok(Math.abs(headerMetrics.current.refresh.w-headerMetrics.previous.refresh.w)<1,'Refresh width changed');
  assert.ok(Math.abs(headerMetrics.current.refresh.h-headerMetrics.previous.refresh.h)<1,'Refresh height changed');
  assert.ok(headerMetrics.current.standings.right<=headerMetrics.current.header.right+1,'Standings outside header');
  assert.ok(headerMetrics.current.refresh.right<=headerMetrics.current.actions.x+1,'Refresh overlaps actions');
  const refreshBefore=await page.locator('#refresh').boundingBox();
  assert.ok(refreshBefore.width >= (width <= 620 ? 96 : 106), 'Refresh width reduced');
  assert.ok(refreshBefore.height >= 29, 'Refresh height reduced');
  const titleBox = await page.locator('.brand-copy h1').boundingBox();
  assert.ok(titleBox.x + titleBox.width <= headerMetrics.current.actions.x + 1, 'Title overlaps actions');
  await page.locator('#standings-open').click();
  assert.ok(await page.locator('#standings-dialog').isVisible());
  assert.equal(await page.locator('#standings-dialog a').count(),2);
  assert.equal(await page.locator('#standings-dialog a').first().getAttribute('href'),'https://acb.com/es/liga/clasificacion');
  assert.equal(await page.locator('#standings-dialog a').last().getAttribute('href'),'https://www.championsleague.basketball/en/standings');
  await page.keyboard.press('Escape');
  assert.ok(!(await page.locator('#standings-dialog').isVisible()));
  assert.deepEqual(await page.locator('#refresh').boundingBox(),refreshBefore);
  await page.screenshot({path:`/tmp/penya-v70-feed-${width}.png`,fullPage:true});
  // A new category replaces the previous one; clicking it again clears it.
  await page.locator('[data-section="Partits"]').click();
  assert.equal(await page.locator('.news-card').count(),4);
  await page.locator('[data-section="Media"]').click();
  assert.equal(await page.locator('.news-card').count(),1);
  assert.equal(await page.locator('[data-section].selected').count(),1);
  await page.locator('#statistics-filter').click();
  assert.equal(await page.locator('.news-card').count(),0);
  assert.equal(await page.locator('[data-section].selected').count(),0);
  await page.locator('#favorites-filter').click();
  assert.equal(await page.locator('#statistics-filter.selected').count(),0);
  assert.equal(await page.locator('#favorites-filter.selected').count(),1);
  await page.locator('[data-section="Partits"]').click();
  assert.equal(await page.locator('#favorites-filter.selected').count(),0);
  assert.equal(await page.locator('.news-card').count(),4);
  // Programmatic click exercises the handler while the reading position is low,
  // instead of Playwright automatically scrolling the button into view.
  await page.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}));
  await page.evaluate(()=>document.querySelector('[data-section="Partits"]').click());
  assert.equal(await page.locator('.news-card').count(),5);
  assert.equal(await page.evaluate(()=>window.scrollY),0);
  await page.locator('#calendar-open').click();
  await page.locator('.calendar-score.win').waitFor();
  assert.equal(await page.locator('.calendar-score.loss').count(),1);
  assert.equal(await page.locator('.calendar-game').count(),3);
  assert.equal(await page.locator('.standings-actions a').count(),2);
  assert.ok(await page.getByText('PROPER PARTIT',{exact:true}).isVisible());
  await page.screenshot({path:`/tmp/penya-v70-calendar-${width}.png`});
  await page.locator('#calendar-close').click();
  await page.locator('#stats-open').click();
  await page.locator('#stats-title').waitFor();
  await page.waitForFunction(()=>document.querySelectorAll('#stats-body tr').length===24);
  const bottom=await page.locator('.stats-modal-card').evaluate(el=>{
    el.scrollTop=el.scrollHeight;
    const last=el.querySelector('#stats-body tr:last-child');
    return {padding:parseFloat(getComputedStyle(el).paddingBottom),
      gap:el.getBoundingClientRect().bottom-last.getBoundingClientRect().bottom};
  });
  assert.ok(bottom.padding>=44,'Missing final stats padding');
  assert.ok(bottom.gap>=43,'Last player cannot scroll fully into view');
  await page.screenshot({path:`/tmp/penya-v70-stats-${width}.png`});
  await page.locator('#stats-close').click();
  await page.close();
  console.log('Responsive layout OK at '+width+'px');
 }
 } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
