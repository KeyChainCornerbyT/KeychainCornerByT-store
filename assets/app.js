'use strict'
const $=s=>document.querySelector(s),main=$('main'),money=c=>c==null?'At checkout':'$'+(c/100).toFixed(2)
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=id=>`<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`
const scope="KeychainCornerByT-v2:"+(location.protocol==="file:"?location.pathname+":":"")
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(scope+k))??d}catch{return d}}
let cart=read('cart',[]),saved=read('saved',[]),catalog,products=[],inventory=[],orders=[],view,code,revision=0,draft,filters={q:'',style:'',avail:'',sort:''}
const product=id=>products.find(p=>p.id===id),record=id=>inventory.find(p=>p.id===id)
function persist(){
 $('#count').textContent=cart.reduce((n,l)=>n+l.qty,0)
 try{localStorage.setItem(scope+'cart',JSON.stringify(cart));localStorage.setItem(scope+'saved',JSON.stringify(saved))}catch{}
}
async function api(route,body={}){
 const res=await fetch((location.pathname.startsWith('/owner/')?'/owner/':'/')+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 const data=await res.json()
 if(!res.ok)throw Object.assign(new Error(data.error||'Please try again.'),{status:res.status})
 return data
}
let timer
function announce(s){clearTimeout(timer);$('#status').textContent='';timer=setTimeout(()=>$('#status').textContent=s,80)}
function error(e){
 const el=$('#alert')
 el.textContent=e.message||String(e)
 el.focus()
 if(e.status===403&&catalog?.seller){el.append(' ');const a=document.createElement('a');a.href='#seller';a.textContent='Seller sign-in';el.append(a)}
}
function clear(){ $('#alert').textContent='' }
function go(path){if(location.hash==='#'+path)render();else location.hash=path}
function focusHeading(){const h=$('h1');h.tabIndex=-1;h.focus({preventScroll:true});window.scrollTo(0,0);document.title=h.textContent+' | KeychainCornerByT'}
const photo=({src,alt})=>`<span class="photo"><img class="${src.startsWith('sample')?'sample '+src:''}" src="${src.startsWith('sample')?'/samples.png':esc(src)}" alt="${esc(alt)}"></span>`
const btn=(label,act,id='',cls='',extra='')=>`<button class="${cls}" data-act="${act}" data-id="${esc(id)}" ${extra}>${label}</button>`
const link=(name,path,cls='')=>`<a href="#${path}" class="${cls}">${name}</a>`
const back=link('Shop all keychains','shop')
const stock=p=>p.stock===0?'Sold out':p.stock===1?'Only 1 left':p.stock+' in stock'
const like=p=>btn(icon('heart'),'like',p.id,'like',`aria-label="Save ${esc(p.name)}" aria-pressed="${saved.includes(p.id)}"`)
const add=p=>btn(p.stock?'Add to cart':'Sold out','add',p.id,'primary',`aria-label="${p.stock?'Add to cart':'Sold out'} — ${esc(p.name)}" ${p.stock?'':'disabled'}`)
function cards(list){
 return list.map(p=>`<article><a href="#product/${p.id}">${photo(p.photos[0])}<h3>${esc(p.name)}</h3></a>
 ${p.stock?'':'<span class="tag">Sold out</span>'}${like(p)}
 <div class="between"><strong>${money(p.price)}</strong><span class="${p.stock<2?'stock':'muted'}">${stock(p)}</span></div>${add(p)}<div id="added-${p.id}"></div></article>`).join('')
}
function results(speak=true){
 let list=products.filter(p=>(view!=='saved'||saved.includes(p.id))&&(!filters.style||filters.style===p.style)&&(!filters.avail||(filters.avail==='in')===!!p.stock)&&[p.name,p.style,p.description,...p.photos.map(f=>f.alt)].join(' ').toLowerCase().includes(filters.q.trim().toLowerCase()))
 if(filters.sort)list.sort((a,b)=>(a.price-b.price)*(filters.sort==='asc'?1:-1))
 $('#matches').textContent=list.length+' '+(list.length===1?'keychain':'keychains')
 $('#cards').innerHTML=cards(list)||`<p>No matches. ${btn('Clear filters','reset','','text')}</p>`
 if(speak)announce($('#matches').textContent+' found.')
}
function shop(){
 if(view==='saved'&&!saved.some(product)){main.innerHTML=`<h1>Saved keychains</h1><p>Use the heart button to save designs on this device.</p>${back}`;return}
 if(!products.some(p=>p.style===filters.style))filters.style=''
 main.innerHTML=`${view==='shop'?$('#hero').innerHTML:'<h1>Saved keychains</h1>'}<section>
 <div class="between"><h2>${view==='shop'?'Shop keychains':'Your favorites'}</h2><span id="matches" class="muted"></span></div>
 <form role="search" class="search" id="filters">
 <label>${icon('search')}<span class="sr">Search keychains</span><input type="search" name="q" placeholder="Search keychains" value="${esc(filters.q)}"></label>
 <select name="style" aria-label="Filter by style"><option value="">All styles</option>${[...new Set(products.map(p=>p.style))].map(v=>`<option>${esc(v)}</option>`).join('')}</select>
 <select name="avail" aria-label="Availability"><option value="">Availability</option><option value="in">In stock</option><option value="out">Sold out</option></select>
 <select name="sort" aria-label="Sort by price"><option value="">Featured</option><option value="asc">Price, low to high</option><option value="desc">Price, high to low</option></select>
 </form><div class="grid" id="cards"></div></section>`
 const form=$('#filters')
 for(const k in filters)form.elements[k].value=filters[k]
 form.oninput=()=>{filters=Object.fromEntries(new FormData(form));results()}
 form.onsubmit=e=>{e.preventDefault();results()}
 results(false)
}
function detail(p){
 if(!p)return missing()
 main.innerHTML=`${back}<div class="detail"><div><div id="angle">${photo(p.photos[0])}</div>
 ${p.photos.length>1?'<div class="actions">'+p.photos.map((f,i)=>btn('Photo '+(i+1),'angle',i,'',`aria-pressed="${i===0}" aria-label="Photo ${i+1}. ${esc(f.alt)}"`)).join('')+'</div>':''}</div>
 <section><div class="kicker">${esc(p.style)}</div><h1>${esc(p.name)}</h1>
 <p class="price">${money(p.price)}</p><p>${esc(p.description)}</p><strong>${stock(p)}</strong>
 <div class="actions">${p.stock?`<label>Quantity <input id="qty" type="number" min="1" max="${p.stock}" value="1"></label>`:''}${add(p)}
 ${btn('Save keychain','like',p.id,'',`aria-pressed="${saved.includes(p.id)}"`)}</div><div id="added-${p.id}"></div>
 ${link('View cart','cart','btn')}<p>Standard US shipping is $4.50 per order. Review tax before payment.</p></section></div>`
}
function totals(o){
 return `<div class="between total"><span>Subtotal</span>${money(o.subtotal)}</div><div class="between total"><span>Shipping</span>${money(o.shipping)}</div><div class="between total"><span>${o.provider==='demo'?'Sample tax (8%)':'Sales tax'}</span>${money(o.tax)}</div><div class="between grand"><span>Total</span>${money(o.total)}</div>`
}
function bag(){
 main.innerHTML='<h1>Your cart</h1>'
 if(!cart.length){main.innerHTML+='<p>Your cart is empty.</p>'+back;return}
 let subtotal=0,invalid=false
 const rows=cart.map(({id,qty,price},i)=>{
  const p=product(id),name=esc(p?.name||'Unavailable item')
  const problem=!p||qty>p.stock?'Stock changed. Reduce the quantity or remove this item.':p.price!==price?'Price changed from '+money(price)+'.':''
  if(problem)invalid=true
  subtotal+=(p?.price||0)*qty
  return `<div class="listitem">${p?photo(p.photos[0]):''}<div><h2>${name}</h2>
  ${p?money(p.price)+' each · '+stock(p):''}
  ${problem?`<p class="stock">${problem}</p>`:''}
  ${p&&p.price!==price?btn('Accept '+money(p.price),'accept',i):''}
  <div class="actions">${p?.stock?`<label>Quantity<span class="sr"> for ${name}</span><input type="number" min="1" max="${p.stock}" value="${qty}" data-qty="${i}"></label>`:''}
  ${btn('Remove','remove',i,'text',`aria-label="Remove ${name}"`)}</div></div><strong>${p?money(p.price*qty):''}</strong></div>`
 }).join('')
 const demo=catalog.mode==='demo',tax=demo?Math.round(subtotal*.08):null
 main.innerHTML+=`<div class="split"><section>${rows}<p class="actions">${back}</p></section>
 <section class="panel"><h2>Order summary</h2>${totals({subtotal,shipping:450,tax,total:demo?subtotal+450+tax:null,provider:catalog.mode})}
 <p class="muted">${demo?'Practice checkout. No payment details needed.':catalog.mode==='closed'?'Checkout is off pending Stripe test setup.':'Stripe calculates tax after you enter your US address. Review the total there before paying.'}</p>
 ${btn('Guest checkout','checkout','','primary',invalid||catalog.mode==='closed'?'disabled':'')}</section></div>`
}
function summary(o){
 return `<p>Order ${o.id.slice(0,8)} · ${new Date(o.created*1000).toLocaleString()} · ${esc(o.state)}</p>
 <ul>${o.lines.map(l=>`<li>${l.qty} × ${esc(l.name)} (${esc(l.sku)}) at ${money(l.price)} each</li>`).join('')}</ul>${totals(o)}`
}
async function receipt(){
 const o=await api('receipt',{id:code,action:view==='cancel'?'cancelled':undefined})
 const pending=o.state==='reserved',demo=o.provider==='demo'
 const title={paid:'Test order confirmed',failed:'Payment failed',cancelled:'Checkout canceled',expired:'Checkout expired',reserved:demo?'Practice checkout':'Checking payment'}[o.state]
 if(o.state==='paid'&&sessionStorage.getItem(scope+'order')===code){cart=[];persist();sessionStorage.removeItem(scope+'order')}
 main.innerHTML=`<div class="page"><h1>${title}</h1><p>${pending?'Stock is reserved until '+new Date(o.expires*1000).toLocaleTimeString()+'.':o.state==='paid'?'Test only. No real payment or shipment.':'No charge. Your reservation was released.'}</p>
 <div class="panel">${summary(o)}</div>
 <div class="actions">${pending?(demo?btn('Simulate successful payment','paid','','primary')+btn('Simulate failed payment','failed'):btn('Refresh payment status','refresh'))+btn('Cancel checkout','cancelled'):''}
 ${o.state!=='paid'&&!pending?link('Return to cart','cart'):back}</div></div>`
 announce(title+'. Order '+code.slice(0,8))
}
const sellerNav=()=>`<div class="actions">${link('Inventory','seller','btn')}${link('Orders','orders','btn')}${link('Add product','edit/new','btn primary')}${catalog.local?'':btn('Lock dashboard','logout')}</div>`
function dashboard(){
 main.innerHTML=`<h1>Seller dashboard</h1>${catalog.local?'<p class="message">Local practice only. This sample dashboard skips sign-in. Keep personal data out of this preview.</p>':''}${sellerNav()}
 <div class="between"><h2>Inventory</h2>${btn('Export CSV for Excel','csv')}</div>
 <p>${inventory.filter(p=>!p.archived&&p.stock<=p.low).length} active products at or below the low-stock threshold.</p>
 <div class="scroll" role="region" aria-label="Scrollable inventory" tabindex="0"><table><caption>Prices and available stock</caption>
 <thead><tr>${['Product','SKU','Price','Available','Low at','Status','Action'].map(v=>`<th scope="col">${v}</th>`).join('')}</tr></thead>
 <tbody>${inventory.map(p=>`<tr><th scope="row">${esc(p.name)}</th><td>${esc(p.sku)}</td><td>${money(p.price)}</td><td>${p.stock}</td><td>${p.low}</td><td>${p.archived?'Archived':!p.stock?'Sold out':p.stock<=p.low?'Low stock':'In stock'}</td>
 <td><a id="edit-${p.id}" href="#edit/${p.id}">Edit<span class="sr"> ${esc(p.name)}</span></a></td></tr>`).join('')}</tbody></table></div>`
 if(typeof demonstration==='function'){
  main.insertAdjacentHTML('beforeend','<section class="panel"><h2>Checkout demonstration</h2><p>Try a last-item race, a failed payment and a successful payment. This uses separate practice stock and leaves your listings and orders unchanged.</p>'+btn('Run three checkout tests','demonstrate','','primary')+'<div id="demo-results"></div></section>')
 }
}
function csv(){
 const cell=v=>'"'+(/^[\s]*[=+\-@]/.test(String(v))?"'":'')+String(v).replaceAll('"','""')+'"'
 const data=[['Name','SKU','Price USD','Available','Low at','Archived'],...inventory.map(p=>[p.name,p.sku,(p.price/100).toFixed(2),p.stock,p.low,p.archived?'Yes':'No'])]
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['\uFEFF'+data.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
 a.download='KeychainCornerByT-inventory.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 announce('Inventory CSV download started.')
}
function sales(){
 const o=orders.find(v=>v.id===code)
 if(code&&!o)return missing()
 main.innerHTML=`<h1>${o?'Order details':'Orders'}</h1>${sellerNav()}
 ${o?`<section class="panel">${summary(o)}<p>Test order only. Do not ship.</p>${o.buyer?`<p>${esc(o.buyer.email)}<br>${esc(o.buyer.shipping?.name)}<br>${esc(Object.values(o.buyer.shipping?.address||{}).filter(Boolean).join(', '))}</p>`:''}</section>`:
 orders.length?'<p>Most recent 200 test orders. Select an order to review its items and totals.</p>'+orders.map(v=>`<div class="between panel">${link('Order '+v.id.slice(0,8),'orders/'+v.id)} <span>${new Date(v.created*1000).toLocaleString()}</span><strong>${v.state} · ${money(v.total)}</strong></div>`).join(''):'<p>No test orders yet.</p>'}`
}

function editor(p){
 if(!p)return missing()
 const input=(label,k,v,props='')=>`<label class="field">${label}<input name="${k}" value="${esc(v)}" ${props} required></label>`
 main.innerHTML=`<div class="page"><h1>${p.id?'Edit product':'Add product'}</h1>
 <form id="product" class="panel"><p>All product details and at least one described photo are required. Available stock excludes reservations.</p>
 ${input('Product name','name',p.name,'maxlength="80"')}
 <div class="pair">${input('SKU','sku',p.sku,'maxlength="30"')}${input('Style','style',p.style,'maxlength="40"')}</div>
 <label>Description<textarea name="description" maxlength="800" rows="3" required>${esc(p.description)}</textarea></label>
 ${input('Price in dollars and cents','price',p.price==null?'':(p.price/100).toFixed(2),'inputmode="decimal" placeholder="14.50"')}
 <div class="pair">${input('Available stock','stock',p.stock,'type="number" min="0" max="9999"')}${input('Low-stock threshold','low',p.low,'type="number" min="0" max="9999"')}</div>
 <label><input type="checkbox" name="archived" ${p.archived?'checked':''}> Archive and hide from shop</label>
 <h2>Photos</h2><p>Choose JPEG, PNG or WebP up to 8 MB. Describe what each angle shows. The first photo appears in search.</p>
 ${[0,1,2].map(i=>{const f=p.photos[i];return `<fieldset><legend>Photo ${i+1}${i?' (optional)':''}</legend>
 ${f?photo(f):''}<label class="field">${f?'Replace':'Choose'} photo ${i+1}<input type="file" name="file${i}" accept="image/jpeg,image/png,image/webp"></label>
 ${!i?`<label class="field">Or choose a sample design<select name="sample"><option value="">${f?'Keep current photo':'No sample'}</option>${['Peach daisy','Blue swirl','Lilac butterfly','Sage daisy'].map((s,n)=>`<option value="sample${n}">${s}</option>`).join('')}</select></label>`:''}
 <label class="field">Photo ${i+1} description<input name="alt${i}" maxlength="300" value="${esc(f?.alt)}"></label>
 ${f?`<label><input type="checkbox" name="remove${i}"> Remove photo ${i+1}</label>`:''}</fieldset>`}).join('')}
 <div class="actions"><button class="primary">Preview changes</button>${link('Cancel','seller')}</div></form></div>`
 const form=$('#product')
 form.addEventListener('invalid',e=>{
  const field=e.target
  if(field!==form.querySelector(':invalid'))return
  field.setAttribute('aria-invalid','true')
  field.setAttribute('aria-describedby','alert')
  const label=field.labels?.[0]?.firstChild?.textContent?.trim()||'Product field'
  $('#alert').textContent=label+'. '+field.validationMessage
 },true)
 form.oninput=e=>{e.target.removeAttribute('aria-invalid');e.target.removeAttribute('aria-describedby');clear()}
 form.onsubmit=async e=>{
  e.preventDefault();clear()
  const data=new FormData(form),get=k=>String(data.get(k)||'').trim()
  function invalid(k,msg){error(msg);form.elements[k].setAttribute('aria-invalid','true');form.elements[k].setAttribute('aria-describedby','alert');form.elements[k].focus();throw new Error(msg)}
  try{
   for(const [field,label] of [['name','Product name'],['description','Description'],['style','Style']])if(!get(field))invalid(field,label+' cannot be blank.')
   if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(get('sku')))invalid('sku','SKU must start with a letter or number. Use letters, numbers, dashes or underscores.')
   if(!/^\d{1,4}(\.\d{1,2})?$/.test(get('price'))||Number(get('price'))<0.5)invalid('price','Price must be between 0.50 and 9999.99, with up to two decimal places.')
   const photos=[]
   for(let i=0;i<3;i++){
    if(data.has('remove'+i))continue
    const file=data.get('file'+i),alt=get('alt'+i)
    let src=(!i&&get('sample'))||p.photos[i]?.src
    if(file.size){
     if(file.size>8388608||!['image/jpeg','image/png','image/webp'].includes(file.type))invalid('file'+i,'Photo '+(i+1)+' must be JPEG, PNG or WebP up to 8 MB.')
     const img=await createImageBitmap(file).catch(()=>invalid('file'+i,'Cannot read photo '+(i+1)+'. Choose a different JPEG, PNG or WebP image.')),c=document.createElement('canvas'),ratio=Math.min(1,900/Math.max(img.width,img.height))
     c.width=img.width*ratio;c.height=img.height*ratio
     const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);img.close()
     src=c.toDataURL('image/jpeg',.81)
     if(!src.startsWith('data:image/jpeg;base64,'))invalid('file'+i,'Photo '+(i+1)+' could not be resized. Choose a different image.')
     if(src.length>=700000)invalid('file'+i,'Photo '+(i+1)+' is too large. Choose a smaller image.')
    }
    if(src&&!alt)invalid('alt'+i,'Enter a description for photo '+(i+1)+'.')
    if(src)photos.push({src,alt})
   }
   if(!photos.length)invalid('file0','Photo 1 is missing. Choose a photo or sample design.')
   draft={...p,photos,name:get('name'),sku:get('sku'),description:get('description'),style:get('style'),price:Math.round(Number(get('price'))*100),stock:Number(get('stock')),low:Number(get('low')),archived:data.has('archived')}
   const old=record(draft.id)
   main.innerHTML=`<div class="page"><h1>Review changes</h1><div class="panel"><h2>${esc(draft.name)}</h2>
    <p>SKU ${esc(draft.sku)} · ${esc(draft.style)} · ${draft.archived?'Archived':'Active'}</p><p>${esc(draft.description)}</p>
    <p>Price ${old?'changes from '+money(old.price)+' to ':''}${money(draft.price)}</p>
    <p>Available stock ${old?'changes from '+old.stock+' to ':''}${draft.stock}</p>
    <p>Low-stock threshold ${draft.low}</p><div class="pair">${photos.map(photo).join('')}</div></div>
    <div class="actions">${btn('Save product','save','','primary')}${btn('Back to editing','back') }${link('Cancel','seller')}</div></div>`
   focusHeading()
  }catch(err){if(!$('#alert').textContent)error(err)}
 }
}
function missing(){main.innerHTML='<h1>Page unavailable</h1>'+back}
function info(){
 const pages={
  story:`<h1>Our story</h1><p>At KeychainCornerByT, I make beaded keychains by hand. I love pairing soft colors with an unexpected detail, like a tiny flower or a swirl of blue.</p><p>This preview uses illustrated sample designs. My actual collection will be available after testing.</p>`,
  faq:`<h1>Frequently asked questions</h1><details open><summary>Can I buy a keychain today?</summary><p>This is a test store. The designs, prices and stock are examples. No orders will ship.</p></details><details><summary>How much is shipping?</summary><p>The sample rate is $4.50 per US order. Practice checkout uses 8% example tax. Final shipping and tax settings are pending.</p></details><details><summary>Do I need an account?</summary><p>Shoppers can check out as guests. Save favorites using the heart buttons on this device.</p></details>`,
  help:`<h1>Keyboard guide</h1><h2>Shopping</h2><p>Tab moves forward. Shift plus Tab moves back. Use Enter for links and Space for buttons. With JAWS, use H for headings and E to find the search box in browse mode.</p><p>Use arrow keys in filters. Open a product to hear its photo description. Add to cart and follow View cart. Edit a quantity and press Tab to apply. Choose Guest checkout to review the total.</p><h2>Selling</h2><p>Open Seller dashboard in the footer. Use T to find the inventory table. Use Control plus Alt with arrow keys to read cells. Choose Edit or Add product. Enter the price as 14.50. Preview changes, then Save product.</p><p>Open Orders and choose an order number for details. Export CSV for Excel downloads the inventory.</p>${link('Seller dashboard','seller')}`
 }
 main.innerHTML=`<div class="page">${pages[view]}<p class="actions">${back}</p></div>`
}
function lock(){
 main.innerHTML=`<div class="page"><h1>Seller sign-in</h1>${catalog.identified?`<form id="login"><label class="field">Six-digit authenticator code<input name="code" inputmode="numeric" autocomplete="one-time-code" required pattern="[0-9]{6}"></label><button>Unlock dashboard</button></form>`:catalog.access?'<a href="/owner/#seller">Seller sign-in with Cloudflare Access</a>':'<a target="_top" href="/signin-with-chatgpt?return_to=%2F%23seller">Sign in with ChatGPT</a>'}</div>`
 if($('#login'))$('#login').onsubmit=async e=>{e.preventDefault();try{await api('unlock',{code:e.target.elements.code.value});render()}catch(err){error(err)}}
}
let afterSave
async function render(){
 const seq=++revision;clear()
 ;[view,code]=(location.hash.slice(1)||'shop').split('/')
 if(view==='main'){view='shop';history.replaceState(null,'','#shop')}
 for(const a of document.querySelectorAll('nav a')){if(a.hash==='#'+view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}
 try{
  const data=await api('catalog')
  if(seq!==revision)return
  catalog=data;products=data.products;persist()
  if(data.access&&!location.pathname.startsWith('/owner/'))$('footer a').href='/owner/#seller'
  $('#status').textContent=''
  if(['seller','orders','edit'].includes(view)){
   if(!data.seller){inventory=[];orders=[];draft=null;lock()}
   else if(view==='orders'){orders=await api('orders');sales()}
   else{
    inventory=(await api('inventory')).products
    if(view==='seller')dashboard()
    else editor(code==='new'?{photos:[],low:2}:record(code))
   }
  }else if(['shop','saved'].includes(view))shop()
  else if(view==='cart')bag()
  else if(view==='product')detail(product(code))
  else if(['receipt','cancel'].includes(view))await receipt()
  else if(['story','faq','help'].includes(view))info()
  else missing()
  if(seq!==revision)return
  focusHeading()
  if(afterSave&&view==='seller'){
   $('#edit-'+afterSave)?.focus()
   const confirmation=document.createElement('p');confirmation.className='message';confirmation.textContent='Saved '+record(afterSave).name+' at '+money(record(afterSave).price)+'. '+record(afterSave).stock+' available.'; $('h1').after(confirmation)
   announce('Product saved. '+record(afterSave).name+', '+money(record(afterSave).price)+', '+record(afterSave).stock+' available.')
   afterSave=null
  }
 }catch(err){main.innerHTML='<h1>Unable to load</h1>'+btn('Try again','refresh');error(err)}
}
main.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-act]')
 if(!b||b.getAttribute('aria-disabled')==='true')return
 clear()
 const {act,id}=b.dataset,p=product(id),i=Number(id)
 b.setAttribute('aria-disabled','true')
 try{
  if(act==='angle'){
   const f=product(code).photos[i];$('#angle').innerHTML=photo(f)
   for(const el of document.querySelectorAll('[data-act=angle]'))el.setAttribute('aria-pressed',String(el===b))
   announce(f.alt)
  }
  if(act==='reset'){filters={q:'',style:'',avail:'',sort:''};shop();$('input[type=search]').focus()}
  if(act==='like'){
   const was=saved.includes(id)
   saved=was?saved.filter(k=>k!==id):[...saved,id];persist()
   b.setAttribute('aria-pressed',String(!was))
   if(view==='saved'){shop();focusHeading()}else if(view==='product')b.textContent=was?'Save keychain':'Saved. Remove from favorites'
   announce(p.name+(was?' removed from saved items.':' saved.'))
  }
  if(act==='add'){
   const qty=Number($('#qty')?.value??1),l=cart.find(v=>v.id===id)
   if(!Number.isInteger(qty)||qty<1||(l?.qty||0)+qty>p.stock)throw Error('Quantity for '+p.name+' exceeds stock or is invalid. '+p.stock+' available, '+(l?.qty||0)+' already in cart.')
   if(l)l.qty+=qty;else cart.push({id,qty,price:p.price})
   persist();$('#added-'+id).innerHTML=`<p class="actions">Added. ${view==='product'?'':link('View cart','cart')}</p>`
   announce(qty+' '+p.name+' added. Cart quantity '+$('#count').textContent+'.')
  }
  if(act==='remove'||act==='accept'){
   const name=product(cart[i].id)?.name||'Item'
   if(act==='remove')cart.splice(i,1);else cart[i].price=product(cart[i].id).price
   persist();bag()
   const next=document.querySelectorAll('[data-act=remove]')[Math.min(i,cart.length-1)]
   if(next)next.focus();else focusHeading()
   announce(name+(act==='remove'?' removed.':' price accepted.')+' Cart quantity '+$('#count').textContent+'.')
  }
  if(act==='checkout'){
   const res=await api('checkout',{items:cart})
   sessionStorage.setItem(scope+'order',res.id)
   if(res.url)location.assign(res.url);else go('receipt/'+res.id)
  }
  if(['paid','failed','cancelled'].includes(act)){await api('receipt',{id:code,action:act});await render()}
  if(act==='refresh')await render()
  if(act==='csv')csv()
  if(act==='demonstrate'&&typeof demonstration==='function'){
   const out=$('#demo-results')
   out.textContent='Running practice checkouts.'
   const steps=await demonstration()
   out.innerHTML='<h3 tabindex="-1">Three practice tests passed</h3><ol>'+steps.map(s=>'<li>'+esc(s)+'</li>').join('')+'</ol>'
   out.querySelector('h3').focus()
   announce('Three practice tests passed. Read the numbered results below.')
  }
  if(act==='logout'){await api('logout');inventory=[];orders=[];draft=null;go('seller')}
  if(act==='back'){editor(draft);focusHeading()}
  if(act==='save'){afterSave=(await api('save',draft)).id;draft=null;go('seller')}
 }catch(err){if(act==='checkout'&&err.status===409)await render();error(err)}
 finally{b.removeAttribute('aria-disabled')}
})
main.addEventListener('change',e=>{
 const input=e.target
 if(!input.hasAttribute('data-qty'))return
 clear()
 const i=Number(input.dataset.qty),l=cart[i],qty=Number(input.value)
 if(!input.validity.valid||qty<1){input.value=l.qty;error('Quantity for '+product(l.id).name+' must be a whole number from 1 to '+input.max+'.');return}
 l.qty=qty;persist();bag();$('input[data-qty="'+i+'"]').focus()
 announce('Quantity updated to '+qty+'. '+$('.grand').innerText)
})
$('.skip').onclick=e=>{e.preventDefault();main.focus()}
window.addEventListener('hashchange',render)
window.addEventListener('pageshow',e=>{if(e.persisted)render()})
setInterval(async()=>{
 if(document.hidden||!['shop','saved','cart','product'].includes(view))return
 const seq=revision
 try{
  const data=await api('catalog')
  if(seq!==revision||JSON.stringify(data.products)===JSON.stringify(products))return
 const changes=products.flatMap(p=>{
  const updated=data.products.find(x=>x.id===p.id)
  if(!updated)return [p.name+' is no longer available.']
  if(p.price===updated.price&&p.stock===updated.stock)return []
  return [updated.name+'. '+stock(updated)+'. '+money(updated.price)+'.']
 })
  if(document.activeElement?.matches('input,select,textarea')||document.activeElement?.closest('#main a'))return
  const active=document.activeElement,act=active.dataset.act,id=active.dataset.id
  products=data.products
  if(view==='cart')bag();else if(view==='product')detail(product(code));else shop()
  if(act){
   const replacement=Array.from(document.querySelectorAll('[data-act]')).find(el=>el.dataset.act===act&&el.dataset.id===id)
   if(replacement&&!replacement.disabled)replacement.focus()
   else focusHeading()
  }
  announce('Inventory updated. '+changes.join(' '))
 }catch{}
},20000)
render()

