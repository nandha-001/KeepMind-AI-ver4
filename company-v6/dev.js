import './build.js'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import http from 'node:http'
const db=new DatabaseSync(':memory:')
for(const f of fs.readdirSync('drizzle').sort())db.exec(fs.readFileSync('drizzle/'+f,'utf8'))
const DB={prepare(sql){const s=db.prepare(sql);let a=[];return {bind(...v){a=v;return this},first:()=>s.get(...a),all:()=>({results:s.all(...a)}),run:()=>{const r=s.run(...a);return {...r,meta:{changes:Number(r.changes)}}}}},async batch(statements){db.exec('BEGIN');try{const out=statements.map(s=>s.run());db.exec('COMMIT');return out}catch(e){db.exec('ROLLBACK');throw e}}}
const app=(await import('./dist/server/index.js')).default
export {app,DB}
if(process.argv[1].endsWith('dev.js'))http.createServer(async(q,r)=>{let body='';for await(const x of q)body+=x
const h=new Headers(q.headers);for(const key of [...h.keys()])if(key.startsWith('oai-authenticated-user-'))h.delete(key);const origin=h.get('origin');const host=h.get('host')||'localhost';const requestOrigin=origin&&new URL(origin).host===host?origin:'http://'+host;const out=await app.fetch(new Request(requestOrigin+q.url,{method:q.method,headers:h,body:body||undefined}),{DB})
r.writeHead(out.status,Object.fromEntries(out.headers));r.end(await out.text())}).listen(Number(process.argv.includes('--port')?process.argv[process.argv.indexOf('--port')+1]:process.env.PORT||5173),'0.0.0.0')
