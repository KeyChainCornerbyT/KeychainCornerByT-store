import './scripts/build.mjs'
import {database} from './local-db.mjs'
import {createServer} from 'node:http'
const {default:worker}=await import('./dist/server/index.js')
const env={DB:database(process.env.DEMO_DB || 'sample.sqlite'),LOCAL_DEMO:true}
const host='127.0.0.1:4173'
createServer(async(req,res)=>{
 try {
  if(req.headers.host!==host) {res.writeHead(403).end();return}
  const parts=[]
  let size=0
  for await(const part of req){size+=part.length;if(size>2400000){res.writeHead(413).end();return}parts.push(part)}
  const response=await worker.fetch(new Request('http://'+host+req.url,{method:req.method,headers:req.headers,body:parts.length?Buffer.concat(parts):undefined}),env)
  res.writeHead(response.status,Object.fromEntries(response.headers))
  res.end(Buffer.from(await response.arrayBuffer()))
 }catch{res.writeHead(500).end()}
}).listen(4173,'127.0.0.1',()=>console.log('Test shop at http://'+host))

