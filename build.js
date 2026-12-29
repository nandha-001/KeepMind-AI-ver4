import fs from 'node:fs'
const read=x=>fs.readFileSync('src/'+x,'utf8')
const schema=fs.readFileSync('auth.sql','utf8').trim().split(/\r?\n/)
const parser=read('client.js').split('const usable=')[1].split('function review(p)')[0]
fs.writeFileSync('worker.js','const schema='+JSON.stringify(schema)+';const services='+read('services.json')+';const training='+JSON.stringify(read('training.html'))+';'+read('training.js')+';const snapshot='+read('snapshot.json')+';const page='+JSON.stringify(read('app.html').replace('/*APP*/',()=>read('client.js')+'\n'+read('sourceShared.js')+'\n'+read('dashboard.js')+'\n'+read('studio.js')))+';\n'+read('auth.js')+'\n'+read('api.js')+'\nconst usable='+parser+'\n'+read('integrations.js'))
fs.appendFileSync('worker.js','\nfunction decayRows('+read('client.js').split('function decayRows(')[1].split('function decayPanel(')[0]+'\n'+read('monitor.js'))
fs.appendFileSync('worker.js','\n'+read('connect.js'))

fs.appendFileSync('worker.js','\n'+read('sourceShared.js')+'\n'+read('deep.js'))
fs.appendFileSync('worker.js','\n'+read('workspace.js'))
