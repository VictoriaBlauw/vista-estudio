const $=s=>document.querySelector(s);const money=n=>new Intl.NumberFormat('es-AR',{style:'currency',currency:'ARS',maximumFractionDigits:0}).format(n/100);let catalog,selected,photo,basket=[];try{basket=JSON.parse(sessionStorage.getItem('vista-bag')||'[]')}catch{};if(!Array.isArray(basket))basket=[];let timer,orderId;
const cutouts={'convexo-led':'eclipse-cutout.png','concavo-led':'umbral-cutout.png'};
const LAUNCH=['convexo-led','concavo-led'];
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(s){$('#toast').textContent=s;$('#toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('#toast').classList.remove('show'),3500)}
async function api(url,options={}){const r=await fetch(url,options);let d;try{d=await r.json()}catch{throw Error('No se pudo conectar con Vista. Intentá más tarde.')}if(!r.ok)throw Error(d.error||'No pudimos completar la operación.');return d}
const post=(url,data)=>api(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
function open(id){$(id).showModal();document.body.style.overflow='hidden'}for(const d of document.querySelectorAll('dialog')){d.querySelector('.close').onclick=()=>d.close();d.addEventListener('close',()=>{if(!document.querySelector('dialog[open]'))document.body.style.overflow=''})}
function persist(){sessionStorage.setItem('vista-bag',JSON.stringify(basket));$('#bag-count').textContent=basket.reduce((n,i)=>n+i.quantity,0);orderId=null}
function productDetail(id){const variants=catalog.products.filter(p=>p.product===id);if(!variants.length)return;selected=variants[0];const isLaunch=LAUNCH.includes(id);$('#detail-title').textContent=selected.title;$('#detail-description').textContent=selected.description;$('#detail-img').src='assets/'+selected.image;$('#detail-img').alt=selected.title;$('#detail').classList.toggle('led-detail',id.endsWith('-led'));$('#detail-caption').textContent=isLaunch?'COLECCIÓN DE LANZAMIENTO':'PRÓXIMAMENTE';$('#variant').innerHTML=variants.map(p=>`<option value="${escape(p.sku)}">${escape(p.variant)}${p.stock===0?' · Agotado':''}</option>`).join('');$('#care').textContent='Vidrio y espejo. Usá un paño suave. Consultá las indicaciones específicas de la pieza antes de instalarla.';$('#open-room').hidden=!cutouts[id];updateVariant();selectInfoTab(0);document.querySelectorAll('.info-accordions details').forEach(d=>d.open=false);resetReviewForm();loadReviews(id);open('#detail')}
function updateVariant(){selected=catalog.products.find(p=>p.sku===$('#variant').value);$('#detail-price').textContent=money(selected.price);$('#detail-img').src='assets/'+selected.image;$('#detail-img').alt=selected.title;$('#add-bag').disabled=!selected.stock;$('#add-bag').textContent=!selected.stock?'Agotado':LAUNCH.includes(selected.product)?'Agregar al carrito':'Reservar';renderProductInfo()}$('#variant').onchange=updateVariant;
function navigateDetail(dir){const groups=[...new Set(catalog.products.map(p=>p.product))];const idx=groups.indexOf(selected.product);productDetail(groups[(idx+dir+groups.length)%groups.length])}
$('#detail-prev').onclick=()=>navigateDetail(-1);$('#detail-next').onclick=()=>navigateDetail(1);
function add(p){const row=basket.find(i=>i.sku===p.sku);if((row?.quantity||0)>=p.stock)return toast('No hay más unidades disponibles de esta versión.');if(row)row.quantity++;else basket.push({sku:p.sku,quantity:1});persist();toast('Una nueva mirada en tu carrito.')}$('#add-bag').onclick=()=>add(selected);$('#room-add').onclick=()=>add(selected);
function renderProducts(){
 const launch=LAUNCH;
 const groups=[...new Set(catalog.products.map(p=>p.product))];
 const card=id=>{
  const p=catalog.products.find(p=>p.product===id),isLaunch=launch.includes(id);
  const price=Math.min(...catalog.products.filter(v=>v.product===id).map(v=>v.price));
  return `<article class="product-card ${isLaunch?'launch-card':''}"><button class="product-photo" data-product="${id}" aria-label="Conocer ${escape(p.title)}"><img src="assets/${p.image}" alt="${escape(p.title)}" loading="lazy">${isLaunch?`<span class="photo-title" aria-hidden="true">${escape(p.title)}</span>`:''}</button><div class="card-copy">${isLaunch?'<span class="launch-label">COLECCIÓN DE LANZAMIENTO</span>':''}<h3${isLaunch?' class="visually-hidden"':''}>${escape(p.title)}</h3><p>${escape(p.description)}</p><span class="card-price">Desde ${money(price)}</span><div class="card-actions"><button class="button" data-product="${id}">${isLaunch?'Comprar':'Reservar'}</button><button class="link" data-product="${id}">Ver en mi casa ›</button></div></div></article>`;
 };
 const current=launch.filter(id=>groups.includes(id)),upcoming=groups.filter(id=>!launch.includes(id));
 $('#products').innerHTML=`<div class="product-grid launch-grid">${current.map(card).join('')}</div>${upcoming.length?`<h3 class="upcoming-heading">Próximamente</h3><div class="product-grid upcoming-grid">${upcoming.map(card).join('')}</div>`:''}`;
 document.querySelectorAll('[data-product],[data-open]').forEach(b=>b.onclick=()=>productDetail(b.dataset.product||b.dataset.open));
}

let overlay={dx:0,dy:0,scale:1,angle:0};
function applyOverlay(){$('#room-overlay').style.transform=`translate(-50%,-50%) translate(${overlay.dx}px,${overlay.dy}px) rotate(${overlay.angle}deg) scale(${overlay.scale})`}
function resetOverlay(){overlay={dx:0,dy:0,scale:1,angle:0};$('#scale').value=100;$('#rotate').value=0;applyOverlay()}
$('#open-room').onclick=()=>{const cutout=cutouts[selected.product];$('#room-product').textContent=selected.title+' · '+selected.variant;$('#room-piece').src='assets/'+selected.image;$('#room-piece').alt=selected.title;$('#room-piece-name').textContent=selected.title;$('#room-overlay').src=cutout?'assets/'+cutout:'';photo=null;$('#room-file').value='';$('#overlay-wrap').hidden=true;$('#upload-empty').hidden=false;$('#result-actions').hidden=true;$('#room-error').textContent='';resetOverlay();$('#detail').close();open('#room')};
let photoUrl;$('#room-file').onchange=async e=>{const f=e.target.files[0];if(!f)return;if(f.size>8*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.type)){$('#room-error').textContent='Elegí una imagen JPG, PNG o WebP de hasta 8 MB.';return}try{const bitmap=await createImageBitmap(f);if(bitmap.width*bitmap.height>40000000){bitmap.close();throw Error('La imagen es demasiado grande. Elegí una versión de menor resolución.')}bitmap.close()}catch(err){$('#room-error').textContent=err.message||'No pudimos leer esa imagen.';return}if(photoUrl)URL.revokeObjectURL(photoUrl);photo=f;photoUrl=URL.createObjectURL(f);$('#room-preview').src=photoUrl;$('#overlay-wrap').hidden=false;$('#upload-empty').hidden=true;$('#room-error').textContent='';resetOverlay();$('#result-actions').hidden=false};$('#change-photo').onclick=()=>$('#room-file').click();
$('#scale').oninput=()=>{overlay.scale=$('#scale').value/100;applyOverlay()};$('#rotate').oninput=()=>{overlay.angle=Number($('#rotate').value);applyOverlay()};$('#reset-overlay').onclick=resetOverlay;
{let dragging=false,startX,startY,startDx,startDy;const ov=$('#room-overlay');ov.addEventListener('pointerdown',e=>{dragging=true;ov.setPointerCapture(e.pointerId);startX=e.clientX;startY=e.clientY;startDx=overlay.dx;startDy=overlay.dy});ov.addEventListener('pointermove',e=>{if(!dragging)return;overlay.dx=startDx+(e.clientX-startX);overlay.dy=startDy+(e.clientY-startY);applyOverlay()});ov.addEventListener('pointerup',()=>dragging=false);ov.addEventListener('pointercancel',()=>dragging=false)}
$('#download').onclick=()=>{const base=$('#room-preview'),ov=$('#room-overlay');const canvas=document.createElement('canvas');canvas.width=base.naturalWidth;canvas.height=base.naturalHeight;const ctx=canvas.getContext('2d');ctx.drawImage(base,0,0,canvas.width,canvas.height);const ratio=base.naturalWidth/base.getBoundingClientRect().width;const baseRect=base.getBoundingClientRect();const cx=(baseRect.width/2+overlay.dx)*ratio,cy=(baseRect.height/2+overlay.dy)*ratio;const ow=ov.offsetWidth*overlay.scale*ratio,oh=ov.offsetHeight*overlay.scale*ratio;ctx.save();ctx.translate(cx,cy);ctx.rotate(overlay.angle*Math.PI/180);ctx.drawImage(ov,-ow/2,-oh/2,ow,oh);ctx.restore();canvas.toBlob(blob=>{const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='mi-casa-vista.png';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},'image/png')};
function renderBag(){basket=basket.filter(i=>catalog.products.some(p=>p.sku===i.sku)&&Number.isInteger(i.quantity)&&i.quantity>0);persist();$('#cart-items').innerHTML=basket.length?basket.map(i=>{const p=catalog.products.find(p=>p.sku===i.sku);return `<div class="cart-item"><img src="assets/${p.image}" alt="${escape(p.title)}"><div><h3>${escape(p.title)}</h3><p>${escape(p.variant)}</p><strong>${money(p.price*i.quantity)}</strong><br><button class="remove" data-remove="${escape(i.sku)}">Quitar</button></div><div class="quantity"><button data-delta="-1" data-sku="${escape(i.sku)}" aria-label="Quitar una unidad de ${escape(p.title)}">−</button><span>${i.quantity}</span><button data-delta="1" data-sku="${escape(i.sku)}" aria-label="Agregar una unidad de ${escape(p.title)}">+</button></div></div>`}).join(''):'<p>Tu carrito está esperando su primera pieza.</p>';$('#checkout-form').hidden=!basket.length;document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{basket=basket.filter(i=>i.sku!==b.dataset.remove);renderBag()});document.querySelectorAll('[data-delta]').forEach(b=>b.onclick=()=>{const r=basket.find(i=>i.sku===b.dataset.sku),p=catalog.products.find(p=>p.sku===r.sku),n=r.quantity+Number(b.dataset.delta);if(n>p.stock)return toast('No hay más unidades disponibles.');if(n<=0)basket=basket.filter(i=>i!==r);else r.quantity=n;renderBag()});quoteBag()}
async function quoteBag(){const shipping=catalog.shipping.find(s=>s.id===$('#shipping').value);$('#address-label').hidden=!shipping?.address;$('#address-label input').required=!!shipping?.address;if(!basket.length)return;$('#checkout-button').disabled=true;try{const q=await post('/api/quote',{items:basket,shipping:shipping.id});$('#cart-total').textContent=money(q.total);$('#checkout-status').textContent='';$('#checkout-button').disabled=false}catch(e){$('#checkout-status').textContent=e.message}}
$('#shipping').onchange=()=>{orderId=null;quoteBag()};$('#bag').onclick=()=>{if(!catalog)return;renderBag();open('#cart')};
$('#menu-toggle').onclick=()=>{const open=!$('#nav').classList.contains('open');$('#nav').classList.toggle('open',open);$('#menu-toggle').setAttribute('aria-expanded',String(open))};
$('#nav').addEventListener('click',e=>{if(e.target.tagName==='A'){$('#nav').classList.remove('open');$('#menu-toggle').setAttribute('aria-expanded','false')}});
$('#checkout-form').onsubmit=async e=>{e.preventDefault();$('#checkout-button').disabled=true;$('#checkout-status').textContent='Preparando tu pedido…';try{const f=Object.fromEntries(new FormData(e.target));const o=await post('/api/orders',{...f,items:basket});orderId=o.id;if(!window.MercadoPago)await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='https://sdk.mercadopago.com/js/v2';script.onload=resolve;script.onerror=()=>reject(Error('No pudimos cargar Mercado Pago.'));document.head.append(script)});if(window.vistaPayment)await window.vistaPayment.unmount();const mp=new window.MercadoPago(o.publicKey,{locale:'es-AR'});window.vistaPayment=await mp.bricks().create('payment','payment-container',{initialization:{amount:o.total/100,payer:{email:f.email}},customization:{paymentMethods:{creditCard:'all',debitCard:'all'}},callbacks:{onReady:()=>{$('#checkout-status').textContent='Completá el pago de forma segura con Mercado Pago.'},onError:()=>{$('#checkout-status').textContent='No se pudo cargar el formulario de pago. Intentá nuevamente.'},onSubmit:async({formData})=>{const r=await post('/api/pay',{orderId:o.id,formData});$('#checkout-status').textContent=r.status==='approved'?'Pago aprobado. Tu pedido quedó registrado.':r.status==='pending'||r.status==='in_process'?'Tu pago está pendiente de confirmación.':'El pago no fue aprobado. Revisá el medio de pago.';if(r.status==='approved'){basket=[];persist()}return r}}});$('#payment-container').scrollIntoView({behavior:'smooth'})}catch(err){$('#checkout-status').textContent=err.message}finally{$('#checkout-button').disabled=false}};
try{catalog=await api('/api/catalog');renderProducts();$('#shipping').innerHTML=catalog.shipping.map(s=>`<option value="${escape(s.id)}">${escape(s.name)} · ${s.cost?money(s.cost):'Sin costo'}</option>`).join('');document.querySelectorAll('.sample-note').forEach(n=>n.hidden=!catalog.demo);persist()}catch(e){$('#products').innerHTML='<p>No pudimos cargar la colección. Recargá la página para intentar nuevamente.</p>';toast(e.message)}
if(document.modelContext?.registerTool){try{document.modelContext.registerTool({name:'vista_read_catalog',description:'Consultar las piezas y variantes disponibles en Vista.',inputSchema:{type:'object',properties:{},additionalProperties:false},annotations:{readOnlyHint:true},execute:()=>({products:catalog?.products||[]})});document.modelContext.registerTool({name:'vista_open_product',description:'Abrir la ficha visible de un producto. No compra ni genera una imagen.',inputSchema:{type:'object',properties:{product:{type:'string',enum:['convexo-led','concavo-led','circular','cuadrado','doble']}},required:['product'],additionalProperties:false},annotations:{readOnlyHint:false},execute:({product})=>{if(!catalog?.products.some(p=>p.product===product))throw Error('Producto no disponible.');productDetail(product);return {opened:product}}})}catch{}}

