import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const s=fs.readFileSync('src/client.js','utf8'),sha='a'.repeat(40)
const fetch=async url=>{
 const path=url.split('/repos/a/b')[1]
 const data={'/commits?per_page=1':[{sha,commit:{tree:{sha}}}],['/git/trees/'+sha+'?recursive=1']:{tree:[{path:'main.py',type:'blob',size:10,sha}]},['/git/blobs/'+sha]:{encoding:'base64',content:btoa('def run(): pass')},['/commits?sha='+sha+'&per_page=20']:[{sha,parents:[],author:{login:'Alice'}}],['/commits/'+sha+'?per_page=100']:{files:[{filename:'main.py'}]}}[path]
 return {ok:!!data,status:403,json:async()=>data}
}
const ctx=vm.createContext({fetch,atob,TextDecoder,AbortSignal,document:{getElementById:()=>status}})
const status={isConnected:true}
vm.runInContext(s.split("let key='fastapi'")[0]+s.slice(s.indexOf('function readContributions(')),ctx)
const p=await ctx.ghSnapshot('a/b',status)
assert.equal(p.files[0].symbols[0],'run')
const t=await ctx.recentTeam(p.name,p.revision,p.files,status)
assert.equal(t.people.get('Alice'),1)
assert.equal(t.away.size,0)
ctx.project=p;ctx.t=t
vm.runInContext('P=project;team=t;ranked=P.files',ctx)
assert.match(ctx.ghRisks(),/1 file has/)
await ctx.ghCheck({})
assert.match(status.textContent,/Up to date/)
p.revision='b'.repeat(40)
await ctx.ghCheck({})
assert.match(status.innerHTML,/Preview latest/)
await assert.rejects(ctx.ghRead('a/b','/missing'),/403/)
console.log('GitHub checks passed')
