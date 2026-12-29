import {app,DB} from './dev.js'
import assert from 'node:assert/strict'
const origin='https://keepmind-ai.shirs-nandhakumar-40e.workers.dev'
let cookie=''
const env={DB,GH_CLIENT_ID:'mock',GH_CLIENT_SECRET:crypto.randomUUID()}
async function call(path,body,status=200){
 const r=await app.fetch(new Request(origin+path,{method:body?'POST':'GET',headers:{origin,cookie,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}),env)
 assert.equal(r.status,status,path+' '+r.status)
 if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 return status===303?r.headers.get('location'):r.json()
}
async function login(name){
 cookie=''
 const {key}=await call('/account',{name,action:'register'})
 await call('/account',{name,key,action:'login'})
}
const name='person/demo',sha='a'.repeat(40)
const act=(action,extra={})=>call('/api',{kind:'connect',action,name,...extra})
await login('nandha')
const first=cookie
let url
global.fetch=async (path,o)=>{
 if(path.includes('access_token')){
 assert.equal(Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(o.body.get('code_verifier')))).toString('base64url'),url.searchParams.get('code_challenge'))
 return Response.json({access_token:'mock-token'})
 }
 assert.equal(o.headers.Authorization,'Bearer mock-token')
 const route=path.replace('https://api.github.com','').split('?')[0]
 if(route==='/repos/person/demo/contents/a.py'){
 assert.ok(path.endsWith('?ref='+sha))
 return Response.json({type:'file',path:'a.py',size:100,encoding:'base64',content:btoa("password = 'demo'\ndef good():\n    return 42\n# other")})
}
 const value={'/user':{login:'person'},'/user/installations':{installations:[{account:{login:'person'},id:5}]},'/user/installations/5/repositories':{repositories:[{private:true,full_name:name}],total_count:1},'/repos/person/demo':{},'/repos/person/demo/commits':[{sha,commit:{tree:{sha}}}],['/repos/person/demo/git/trees/'+sha]:{tree:[{path:'a.py',type:'blob',size:20,sha}]},['/repos/person/demo/git/blobs/'+sha]:{encoding:'base64',content:btoa('def good(): return 42')}}[route]
 assert.ok(value)
 return Response.json(value)
}
async function connect(){
 url=new URL((await act('start')).url)
 const cb='/github/callback?code=test&state='+url.searchParams.get('state')
 assert.match(await call(cb+'bad',null,303),/failed/)
 assert.match(await call(cb,null,303),/ok/)
 assert.match(await call(cb,null,303),/failed/)
 assert.ok(!(await DB.prepare('SELECT box FROM km_links').first()).box.includes('mock-token'))
}
await connect()
assert.equal((await act('list')).login,'person')
assert.equal((await act('repos',{installation:5})).repos[0].private,true)
const p=(await act('preview')).project
assert.equal(p.files[0].symbols[0],'good')
assert.ok(!JSON.stringify(p).includes('return 42'))
const saved=await call('/api',{kind:'import',project:p})
const endpoint='/api?id='+saved.id
const preview={kind:'sourcePreview',path:'a.py'}
const {lines,original}=await call(endpoint,preview)
assert.equal(original,null)
assert.deepEqual(lines,['[REDACTED]','def good():','    return 42','# other'])
const draft={kind:'deep',path:'a.py',lines:lines.slice(1,3),start:2,mode:'explain',q:'Explain good',consent:true}
let count=0
env.AI={run:async(model,{messages})=>{
 count++
 const payload=JSON.parse(messages.at(-1).content)
 assert.equal(payload.excerpt,'L2 | def good():\nL3 |     return 42')
 return {response:'Returns 42 [L3].'}
}}
for(const change of [{consent:false},{lines:['token = "test"']},{path:'unknown.py'},{lines:Array(301).fill('x')},{start:0},{q:'api_key=demo'}])await call(endpoint,{...draft,...change},400)
assert.equal(count,0)
for(const mode of ['quality','explain','readme','handover'])assert.match((await call(endpoint,{...draft,mode})).answer,/L3/)
const patch={start:3,end:3,before:['    return 42'],after:['    return 43'],reason:'Example only'}
env.AI.run=async()=>({response:JSON.stringify({edits:[patch]})})
assert.deepEqual((await call(endpoint,{...draft,mode:'fix'})).edits,[patch])
const askFix=(data={})=>call(endpoint,{...draft,mode:'fix',...data})
assert.equal((await askFix()).decisions[0].status,'pending')
const review={id:0,line:3,verdict:'reject',reason:'Unsupported return value',test:'Expect 42 for the given input'}
env.AI.run=async(_,payload)=>({response:JSON.stringify(payload.temperature===0?{reviews:[review]}:{edits:[patch]})})
assert.equal((await askFix()).decisions[0].status,'held')
review.verdict='keep'
assert.equal((await askFix()).decisions[0].status,'review')
review.line=10
assert.equal((await askFix()).decisions[0].status,'pending')
const before='    return vertical / (horizontal + 1e-6)'
const screenshot={start:98,end:98,before:[before],after:['    if horizontal + 1e-6 == 0.0: return 0.0',before],reason:'Avoid division by zero'}
env.AI.run=async()=>({response:{edits:[screenshot]}})
assert.equal((await askFix({lines:[before],start:98})).decisions[0].status,'held')
env.AI.run=async()=>({response:{edits:[]}})
assert.equal((await askFix()).edits.length,0)
console.log('Line 98, rejection, review, invalid evidence, missing review, empty result passed')
env.AI.run=async()=>({response:JSON.stringify({edits:[patch]})})
patch.before=['stale']
await call(endpoint,{...draft,mode:'fix'},400)
assert.equal((await call(endpoint)).notes.length,0)
await act('sync',{rev:'b'.repeat(40)})
await app.scheduled({},env)
assert.equal((await act('staged')).project.appRevision,sha)
await login('other')
await call(endpoint,preview,400)
await call(endpoint,draft,400)
assert.equal((await act('list')).connected,false)
cookie=first
await act('disconnect')
await call(endpoint,preview,400)
assert.equal((await act('list')).connected,false)
await connect()
await DB.prepare('UPDATE km_links SET expires=1').run()
assert.equal((await act('list')).connected,false)
console.log('OAuth, PKCE, replay, private index, staged sync, session isolation, disconnect, expiry passed')
