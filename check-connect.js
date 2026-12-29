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
await act('sync',{rev:'b'.repeat(40)})
await app.scheduled({},env)
assert.equal((await act('staged')).project.appRevision,sha)
await login('other')
assert.equal((await act('list')).connected,false)
cookie=first
await act('disconnect')
assert.equal((await act('list')).connected,false)
await connect()
await DB.prepare('UPDATE km_links SET expires=1').run()
assert.equal((await act('list')).connected,false)
console.log('OAuth, PKCE, replay, private index, staged sync, session isolation, disconnect, expiry passed')
