import './build.js'
import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
import http from 'node:http'
const db=new DatabaseSync(':memory:')
db.exec(fs.readFileSync('schema.sql','utf8'))
const DB={prepare(sql){const s=db.prepare(sql);let a=[];return {bind(...v){a=v;return this},first:()=>s.get(...a),all:()=>({results:s.all(...a)}),run:()=>s.run(...a)}}}
const app=(await import('./worker.js')).default
export {app,DB}
if(process.argv[1].endsWith('dev.js'))http.createServer(async(q,r)=>{let body='';for await(const x of q)body+=x
const out=await app.fetch(new Request('http://'+q.headers.host+q.url,{method:q.method,headers:q.headers,body:body||undefined}),{DB})
r.writeHead(out.status,Object.fromEntries(out.headers));r.end(await out.text())}).listen(Number(process.argv.includes('--port')?process.argv[process.argv.indexOf('--port')+1]:process.env.PORT||5173),'127.0.0.1')
