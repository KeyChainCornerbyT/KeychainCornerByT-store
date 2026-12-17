import './pages-preview.mjs'
import {database} from '../local-db.mjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import worker from '../dist/pages/_worker.js'
const origin='https://preview.example'
const DB=database()
const ASSETS={fetch:async req=>new Response(readFileSync('dist/pages/'+(new URL(req.url).pathname.slice(1)||'index.html')))}
const call=(path,env={DB,ASSETS},source=origin)=>worker.fetch(new Request(origin+path,{method:'POST',headers:{origin:source,'content-type':'application/json'},body:'{}'}),env)
try {
 for(const path of ['/','/app.js','/shop.css','/samples.png']){
  const res=await worker.fetch(new Request(origin+path),{ASSETS})
  assert.ok(res.ok && res.headers.has('Content-Security-Policy'))
  assert.ok((await res.arrayBuffer()).byteLength>1000)
 }
 const sample=await (await call('/catalog',{})).json()
 assert.equal(sample.products.length,4)
 assert.equal(sample.seller,false)
 assert.equal(sample.mode,'closed')
 for(let i=0;i<2;i++)assert.deepEqual(await (await call('/catalog')).json(),sample)
 assert.equal((await call('/catalog',{DB},'https://unrelated.example')).status,403)
 for(const path of ['/owner/inventory','/orders','/inventory','/save','/checkout','/webhook','/receipt','/unlock']){
  assert.equal((await call(path)).status,403)
 }
 assert.equal(DB.prepare('SELECT count(*) AS n FROM orders').first().n,0)
 console.log('PASS: four assets, sample and SQLite catalogs, no orders, closed checkout, private routes denied.')
} finally {DB.close()}
