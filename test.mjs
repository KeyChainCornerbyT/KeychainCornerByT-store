import './scripts/build.mjs'
import {database} from './local-db.mjs'
const {default:worker}=await import('./dist/server/index.js')
import assert from 'node:assert/strict'
import {createHmac} from 'node:crypto'

let count=0
function ok(message){console.log('PASS '+(++count)+'  '+message)}
const db=database(),local={DB:db,LOCAL_DEMO:true},remote={DB:db}
const origin='https://store.example'
async function post(path,input={},env=local,extra={},expected=200){
 const base=env===local?'http://127.0.0.1:4173':origin
 const res=await worker.fetch(new Request(base+'/'+path,{method:'POST',body:JSON.stringify(input),headers:{'Content-Type':'application/json',origin:base,...extra}}),env)
 const data=await res.json()
 assert.equal(res.status,expected,path+': '+JSON.stringify(data).slice(0,160))
 return data
}
const product=async(id='tide')=>(await post('inventory')).products.find(p=>p.id===id)
const stock=async()=> (await product()).stock
const item={id:'tide',price:1200,qty:1},cart={items:[item]}
await post('catalog')
assert.equal(await stock(),1)
await post('inventory',{},remote,{},403)
await post('save',{},remote,{},403)
await post('orders',{},remote,{},403)
await post('checkout',cart,remote,{},503)
await post('checkout',cart,local,{origin:'https://other.example'},403)
ok('Private seller routes denied, unconfigured payments closed, cross-origin write denied')
const testProduct={...await product(),id:undefined,name:'QA daisy',sku:'QA-DEMO',stock:3}
const p=await post('save',testProduct)
let sample=await product(p.id)
await post('save',{...sample,price:1875,stock:6})
assert.equal((await product(p.id)).price,1875)
assert.equal((await product(p.id)).stock,6)
await post('save',sample,local,{},409)
await post('save',{...await product(p.id),archived:true})
assert(!(await post('catalog')).products.some(x=>x.id===p.id))
ok('Add, change price and stock, reject stale edit, archive')
await post('checkout',{items:[{...item,price:100}]},local,{},409)
await post('checkout',{items:[{...item,qty:2}]},local,{},409)
await post('checkout',{items:[item,item]},local,{},400)
assert.equal(await stock(),1)
ok('Rechecked price, available quantity and duplicate lines')
const race=await Promise.all([1,2].map(async n=>{
 const r=await worker.fetch(new Request('http://127.0.0.1/checkout',{method:'POST',body:JSON.stringify(cart),headers:{origin:'http://127.0.0.1','content-type':'application/json'}}),local)
 return {n,status:r.status,...await r.json()}
}))
assert.deepEqual(race.map(r=>r.status).sort(),[200,409])
assert.equal(await stock(),0)
assert.equal((await post('orders')).length,1)
ok('Ocean Swirl last item, shoppers A and B HTTP '+race.map(r=>r.status).join(' and ')+', one reservation, 0 available')
const id=race.find(r=>r.id).id
const charge=async (id,action)=>post('receipt',{id,action})
await Promise.all([charge(id,'failed'),charge(id,'failed')])
assert.equal(await stock(),1)
assert.equal((await charge(id,'paid')).state,'failed')
ok('Failed payment twice, 1 restored, late simulation could not change state')
const cancel=await post('checkout',cart)
await charge(cancel.id,'cancelled')
assert.equal(await stock(),1)
const expire=await post('checkout',cart)
db.prepare('UPDATE orders SET expires=1 WHERE id=?').bind(expire.id).run()
assert.equal(await stock(),1)
assert.equal((await charge(expire.id)).state,'expired')
ok('Canceled and expired reservations each returned exactly one unit')
const sale=await post('checkout',cart)
const receipt=await charge(sale.id,'paid')
assert.equal(receipt.total,1746)
await charge(sale.id,'paid')
await charge(sale.id,'cancelled')
assert.equal(await stock(),0)
await post('save',{...await product(),price:1550,stock:1})
assert.equal((await charge(sale.id)).lines[0].price,1200)
ok('Paid $12.00 + $4.50 shipping + $0.96 sample tax = $17.46. Replay safe and original price preserved')
const env={DB:db,STRIPE_KEY:'sk_test_'+crypto.randomUUID(),WEBHOOK_SECRET:'whsec_'+crypto.randomUUID(),DATA_KEY:Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString('hex')}
let mock
globalThis.fetch=async(url,options)=>{
 assert(url.startsWith('https://api.stripe.com/v1/checkout/sessions'))
 if(options.body?.get('mode')){
  assert.equal(options.body.get('mode'),'payment')
  const order=options.body.get('metadata[order]')
  mock={livemode:false,metadata:{order},id:'cs_test_'+order,status:'open',payment_status:'unpaid',payment_intent:'pi_'+order,url:'https://checkout.stripe.com/example',currency:'usd',amount_subtotal:1550,total_details:{amount_tax:100},amount_total:2100,customer_details:{email:'test@example.invalid'}}
 }else if(url.endsWith('/expire'))mock.status='expired'
 return Response.json(mock)
}
const reserve=()=>post('checkout',{items:[{...item,price:1550}]},env)
async function event(type,valid=true){
 const object=type.startsWith('payment_intent.')?{id:mock.payment_intent,metadata:mock.metadata}:mock
 const payload={type,livemode:false,data:{object}}
 const t=Math.floor(Date.now()/1000)
 const sig=createHmac('sha256',env.WEBHOOK_SECRET).update(t+'.'+JSON.stringify(payload)).digest('hex')
 return post('webhook',payload,env,{'stripe-signature':'t='+t+',v1='+(valid?sig:'bad')},valid?200:400)
}
let stripeOrder=await reserve()
await event('checkout.session.completed',false)
await event('checkout.session.completed')
assert.equal((await post('receipt',{id:stripeOrder.id},env)).state,'reserved')
ok('Mock Stripe, invalid signature rejected and unpaid session kept unfulfilled')
await event('payment_intent.payment_failed')
await event('payment_intent.payment_failed')
assert.equal(await stock(),1)
assert.equal((await post('receipt',{id:stripeOrder.id},env)).state,'failed')
ok('Mock Stripe, decline closed session, duplicate event did not double-credit')
stripeOrder=await reserve()
await post('receipt',{id:stripeOrder.id,action:'cancelled'},env)
await event('checkout.session.expired')
assert.equal(await stock(),1)
ok('Mock Stripe, cancellation followed by expiry released once')
stripeOrder=await reserve()
mock.status='complete';mock.payment_status='paid'
await Promise.all([event('checkout.session.completed'),event('checkout.session.completed')])
await event('checkout.session.completed')
assert.equal(await stock(),0)
const row=db.prepare('SELECT * FROM orders WHERE id=?').bind(stripeOrder.id).first()
assert.equal(row.state,'paid')
assert.equal(row.total,2100)
assert(!row.buyer.includes('test@example.invalid'))
assert(!('buyer' in await post('receipt',{id:row.id},env)))
ok('Mock Stripe, repeated signed success, verified totals, one debit, encrypted customer field omitted from guest receipt')
const sellerEnv={DB:db,OWNER_ID:'owner-for-test',SITES_IDENTITY:'enabled',TOTP_SECRET:'A'.repeat(32),SESSION_SECRET:crypto.randomUUID()}
const sellerCall=async(path,body={},cookie='',user=sellerEnv.OWNER_ID)=>worker.fetch(new Request('https://qa.example.chatgpt.site/'+path,{method:'POST',body:JSON.stringify(body),headers:{'oai-authenticated-user-id':user,origin:'https://qa.example.chatgpt.site','content-type':'application/json',cookie}}),sellerEnv)
const tick=Buffer.alloc(8)
tick.writeBigUInt64BE(BigInt(Math.floor(Date.now()/30000)))
const digest=createHmac('sha1',Buffer.alloc(20)).update(tick).digest()
const code=String((digest.readUInt32BE(digest[19]&15)&2147483647)%1000000).padStart(6,'0')
assert.equal((await sellerCall('inventory')).status,403)
const unlocked=await sellerCall('unlock',{code})
assert.equal(unlocked.status,200)
const cookie=unlocked.headers.get('set-cookie').split(';')[0]
assert.equal((await sellerCall('unlock',{code})).status,403)
assert.equal((await sellerCall('inventory',{},cookie)).status,200)
assert.equal((await sellerCall('orders',{},cookie,'someone-else')).status,403)
assert.equal((await sellerCall('orders',{},cookie+'0')).status,403)
assert.equal((await sellerCall('logout',{},cookie)).status,200)
assert.equal((await sellerCall('inventory',{},cookie)).status,403)
ok('Simulated trusted identity required a second factor. Replayed code, other identity and altered cookie denied')
await post('checkout',cart,{...env,STRIPE_KEY:'sk_live_'+crypto.randomUUID()},{},503)
ok('Live-mode key rejected')
db.close()
console.log('Only local SQLite and simulated provider responses. No charges or network payments.')


