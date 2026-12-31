import fs from 'node:fs';
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
const html=read('evidence.html').replace('/*EVIDENCE_DATA*/',()=>read('evidence-data.js')).replace('/*EVIDENCE_ENGINE*/',()=>read('evidence-engine.js')).replace('/*EVIDENCE_CLIENT*/',()=>read('evidence-client.js')).replaceAll('href="/engineering"','href="https://keepmind-lab-nk26.solarhoney256.chatgpt.site/engineering"').replaceAll('href="/drills"','href="https://keepmind-lab-nk26.solarhoney256.chatgpt.site/drills"');
fs.writeFileSync(new URL('index.html',import.meta.url),html);
console.log('Built business-evidence/index.html. Open it in a browser.');
