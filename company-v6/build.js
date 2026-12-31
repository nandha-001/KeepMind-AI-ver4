import fs from 'node:fs'
const read=x=>fs.readFileSync(x,'utf8')
fs.mkdirSync('dist/server',{recursive:true})
fs.mkdirSync('dist/.openai',{recursive:true})
fs.cpSync('drizzle','dist/drizzle',{recursive:true})
fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
fs.writeFileSync('dist/server/index.js','const services='+read('services.json')+';const training='+JSON.stringify(read('training.html'))+';'+read('training.js')+';const snapshot='+read('snapshot.json')+';const evidencePage='+JSON.stringify(read('evidence.html').replace('/*EVIDENCE_DATA*/',()=>read('evidence-data.js')).replace('/*EVIDENCE_ENGINE*/',()=>read('evidence-engine.js')).replace('/*PORTAL_CLIENT*/',()=>read('portal-client.js')))+';const landingPage='+JSON.stringify(read('landing.html'))+';const page='+JSON.stringify(read('app.html').replace('/*APP*/',()=>read('client.js')))+';\n'+read('evidence-engine.js')+';\n'+read('company-api.js')+';\n'+read('api.js'))
