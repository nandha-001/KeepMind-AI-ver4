const response=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}})
const bad=(error='Invalid request')=>response({error},400)
const short=(s,max=512)=>typeof s==='string'&&s.length<=max
function valid(s){
 return s&&short(s.name,100)&&s.name.trim()&&short(s.source,120)&&Array.isArray(s.files)&&s.files.length&&s.files.length<=500&&
 s.files.every(f=>f&&short(f.path)&&f.path.trim()&&Number.isSafeInteger(f.lines)&&f.lines>=0&&
 ['symbols','deps'].every(k=>Array.isArray(f[k])&&f[k].length<=500&&f[k].every(x=>short(x))))&&new Set(s.files.map(f=>f.path)).size===s.files.length
}
export default {async scheduled(event,env){await runScheduled(env);await syncNext(env)},async fetch(req,env){
 const url=new URL(req.url),db=env.DB
 if(req.method!=='GET'&&req.method!=='POST')return bad()
 if(req.method==='POST'&&(req.headers.get('origin')!==url.origin||req.headers.get('content-type')!=='application/json'))return response({error:'Invalid request origin.'},403)
 if(url.pathname==='/')return new Response(page,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}})
 try{
 const user=await session(req,db)
 if(url.pathname==='/github/callback'&&req.method==='GET')return await connectCallback(url,user,env)
 if(url.pathname==='/account'&&req.method==='POST')return await account(req,db,user)
 if(url.pathname==='/drills')return user?drills.fetch(req,env,user.uid):Response.redirect(url.origin+'/?signin=1',302)
 if(url.pathname==='/drill-api')return user?await drills.fetch(req,env,user.uid):response({error:'Sign in required.'},401)
 if(url.pathname!='/api')return new Response('Not found',{status:404})
 const id=url.searchParams.get('id')||'fastapi'
 if(!user){
 if(req.method==='GET'&&id==='fastapi')return response({project:snapshot,projects:[],notes:[],legacy:[],username:null})
 return response({error:'Sign in to save your work.'},401)
 }
 const owner=user.uid
 const studyTable=()=>db.prepare('CREATE TABLE IF NOT EXISTS km_study(owner TEXT,project TEXT,path TEXT,PRIMARY KEY(owner,project,path))').run()
 if(req.method==='POST'){
 if(!req.headers.get('content-type')?.startsWith('application/json'))return bad()
 let raw=await req.text()
 if(raw.length>600000)return bad('Index exceeds 600 KB. Select a smaller folder.')
 const b=JSON.parse(raw)
 if(b.kind==='sourcePreview'||b.kind==='deep')return await deepAction(b,id,user,env)
 if(b.kind==='connect')return await connectAction(env,user,b,url)
 if(['center','reviewList','reviewSave','reviewDelete'].includes(b.kind))return await workspaceAction(db,owner,id,b)
 if(b.kind==='watch')return await watchAction(db,owner,id,b.action)
 if(b.kind==='github')return await importGit(b.name,db,owner)
 if(b.kind==='ask')return await assistant(b,id,owner,env)
 if(b.kind==='import'){
 if(!valid(b.project))return bad('Invalid project index. Choose a smaller source folder.')
 const key=crypto.randomUUID()
 await db.prepare('INSERT INTO km_projects (owner,id,name,snapshot) VALUES (?,?,?,?)').bind(owner,key,b.project.name,JSON.stringify(b.project)).run()
 return response({id:key})
 }
 if(b.kind==='study'||b.kind==='pickTests'){
 const data=id==='fastapi'?snapshot:JSON.parse((await db.prepare('SELECT snapshot FROM km_projects WHERE owner=? AND id=?').bind(owner,id).first())?.snapshot||'null')
 if(!data?.files.some(f=>f.path===b.path))return bad('Unknown file.')
 if(b.kind==='pickTests')return await pickImpactTests(data,b.path,owner,env)
 if(typeof b.done!=='boolean')return bad()
 await studyTable()
 await db.prepare(b.done?'INSERT OR IGNORE INTO km_study(owner,project,path) VALUES(?,?,?)':'DELETE FROM km_study WHERE owner=? AND project=? AND path=?').bind(owner,id,b.path).run()
 return response({saved:true})
 }
 if(b.kind==='note'){
 const {path,question,note,checkpoint}=b
 if(![path,question,note,checkpoint].every(x=>short(x,1800)&&x.trim())||question.length>300||note.trim().length<15)return bad('Add a clear question, recovery instructions and verification step.')
 const data=id==='fastapi'?snapshot:JSON.parse((await db.prepare('SELECT snapshot FROM km_projects WHERE owner=? AND id=?').bind(owner,id).first())?.snapshot||'null')
 if(!data?.files.some(f=>f.path===path))return bad('File is missing from this index.')
 await db.prepare('INSERT INTO km_notes (owner,project,path,question,note,checkpoint) VALUES (?,?,?,?,?,?)').bind(owner,id,path,question.trim(),note.trim(),checkpoint.trim()).run()
 return response({saved:true})
 }
 return bad()
 }
 const projects=(await db.prepare('SELECT id,name,created FROM km_projects WHERE owner=? ORDER BY created DESC').bind(owner).all()).results
 const project=id==='fastapi'?snapshot:JSON.parse((await db.prepare('SELECT snapshot FROM km_projects WHERE owner=? AND id=?').bind(owner,id).first())?.snapshot||'null')
 if(!project)return bad('Unknown project.')
 const notes=(await db.prepare('SELECT id,path,question,note,checkpoint,created FROM km_notes WHERE owner=? AND project=? ORDER BY id DESC').bind(owner,id).all()).results
 await studyTable()
 const studied=(await db.prepare('SELECT path FROM km_study WHERE owner=? AND project=?').bind(owner,id).all()).results.map(r=>r.path)
 return response({studied,project,projects,notes,legacy:[],watch:monitorable(project)?await watchState(db,owner,id):null,username:user.name})
 }catch(e){return response({error:'Could not access the workspace. Retry or reload the page.'},500)}
}}
