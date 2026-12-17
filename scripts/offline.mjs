import {readFileSync,writeFileSync} from 'node:fs'
const read=f=>readFileSync(f,'utf8')
const seeds=read('worker/index.js').split('const now=')[0]
const js=read('assets/app.js').replace(/async function api[\s\S]*?\n}/,()=>seeds+read('scripts/practice.js'))
const page=read('assets/index.html').replace('<link rel="stylesheet" href="/shop.css"><script defer src="/app.js"></script>',()=>'<style>'+read('assets/shop.css')+'</style>').replace('</body>',()=>'<script>const sampleImage="data:image/png;base64,'+readFileSync('assets/samples.png','base64')+'";\n'+js.replace("'/samples.png'","sampleImage")+'</script></body>')
writeFileSync(process.argv[2]||'dist/KeychainCornerByT.html',page)
