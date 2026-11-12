import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';import {readWorkbook,validateCatalog} from './src/catalog.js';import {handle,quote} from './src/worker.js';
const c=readWorkbook(new Uint8Array(fs.readFileSync('dist/client/assets/Vista_Catalogo_Web.xlsx')));assert.equal(c.products.length,7);assert.equal(c.products[0].price,18500000);const db=new DatabaseSync(':memory:');for(const p of fs.readdirSync('drizzle').filter(p=>p.endsWith('.sql')))db.exec(fs.readFileSync('drizzle/'+p,'utf8'));db.prepare('INSERT INTO catalog VALUES (1,?,?)').run(JSON.stringify(c),new Date().toISOString());const env={DB:{prepare(sql){return {bind(...v){return {async first(){return db.prepare(sql).get(...v)},async run(){return db.prepare(sql).run(...v)},async all(){return {results:db.prepare(sql).all(...v)}}}},async first(){return db.prepare(sql).get()}}}},ASSETS:{fetch:async()=>new Response('asset')}};const origin='http://127.0.0.1:4173';const req=(path,body)=>new Request(origin+path,{method:'POST',headers:{origin,'content-type':'application/json',cookie:'vista_session=12345678-1234-1234-1234-123456789abc'},body:JSON.stringify(body)});
const q=await quote(env,{items:[{sku:'CIR-60',quantity:2,price:1}],shipping:'amba'});assert.equal(q.total,38200000);await assert.rejects(()=>quote(env,{items:[{sku:'CIR-60',quantity:9}],shipping:'retiro'}));await assert.rejects(()=>quote(env,{items:[{sku:'CIR-60',quantity:1},{sku:'CIR-60',quantity:1}],shipping:'retiro'}));assert.equal((await handle(req('/api/orders',{}),env)).status,503);assert.equal((await handle(req('/api/visualize',{}),env)).status,503);assert.equal((await handle(req('/api/admin/catalog',{}),env)).status,401);const bad=req('/api/quote',{items:[{sku:'CIR-60',quantity:1}],shipping:'retiro'});bad.headers.set('origin','https://evil.test');assert.equal((await handle(bad,env)).status,403);const r=await handle(new Request(origin+'/api/catalog'),env);assert.equal(r.status,200);assert.ok(r.headers.get('set-cookie').includes('HttpOnly'));assert.equal((await r.json()).aiReady,false);
const changed=structuredClone(c);changed.products[0].price=19900000;db.prepare('UPDATE catalog SET body=? WHERE id=1').run(JSON.stringify(changed));assert.equal((await quote(env,{items:[{sku:'CIR-60',quantity:1}],shipping:'retiro'})).total,19900000);console.log('PASS: XLSX, server-side prices, shipping, stock bounds, duplicate SKU, import authorization, origin checks, disabled services, durable catalog update.');

for(const sku of ["CVX-LED","CNC-LED"]){const p=c.products.find(p=>p.sku===sku);assert.ok(p);assert.ok(fs.existsSync("dist/client/assets/"+p.image));assert.equal((await quote(env,{items:[{sku,quantity:1}],shipping:"retiro"})).total,p.price)}console.log("PASS: both launch LED mirrors import, have photos and quote at workbook prices.");

const envLive={...env,MP_ACCESS_TOKEN:'TEST-abc',MP_PUBLIC_KEY:'PUB-abc'};const buyer={name:'Ana Vista',email:'ana@example.com',shipping:'retiro'};const order=(items)=>handle(req('/api/orders',{...buyer,items}),envLive);
db.prepare('INSERT INTO inventory(sku,stock) VALUES(?,?)').run('CIR-60',1);
const first=await order([{sku:'CIR-60',quantity:1}]);assert.equal(first.status,200);const firstBody=await first.json();assert.ok(firstBody.id);
const second=await order([{sku:'CIR-60',quantity:1}]);assert.equal(second.status,409);
assert.deepEqual({...db.prepare('SELECT stock,held FROM inventory WHERE sku=?').get('CIR-60')},{stock:1,held:1});
const catalogAfterHold=await (await handle(new Request(origin+'/api/catalog'),envLive)).json();assert.equal(catalogAfterHold.products.find(p=>p.sku==='CIR-60').stock,0);
console.log('PASS: concurrent orders cannot oversell a reserved unit, and the public catalog reflects the live hold.');

