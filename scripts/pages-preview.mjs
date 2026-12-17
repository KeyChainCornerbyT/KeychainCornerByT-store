// Public catalog preview. Keep the private practice app and payment code out of the upload.
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
const read = f => readFileSync(f,'utf8')
const out='dist/pages/'
mkdirSync(out,{recursive:true})
const write=(f,s)=>writeFileSync(out+f,s)
const server=read('worker/index.js')
const seed=server.slice(server.indexOf('const seeds='),server.indexOf('const now='))
const init=server.slice(server.indexOf('const bind='),server.indexOf('async function mac'))
assert.ok(seed && init)
let html=read('assets/index.html').replace(/<a href="#seller">.*?<\/a>/,'')
  .replace('<title>KeychainCornerByT</title>','<meta name="robots" content="noindex"><title>KeychainCornerByT | Sample shop</title>')
  .replace(/<div class="notice">.*?<\/div>/,'<div class="notice">Sample shop. Explore the designs and try the cart. Checkout is closed.</div>')
assert.ok(!html.includes('#seller'))
const app=read('assets/app.js')
  .replace(/function summary\(o\)[\s\S]*?(?=function missing\()/,'')
  .replace(/function lock\(\)[\s\S]*?(?=async function render\()/,'')
  .replace(/  if\(data.access[\s\S]*?\}else if\(\['shop','saved'\]/,"  $('#status').textContent=''\n  if(['shop','saved']")
  .replace(/  else if\(\['receipt','cancel'\].*\n/,'')
  .replace(/  if\(afterSave[\s\S]*?afterSave=null\s*\}/,'')
  .replace(/  if\(act==='checkout'\)[\s\S]*?(?= \}catch\(err\)\{if\(act)/,"  if(act==='refresh')await render()\n")
  .replace(/ if\(e.status===403&&catalog.*\n/,'')
  .replace(/Choose Guest checkout to review the total\..*?\x60/,'This preview stops at the cart. No payment information is needed.</p>'+String.fromCharCode(96))
  .replace('Shoppers can check out as guests.', 'You can browse without signing in. Checkout is closed.')
  .replace("const demo=catalog.mode==='demo',tax=demo?Math.round(subtotal*.08):null","const demo=true,tax=Math.round(subtotal*.08)")
  .replace('provider:catalog.mode',"provider:'demo'")
  .replace('Order summary', 'Sample order summary')
  .replace('Practice checkout. No payment details needed.', 'Checkout is closed. Shipping and tax are examples.')
  .replace(/\$\{btn\('Guest checkout'.*?\)\}/,'')
  .replace('At checkout','Unavailable')
assert.ok(app.includes('This preview stops') && app.includes('function bag()') && !app.includes('function dashboard()'))
write('index.html',html)
write('app.js',app)
for(const f of ['shop.css','samples.png'])copyFileSync('assets/'+f,out+f)
write('_worker.js',seed+init+String.raw`
const headers={
 'Content-Security-Policy':"default-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
 'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex'
}
export default {async fetch(req,env){
 const url=new URL(req.url), path=url.pathname
 if(url.protocol!=='https:'){url.protocol='https:';return Response.redirect(url.href,308)}
 if(['GET','HEAD'].includes(req.method)&&['/','/index.html','/shop.css','/app.js','/samples.png'].includes(path)){
   const asset=await env.ASSETS.fetch(req)
   const r=new Response(asset.body,asset)
   for(const [k,v] of Object.entries(headers))r.headers.set(k,v)
   return r
 }
 if(req.method==='POST' && path==='/catalog' && req.headers.get('origin')===url.origin && req.headers.get('content-type')==='application/json'){
  let products
  if(env.DB){
   await init(env.DB)
   const rows=await env.DB.prepare("SELECT id,name,description,style,price,stock,photos FROM products WHERE archived=0 AND id IN ('bloom','tide','lilac','sage') ORDER BY rowid").all()
   products=rows.results.map(p=>({...p,photos:JSON.parse(p.photos)}))
  }else products=seeds.map(([id,,name,description,style,price,stock,,alt],i)=>({id,name,description,style,price,stock,photos:[{src:'sample'+i,alt}]}))
  return Response.json({mode:'closed',seller:false,identified:false,access:false,local:false,products},{headers:{...headers,'Cache-Control':'no-store','X-Catalog':env.DB?'test-db':'sample'}})
 }
 return Response.json({error:'Unavailable in the sample shop.'},{status:403,headers})
}}
`)
