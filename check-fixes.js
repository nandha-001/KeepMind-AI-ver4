import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const c=vm.createContext({})
const s=fs.readFileSync('src/client.js','utf8')
vm.runInContext(fs.readFileSync('src/sourceShared.js','utf8')+'\n'+s.slice(s.indexOf('function applyReviewed(')),c)
const raw='\uFEFFpassword = "demo"\r\na = 1\r\nb = 2\r\nc = 3\r\n'
const lines=c.safeLines(raw.slice(1)).slice(0,-1)
const e={start:2,end:2,before:['a = 1'],after:['a = 10','print(a)'],reason:'Sample'}
const t={start:4,end:4,before:['c = 3'],after:['c = 20'],reason:'Sample'}
assert.equal(c.applyReviewed(raw,lines,[t,e]),raw.replace('a = 1','a = 10\r\nprint(a)').replace('c = 3','c = 20'))
assert.equal(c.applyReviewed(raw,lines,[t]),raw.replace('c = 3','c = 20'))
for(const edits of [[],[e,e],[{...e,start:1,before:['[REDACTED]','a = 1']}],[{...e,after:['password = "x"']}],[{...e,end:6}]]){
 assert.throws(()=>c.applyReviewed(raw,lines,edits))
}
assert.throws(()=>c.applyReviewed(raw+'changed',lines,[e]))
const elems=[]
class El{
 constructor(){elems.push(this)}
 append(){}
 setAttribute(){}
}
c.document={createElement:()=>new El()}
const hold={status:'held',reason:'already handled'}
const keep={status:'review',line:2,reason:'test review',test:'test proposal'}
c.showCorrections(new El(),'file.py',lines,raw,[e,t],[hold])
assert.equal(elems.filter(x=>x.type==='checkbox').length,0)
c.showCorrections(new El(),'file.py',lines,raw,[e,t],[keep,hold])
assert.equal(elems.filter(x=>x.type==='checkbox').length,1)
const save=elems.find(x=>x.textContent==='Download corrected copy')
assert.equal(save.disabled,true)
const checkbox=elems.find(x=>x.type==='checkbox')
checkbox.checked=true;checkbox.onchange()
assert.equal(save.disabled,false)
checkbox.checked=false;checkbox.onchange()
assert.equal(save.disabled,true)
console.log('Approval gates, partial selection, masked lines, overlapping edits, BOM, CRLF and stale source checks passed')
assert.equal(c.checkedEdits({edits:[{start:'L2',end:'2',before:'a = 1',after:'a = 12',reason:'sample'}]},lines,1)[0].after[0],'a = 12')
assert.throws(()=>c.checkedEdits({edits:[{start:'L2',end:'2',before:' a = 1',after:'a = 12',reason:'sample'}]},lines,1))
