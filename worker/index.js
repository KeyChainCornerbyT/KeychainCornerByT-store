// No live-payment switch. The Stripe adapter accepts test keys and test sessions only.
const seeds=[
 ['bloom','DA-01','Peach Blossom','A pink daisy with a sunny center sits between soft peach and rose beads. The faceted beads add a little texture.','Floral',1450,8,2,'Pink daisy between round and faceted peach and rose beads, with a gold-tone ring, swivel clasp and cream cord knot.'],
 ['tide','OC-02','Ocean Swirl','A marbled blue bead meets sky blue, deep navy, white and a touch of natural wood.','Classic',1200,1,2,'Flat lay of a gold-tone clip, blue and white marbled bead, wood grain and navy geometric bead on cream cord.'],
 ['lilac','BF-03','Lilac Flutter','A lavender butterfly with raised wing details, framed by two pearl-white beads.','Butterfly',1600,4,1,'Lilac butterfly, pearl-white beads and lavender ends hang from a gold-tone ring and clip, finished with a cream knot.'],
 ['sage','DA-04','Sage Meadow','Soft sage petals, speckled cream beads and warm wood tones make a quiet floral combination.','Floral',1450,0,2,'Sage daisy with cream center, wooden and speckled beads on a knotted cord with a gold-tone clasp.']
]
const now=()=>Math.floor(Date.now()/1000), uuid=()=>crypto.randomUUID()
const enc=s=>new TextEncoder().encode(s), hex=a=>[...a].map(x=>x.toString(16).padStart(2,'0')).join('')
const json=(data,status=200,headers={})=>Response.json(data,{status,headers})
function check(value,message='Invalid request.',status=400){
 if(!value)throw Object.assign(new Error(message),{status})
}
const bind=(db,sql,...args)=>db.prepare(sql).bind(...args)
async function init(db){
 if(await db.prepare('SELECT id FROM initialized').first())return
 await db.batch([...seeds.map(([...p],i)=>{
   const alt=p.pop()
   return bind(db,'INSERT OR IGNORE INTO products VALUES(?,?,?,?,?,?,?,?,0,?,1)',...p,JSON.stringify([{src:'sample'+i,alt}]))
 }),db.prepare('INSERT OR IGNORE INTO initialized VALUES (1)')])
}
async function mac(key,message,hash='SHA-256'){
 const k=await crypto.subtle.importKey('raw',key,{name:'HMAC',hash},false,['sign'])
 return new Uint8Array(await crypto.subtle.sign('HMAC',k,message))
}
function same(a,b){
 if(typeof a!=='string'||a.length!==b.length)return false
 let v=0
 for(let i=0;i<b.length;i++)v|=a.charCodeAt(i)^b.charCodeAt(i)
 return v===0
}
async function seal(value,key){
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const k=await crypto.subtle.importKey('raw',Uint8Array.from(key.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['encrypt'])
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv},k,enc(JSON.stringify(value)))
 return btoa(String.fromCharCode(...iv,...new Uint8Array(bytes)))
}
async function unseal(value,key){
 const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0))
 const k=await crypto.subtle.importKey('raw',Uint8Array.from(key.match(/../g),x=>parseInt(x,16)),'AES-GCM',false,['decrypt'])
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12)},k,bytes.slice(12))))
}
// On direct Cloudflare deployments, only /owner/* is behind Cloudflare Access.
async function identity(req,e){
 const u=new URL(req.url)
 if(e.ACCESS_TEAM){
  if(!u.pathname.startsWith('/owner/'))return null
  try{
   const team=e.ACCESS_TEAM
   if(!/^[a-z0-9-]+$/.test(team)||!e.ACCESS_AUD)return null
   const issuer='https://'+team+'.cloudflareaccess.com'
   const parts=(req.headers.get('Cf-Access-Jwt-Assertion')||'').split('.')
   if(parts.length!==3)return null
   const bytes=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
   const decode=s=>JSON.parse(new TextDecoder().decode(bytes(s)))
   const [header,claim]=parts.slice(0,2).map(decode)
   if(header.alg!=='RS256'||claim.iss!==issuer||!Array.isArray(claim.aud)||!claim.aud.includes(e.ACCESS_AUD)||!Number.isFinite(claim.exp)||claim.exp<=now()||claim.nbf>now()||!claim.sub)return null
   const keys=await (await fetch(issuer+'/cdn-cgi/access/certs',{cf:{cacheTtl:300,cacheEverything:true}})).json()
   const jwk=keys.keys.find(k=>k.kid===header.kid&&k.kty==='RSA')
   const key=await crypto.subtle.importKey('jwk',jwk,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify'])
   if(await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,bytes(parts[2]),enc(parts[0]+'.'+parts[1])))return claim.sub
  }catch{}
  return null
 }
 if(e.SITES_IDENTITY==='enabled'&&u.hostname.endsWith('.chatgpt.site'))return req.headers.get('oai-authenticated-user-id')
 return null
}
async function authorize(req,env,body,path,local,id){
 if(local)return true
 if(!id||id!==env.OWNER_ID||!env.SESSION_SECRET||env.SESSION_SECRET.length<32||!/^[A-Z2-7]{32}$/.test(env.TOTP_SECRET))return false
 const sign=async stamp=>hex(await mac(enc(env.SESSION_SECRET),enc(id+'|'+stamp)))
 const cookie='__Host-seller=',flags='; HttpOnly; Secure; Path=/; SameSite=Strict; Max-Age='
 if(path==='/logout'){
  await bind(env.DB,'UPDATE auth SET session_id=NULL WHERE identity=?',id).run()
  return json({},200,{'Set-Cookie':cookie+flags+0})
 }
 if(path==='/unlock'){
  const db=env.DB,t=now(),step=Math.floor(t/30)
  const r=await bind(db,`INSERT INTO auth(identity,tries,since,used) VALUES(?,1,?,0) ON CONFLICT(identity) DO UPDATE SET
   tries=CASE WHEN since<? THEN 1 ELSE tries+1 END,since=CASE WHEN since<? THEN ? ELSE since END RETURNING tries`,id,t,t-300,t-300,t).first()
  check(r.tries<=6,'Too many codes. Wait five minutes and try again.',429)
  const bits=[...env.TOTP_SECRET].map(c=>'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(c).toString(2).padStart(5,'0')).join('')
  const key=Uint8Array.from(bits.match(/.{8}/g),s=>parseInt(s,2))
  let matched=0
  for(const n of [step-1,step,step+1]){
   const msg=new Uint8Array(8)
   new DataView(msg.buffer).setUint32(4,n)
   const h=await mac(key,msg,'SHA-1')
   const code=(new DataView(h.buffer).getUint32(h[19]&15)&2147483647)%1000000
   if(same(body.code,String(code).padStart(6,'0')))matched=n
  }
  const session=t+'-'+uuid()
  check(matched&&(await bind(db,'UPDATE auth SET used=?,tries=0,session_id=? WHERE identity=? AND used<?',matched,session,id,matched).run()).meta.changes,'Code incorrect or already used. Enter a new code.',403)
  return json({},200,{'Set-Cookie':cookie+session+'.'+await sign(session)+flags+1800})
 }
 const [,stamp,sig]=req.headers.get('cookie')?.match(/(?:^|; )__Host-seller=(\d+-[a-f0-9-]{36})\.([a-f0-9]{64})(?:;|$)/)||[]
 if(!stamp||now()-Number(stamp.split('-')[0])>=1800||!same(sig,await sign(stamp)))return false
 return !!await bind(env.DB,'SELECT 1 FROM auth WHERE identity=? AND session_id=?',id,stamp).first()
}
async function save(db,p){
 const short=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n
 check(short(p.name,80),'Name is required. Use up to 80 characters.')
 check(/^[a-z0-9][a-z0-9_-]{0,29}$/i.test(p.sku||''),'SKU must begin with a letter or number.')
 check(short(p.style,40)&&short(p.description,800),'Enter a style and description.')
 check(Number.isInteger(p.price)&&p.price>=50&&p.price<=999999,'Price must be $0.50 to $9,999.99.')
 for(const k of ['stock','low'])check(Number.isInteger(p[k])&&p[k]>=0&&p[k]<=9999,'Stock and low-stock threshold must be whole numbers from 0 to 9,999.')
 check(Array.isArray(p.photos)&&p.photos.length&&p.photos.length<=3,'Choose one to three photos.')
 const statements=[]
 const photos=p.photos.map(({src,alt})=>{
  check(short(alt,300),'Describe each photo in up to 300 characters.')
  if(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+\/=]+$/.test(src)&&src.length<700000){
    const file=uuid()
    statements.push(bind(db,'INSERT INTO images VALUES(?,?)',file,src.split(',')[1]))
    src='/image/'+file
  }
  check(/^(sample[0-3]|\/image\/[a-f0-9-]{36})$/.test(src),'Choose a valid JPEG, PNG or WebP photo under 500 KB after resizing.')
  return {src,alt}
 })
 const fields=[p.sku,p.name,p.description,p.style,p.price,p.stock,p.low,p.archived?1:0,JSON.stringify(photos)]
 const id=p.id||uuid()
 statements.push(p.id?bind(db,'UPDATE products SET sku=?,name=?,description=?,style=?,price=?,stock=?,low=?,archived=?,photos=?,revision=revision+1 WHERE id=? AND revision=?',...fields,id,p.revision):
  bind(db,'INSERT INTO products VALUES(?,?,?,?,?,?,?,?,?,?,1)',id,...fields))
 try{
  check((await db.batch(statements)).at(-1).meta.changes,'Inventory changed. Reopen this product before editing.',409)
 }catch(e){if(/unique/i.test(e.message))check(false,'SKU already exists. Choose another SKU.',409);throw e}
 return json({id})
}
const order=(db,id)=>bind(db,'SELECT * FROM orders WHERE id=?',id).first()
async function finish(db,o,state,extra={}){
 // Credits are conditional on the same pending row inside one atomic batch.
 const q=[]
 if(state!=='paid')for(const line of JSON.parse(o.lines)){
   q.push(bind(db,`UPDATE products SET stock=stock+?,revision=revision+1 WHERE id=?
       AND EXISTS(SELECT 1 FROM orders WHERE id=? AND state='reserved')`,line.qty,line.id,o.id))
 }
 q.push(bind(db,`UPDATE orders SET state=?,tax=coalesce(?,tax),total=coalesce(?,total),buyer=? WHERE id=? AND state='reserved'`,state,extra.tax??null,extra.total??null,extra.buyer??null,o.id))
 await db.batch(q)
 return order(db,o.id)
}
function stripeReady(e){return /^sk_test_/.test(e.STRIPE_KEY)&&/^whsec_/.test(e.WEBHOOK_SECRET)&&/^[a-f0-9]{64}$/i.test(e.DATA_KEY)}
async function stripe(e,endpoint,params,id){
 check(stripeReady(e),'Stripe test mode is unavailable.',503)
 const headers={Authorization:'Bearer '+e.STRIPE_KEY,'Stripe-Version':'2025-03-31.basil'}
 if(id)headers['Idempotency-Key']=id
 const res=await fetch('https://api.stripe.com/v1/checkout/sessions'+endpoint,{headers,method:params?'POST':'GET',body:params?new URLSearchParams(params):undefined})
 check(res.ok,'Stripe could not confirm this session. Try again shortly.',502)
 const s=await res.json()
 check(s.livemode===false,'Only test payments are allowed.',403)
 return s
}
async function sync(e,o,reason){
 if(o.state!=='reserved')return o
 if(o.provider==='demo')return o.expires<=now()?finish(e.DB,o,'expired'):o
 if(!o.session)return o.expires<now()-60?finish(e.DB,o,'expired'):o
 let s=await stripe(e,'/'+o.session)
 check(s.metadata?.order===o.id&&s.id===o.session,'Session mismatch.',409)
 if(s.status==='open'&&reason)s=await stripe(e,'/'+o.session+'/expire',{})
 if(s.status==='expired'||(s.status==='complete'&&s.payment_status==='unpaid'&&reason==='failed'))return finish(e.DB,o,reason||'expired')
 if(s.status==='complete'&&s.payment_status==='paid'){
   const tax=s.total_details?.amount_tax
   check(s.currency==='usd'&&s.amount_subtotal===o.subtotal&&Number.isInteger(tax)&&s.amount_total===o.subtotal+o.shipping+tax,'Review the session totals.',409)
   const buyer=await seal({email:s.customer_details?.email,shipping:s.collected_information?.shipping_details||s.shipping_details},e.DATA_KEY)
   return finish(e.DB,o,'paid',{tax,total:s.amount_total,buyer})
 }
 return o
}
async function checkout(e,items,origin,demo){
 check(demo||stripeReady(e),'Checkout is disabled until Stripe test setup is complete.',503)
 check(Array.isArray(items)&&items.length&&items.length<=25&&new Set(items.map(l=>l.id)).size===items.length,'Review your cart.')
 const db=e.DB,id=uuid(),created=now(),expires=created+1860,lines=[],statements=[]
 for(const item of items){
   const p=await bind(db,'SELECT * FROM products WHERE id=?',item.id).first()
   const {qty}=item
   check(p&&!p.archived&&Number.isInteger(qty)&&qty>0&&qty<=p.stock&&p.price===item.price,'Price or stock changed. Review your cart.',409)
   lines.push({id:p.id,sku:p.sku,name:p.name,price:p.price,qty})
   // A failed CHECK rolls back every line and the order. Products can only be archived.
   statements.push(bind(db,`UPDATE products SET stock=CASE WHEN revision=? AND archived=0 AND price=? THEN stock-? ELSE -1 END,revision=revision+1 WHERE id=?`,p.revision,p.price,qty,p.id))
 }
 const subtotal=lines.reduce((n,l)=>n+l.price*l.qty,0),shipping=450,tax=demo?Math.round(subtotal*.08):null
 check(subtotal<99000000,'Split this order into smaller purchases.')
 statements.push(bind(db,`INSERT INTO orders VALUES(?,'reserved',?,?,?,?,?,?,?,?,NULL,NULL)`,id,created,expires,JSON.stringify(lines),subtotal,shipping,tax,demo?subtotal+shipping+tax:null,demo?'demo':'stripe'))
 try{await db.batch(statements)}catch(err){if(/constraint/i.test(err.message))check(false,'Stock changed. Review your cart.',409);throw err}
 if(demo)return json({id})
 const params={mode:'payment','payment_method_types[0]':'card','metadata[order]':id,'payment_intent_data[metadata][order]':id,
  success_url:origin+'/#receipt/'+id,cancel_url:origin+'/#cancel/'+id,expires_at:expires,
  'shipping_address_collection[allowed_countries][0]':'US','automatic_tax[enabled]':'true',
  'shipping_options[0][shipping_rate_data][type]':'fixed_amount','shipping_options[0][shipping_rate_data][display_name]':'Standard shipping',
  'shipping_options[0][shipping_rate_data][fixed_amount][amount]':shipping,'shipping_options[0][shipping_rate_data][fixed_amount][currency]':'usd'}
 lines.forEach((l,i)=>{
   const k='line_items['+i+']'
   params[k+'[quantity]']=l.qty
   params[k+'[price_data][currency]']='usd'
   params[k+'[price_data][tax_behavior]']='exclusive'
   params[k+'[price_data][unit_amount]']=l.price
   params[k+'[price_data][product_data][name]']=l.name
 })
 let session
 try{session=await stripe(e,'',params,id)}
 catch(err){
  // No URL has been returned to the shopper. No checkout can start from this request.
  await finish(db,await order(db,id),'failed')
  throw err
 }
 check(/^https:\/\/checkout\.stripe\.com\//.test(session.url)&&session.id.startsWith('cs_test_'),'Invalid test URL.',502)
 await bind(db,'UPDATE orders SET session=? WHERE id=?',session.id,id).run()
 return json({url:session.url,id})
}
async function webhook(e,raw,header){
 check(stripeReady(e),'Unavailable.',503)
 const parts=(header||'').split(','),t=parts.find(s=>s.startsWith('t='))?.slice(2)
 check(Math.abs(now()-Number(t))<=300,'Stale event.')
 const sig=hex(await mac(enc(e.WEBHOOK_SECRET),enc(t+'.'+raw)))
 check(parts.some(p=>same(p,'v1='+sig)),'Invalid signature.')
 const ev=JSON.parse(raw),s=ev.data.object
 check(ev.livemode===false,'Test events only.')
 if(['checkout.session.completed','checkout.session.expired','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','payment_intent.payment_failed'].includes(ev.type)&&s.metadata?.order){
  const o=await order(e.DB,s.metadata.order)
  if(o?.state==='reserved'){
   check(o.session,'Session pending.',503)
   if(ev.type==='payment_intent.payment_failed'){
    const fresh=await stripe(e,'/'+o.session)
    check(fresh.payment_intent===s.id,'Unmatched payment.',409)
   }else check(o.session===s.id,'Session mismatch.',409)
   await sync(e,o,ev.type.endsWith('failed')?'failed':null)
  }
 }
 return json({received:true})
}

async function route(req,e){
 const url=new URL(req.url),ownerRoute=url.pathname.startsWith('/owner/'),path=ownerRoute?url.pathname.slice(6):url.pathname,db=e.DB,local=e.LOCAL_DEMO===true&&url.hostname==='127.0.0.1'
 if(!local&&url.protocol!=='https:')return Response.redirect('https://'+url.host+path,308)
 if(req.method==='GET'){
  const file=path==='/'?'/index.html':path
  if(file.startsWith('/image/')){
   const row=await bind(db,'SELECT data FROM images WHERE id=?',file.slice(7)).first()
   check(row,'Missing photo.',404)
   return new Response(Uint8Array.from(atob(row.data),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/jpeg'}})
  }
  check(Object.hasOwn(assets,file),'Page not found.',404)
  const png=file==='/samples.png'
  return new Response(png?Uint8Array.from(atob(assets[file]),c=>c.charCodeAt(0)):assets[file],{headers:{'Content-Type':png?'image/png':file.endsWith('css')?'text/css':file.endsWith('js')?'text/javascript':'text/html; charset=utf-8','Cache-Control':png?'public,max-age=86400':'no-cache'}})
 }
 check(req.method==='POST'&&Number(req.headers.get('content-length')||0)<2300000)
 if(path==='/webhook'&&!ownerRoute)return webhook(e,await req.text(),req.headers.get('stripe-signature'))
 check(req.headers.get('origin')===url.origin&&req.headers.get('content-type')==='application/json','Use the store page to make changes.',403)
 const body=await req.json()
 const caller=await identity(req,e)
 const auth=await authorize(req,e,body,path,local,caller)
 if(auth instanceof Response)return auth
 const demo=local||(e.PRIVATE_PRACTICE==='enabled'&&auth&&!stripeReady(e))
 if(path==='/catalog'||path==='/inventory'||path==='/orders'){
  if(path!=='/catalog')check(auth,'Seller sign-in required.',403)
  await init(db)
  const stale=await bind(db,"SELECT * FROM orders WHERE state='reserved' AND expires<=? LIMIT 10",now()).all()
  for(const o of stale.results)await sync(e,o).catch(()=>{})
  if(path==='/orders'){
   const data=(await db.prepare('SELECT * FROM orders ORDER BY created DESC,rowid DESC LIMIT 200').all()).results
   return json(await Promise.all(data.map(async o=>({...o,lines:JSON.parse(o.lines),buyer:o.buyer?await unseal(o.buyer,e.DATA_KEY):null}))))
  }
  const cols=path==='/catalog'?'id,name,description,style,price,stock,photos':'*'
  const records=await db.prepare('SELECT '+cols+' FROM products '+(path==='/catalog'?'WHERE archived=0 ':'')+'ORDER BY rowid').all()
  return json({seller:auth,identified:!!caller,access:!!e.ACCESS_TEAM,local,mode:demo?'demo':stripeReady(e)?'stripe':'closed',products:records.results.map(p=>({...p,photos:JSON.parse(p.photos)}))})
 }
 if(path==='/save'){check(auth,'Seller sign-in required.',403);return save(db,body)}
 if(path==='/checkout')return checkout(e,body.items,url.origin,demo)
 if(path==='/receipt'){
  const o=await order(db,body.id)
  check(o&&(!body.action||['cancelled','failed','paid'].includes(body.action)),'Order not found.',404)
  let updated=await sync(e,o,body.action==='cancelled'?'cancelled':null)
  if(o.provider==='demo'&&body.action&&updated.state==='reserved'){
   check(demo,'Test access required.',403)
   updated=await finish(db,o,body.action)
  }
  const {buyer,session,...publicOrder}=updated
  return json({...publicOrder,lines:JSON.parse(o.lines)})
 }
 check(false,'Seller access requires an authorized account and one-time code.',403)
}
export default {async fetch(req,env){
 let res
 try{res=await route(req,env)}catch(err){
  res=json({error:err.status?err.message:'The store could not finish this request. Please try again.'},err.status||500)
 }
 const h=new Headers(res.headers)
 h.set('Content-Security-Policy',"default-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
 h.set('Referrer-Policy','no-referrer')
 h.set('Strict-Transport-Security','max-age=31536000')
 h.set('X-Content-Type-Options','nosniff')
 if(!h.has('Cache-Control'))h.set('Cache-Control','no-store')
 return new Response(res.body,{status:res.status,headers:h})
}}
