import {readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
const id=process.env.D1_DATABASE_ID
if(!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id||''))throw new Error('Set D1_DATABASE_ID to the test D1 database ID.')
const config=JSON.parse(readFileSync('wrangler.example.json','utf8'))
config.d1_databases[0].database_id=id
for(const args of [['--check','assets/app.js'],['test.mjs'],['scripts/validate-artifact.mjs']])execFileSync(process.execPath,args,{stdio:'inherit'})
writeFileSync('wrangler.json',JSON.stringify(config,null,2)+'\n',{flag:'wx'})