function renderProductInfo(){
 const led=selected.product.endsWith('-led');
 $('#info-name').textContent=selected.title;
 $('#info-overview').textContent=selected.description;
 $('#info-description').textContent=selected.description;
 $('#info-effect').textContent=selected.product==='convexo-led'?'Eclipse combina un reflejo panorámico con un halo de luz que acompaña la forma del espejo.':selected.product==='concavo-led'?'Umbral invita a descubrir cómo cambia el reflejo al acercarte o alejarte. La luz acompaña esa nueva percepción.':'Una pieza de vidrio para sumar una nueva mirada a tu espacio.';
 $('#info-use').textContent=led?'Espejo decorativo con luz LED. El reflejo cambia con la curvatura y la posición desde la que lo mirás.':'Revisá la versión seleccionada y las medidas definitivas para elegir el lugar de tu pieza.';
 $('#care').textContent='Usá un paño suave y evitá materiales abrasivos. Las indicaciones específicas de limpieza y cuidado se incluirán en la ficha técnica de cada modelo.';
 $('#info-electrical').textContent=led?'Tensión, potencia y protección eléctrica: a confirmar en la ficha técnica definitiva.':'';
 $('#info-electrical').hidden=!led;
 $('#info-sku').textContent='Referencia: '+selected.sku;
 $('#info-variant').textContent=selected.variant;
}
const infoTabs=[...document.querySelectorAll('.product-tabs [role=tab]')];
function selectInfoTab(index,focus=false){infoTabs.forEach((tab,i)=>{tab.setAttribute('aria-selected',String(i===index));tab.tabIndex=i===index?0:-1;document.getElementById(tab.getAttribute('aria-controls')).hidden=i!==index});if(focus)infoTabs[index].focus()}
infoTabs.forEach((tab,i)=>{tab.onclick=()=>selectInfoTab(i);tab.onkeydown=e=>{let next;if(e.key==='ArrowRight')next=(i+1)%infoTabs.length;else if(e.key==='ArrowLeft')next=(i+infoTabs.length-1)%infoTabs.length;else if(e.key==='Home')next=0;else if(e.key==='End')next=infoTabs.length-1;if(next!==undefined){e.preventDefault();selectInfoTab(next,true)}}});