db.prepare('INSERT INTO inventory(sku,stock) VALUES(?,?)').run('CIR-80',2);
const held=await order([{sku:'CIR-80',quantity:1}]);assert.equal(held.status,200);const heldBody=await held.json();
assert.deepEqual({...db.prepare('SELECT stock,held FROM inventory WHERE sku=?').get('CIR-80')},{stock:2,held:1});
const realFetch=globalThis.fetch;globalThis.fetch=async(url)=>String(url).startsWith('https://api.mercadopago.com/v1/payments/')?new Response(JSON.stringify({id:'PAY-1',status:'approved',external_reference:heldBody.id,transaction_amount:heldBody.total/100}),{status:200}):realFetch(url);
const webhook=()=>handle(new Request(origin+'/api/mp/webhook?type=payment&data.id=PAY-1',{method:'POST',headers:{'content-type':'application/json'},body:'{}'}),envLive);
assert.equal((await webhook()).status,200);
assert.deepEqual({...db.prepare('SELECT stock,held FROM inventory WHERE sku=?').get('CIR-80')},{stock:1,held:0});
assert.equal(db.prepare('SELECT status,stock_committed FROM orders WHERE id=?').get(heldBody.id).status,'approved');
assert.equal((await webhook()).status,200);
assert.deepEqual({...db.prepare('SELECT stock,held FROM inventory WHERE sku=?').get('CIR-80')},{stock:1,held:0});
globalThis.fetch=realFetch;
console.log('PASS: approved webhook commits stock exactly once, even when the notification arrives twice.');

db.prepare('INSERT INTO inventory(sku,stock) VALUES(?,?)').run('MES-45',1);
const expiring=await order([{sku:'MES-45',quantity:1}]);const expiringBody=await expiring.json();
db.prepare("UPDATE orders SET hold_expires_at=? WHERE id=?").run(new Date(Date.now()-1000).toISOString(),expiringBody.id);
await order([{sku:'DOB-60',quantity:1}]);
assert.equal(db.prepare('SELECT status FROM orders WHERE id=?').get(expiringBody.id).status,'expired');
assert.deepEqual({...db.prepare('SELECT stock,held FROM inventory WHERE sku=?').get('MES-45')},{stock:1,held:0});
console.log('PASS: an abandoned reservation is swept and its stock released on the next order attempt.');

const envAi={...envLive,OPENAI_API_KEY:'sk-test'};const realFetch2=globalThis.fetch;globalThis.fetch=async(url)=>String(url).startsWith('https://api.openai.com/')?new Response(JSON.stringify({data:[{b64_json:'abc'}]}),{status:200}):realFetch2(url);
const visReq=(session,ip)=>{const f=new FormData();f.set('sku','CIR-60');f.set('consent','yes');f.set('placement','');f.set('photo',new Blob([new Uint8Array([1,2,3])],{type:'image/jpeg'}),'room.jpg');const headers={origin,cookie:`vista_session=${session}`};if(ip)headers['cf-connecting-ip']=ip;return new Request(origin+'/api/visualize',{method:'POST',headers,body:f})};
const sessionA='11111111-1111-1111-1111-111111111111',sessionB='22222222-2222-2222-2222-222222222222',sessionC='33333333-3333-3333-3333-333333333333',ipX='203.0.113.9';
for(let i=0;i<3;i++)assert.equal((await handle(visReq(sessionA,ipX),envAi)).status,200);
assert.equal((await handle(visReq(sessionA,ipX),envAi)).status,429);
assert.equal((await handle(visReq(sessionB,ipX),envAi)).status,429,'clearing the session cookie must not reset the per-IP daily limit');
assert.equal((await handle(visReq(sessionC,'198.51.100.7'),envAi)).status,200);
globalThis.fetch=realFetch2;
console.log('PASS: the daily AI visualization limit also tracks client IP, so clearing cookies cannot bypass it.');
