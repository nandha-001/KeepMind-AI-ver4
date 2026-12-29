async function monitorInit(db){
 await db.prepare("CREATE TABLE IF NOT EXISTS km_watch (project TEXT PRIMARY KEY,owner TEXT NOT NULL,enabled INTEGER DEFAULT 1,due INTEGER DEFAULT 0,history TEXT DEFAULT '[]',version INTEGER DEFAULT 0)").run()
}
async function watchState(db,owner,id){
 await monitorInit(db)
 const w=await db.prepare('SELECT enabled,history FROM km_watch WHERE project=? AND owner=?').bind(id,owner).first()
 return w?{enabled:!!w.enabled,history:JSON.parse(w.history)}:null
}
function monitorable(p){
 return p&&typeof p.name==='string'&&/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(p.name)&&typeof p.revision==='string'&&/^[a-f0-9]{40}$/.test(p.revision)
}
async function inspectRevision(p,files){
 const get=async path=>{
 const r=await fetch('https://api.github.com/repos/'+p.name+path,{headers:{'User-Agent':'KeepMind-Monitor'},redirect:'error',signal:AbortSignal.timeout(12000)})
 if(!r.ok)throw Error('GitHub HTTP '+r.status)
 return r.json()
 }
 const [latest]=await get('/commits?per_page=1')
 const head=latest?.sha
 if(!/^[a-f0-9]{40}$/.test(head))throw Error()
 if(head===p.revision)return {head,count:files.length,alerts:[]}
 const tree=async c=>{
 const hash=c.commit.tree.sha
 if(!/^[a-f0-9]{40}$/.test(hash))throw Error()
 return get('/git/trees/'+hash+'?recursive=1')
 }
 const original=await get('/commits/'+p.revision)
 const rows=decayRows(files,await tree(original),await tree(latest))
 return {head,count:rows.length,alerts:rows.filter(r=>r.label!=='Unchanged').map(r=>[r.file.path,r.label])}
}
async function runWatch(db,w,source){
 const entry={time:Date.now(),source}
 try{
 const p=JSON.parse(w.snapshot)
 if(!monitorable(p))throw Error()
 const paths=new Set((await db.prepare('SELECT DISTINCT path FROM km_notes WHERE owner=? AND project=?').bind(w.owner,w.project).all()).results.map(n=>n.path))
 const files=p.files.filter(f=>paths.has(f.path)).map(f=>({...f,note:true,incoming:[]}))
 if(!files.length)entry.error='Save a handover before checking.'
 else Object.assign(entry,await inspectRevision(p,files))
 }catch(e){entry.error=/^GitHub HTTP \d+$/.test(e.message)?e.message:'Check failed. Retry later.'}
 const old=JSON.parse(w.history).slice(0,13).map(({alerts,...r})=>({...r,flagged:alerts?.length??r.flagged}))
 await db.prepare('UPDATE km_watch SET history=?,due=?,version=version+1 WHERE project=? AND owner=? AND version=? AND enabled=1').bind(JSON.stringify([entry,...old]),source==='Scheduled'?Date.now()+55*60000:w.due,w.project,w.owner,w.version).run()
}
const watchQuery='SELECT w.*,p.snapshot FROM km_watch w JOIN km_projects p ON p.owner=w.owner AND p.id=w.project WHERE w.enabled=1'
async function runScheduled(env){
 const db=env.DB
 await monitorInit(db)
 const rows=(await db.prepare(watchQuery+' AND w.due<=? ORDER BY w.due,w.project LIMIT 4').bind(Date.now()).all()).results
 for(const row of rows)await runWatch(db,row,'Scheduled')
}
async function watchAction(db,owner,id,action){
 const p=JSON.parse((await db.prepare('SELECT snapshot FROM km_projects WHERE owner=? AND id=?').bind(owner,id).first())?.snapshot||'null')
 if(!monitorable(p))return bad('Select an imported GitHub project.')
 await monitorInit(db)
 if(action==='enable'||action==='pause'){
 const enabled=Number(action==='enable')
 await db.prepare('INSERT INTO km_watch(project,owner,enabled) VALUES(?,?,?) ON CONFLICT(project) DO UPDATE SET enabled=excluded.enabled,version=version+1,due=0 WHERE owner=excluded.owner AND enabled<>excluded.enabled').bind(id,owner,enabled).run()
 }else if(action==='run'){
 const row=await db.prepare(watchQuery+' AND w.project=? AND w.owner=?').bind(id,owner).first()
 if(!row)return bad('Enable monitoring first.')
 if(!await quota(db,'watch:'+owner,12))return bad('Manual check limit reached for today.')
 await runWatch(db,row,'Manual')
 }else if(action!=='refresh')return bad()
 return response({watch:await watchState(db,owner,id)})
}
