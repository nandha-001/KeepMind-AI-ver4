import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {app,DB} from './dev.js';
const read=x=>fs.readFileSync(x,'utf8');
const testContext={assert,console};
vm.runInNewContext(read('evidence-data.js')+read('evidence-engine.js')+`
const rows=evaluate(WORKSPACES),m=metrics(rows);
assert.equal(m.count,27);
assert.equal(m.answerable,18);
assert.equal(m.unknown,9);
assert.equal(m.baselineCorrect,18);
assert.equal(m.correct,26);
assert.equal(m.top,17);
assert.equal(m.reject,9);
assert.equal(retrieve(WORKSPACES[0].docs,'').accepted,false);
assert.equal(retrieve(WORKSPACES[0].docs,'internet password').accepted,false);
assert.equal(retrieve(WORKSPACES[2].docs,'What is the numeric purchase approval threshold in rupees?').accepted,false);
assert.equal(retrieve(WORKSPACES[0].docs,'Products have visible imperfections. Where should they be held?').rows[0].doc.id,'M-01');
const custom=[{id:'LOCAL-1',title:'Orchard shipment manifest',type:'Local',text:'Green apples must be counted and sorted by crate before dispatch.'}];
assert.equal(retrieve(custom,'How are apples counted by crate?').rows[0].doc.id,'LOCAL-1');
assert.equal(retrieve(custom,'railway timetable').accepted,false);
console.log('Evidence benchmark:',m);
`,testContext);
for(const path of ['/demo','/engineering','/drills','/api?id=fastapi']){
 const r=await app.fetch(new Request('https://local'+path),{DB});assert.equal(r.status,200);
 const html=await r.text();
 if(path==='/demo'){
  assert.ok(html.includes('Evidence Workspace'));
  assert.ok(html.includes('Evidence search'));
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.equal(scripts.length,3);
  scripts.forEach(s=>new vm.Script(s[1]));
 }
}
console.log('Evidence and legacy routes passed');
