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
import vm from 'node:vm'
const route='/api?id='+id
const body={kind:'reviewSave',path:'a.py',body:'**Draft**\nReview the import.',mode:'quality'}
await call(route,body,400)
await call(route,{...body,confirm:true})
const first=cookie
const item=(await call(route,{kind:'reviewList'})).items[0]
assert.equal(item.body,body.body)
assert.equal((await call(route,{kind:'center'})).totals.reviews,1)
await user('visitor')
const second=cookie
assert.equal((await call(route,{kind:'reviewList'})).items.length,0)
await call(route,{kind:'reviewDelete',key:item.id})
cookie=first
assert.equal((await call(route,{kind:'reviewList'})).items.length,1)
await call(route,{kind:'reviewDelete',key:item.id})
assert.equal((await call(route,{kind:'reviewList'})).items.length,0)
const html=await (await app.fetch(new Request('https://local/'),{DB})).text()
const dom={},el=k=>dom[k]??={close(){},innerHTML:''}
const ctx=vm.createContext({document:{getElementById:el,querySelector:el,querySelectorAll:()=>[],body:{classList:{contains:()=>false,toggle(){},remove(){}}}},window:{addEventListener(){}},scrollTo(){},sessionStorage:{},URLSearchParams,location:{search:''},fetch:async url=>Response.json(await call(url))})
cookie=''
vm.runInContext(html.split('<script>')[1].split('</script>')[0],ctx)
await new Promise(r=>setTimeout(r,60))
assert.match(el('content').innerHTML,/Keep the answers/)
assert.match(el('content').innerHTML,/Compare search results/)
await ctx.showProof()
assert.match(el('proofResult').innerHTML,/No match/)
assert.match(el('proofResult').innerHTML,/#1/)
ctx.resetProof()
assert.match(el('kmProofBody').innerHTML,/Compare search results/)
ctx.go(0)
assert.match(el('content').innerHTML,/Handover coverage over time/)
cookie=first
await ctx.load(id)
assert.match(el('nav').innerHTML,/Review history/)
for(let k=0;k<9;k++)ctx.go(k)
assert.equal(ctx.trendData([{path:'a.py',created:'2026-01-01'},{path:'a.py',created:'2026-01-01'}],project.files)[0].count,1)
console.log('Workspace storage, isolation, landing, dashboard, history, nine views OK')
cookie=''
ctx.go(0)
assert.match(el('content').innerHTML,/Filter imported files/)
assert.match(ctx.impactRows(),/No imported files/)
el('modal').showModal=()=>{}
ctx.pitch(0)
assert.match(el('sheetBody').innerHTML,/shared dependency/)
ctx.pitch(1)
assert.match(el('sheetBody').innerHTML,/404/)
await ctx.load('fastapi')
assert.match(ctx.impactRows(),/exceptions.py/)
ctx.pitch(2)
assert.match(el('previewTest').innerHTML,/Example handover/)
assert.match(ctx.riskMap(),/Knowledge risk heatmap/)
assert.equal(ctx.exposure({incoming:Array(5)}),'High')
assert.match(ctx.flaggedRows({alerts:[['<test>','Changed']]}),/&lt;test&gt;/)
el('sheetBody').querySelectorAll=()=>[]
ctx.learnPlan()
assert.match(el('sheetBody').innerHTML,/Trace shared modules/)
vm.runInContext("learned.add('example')",ctx)
cookie=first
await ctx.load(id)
assert.equal(vm.runInContext("learned.size",ctx),0)
assert.match(ctx.chatPage(),/Include related files/)
vm.runInContext("P.files=['a','b','c'].map((path,i)=>({path,deps:['cab'[i]],symbols:[],lines:1}));index()",ctx)
assert.equal(vm.runInContext("downstream(F[0]).map(x=>x.depth).join()",ctx),'1,2')
ctx.impactReview(0)
assert.match(el('sheetBody').innerHTML,/1 direct · 1 indirect/)
el("prompt").focus=()=>{}
ctx.prepareImpact(0)
assert.equal(el('ctx1').checked,true)
console.log('3.2 heatmap, alerts, plan reset, cycle and impact context passed')
await ctx.load("fastapi")
const root=vm.runInContext("byPath.get('exceptions.py')",ctx)
const dep=ctx.downstream(root)
assert.equal(dep.length,12)
assert.equal(dep.filter(x=>x.depth===1).length,11)
assert.equal(dep.find(x=>x.depth===2).chain.join('/'),'openapi/docs.py/encoders.py/exceptions.py')
assert.equal(ctx.showPlan(root).match(/Local suggestion/g).length,12)
const study={kind:'study',path:root.path,done:true}
await call('/api',study)
await ctx.load('fastapi')
assert.equal(vm.runInContext("learned.has('exceptions.py')",ctx),true)
cookie=second
assert.deepEqual((await call('/api')).studied,[])
cookie=first
await call('/api',{...study,done:false})
assert.deepEqual((await call('/api')).studied,[])
await call(route,study,400)
async function mockPick(response){
 const res=await app.fetch(new Request('https://local/api',{method:'POST',headers:{origin:'https://local',cookie,'Content-Type':'application/json'},body:JSON.stringify({kind:'pickTests',path:root.path})}),{DB,AI:{run:async()=>({response})}})
 return (await res.json()).picks
}
assert.deepEqual(await mockPick('invented.file'),[])
assert.deepEqual(await mockPick(JSON.stringify(Array(12).fill(2))),Array(12).fill(2))
console.log('3.3 verified paths, fallback, stored progress and isolation passed')
assert.deepEqual(await mockPick('```json\n{"F1":2,"F12":3}\n```'),[2,...Array(10).fill(null),3])
assert.deepEqual(await mockPick({picks:{F1:0,F2:'1',F3:9}}),[0,1,...Array(10).fill(null)])
assert.deepEqual(await mockPick('[1,2]'),[])
assert.deepEqual(await mockPick({F13:2}),[])
console.log('3.3.1 structured, fenced, partial, mismatch and unknown IDs passed')
