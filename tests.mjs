import assert from 'node:assert/strict';import fs from 'node:fs';import {DatabaseSync} from 'node:sqlite';import {readWorkbook,validateCatalog} from './src/catalog.js';import {handle,quote} from './src/worker.js';
const c=readWorkbook(new Uint8Array(fs.readFileSync('dist/client/assets/Vista_Catalogo_Web.xlsx')));assert.equal(c.products.length,8);assert.equal(c.products[0].price,18500000);const db=new DatabaseSync(':memory:');for(const p of fs.readdirSync('drizzle').filter(p=>p.endsWith('.sql')))db.exec(fs.readFileSync('drizzle/'+p,'utf8'));db.prepare('INSERT INTO catalog VALUES (1,?,?)').run(JSON.stringify(c),new Date().toISOString());const r2Store=new Map();const REVIEW_IMAGES={async put(key,bin,opts={}){r2Store.set(key,{bin,type:opts.httpMetadata?.contentType})},async get(key){const v=r2Store.get(key);return v?{body:v.bin,httpMetadata:{contentType:v.type}}:null}};
const env={DB:{prepare(sql){return {bind(...v){return {async first(){return db.prepare(sql).get(...v)},async run(){return db.prepare(sql).run(...v)},async all(){return {results:db.prepare(sql).all(...v)}}}},async first(){return db.prepare(sql).get()}}}},ASSETS:{fetch:async()=>new Response('asset')},REVIEW_IMAGES};const origin='http://127.0.0.1:4173';const req=(path,body)=>new Request(origin+path,{method:'POST',headers:{origin,'content-type':'application/json',cookie:'vista_session=12345678-1234-1234-1234-123456789abc'},body:JSON.stringify(body)});
const q=await quote(env,{items:[{sku:'CIR-60',quantity:2,price:1}],shipping:'amba'});assert.equal(q.total,38200000);await assert.rejects(()=>quote(env,{items:[{sku:'CIR-60',quantity:9}],shipping:'retiro'}));await assert.rejects(()=>quote(env,{items:[{sku:'CIR-60',quantity:1},{sku:'CIR-60',quantity:1}],shipping:'retiro'}));assert.equal((await handle(req('/api/orders',{}),env)).status,503);assert.equal((await handle(req('/api/admin/catalog',{}),env)).status,401);const bad=req('/api/quote',{items:[{sku:'CIR-60',quantity:1}],shipping:'retiro'});bad.headers.set('origin','https://evil.test');assert.equal((await handle(bad,env)).status,403);const r=await handle(new Request(origin+'/api/catalog'),env);assert.equal(r.status,200);assert.ok(r.headers.get('set-cookie').includes('HttpOnly'));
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

db.prepare('INSERT INTO inventory(sku,stock) VALUES(?,?)').run('CUA-60',1);
const expiring=await order([{sku:'CUA-60',quantity:1}]);const expiringBody=await expiring.json();
db.prepare("UPDATE orders SET hold_expires_at=? WHERE id=?").run(new Date(Date.now()-1000).toISOString(),expiringBody.id);
await order([{sku:'DOB-60',quantity:1}]);
assert.equal(db.prepare('SELECT status FROM orders WHERE id=?').get(expiringBody.id).status,'expired');
assert.deepEqual({...db.prepare('SELECT stock,held FROM inventory WHERE sku=?').get('CUA-60')},{stock:1,held:0});
console.log('PASS: an abandoned reservation is swept and its stock released on the next order attempt.');

const reviewReq=(body)=>req('/api/reviews',body);
assert.equal((await handle(reviewReq({product:'circular',name:'Lucía',rating:5,body:'Excelente calidad.'}),env)).status,200);
const list=await (await handle(new Request(origin+'/api/reviews?product=circular'),env)).json();
assert.equal(list.reviews.length,1);assert.equal(list.reviews[0].name,'Lucía');
const bigImage=Buffer.alloc(3*1024*1024,1).toString('base64');
assert.equal((await handle(reviewReq({product:'circular',name:'X',rating:3,body:'x',images:[{type:'image/jpeg',data:bigImage}]}),env)).status,400);
const smallImage=Buffer.from('fake-image-bytes').toString('base64');
assert.equal((await handle(reviewReq({product:'circular',name:'Marco',rating:4,body:'Buenísimo.',images:[{type:'image/jpeg',data:smallImage}]}),env)).status,200);
const listWithImage=await (await handle(new Request(origin+'/api/reviews?product=circular'),env)).json();
const withPhoto=listWithImage.reviews.find(r=>r.name==='Marco');
assert.ok(withPhoto.images[0].startsWith('/api/review-images/'));
const imgRes=await handle(new Request(origin+withPhoto.images[0]),env);
assert.equal(imgRes.status,200);assert.equal(await imgRes.text(),'fake-image-bytes');
db.prepare('INSERT INTO reviews(id,product,name,rating,body,images,images_bytes) VALUES(?,?,?,?,?,?,?)').run('filler','circular','Filler',5,'x','[]',8*1024*1024*1024-10);
assert.equal((await handle(reviewReq({product:'circular',name:'Nope',rating:5,body:'x',images:[{type:'image/jpeg',data:Buffer.alloc(100).toString('base64')}]}),env)).status,507);
console.log('PASS: reviews can be posted with photos and served back from storage, and a hard cap blocks uploads before Cloudflare would ever bill for R2 overage.');
