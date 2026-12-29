import './build.js'
import app from './worker.js'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const html=await (await app.fetch(new Request('https://local/'),{})).text()
const code=html.slice(html.lastIndexOf('<script>')+8,html.lastIndexOf('</script>'))
new vm.Script(code)
const dom={}
const document={body:{classList:{toggle(){},contains(){return false}}},getElementById(k){return dom[k]??={scrollIntoView(){}}}}
await vm.runInNewContext(code.replace(/^load\(key\).*$/m,'')+`
;(async()=>{
username='tester';projects=[];view=9
P=parseFiles(practiceFiles,'Test','test');N=[];index()
render()
assert.ok($('nav').innerHTML.includes('Digital Twin'))
assert.ok($('content').innerHTML.includes('Try practice repo'))
demoTeam()
let d=studioData(team,0)
assert.equal(d.gaps.length,1)
assert.equal(d.affected,2)
assert.ok($('content').innerHTML.includes('kmArrow'))
$('kmQuestion').value='what depends on this?'
await studioAsk(false)
assert.match(studioState.turns[1].content,/orders.py/)
studioPick(1)
assert.equal(studioState.turns.length,0)
team=readContributions(practiceLog,F);studioPick()
let calls=[]
api=async b=>{calls.push(b);return {answer:'Draft',evidence:[{path:b.paths[0]}]}}
await studioAsk(false);await studioAsk(false);await studioAsk(true)
assert.equal(calls[1].history.length,2)
assert.equal(calls[2].mode,'documentation')
assert.ok(!JSON.stringify(calls).includes('Ananya'))
assert.match(studioDocument(studioState),/Draft/)
assert.equal(studioSteps(studioState.file,2).length,5)
})()`,{document,window:{addEventListener(){}},assert,console})
console.log('Digital Twin dashboard, exposure, practice search, chat context and documentation passed')
