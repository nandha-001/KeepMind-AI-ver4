import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const code=fs.readFileSync('src/client.js','utf8')
const F=Array.from({length:5},(_,i)=>({path:i?'lib/file('+i+').py':'payments.py',incoming:['x'],deps:[],note:i?null:{},before:1,after:1}))
const team={files:F,counts:new Map(F.map((f,i)=>[f,new Map([[i<3?'A':'B',1]])])),away:new Set(['B'])}
const ctx=vm.createContext({F,team,P:{name:'Checkout',practice:true},ranked:F,btn:()=>'',esc:String,base:f=>f.path})
vm.runInContext(['simulate','measure','insights'].map((k,i)=>code.split('function '+k+'(')[1].split(['function demoTeam','function scorePanel','function downloadSummary'][i])[0]).map((s,i)=>'function '+['simulate','measure','insights'][i]+'('+s).join('\n'),ctx)
assert.equal(ctx.measure().value,32)
assert.ok(ctx.analytics().includes('1 / 1'))
assert.ok(ctx.summaryPDF().includes('32 / 100'))
if(process.argv[2])fs.writeFileSync(process.argv[2],ctx.summaryPDF())
ctx.team=null
assert.equal(ctx.measure().value,20)
assert.ok(ctx.summaryPDF().includes('Partial score'))
