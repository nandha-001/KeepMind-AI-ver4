import {app,DB} from './dev.js'
import assert from 'node:assert/strict'
async function call(body,status=200){
const r=await app.fetch(new Request('https://local/drill-api',body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{}),{DB})
assert.equal(r.status,status)
if(r.ok)return r.json()
}
let {services}=await call()
for(let i=0;i<5;i++){
for(const text of services[i].tickets)assert.equal((await call({kind:'classify',text})).i,i)
assert.equal((await call({kind:'suite',i})).events[0].score,80)
for(let j=0;j<3;j++){
const {id,passed}=(await call({kind:'test',i,j})).events[0]
assert.equal(passed,j===[2,0,1,2,1][i])
await call({kind:'approve',id},passed?200:400)
}
assert.equal((await call({kind:'suite',i})).events[0].score,100)
await call({kind:'interview',i,text:'hello'})
}
await call({kind:'repo',text:'repo summary'})
assert.equal((await call()).events[0].text,'repo summary')
console.log('passed')
import fs from 'node:fs'
import vm from 'node:vm'
async function run(data,id='fastapi',status=200){
 const r=await app.fetch(new Request('http://local/api?id='+id,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{}),{DB})
 assert.equal(r.status,status)
 return r.json()
}
let {project}=await run()
const sandbox={project,assert,console}
vm.runInNewContext(fs.readFileSync('client.js','utf8').split("let key='fastapi'")[0]+`
P=project;N=[];index()
assert.equal(F.length,48)
assert.equal(edges,82)
assert.equal(byPath.get('exceptions.py').incoming.length,11)
console.log(benchmark().match(/Top 1[^<]*/)[0])
N=[{path:'exceptions.py',question:'How do I reject a missing order with a 404?',note:'Reject a missing order via HTTPException 404.'}]
index();assert.equal(verified,1)
console.log(benchmark().match(/Top 1[^<]*/)[0])
const parsed=parseFiles([['main.py','from orders import checkout'],['orders.py','def checkout(): pass'],['web/index.ts','import { cart } from "./cart"'],['web/cart.ts','export const cart = 2']],'Orders','Local')
assert.equal(parsed.files[0].deps[0],'orders.py');assert.equal(parsed.files[2].deps[0],'web/cart.ts')
assert.equal(parsed.files[1].symbols[0],'checkout');globalThis.parsed=parsed
`,sandbox)
const {id}=await run({kind:'import',project:sandbox.parsed})
const note={kind:'note',path:'orders.py',note:'Inspect the checkout function to confirm order totals.',question:'Where do I inspect totals?',checkpoint:'Check the returned amount'}
await run(note,id)
assert.equal((await run(null,id)).notes[0].note,note.note)
assert.equal((await run()).notes.length,0)
await run({...note,path:'missing.py'},id,400)
console.log('import, search, notes, isolation and validation passed')
