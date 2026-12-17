import {mkdirSync, readFileSync, writeFileSync, copyFileSync, existsSync} from 'node:fs'
for (const sub of ['server','.openai']) mkdirSync('dist/'+sub,{recursive:true})
const assets={}
for (const name of ['index.html','shop.css','app.js','samples.png']) {
  assets['/'+name]=readFileSync('assets/'+name,name.endsWith('png')?'base64':'utf8')
}
if(existsSync('.openai/hosting.json'))copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
else writeFileSync('dist/.openai/hosting.json',JSON.stringify({d1:'DB',r2:null}))
writeFileSync('dist/server/index.js','const assets='+JSON.stringify(assets)+';\n'+readFileSync('worker/index.js','utf8'))
