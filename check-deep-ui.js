import vm from 'node:vm'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const elements={}
class Mock {
 constructor(){this.value='';this.children=[];this.isConnected=true}
 append(...a){this.children.push(...a)}
 replaceChildren(...a){this.children=a}
 add(x){this.append(x)}
 focus(){}
 scrollIntoView(){}
 showModal(){this.open=true}
 close(){this.open=false}
 addEventListener(){}
 style={}
}
const $=key=>elements[key]??=new Mock()
let sent
const ctx=vm.createContext({AbortController,setTimeout,clearTimeout,$,Option:Mock,document:{createElement:()=>new Mock()},P:{appRevision:'a'.repeat(40)},F:[{path:'app.py',lines:4}],selected:0,esc:x=>x,id:'test',go:()=>{},toast:()=>{},api:async b=>{
 if(b.kind==='sourcePreview') return {lines:['def alarm():','    return 42','def other():','    return 0']}
 sent=b;return {answer:'Returns 42 [L2]'}
}})
vm.runInContext('function deepReview('+fs.readFileSync('src/client.js','utf8').split('function deepReview(')[1]+fs.readFileSync('src/sourceShared.js','utf8')+fs.readFileSync('src/dashboard.js','utf8'),ctx)
ctx.deepReview()
await $('readDeep').onclick()
$('jumpDeep').value='1';$('jumpDeep').onchange()
assert.match($('deepPreview').innerHTML,/alarm/);assert.doesNotMatch($('deepPreview').innerHTML,/other/)
$('deepMode').value='handover'
await $('deepSend').onclick()
assert.equal(sent,undefined)
$('deepOK').checked=true;$('deepOK').onchange()
await $('deepSend').onclick()
assert.equal(sent.lines.length,2)
const rendered=$('deepOut').children[0]
assert.match(rendered.innerHTML,/class=kmRef/)
const hits=[]
$('deepPreview').children=[0,1].map(i=>({offsetTop:i*20,classList:{toggle:(name,v)=>hits[i]=v}}))
rendered.onclick({target:{closest:()=>({dataset:{start:'2',end:'2'}})}})
assert.deepEqual(hits,[false,true])
assert.equal($('deepPreview').scrollTop,20)
$('deepOut').children.at(-1).onclick()
assert.equal($('note').value,'Returns 42 [L2]')
assert.equal($('check').value,'')
console.log('Simulated preview, function, consent, line details, draft transfer passed')
const example=['    horizontal = 2.0 * np.linalg.norm(p1 - p4)','    return vertical / (horizontal + 1e-6)']
assert.match(ctx.denominatorEvidence(example,97)[0],/L97.*L98.*positive/)
assert.doesNotMatch(ctx.denominatorEvidence(['horizontal = a - b',example[1]],97)[0],/No extra/)
ctx.api=async b=>{if(b.kind==='sourcePreview')return {lines:[...example]};throw Error('AI review incomplete')}
await $('readDeep').onclick()
$('deepMode').value='fix'
$('deepOK').checked=true;$('deepOK').onchange()
await $('deepSend').onclick()
assert.match($('deepOut').children[0].textContent,/No extra zero guard/)
assert.match($('deepStatus').textContent,/incomplete/)
assert.equal($('deepOK').disabled,false)
ctx.setTimeout=fn=>fn()
ctx.api=async(_,key,signal)=>{if(signal.aborted)throw Error('Abort')}
$('deepOK').checked=true;$('deepOK').onchange()
await $('deepSend').onclick()
assert.match($('deepStatus').textContent,/timed out/)
assert.equal($('deepOK').disabled,false)
console.log('Local evidence, failed response and timeout recovery passed')
