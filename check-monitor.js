import {app,DB} from './dev.js'
import assert from 'node:assert/strict'
let cookie=''
async function call(path,body,status=200){
 const r=await app.fetch(new Request('https://local'+path,{method:body?'POST':'GET',headers:{origin:'https://local',cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}),{DB})
 assert.equal(r.status,status)
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 return r.json()
}
async function user(name){
 cookie=''
 const {key}=await call('/account',{name,action:'register'})
 await call('/account',{name,key,action:'login'})
}
await user('tester1')
const base='a'.repeat(40),head='b'.repeat(40)
const project={name:'test/repo',revision:base,source:'GitHub',files:[{path:'a.py',deps:[],symbols:[],lines:1}]}
const {id}=await call('/api',{kind:'import',project})
const url='/api?id='+id,watch=async(action,status)=>(await call(url,{kind:'watch',action},status)).watch
await call(url,{kind:'note',path:'a.py',question:'why?',note:'A note with some steps.',checkpoint:'run tests'})
await watch('enable')
let rev=base
global.fetch=async url=>Response.json(url.includes('per_page')?[{sha:rev,commit:{tree:{sha:rev}}}]:url.includes('trees')?{tree:[{type:'blob',path:'a.py',sha:url.includes(base)?base:head}]}:{commit:{tree:{sha:base}}})
assert.equal((await watch('run')).history[0].alerts.length,0)
rev=head
await app.scheduled({},{DB})
const w=(await call(url)).watch
assert.equal(w.history[0].source,'Scheduled')
assert.equal(w.history[0].alerts[0][1],'File changed')
global.fetch=async()=>new Response('',{status:403})
assert.equal((await watch('run')).history[0].error,'GitHub HTTP 403')
await watch('pause')
await app.scheduled({},{DB})
assert.equal((await watch('refresh')).history.length,3)
assert.equal((await call(url)).notes.length,1)
await user('tester2')
await watch('refresh',400)
console.log('scheduled, manual, change, failure, pause, isolation passed')
