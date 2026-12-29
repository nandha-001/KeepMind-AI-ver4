import {app,DB} from './dev.js'
import assert from 'node:assert/strict'
let cookie=''
async function send(path,body,status=200,origin='https://local'){
 const res=await app.fetch(new Request('https://local'+path,{method:body?'POST':'GET',headers:{origin,cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}),{DB})
 assert.equal(res.status,status,path+' HTTP '+res.status)
 return res
}
async function login(name){
 const {key}=await (await send('/account',{name,action:'register'})).json()
 assert.equal(key.length,48)
 await send('/account',{name,action:'register'},409)
 await send('/account',{name,key:'wrong',action:'login'},401)
 let res=await send('/account',{name,key,action:'login'})
 const set=res.headers.get('set-cookie')
 assert.match(set,/HttpOnly/)
 cookie=set.split(';')[0]
}
await send('/api')
await send('/drill-api',null,401)
await send('/api',{kind:'import'},401)
await send('/account',{action:'register',name:'outside'},403,'https://other')
await login('user_a')
async function call(body,status=200){
const r=await app.fetch(new Request('https://local/drill-api',body?{method:'POST',headers:{cookie,origin:'https://local','Content-Type':'application/json'},body:JSON.stringify(body)}:{headers:{cookie}}),{DB})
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
 const r=await app.fetch(new Request('https://local/api?id='+id,data?{method:'POST',headers:{cookie,origin:'https://local','Content-Type':'application/json'},body:JSON.stringify(data)}:{headers:{cookie}}),{DB})
 assert.equal(r.status,status)
 return r.json()
}
let {project}=await run()
const sandbox={project,assert,console}
vm.runInNewContext(fs.readFileSync('src/client.js','utf8').split("let key='fastapi'")[0]+`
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
const a=cookie
const original=globalThis.fetch
const sha='a'.repeat(40)
globalThis.fetch=async url=>{
 if(url.endsWith('/commits/HEAD'))return Response.json({sha})
 if(url.includes('/git/trees/'))return Response.json({tree:['main.py','orders.py','README.md'].map(path=>({path,type:'blob',size:80}))})
 if(url.endsWith('/main.py'))return new Response('from orders import checkout')
 if(url.endsWith('/orders.py'))return new Response('def checkout(): pass')
 throw Error('Unexpected URL')
}
const git=(await run({kind:'github',name:'test/project'})).project
assert.equal(git.files.length,2)
assert.equal(git.files[0].deps[0],'orders.py')
assert.equal(git.revision,sha)
globalThis.fetch=async()=>new Response('',{status:403})
await run({kind:'github',name:'test/project'},'fastapi',400)
globalThis.fetch=original
const ask={kind:'ask',q:'How can I inspect totals?',paths:['orders.py']}
const limited=await run(ask,id)
assert.match(limited.reason,/not connected/)
assert.equal(limited.evidence[0].handover,note.note)
const req=()=>new Request('https://local/api?id='+id,{method:'POST',headers:{cookie,origin:'https://local','Content-Type':'application/json'},body:JSON.stringify(ask)})
let invoked=false
const AI={async run(model,{messages}){assert.match(model,/llama-3.3/);assert.ok(messages.at(-1).content.includes(note.note));invoked=true;return {response:'Inspect checkout.'}}}
const reply=await app.fetch(req(),{DB,AI})
assert.equal((await reply.json()).answer,'Inspect checkout.')
assert.equal(invoked,true)
for(const mode of ['interview','draft']){
 const input={...ask,mode,interview:[{question:'How?',answer:'Review payment totals'}]}
 const probe={async run(model,{messages}){
 assert.equal(messages.length,2);assert.ok(messages[1].content.includes('Review payment totals'))
 assert.ok(messages[0].content.includes(mode==='draft'?'JSON object':'one concise question'))
 return {response:mode==='draft'?'{"question":"How?","note":"Review payment totals","checkpoint":"Compare amounts"}':'What can fail?'}
 }}
 const r=await app.fetch(new Request('https://local/api?id='+id,{method:'POST',headers:{cookie,origin:'https://local','Content-Type':'application/json'},body:JSON.stringify(input)}),{DB,AI:probe})
 assert.ok((await r.json()).answer)
}
ask.mode='twin'
const twinReply=await app.fetch(req(),{DB,AI:{async run(model,{messages}){
 assert.match(messages[0].content,/Never impersonate/)
 assert.ok(messages.at(-1).content.includes(note.note))
 return {response:'Check orders.py'}
}}})
assert.equal((await twinReply.json()).answer,'Check orders.py')
delete ask.mode
for(let n=4;n<20;n++)assert.ok((await (await app.fetch(req(),{DB,AI})).json()).answer)
assert.match((await (await app.fetch(req(),{DB,AI})).json()).reason,/limit/)
console.log('PASS: mocked GitHub, AI evidence, daily quota and missing binding')
await run({...note,path:'exceptions.py'})
await send('/drills')
const record=(await call()).events.find(x=>x.kind==='test'&&x.passed)
cookie=''
await login('user_b')
await run(ask,id,400)
assert.equal((await run()).projects.length,0)
assert.equal((await run()).notes.length,0)
assert.equal((await call()).events.length,0)
await run(null,id,400)
await run(note,id,400)
await call({kind:'approve',id:record.id},400)
await send('/account',{action:'logout'})
await send('/drill-api',null,401)
cookie=a
assert.equal((await run()).notes.length,1)
DB.prepare('UPDATE km_sessions SET expires=1').run()
await send('/api',note,401)
console.log('PASS: account creation, cookies, logout, expiry and cross-account access checks')
const client=fs.readFileSync('src/client.js','utf8')
vm.runInNewContext(client.slice(0,client.indexOf("let key='fastapi'"))+client.slice(client.indexOf('function readContributions('))+`
render=()=>{}
demoTeam()
assert.equal(team.authors.length,3)
assert.equal(team.matched,4)
assert.ok(twinPanel().includes('Developer Digital Twin'))
{
const twinNodes={twinWho:{value:'0'},twinQ:{value:'payments'},twinResults:{}}
globalThis.document={getElementById:k=>twinNodes[k]}
twinShow(false)
assert.ok(twinNodes.twinResults.innerHTML.includes('payments.py'))
twinNodes.twinWho.value='1'
twinNodes.twinQ.value='zznomatch'
twinShow(false)
assert.ok(twinNodes.twinResults.innerHTML.includes('No matching evidence'))
twinNodes.twinQ.value=''
twinShow(false)
assert.ok(twinNodes.twinResults.innerHTML.includes('<details'))
}
assert.equal(simulate(team).rows.length,5)
assert.equal(simulate(team).exposed[0].file.path,'payments.py')
assert.equal(simulate(team).downstream.size,2)
assert.ok(teamSummary().includes('4 of 5'))
team.away.clear()
assert.equal(simulate(team).exposed.length,0)
team.away=new Set(['Ananya','Ravi'])
assert.equal(simulate(team).exposed.length,3)
team.away=new Set(team.authors)
assert.equal(simulate(team).exposed.length,5)
assert.throws(()=>readContributions('bad log',team.files))
F=team.files.map((f,i)=>({...f,i}));P={name:'Test'}
team=readContributions(practiceLog+practiceLog,F)
assert.equal(team.matched,4)

assert.ok(teamPage().includes('Write note'))
assert.ok(teamPage().includes('keepmind-history.txt'))
P=parseFiles(practiceFiles,'Checkout','Practice');N=[];index();team=readContributions(practiceLog,F)
assert.equal(measure().value,24)
N=[{path:'payments.py',question:'How to refund a rounding mismatch?',note:'Investigate a rounding mismatch in charge before refund.'}]
index()
assert.equal(verified,1)
assert.equal(measure().value,38)
assert.equal(measure(F,null).value,20)
assert.ok(scorePanel().includes('38'))
console.log('PASS: score 24 to 38, partial without history')
console.log('PASS: 4 Git commits, 5 files, 3 authors, direct effects, single and multiple absences, duplicate and invalid logs')
`,{assert,console})
const ui=async()=>{
const box={querySelectorAll:()=>[],querySelector:()=>({style:{}})}
const fields=[],elements={recoveryStatus:{parentElement:box,isConnected:true},interview:{querySelectorAll:()=>fields,append:label=>fields.push(label.child)},proposed:{},acceptDraft:{}}
const document={getElementById:id=>elements[id],createElement:()=>({append(v){this.child=v},focus(){},dataset:{}})}
await vm.runInNewContext(client.slice(0,client.indexOf("let key='fastapi'"))+client.slice(client.indexOf('function readContributions('))+`
P=project;N=[];index();selected=0;api=async()=>({reason:'offline'})
;(async()=>{for(let n=0;n<3;n++){await askExpert();fields[n].value='Check expected behavior.'}await createDraft()})()
`,{project,document,fields})
assert.match(elements.recoveryStatus.textContent,/Editable template/)
assert.equal(fields.length,3)
console.log('PASS: guided questions and template fallback')
}
await ui()
