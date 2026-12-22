// Drives the app in Chrome against a simulated parking service. No request reaches the real one.
//   npm install --no-save playwright-core && node tests/test_app.mjs
import {chromium} from 'playwright-core';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
const APP=path.join(import.meta.dirname,'../app'), TYPES={'.html':'text/html','.js':'text/javascript','.webmanifest':'application/manifest+json','.png':'image/png','.woff2':'font/woff2'};
const server=http.createServer((q,r)=>{const f=path.join(APP,q.url==='/'?'index.html':q.url.split('?')[0]);if(!fs.existsSync(f))return r.writeHead(404).end();r.writeHead(200,{'Content-Type':TYPES[path.extname(f)]||'text/plain'}).end(fs.readFileSync(f))});
await new Promise(r=>server.listen(0,'127.0.0.1',r)); const URL_=`http://127.0.0.1:${server.address().port}/`;
const EV='ejecahh1xn57b8mc84wxsbp20g', GUEST='mr984v9qes0dd8fpd8ht2bh5nr', LOC='wkt9btapwd3h1bf3v64wm0zpkw';
const iso=h=>new Date(Date.now()+h*36e5).toISOString();
const browser=await chromium.launch({channel:'chrome'}); let failed=0;

async function run(name,opt,fn){
  const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'}), page=await ctx.newPage(), errors=[], calls=[];
  page.on('pageerror',e=>errors.push(e.message));
  const db={permits:{},guest:{},cancel:204,...opt};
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
    if(u.pathname.endsWith('/temporary/usage')) return json({limits:{items:{l:{id:'l',time:'PT4H',display:'4 hours per day'}}},issuers:{items:{e:{id:'e',subject:EV}}},usage:{items:[{issuer:'e',limit:'l',used:{[iso(-1)]:{duration:'PT1H'}}}]}});
    if(u.pathname.endsWith('/tenants/acct/permits')) return json({message:'no'},403);
    if(m=/permits\/(\w+)\/expires$/.exec(u.pathname)){ if(db.cancel===204&&!db.stuck) db.permits[m[1]].valid.max.datetime=iso(-0.01); return json({message:'refused'},db.cancel===204?200:db.cancel); }
    if(u.pathname.endsWith('/permits/temporary')&&q.method()==='POST'){db.permits.newone=permit('newone',{});return json({permits:{item:'newone',items:{newone:db.permits.newone}}})}
    if(m=/v1\/permits\/(\w+)$/.exec(u.pathname)) return db.permits[m[1]]?json({permits:{items:{[m[1]]:db.permits[m[1]]}},fees:db.fees}):json({message:'none'},404);
    return json({},200);
  });
  const known=Object.values(db.permits).map(p=>({id:p.id,from:p.valid.min.datetime,to:p.valid.max.datetime,plate:p.vehicle,space:p.space,kind:p.issued.policy===EV?'EV':'Guest'}));
  await page.addInitScript(([k,g])=>{if(sessionStorage.seeded)return;sessionStorage.seeded=1;localStorage['parking.me']=JSON.stringify({tenant:'1',cars:[{plate:'MYEV1',about:''}],name:'n',email:'me@example.com',tel:'5',send:false,keep:true,pass:'p'});localStorage['parking.permits']=JSON.stringify(k);localStorage['parking.guests']=JSON.stringify(g)},[known,opt.guests||[]]);
  await page.goto(URL_); await page.getByText('3 hours',{exact:true}).waitFor();
  try{await fn({page,calls,db,cancels:()=>calls.filter(c=>c.method==='PUT'),registers:()=>calls.filter(c=>c.method==='POST'&&c.path.endsWith('/permits/temporary'))});assert.deepEqual(errors,[]);console.log('ok   '+name)}
  catch(e){failed++;console.log('FAIL '+name+'\n'+e.message+'\n'+errors.join('\n'))}
  if(process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,name.replace(/\W+/g,'-')+'.png'),animations:'disabled'});
  await ctx.close();
}
const permit=(id,o)=>({id,vehicle:'GUEST01',space:'12',issued:{policy:GUEST},cancelable:true,reclaimable:true,valid:{min:{datetime:iso(-1)},max:{datetime:iso(8)}},...o});
const tab=(p,n)=>p.locator('nav button[data-tab='+n+']').click();
async function book(page,plate){
  await page.locator('#t-guest').click(); await page.locator('#spaces button',{hasText:/^12$/}).click();
  await page.locator('#go').click(); await page.locator('#go').click(); await page.locator('#guest-plate').fill(plate);
}
const has=(page,t)=>page.getByText(t).first().waitFor({timeout:5000});

await Promise.all([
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
  await page.getByRole('button',{name:'Cancel or change'}).click(); await page.getByRole('button',{name:'Cancel permit'}).click(); await has(page,'Cancelled GUEST01.'); await has(page,'Nothing parked right now');
  const [c]=cancels(); assert.equal(cancels().length,1); assert.equal(c.path,'/v1/permits/p1/expires'); assert.deepEqual({to:c.query.to,permit:c.query.permit,_method:c.query._method},{to:'me@example.com',permit:'p1',_method:'PUT'});
}),
run('rebooks with the same details',{permits:{p1:permit('p1',{valid:{min:{datetime:new Date(Math.ceil((Date.now()+20*36e5)/9e5)*9e5).toISOString()},max:{datetime:new Date(Math.ceil((Date.now()+20*36e5)/9e5)*9e5+9*36e5).toISOString()}}})},guest:{GUEST01:20}},async({page,cancels,registers})=>{
  await tab(page,'permits'); await page.locator('#live').getByText(/Starts in/).waitFor(); await page.getByRole('button',{name:'Cancel or change'}).click(); await page.getByRole('button',{name:'Keep it'}).waitFor();
  if(process.env.SHOTS) await page.screenshot({path:path.join(process.env.SHOTS,'panel.png'),animations:'disabled'}); await page.getByRole('button',{name:'Cancel and rebook'}).click();
  await page.locator('body.open').waitFor(); assert.equal(await page.locator('#guest-plate').inputValue(),'GUEST01'); assert.equal(await page.locator('#spaces [aria-pressed=true]').textContent(),'12');
  assert.equal(await page.locator('#hours').textContent(),'9 h'); assert.equal(await page.locator('#s-later').getAttribute('aria-pressed'),'true'); assert.equal(cancels().length,1); assert.equal(registers().length,0);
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
