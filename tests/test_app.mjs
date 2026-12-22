// Drives the app in Chrome against a simulated parking service. No request reaches the real one.
//   npm install --no-save playwright-core && node tests/test_app.mjs
import {chromium} from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
const APP=path.join(import.meta.dirname,'../app'), TYPES={'.html':'text/html','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer((q,r)=>{const f=path.join(APP,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f))return r.writeHead(404).end();r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'text/plain'}).end(fs.readFileSync(f))});
await new Promise(r=>server.listen(0,'127.0.0.1',r)); const URL_=`http://127.0.0.1:${server.address().port}/`;
const EV='ejecahh1xn57b8mc84wxsbp20g', GUEST='mr984v9qes0dd8fpd8ht2bh5nr', LOC='wkt9btapwd3h1bf3v64wm0zpkw';
// Tuesday 11:00 PM in the building, unless a test sets another time.
const NIGHT=Date.parse('2026-12-23T07:00:00Z'), at=(h,now=NIGHT)=>new Date(now+h*36e5).toISOString();
const shot=async(page,n)=>{if(process.env.SHOTS){await page.waitForTimeout(700);await page.screenshot({path:path.join(process.env.SHOTS,n+'.png')})}};
const browser=await chromium.launch({channel:'chrome'}); let failed=0;

async function run(name,opt,fn){
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}), page=await ctx.newPage(), errors=[], calls=[];
  page.on('pageerror',e=>errors.push(e.message));
  const now=opt.now??NIGHT, iso=h=>at(h,now); await page.clock.install({time:now});
  const db={permits:{},evUsed:1,guest:{},cancel:204,...opt};
  await ctx.route('**/*',async route=>{
    const q=route.request(), u=new URL(q.url()), json=(d,status=200)=>route.fulfill({status,contentType:'application/json',headers:{'access-control-allow-origin':'*','access-control-allow-methods':'PUT'},body:status===204?'':JSON.stringify(d)});
    if(u.origin+'/'===URL_) return route.continue();
    if(u.origin!=='https://api.propertyboss.io') return route.abort();
    calls.push({method:q.method(),path:u.pathname,query:Object.fromEntries(u.searchParams),body:q.postData()});
    let m;
    if(q.method()==='OPTIONS') return json({},204);
    if(u.pathname.endsWith('/auth/tokens')) return json({type:'bearer',token:'t',accounts:{item:'acct',items:{acct:{id:'acct',scope:LOC}}}});
    if(m=/vehicles\/(\w+)\/permits\/temporary\/usage$/.exec(u.pathname)){
      if(db.slow) await new Promise(r=>setTimeout(r,db.slow));
      const g=db.guest[m[1]]; if(g===undefined) return json({message:'not found'},404); if(typeof g==='object') return json(g.data,g.status);
      return json({limits:{items:{night:{id:'night',time:'PT11H',display:'11 hours per day'},month:{id:'month',time:'PT120H',display:'120 hours per month'}}},issuers:{items:{i1:{id:'i1',subject:GUEST}}},
        usage:{items:[{issuer:'i1',limit:'night',used:{}},{issuer:'i1',limit:'month',used:{[iso(-400)]:{duration:'PT0H'},[iso(-9)]:{duration:'PT'+g+'H'}},available:{[iso(-9)]:{duration:'PT'+(120-g)+'H'}}}]}});
    }
    if(u.pathname.endsWith('/temporary/usage')) return json({limits:{items:{l:{id:'l',time:'PT4H',display:'4 hours per day'}}},issuers:{items:{e:{id:'e',subject:EV}}},usage:{items:[{issuer:'e',limit:'l',used:{[iso(-1)]:{duration:'PT'+db.evUsed+'H'}}}]}});
    if(u.pathname.endsWith('/tenants/acct/permits')) return json({message:'no'},403);
    if(m=/permits\/(\w+)\/expires$/.exec(u.pathname)){ if(db.cancel===204&&!db.stuck) db.permits[m[1]].valid.max.datetime=iso(-0.01); return json({message:'refused'},db.cancel===204?200:db.cancel); }
    if(u.pathname.endsWith('/permits/temporary')&&q.method()==='POST'){if(db.refuse) return json({message:'Invalid duration.'},400);db.permits.newone=permit('newone',{valid:{min:{datetime:iso(-0.001)},max:{datetime:iso(8)}}});return json({permits:{item:'newone',items:{newone:db.permits.newone}}})}
    if(m=/v1\/permits\/(\w+)$/.exec(u.pathname)) return db.permits[m[1]]?json({permits:{items:{[m[1]]:db.permits[m[1]]}},fees:db.fees}):json({message:'none'},404);
    return json({},200);
  });
  const known=Object.values(db.permits).map(p=>({id:p.id,from:p.valid.min.datetime,to:p.valid.max.datetime,plate:p.vehicle,space:p.space,kind:p.issued.policy===EV?'EV':'Guest'}));
  await page.addInitScript(([k,g,c])=>{if(sessionStorage.seeded)return;sessionStorage.seeded=1;localStorage['parking.me']=JSON.stringify({tenant:'1',cars:[{plate:'MYEV1',about:''},{plate:'MYCAR2',about:''}],name:'n',email:'me@example.com',tel:'5',send:false,keep:true,pass:'p'});localStorage['parking.permits']=JSON.stringify(k);localStorage['parking.guests']=JSON.stringify(g);if(c)localStorage['parking.me']=localStorage['parking.me'].replace(/"cars":\[.*?\]/,'"cars":[]')},[known,opt.guests||[],opt.noCars]);
  await page.goto(URL_); await page.getByText(opt.first||'3 hours',{exact:true}).waitFor();
  try{await fn({page,calls,db,cancels:()=>calls.filter(c=>c.method==='PUT'),registers:()=>calls.filter(c=>c.method==='POST'&&c.path.endsWith('/permits/temporary'))});assert.deepEqual(errors,[]);console.log('ok   '+name)}
  catch(e){failed++;console.log('FAIL '+name+'\n'+e.message+'\n'+errors.join('\n'))}
  if(process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,name.replace(/\W+/g,'-')+'.png'),animations:'disabled'});
  await ctx.close();
}
const permit=(id,o)=>({id,vehicle:'GUEST01',space:'12',issued:{policy:GUEST},cancelable:true,reclaimable:true,valid:{min:{datetime:at(-1)},max:{datetime:at(8)}},...o});
const tab=(p,n)=>p.locator('nav button[data-tab='+n+']').click();
async function book(page,plate){
  await page.locator('#t-guest').click(); await page.locator('#spaces button',{hasText:/^12$/}).click();
  await page.locator('#go').click(); await page.locator('#go').click(); await page.locator('#guest-plate').fill(plate);
}
const text=(p,q)=>p.locator(q).textContent();
async function openWhen(page,k,bay){await page.locator('#t-'+k).click();await page.locator('#spaces button',{hasText:new RegExp('^'+bay+'$')}).click();await page.locator('#go').click();await page.locator('#q1').waitFor();await page.waitForTimeout(700)}
/* Drags from the middle of a grip through clock-face hours, e.g. [8,9,10,11]. */
async function drag(page,grip,hours){
  await page.waitForTimeout(400);
  const b=await page.locator('#clock').boundingBox(), g=await page.locator(grip+' circle').boundingBox(), k=b.width/320, pt=h=>[b.x+b.width/2+118*k*Math.sin(h/6*Math.PI),b.y+b.height/2-118*k*Math.cos(h/6*Math.PI)];
  await page.mouse.move(g.x+g.width/2,g.y+g.height/2); await page.mouse.down(); for(const h of hours) await page.mouse.move(...pt(h),{steps:6}); await page.mouse.up();
}
const body=c=>Object.fromEntries([...c.body.matchAll(/name="([^"]+)"\r\n\r\n(.*?)\r\n/g)].map(m=>[m[1],m[2]]));
const has=(page,t)=>page.getByText(t).first().waitFor({timeout:5000});

await Promise.all([
run('guest stay stops at 9 AM',{},async({page,registers})=>{
  await openWhen(page,'guest',12); assert.equal(await text(page,'#starts'),'Now'); assert.equal(await text(page,'#hours'),'8'); await shot(page,'guest-now');
  await drag(page,'.g-end',[8,9,10,11,12]); assert.equal(await text(page,'#hours'),'9.5'); assert.match(await text(page,'#ends'),/Wed 8:30.AM|Wed 9:00.AM/); assert.equal(await page.locator('#more').isDisabled(),true); await has(page,'Guest parking ends at 9 AM.');
  await page.locator('#less').click(); assert.equal(await text(page,'#hours'),'9');
  await drag(page,'.g-end',[6,4,2,1,12,11,10]); assert.equal(await text(page,'#hours'),'1'); assert.equal(await page.locator('#less').isDisabled(),true);
  await page.waitForTimeout(400); const b=await page.locator('#clock').boundingBox(), k=b.width/320; await page.mouse.click(b.x+160*k,b.y+(160+118)*k); assert.equal(await text(page,'#hours'),'7');
  await page.waitForTimeout(400); await page.mouse.click(b.x+(160+118*Math.sin(9.6/6*Math.PI))*k,b.y+(160-118*Math.cos(9.6/6*Math.PI))*k); assert.equal(await text(page,'#hours'),'7');
}),
run('guest night picks a start and sends half hours',{},async({page,registers})=>{
  await openWhen(page,'guest',12); await page.locator('#days button',{hasText:'Wed'}).click(); assert.match(await text(page,'#starts'),/Wed 11:00.PM/);
  await page.locator('#s-less').click(); await page.locator('#s-less').click(); assert.match(await text(page,'#starts'),/Wed 10:00.PM/); assert.equal(await page.locator('#s-less').isDisabled(),true);
  await drag(page,'.g-end',[7,8,9,10]); assert.equal(await text(page,'#hours'),'11'); assert.match(await text(page,'#ends'),/Thu 9:00.AM/); await page.waitForTimeout(400); await shot(page,'guest-later');
  await drag(page,'.g-start',[11,12,1.5]); assert.match(await text(page,'#starts'),/Thu 1:30.AM/); assert.equal(await text(page,'#hours'),'7.5'); assert.match(await text(page,'#ends'),/Thu 9:00.AM/);
  await page.locator('#go').click(); await page.locator('#guest-plate').fill('AAA1111'); await page.locator('#go').click(); await has(page,"You're parked");
  const b=body(registers()[0]); assert.deepEqual([b.startDate,b['valid.min.time'],b.duration],['2026-12-24','01:30','PT7H30M']);
}),
run('guest in the daytime starts at 10 PM',{now:Date.parse('2026-12-22T22:10:00Z')},async({page})=>{
  await openWhen(page,'guest',12); assert.equal(await page.locator('#days button').first().isDisabled(),true); assert.match(await text(page,'#starts'),/10:00.PM/); await has(page,'Guest parking is closed until 10 PM.'); await shot(page,'guest-day');
  for(const b of await page.locator('#days button').all()) if(await b.isEnabled()){await b.click();await drag(page,'.g-end',[8,9,10,11]);assert.match(await text(page,'#ends'),/9:00.AM/)}
}),
run('guest after midnight stays in the same night',{now:Date.parse('2026-12-23T10:10:00Z')},async({page})=>{
  await openWhen(page,'guest',12); assert.match(await text(page,'#ends'),/8:40.AM/); assert.equal(await text(page,'#hours'),'6.5');
  await page.locator('#days button').nth(1).click(); assert.match(await text(page,'#days'),/Tonight22/); assert.match(await text(page,'#starts'),/2:30.AM/);
}),
run('guest starting at 1 AM stops at 9 AM',{now:Date.parse('2026-12-23T09:00:00Z')},async({page})=>{
  await openWhen(page,'guest',12); await drag(page,'.g-end',[9,10,11,12,2]); assert.match(await text(page,'#ends'),/^(8:30|9:00).AM$/); assert.equal(await page.locator('#more').isDisabled(),true);
  await page.locator('#days button',{hasText:'Wed'}).click(); for(let i=0;i<48&&!/1:00.AM/.test(await text(page,'#starts'));i++) await page.locator(/PM/.test(await text(page,'#starts'))?'#s-more':'#s-less').click();
  assert.match(await text(page,'#starts'),/Thu 1:00.AM/); await drag(page,'.g-end',[9,10,11,12,2]); assert.equal(await text(page,'#hours'),'8'); assert.match(await text(page,'#ends'),/Thu 9:00.AM/); assert.equal(await page.locator('#more').isDisabled(),true);
}),
run('moving the start leaves the end alone',{},async({page})=>{
  const watch=()=>page.evaluate(()=>{window.seen=new Set();const g=document.querySelector('.g-end'),n=()=>seen.add(g.getAttribute('transform').replace(/-?[\d.]+/g,x=>Math.round(x)));n();window.eye?.disconnect();window.eye=new MutationObserver(n);eye.observe(g,{attributes:true})}), spots=()=>page.evaluate(()=>[...seen]);
  await openWhen(page,'guest',12); await page.locator('#days button',{hasText:'Wed'}).click(); await drag(page,'.g-end',[7,8,9,10]); await page.waitForTimeout(400); assert.match(await text(page,'#ends'),/Thu 9:00.AM/);
  await watch(); await drag(page,'.g-start',[11,12,1,2,3,2,1,12,11,10]); await page.waitForTimeout(400); assert.equal((await spots()).length,1); assert.match(await text(page,'#starts'),/Wed 10:00.PM/); assert.equal(await text(page,'#hours'),'11');
  for(const n of ['more','more','less']){await page.locator('#s-'+n).click();await page.waitForTimeout(350)} assert.equal((await spots()).length,1); assert.match(await text(page,'#ends'),/Thu 9:00.AM/); assert.equal(await text(page,'#hours'),'10.5');
  await drag(page,'.g-end',[8,6,5]); await page.waitForTimeout(400); await watch(); await drag(page,'.g-start',[12,1,3,1,12]); await page.waitForTimeout(400); assert.equal((await spots()).length,1); assert.match(await text(page,'#ends'),/Thu 5:00.AM/); assert.equal(await text(page,'#hours'),'5');
  await drag(page,'.g-start',[2,4,6]); assert.match(await text(page,'#starts'),/Thu 6:00.AM/); assert.match(await text(page,'#ends'),/Thu 7:00.AM/);
}),
run('EV start keeps the end within 4 hours',{},async({page})=>{
  await openWhen(page,'ev',13); await page.locator('#days button',{hasText:'Thu'}).click(); assert.match(await text(page,'#ends'),/Fri 1:00.AM/);
  await page.locator('#s-less').click(); assert.match(await text(page,'#ends'),/Fri 1:00.AM/); assert.equal(await text(page,'#hours'),'2.5');
  await drag(page,'.g-start',[9,7]); assert.match(await text(page,'#starts'),/Thu 7:00.PM/); assert.equal(await text(page,'#hours'),'4'); assert.match(await text(page,'#ends'),/Thu 11:00.PM/);
}),
run('guest booking offers every saved car',{guests:['GST1']},async({page,registers})=>{
  await openWhen(page,'guest',12); await page.locator('#go').click(); const chip=n=>page.locator('#cars button',{hasText:n}), on=()=>page.locator('#cars [aria-pressed=true]').allTextContents();
  assert.deepEqual(await page.locator('#cars button').allTextContents(),['GST1','MYEV1','MYCAR2']);
  await chip('MYEV1').click(); assert.deepEqual(await on(),['MYEV1']); await chip('MYCAR2').click(); assert.deepEqual(await on(),['MYCAR2']); assert.equal(await page.locator('#guest-own').isVisible(),true); await shot(page,'guest-cars');
  await page.locator('#guest-plate').click(); await page.keyboard.press('End'); await page.keyboard.type('X'); assert.deepEqual(await on(),[]); await chip('GST1').click(); assert.deepEqual(await on(),['GST1']); assert.equal(await page.locator('#guest-own').isVisible(),false);
  await chip('MYCAR2').click(); await page.locator('#go').click(); await has(page,"You're parked"); assert.equal(body(registers()[0]).vehicle,'MYCAR2');
}),
run('EV booking switches between two cars',{},async({page,registers})=>{
  await openWhen(page,'ev',13); await page.locator('#go').click(); assert.deepEqual(await page.locator('#cars button').allTextContents(),['MYEV1','MYCAR2']); await page.locator('#cars button').nth(1).click(); await page.locator('#go').click(); await has(page,"You're parked"); assert.equal(body(registers()[0]).vehicle,'MYCAR2');
}),
run('empty permits list leads to adding one',{permits:{},},async({page,db})=>{
  await tab(page,'permits'); await shot(page,'empty'); db.permits.abcdefghij1=permit('abcdefghij1',{}); await page.getByRole('button',{name:'Add an existing permit'}).click(); await page.keyboard.type('https://x.example/p/abcdefghij1'); await page.keyboard.press('Enter'); await page.locator('#live').getByText('GUEST01').waitFor();
}),
run('EV stops at the time left',{now:Date.parse('2026-12-22T22:10:00Z'),evUsed:2.5,first:'1 h 30 min'},async({page,registers})=>{
  await openWhen(page,'ev',13); assert.equal(await text(page,'#hours'),'1.5'); await drag(page,'.g-end',[4,6,8]); assert.equal(await text(page,'#hours'),'1.5'); await has(page,'That is all of the 1 h 30 min left today.'); await shot(page,'ev-now');
  await page.locator('#days button',{hasText:'Thu'}).click(); await drag(page,'.g-end',[4,6,8,9]); assert.equal(await text(page,'#hours'),'4');
}),
run('EV with nothing left offers tomorrow',{now:Date.parse('2026-12-22T22:10:00Z'),evUsed:4,first:'0 min'},async({page})=>{
  await openWhen(page,'ev',13); assert.equal(await page.locator('#days button').first().isDisabled(),true); assert.match(await text(page,'#starts'),/Wed 12:00.AM/); await has(page,"Today's EV time is used up");
}),
run('clock works from the keyboard',{},async({page})=>{
  await openWhen(page,'guest',12); await page.locator('.g-end').focus(); await page.keyboard.press('ArrowLeft'); assert.equal(await text(page,'#hours'),'7.5'); await page.keyboard.press('End'); assert.equal(await text(page,'#hours'),'9.5');
}),
run('explains a refused half hour',{refuse:true},async({page,registers})=>{
  await openWhen(page,'guest',12); await page.locator('#less').click(); await page.locator('#go').click(); await page.locator('#guest-plate').fill('AAA1111'); await page.locator('#go').click(); await has(page,'The building may only take whole hours. Try 7 hours.');
}),
run('garage shows your cars',{permits:{p1:permit('p1',{}),p2:permit('p2',{vehicle:'MYEV1',space:'13',issued:{policy:EV},valid:{min:{datetime:at(5)},max:{datetime:at(8)}}})}},async({page})=>{
  await page.locator('#scene .bay.in').waitFor(); assert.equal(await text(page,'#scene .bay.in .num'),'12'); assert.equal(await text(page,'#scene .bay.soon .num'),'13'); await page.waitForTimeout(1800); await shot(page,'garage-permits');
}),
run('garage with a saved car and no permit',{},async({page})=>{await page.locator('#scene .bay.wait').waitFor(); await page.waitForTimeout(1500); await shot(page,'garage-saved')}),
run('garage with nothing',{noCars:true},async({page})=>{await page.getByLabel('An empty garage').waitFor(); assert.equal(await page.locator('#scene .bay:is(.in,.soon,.wait)').count(),0)}),
run('guest time list',{guests:['AAA1111','BBB2222','CCC3333'],guest:{AAA1111:34,CCC3333:{status:200,data:{usage:{items:[{issuer:'x',limit:'y'}]}}}}},async({page})=>{
  await tab(page,'permits'); await has(page,'86 hours of 120 hours left'); await has(page,'No guest parking on record'); await has(page,"Couldn't check. The reply didn't include a guest limit.");
  assert.equal(await page.locator('#report').isVisible(),true); assert.doesNotMatch(await page.locator('#report-text').inputValue(),/CCC3333/);
  await page.locator('#guest-check').fill('aaa-1111'); await page.locator('#guest-form button').click(); assert.equal(await page.locator('.gcar').count(),3);
  await page.getByLabel('Remove BBB2222 from this list').click(); assert.equal(await page.locator('.gcar').count(),2);
  await page.reload(); await tab(page,'permits'); await has(page,'86 hours of 120 hours left'); assert.equal(await page.locator('.gcar').count(),2);
}),
run('warns before a booking that is too long',{guest:{AAA1111:118},slow:400},async({page,registers})=>{
  await book(page,'AAA1111'); await page.locator('#go').click(); await has(page,"That's less than this booking"); if(process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,'warn.png'),animations:'disabled'}); assert.equal(registers().length,0); assert.equal(await page.locator('#steps').evaluate(e=>e.scrollLeft),0);
  await page.getByRole('button',{name:/^Register anyway for/}).click(); await has(page,"You're parked"); assert.equal(registers().length,1);
}),
run('books when there is time or the check fails',{guest:{AAA1111:10,BBB2222:{status:500,data:{message:'down'}}}},async({page,registers})=>{
  for(const [i,p] of ['AAA1111','BBB2222'].entries()){await book(page,p);await page.locator('#go').click();await has(page,"You're parked");assert.equal(registers().length,i+1);await page.locator('#done button').click()}
}),
run('cancels a permit',{permits:{p1:permit('p1',{})}},async({page,cancels})=>{
  await tab(page,'permits'); await page.getByRole('button',{name:'Cancel or change'}).click(); await page.getByRole('button',{name:'Keep it'}).click(); assert.equal(cancels().length,0);
  await page.getByRole('button',{name:'Cancel or change'}).click(); await page.getByRole('button',{name:'Cancel permit'}).click(); await has(page,'Cancelled GUEST01.'); await has(page,'No permits saved here');
  const [c]=cancels(); assert.equal(cancels().length,1); assert.equal(c.path,'/v1/permits/p1/expires'); assert.deepEqual({to:c.query.to,permit:c.query.permit,_method:c.query._method},{to:'me@example.com',permit:'p1',_method:'PUT'});
}),
run('rebooks with the same details',{permits:{p1:permit('p1',{valid:{min:{datetime:at(24)},max:{datetime:at(32.5)}}})},guest:{GUEST01:20}},async({page,cancels,registers})=>{
  await tab(page,'permits'); await page.locator('#live').getByText(/Starts in/).waitFor(); await page.getByRole('button',{name:'Cancel or change'}).click();
  await page.getByRole('button',{name:'Cancel and rebook'}).click(); await page.locator('body.open').waitFor();
  assert.equal(await page.locator('#guest-plate').inputValue(),'GUEST01'); assert.equal(await page.locator('#spaces [aria-pressed=true]').textContent(),'12');
  assert.equal(await text(page,'#hours'),'8.5'); assert.match(await text(page,'#starts'),/Wed 11:00.PM/); assert.equal(cancels().length,1); assert.equal(registers().length,0);
}),
run('does not offer cancel when the service forbids it',{permits:{p1:permit('p1',{reclaimable:false})}},async({page,cancels})=>{
  await tab(page,'permits'); await page.getByRole('button',{name:'Cancel or change'}).click(); await has(page,"doesn't allow this permit to be cancelled"); assert.equal(cancels().length,0);
}),
run('keeps the permit when cancelling is refused',{permits:{p1:permit('p1',{})},cancel:403},async({page})=>{
  await tab(page,'permits'); await page.getByRole('button',{name:'Cancel or change'}).click(); await page.getByRole('button',{name:'Cancel permit'}).click(); await has(page,'has to match the one on the permit'); await page.getByRole('button',{name:'Cancel or change'}).waitFor();
}),
run('does not claim success if the permit is still active',{permits:{p1:permit('p1',{})},stuck:true},async({page})=>{
  await tab(page,'permits'); await page.getByRole('button',{name:'Cancel or change'}).click(); await page.getByRole('button',{name:'Cancel permit'}).click(); await has(page,'still shows this permit as active'); assert.equal(await page.locator('#live .live').count(),1);
})]);
await browser.close(); server.close(); process.exit(failed?1:0);
