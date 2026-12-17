import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
export function database(file=':memory:'){
 const db=new DatabaseSync(file)
 db.exec('PRAGMA busy_timeout=5000')
 if(!db.prepare('PRAGMA user_version').get().user_version){
   db.exec('BEGIN;'+readFileSync('drizzle/0000_store.sql','utf8')+'PRAGMA user_version=1;COMMIT;')
 }
 return {
  prepare(sql){
   const statement=db.prepare(sql)
   let args=[]
   return {bind(...a){args=a;return this},first(){return statement.get(...args)},all(){return {results:statement.all(...args)}},
    run(){return {meta:statement.run(...args)}}}
  },
  batch(statements){
    db.exec('BEGIN IMMEDIATE')
    try {const rows=statements.map(s=>s.run());db.exec('COMMIT');return rows}
    catch(e){db.exec('ROLLBACK');throw e}
  }, close(){db.close()}
 }
}
