const response=(v,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'no-store'}})
const bad=(error='Invalid request')=>response({error},400)
const short=(s,max=512)=>typeof s==='string'&&s.length<=max
function valid(s){
 return s&&short(s.name,100)&&s.name.trim()&&short(s.source,120)&&Array.isArray(s.files)&&s.files.length&&s.files.length<=500&&
 s.files.every(f=>f&&short(f.path)&&f.path.trim()&&Number.isSafeInteger(f.lines)&&f.lines>=0&&
 ['symbols','deps'].every(k=>Array.isArray(f[k])&&f[k].length<=500&&f[k].every(x=>short(x))))&&new Set(s.files.map(f=>f.path)).size===s.files.length
}
export default {async fetch(req,env){
 const url=new URL(req.url),db=env.DB
 if(['/drills','/drill-api'].includes(url.pathname))return drills.fetch(req,env)
 if(url.pathname==='/company-api')return companyApi(req,env)
 if(['/','/login','/signup','/app','/demo','/engineering'].includes(url.pathname)){
  const identity=kmIdentity(req)
  if(url.pathname==='/app'&&!identity)return new Response(null,{status:302,headers:{Location:'/login','Cache-Control':'no-store'}})
  if(['/login','/signup'].includes(url.pathname)&&identity)return new Response(null,{status:302,headers:{Location:'/app','Cache-Control':'no-store'}})
  const body=['/app','/demo'].includes(url.pathname)?evidencePage:url.pathname==='/engineering'?page:landingPage
  return new Response(body,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self';script-src 'self' 'unsafe-inline';style-src 'self' 'unsafe-inline';img-src 'self' data:;connect-src 'self' https://api.github.com https://raw.githubusercontent.com;object-src 'none';base-uri 'self';form-action 'self'"}})
 }
 if(url.pathname!='/api')return new Response('Not found',{status:404})
 try{
 const id=url.searchParams.get('id')||'fastapi'
 if(req.method==='POST'){
 if(!req.headers.get('content-type')?.startsWith('application/json'))return bad()
 let raw=await req.text()
 if(raw.length>600000)return bad('Index exceeds 600 KB. Select a smaller folder.')
 const b=JSON.parse(raw)
 if(b.kind==='import'){
 if(!valid(b.project))return bad('Invalid project index. Choose a smaller source folder.')
 const key=crypto.randomUUID()
 await db.prepare('INSERT INTO projects (id,name,snapshot) VALUES (?,?,?)').bind(key,b.project.name,JSON.stringify(b.project)).run()
 return response({id:key})
 }
 if(b.kind==='note'){
 const {path,question,note,checkpoint}=b
 if(![path,question,note,checkpoint].every(x=>short(x,1800)&&x.trim())||question.length>300||note.trim().length<15)return bad('Add a clear question, recovery instructions and verification step.')
 const data=id==='fastapi'?snapshot:JSON.parse((await db.prepare('SELECT snapshot FROM projects WHERE id=?').bind(id).first())?.snapshot||'null')
 if(!data?.files.some(f=>f.path===path))return bad('File is missing from this index.')
 await db.prepare('INSERT INTO knowledge (project,path,question,note,checkpoint) VALUES (?,?,?,?,?)').bind(id,path,question.trim(),note.trim(),checkpoint.trim()).run()
 return response({saved:true})
 }
 return bad()
 }
 const projects=(await db.prepare('SELECT id,name,created FROM projects ORDER BY created DESC').all()).results
 const project=id==='fastapi'?snapshot:JSON.parse((await db.prepare('SELECT snapshot FROM projects WHERE id=?').bind(id).first())?.snapshot||'null')
 if(!project)return bad('Unknown project.')
 const notes=(await db.prepare('SELECT * FROM knowledge WHERE project=? ORDER BY id DESC').bind(id).all()).results
 const legacy=(await db.prepare('SELECT kind,created,payload FROM continuity_events ORDER BY id DESC LIMIT 30').all()).results
 return response({project,projects,notes,legacy})
 }catch(e){return response({error:'Could not access the workspace. Retry or reload the page.'},500)}
}}
