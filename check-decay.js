import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const s=fs.readFileSync('src/client.js','utf8'),base='a'.repeat(40),head='b'.repeat(40)
const F=[{path:'test.py',note:{question:'<unsafe>'},deps:['lib.py'],incoming:[],i:0}]
const old={tree:['test.py','lib.py'].map(path=>({type:'blob',path,sha:base}))}
const target={isConnected:true},button={}
let latest=structuredClone(old)
const c=vm.createContext({F,P:{revision:base,name:'pallets/flask'},$:()=>target,esc:x=>x.replaceAll('<','&lt;'),btn:()=>'',ghRead:async(n,p)=>p.startsWith('/commits?')?[{sha:head,commit:{tree:{sha:head}}}]:p.startsWith('/commits/')?{commit:{tree:{sha:base}}}:p.includes(head)?latest:old})
vm.runInContext(s.slice(s.indexOf('function decayLinked(')),c)
for(const label of ['Unchanged','Dependency changed','File changed','Missing or moved','Unverified']){
 if(label==='Dependency changed')latest.tree[1].sha=head
 if(label==='File changed')latest.tree[0].sha=head
 if(label==='Missing or moved')latest.tree.shift()
 if(label==='Unverified')latest.truncated=true
 await c.scanDecay(button)
 assert.equal(c.lastDecay.rows[0].label,label)
 assert.ok(!target.innerHTML.includes('<unsafe>'))
 assert.equal(button.disabled,false)
}
c.ghRead=async()=>{throw Error('403')}
await c.scanDecay(button)
assert.match(target.textContent,/incomplete.*403/)
assert.equal(c.lastDecay,null)
console.log('Decay checks passed')