let reviewRating=0;
async function loadReviews(product){
  try{const r=await fetch('/api/reviews?product='+encodeURIComponent(product));const data=await r.json();renderReviews(data.reviews||[])}catch{renderReviews([])}
}
function renderReviews(list){
  const el=$('#reviews-list');
  if(!list.length){el.innerHTML='<div class="reviews-empty"><span>Sin valoraciones todavía</span><p>Las opiniones aparecerán acá cuando estén disponibles.</p></div>';return}
  el.innerHTML=list.map(r=>`<div class="review"><div class="review-head"><strong>${escape(r.name)}</strong><span class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</span></div><p>${escape(r.body)}</p>${r.images.length?`<div class="review-photos">${r.images.map(src=>`<img src="${escape(src)}" alt="Foto de ${escape(r.name)}" loading="lazy">`).join('')}</div>`:''}</div>`).join('');
}
function setReviewRating(n){reviewRating=n;document.querySelectorAll('#review-stars button').forEach((b,i)=>b.classList.toggle('filled',i<n))}
document.querySelectorAll('#review-stars button').forEach((b,i)=>b.onclick=()=>setReviewRating(i+1));
function resetReviewForm(){$('#review-form').hidden=true;$('#review-name').value='';$('#review-body').value='';$('#review-images').value='';$('#review-status').textContent='';setReviewRating(0)}
$('#review-open').onclick=()=>{$('#review-form').hidden=false;$('#review-name').focus()};
$('#review-cancel').onclick=resetReviewForm;
function fileToBase64(file){return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file)})}
$('#review-form').onsubmit=async e=>{
  e.preventDefault();
  const status=$('#review-status');
  const name=$('#review-name').value.trim();
  const body=$('#review-body').value.trim();
  if(!name||!body||!reviewRating){status.textContent='Completá tu nombre, puntaje y reseña.';return}
  const files=[...$('#review-images').files].slice(0,2);
  for(const f of files)if(f.size>2*1024*1024){status.textContent='Cada foto debe pesar menos de 2 MB.';return}
  const submitBtn=$('#review-form button[type=submit]');submitBtn.disabled=true;status.textContent='Publicando…';
  try{
    const images=await Promise.all(files.map(async f=>({type:f.type,data:await fileToBase64(f)})));
    const r=await fetch('/api/reviews',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({product:selected.product,name,rating:reviewRating,body,images})});
    const d=await r.json();
    if(!r.ok)throw Error(d.error);
    resetReviewForm();
    toast('Gracias por tu reseña.');
    loadReviews(selected.product);
  }catch(err){status.textContent=err.message||'No pudimos publicar la reseña.'}
  finally{submitBtn.disabled=false}
};
