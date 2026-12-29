const appOrigin='https://keepmind-ai.shirs-nandhakumar-40e.workers.dev'
const callback=appOrigin+'/github/callback'
const enc=new TextEncoder()
const b64=bytes=>btoa(String.fromCharCode(...bytes))
const un64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0))
async function vault(env,key,value,open=false){
 const secret=await crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',enc.encode('keepmind-github-v1:'+env.GH_CLIENT_SECRET)),'AES-GCM',false,['encrypt','decrypt'])
 const iv=open?un64(value.split('.')[0]):crypto.getRandomValues(new Uint8Array(12))
 const options={name:'AES-GCM',iv,additionalData:enc.encode(key)}
 if(open)return new TextDecoder().decode(await crypto.subtle.decrypt(options,secret,un64(value.split('.')[1])))
 return b64(iv)+'.'+b64(new Uint8Array(await crypto.subtle.encrypt(options,secret,enc.encode(value))))
}
async function connectionTables(db){
 await db.prepare('CREATE TABLE IF NOT EXISTS km_links(sid TEXT PRIMARY KEY,owner TEXT,state TEXT,box TEXT,expires INTEGER,login TEXT)').run()
 await db.prepare('CREATE TABLE IF NOT EXISTS km_sync(sid TEXT,owner TEXT,repo TEXT,rev TEXT,due INTEGER,status TEXT,staged TEXT,PRIMARY KEY(sid,repo))').run()
 await db.prepare('DELETE FROM km_links WHERE expires<=? OR sid NOT IN (SELECT token FROM km_sessions WHERE expires>?)').bind(Date.now(),Date.now()).run()
 await db.prepare('DELETE FROM km_sync WHERE sid NOT IN (SELECT sid FROM km_links)').run()
}
async function unlinkSession(db,sid){
 await db.prepare('DELETE FROM km_links WHERE sid=?').bind(sid).run()
 await db.prepare('DELETE FROM km_sync WHERE sid=?').bind(sid).run()
}
async function ghAuthorized(access,path){
 const r=await fetch('https://api.github.com'+path,{headers:{Authorization:'Bearer '+access,'User-Agent':'KeepMind','Accept':'application/vnd.github+json'},redirect:'error',signal:AbortSignal.timeout(15000)})
 if(!r.ok)throw Error('GitHub HTTP '+r.status)
 return r.json()
}
async function connectCallback(url,user,env){
 const back=label=>new Response(null,{status:303,headers:{Location:appOrigin+'/?connection='+label,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}})
 if(!user||url.origin!==appOrigin||!env.GH_CLIENT_SECRET)return back('failed')
 const state=url.searchParams.get('state'),code=url.searchParams.get('code')
 if(!state||!code||code.length>512)return back('failed')
 try{
 const row=await env.DB.prepare('DELETE FROM km_links WHERE owner=? AND sid=? AND state=? AND expires>? RETURNING box').bind(user.uid,user.hash,await digest(state),Date.now()).first()
 if(!row)return back('failed')
 const verifier=await vault(env,user.hash,row.box,true)
 const result=await fetch('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:env.GH_CLIENT_ID,client_secret:env.GH_CLIENT_SECRET,code,redirect_uri:callback,code_verifier:verifier}),redirect:'error',signal:AbortSignal.timeout(12000)})
 const d=await result.json()
 if(!result.ok||!d.access_token)return back('failed')
 const account=await ghAuthorized(d.access_token,'/user')
 const expires=Date.now()+Math.min(28800,d.expires_in||28800)*1000
 await env.DB.prepare('INSERT INTO km_links(sid,owner,box,expires,login) VALUES(?,?,?,?,?)').bind(user.hash,user.uid,await vault(env,user.hash,d.access_token),expires,account.login).run()
 return back('ok')
 }catch{return back('failed')}
}
function checkRepo(name){
 if(!short(name,100)||!/^[-\w]+\/[\w-][\w.-]*$/.test(name))throw Error()
 return '/repos/'+name
}
async function indexConnected(access,name,previous){
 const root=checkRepo(name)
 const get=path=>ghAuthorized(access,root+path)
 const [h]=await get('/commits?per_page=1')
 if(!/^[a-f0-9]{40}$/.test(h?.sha)||!/^[a-f0-9]{40}$/.test(h.commit.tree.sha))throw Error()
 if(h.sha===previous)return null
 const tree=await get('/git/trees/'+h.commit.tree.sha+'?recursive=1')
 const files=tree.tree.filter(f=>f.type==='blob'&&f.mode!=='120000'&&f.size<=150000&&usable(f.path)&&f.path.length<=480&&!/[\r\n]/.test(f.path))
 files.sort((a,b)=>Number(/^(test|docs|example)/.test(a.path))-Number(/^(test|docs|example)/.test(b.path)))
 const rows=[]
 for(const f of files.slice(0,20)){
 const blob=await get('/git/blobs/'+f.sha)
 if(blob.encoding!=='base64')throw Error()
 rows.push([f.path,new TextDecoder().decode(un64(blob.content))])
 }
 if(!rows.length)throw Error('No files')
 const project={...parseFiles(rows,name,'GitHub App · '+h.sha.slice(0,10)+' · '+rows.length+'/'+files.length+' eligible files'+(tree.truncated?' (partial tree)':'')),appRevision:h.sha}
 if(!valid(project)||JSON.stringify(project).length>500000)throw Error('Index too large')
 return project
}
async function syncNext(env){
 const db=env.DB
 if(!env.GH_CLIENT_SECRET)return
 await connectionTables(db)
 const job=await db.prepare('SELECT q.*,l.box FROM km_sync q JOIN km_links l ON q.sid=l.sid AND q.owner=l.owner WHERE q.due<=? AND l.login IS NOT NULL ORDER BY q.due LIMIT 1').bind(Date.now()).first()
 if(!job)return
 let status='Check failed. Verify access.',project=null
 try{
 project=await indexConnected(await vault(env,job.sid,job.box,true),job.repo,job.rev)
 status=project?'Update ready':'Up to date'
 }catch{}
 await db.prepare('UPDATE km_sync SET due=?,status=?,staged=COALESCE(?,staged),rev=? WHERE sid=? AND repo=? AND due=?').bind(Date.now()+3300000,status+' · '+new Date().toISOString(),project?JSON.stringify(project):null,project?.appRevision||job.rev,job.sid,job.repo,job.due).run()
}
async function connectAction(env,user,b,url){
 const db=env.DB,sid=user.hash,owner=user.uid
 if(url.origin!==appOrigin||!env.GH_CLIENT_ID||!env.GH_CLIENT_SECRET)return bad('Set GH_CLIENT_ID and GH_CLIENT_SECRET on the live Worker first.')
 await connectionTables(db)
 if(b.action==='disconnect'){await unlinkSession(db,sid);return response({connected:false})}
 if(b.action==='start'){
 const state=token(),verifier=token()
 const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(verifier)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 await unlinkSession(db,sid)
 await db.prepare('INSERT INTO km_links(sid,owner,state,box,expires) VALUES(?,?,?,?,?)').bind(sid,owner,await digest(state),await vault(env,sid,verifier),Date.now()+600000).run()
 return response({url:'https://github.com/login/oauth/authorize?'+new URLSearchParams({client_id:env.GH_CLIENT_ID,redirect_uri:callback,state,code_challenge:challenge,code_challenge_method:'S256'})})
 }
 const link=await db.prepare('SELECT * FROM km_links WHERE sid=? AND owner=? AND login IS NOT NULL').bind(sid,owner).first()
 if(!link)return response({connected:false})
 const page=Math.max(1,Math.min(1000,parseInt(b.page)||1))
 try{
 const access=await vault(env,sid,link.box,true)
 if(b.action==='list'){
 const d=await ghAuthorized(access,'/user/installations?per_page=100')
 const jobs=(await db.prepare('SELECT repo,status,staged IS NOT NULL AS ready FROM km_sync WHERE sid=?').bind(sid).all()).results
 return response({connected:true,login:link.login,expires:link.expires,accounts:d.installations.map(x=>({id:x.id,name:x.account.login})),jobs})
 }
 if(b.action==='repos'&&Number.isSafeInteger(b.installation)){
 const d=await ghAuthorized(access,'/user/installations/'+b.installation+'/repositories?per_page=30&page='+page)
 return response({repos:d.repositories.map(x=>({name:x.full_name,private:x.private})),more:d.total_count>page*30})
 }
 const root=checkRepo(b.name)
 if(b.action==='stop'){
 await db.prepare('DELETE FROM km_sync WHERE sid=? AND repo=?').bind(sid,b.name).run()
 return response({ok:true})
 }
 if(b.action==='preview'){
 if(!await quota(db,'connected:'+owner,12))return bad('Daily preview limit reached.')
 return response({project:await indexConnected(access,b.name)})
 }
 if(b.action==='sync'&&/^[a-f0-9]{40}$/.test(b.rev)){
 await ghAuthorized(access,root)
 await db.prepare("INSERT OR IGNORE INTO km_sync(sid,owner,repo,rev,due,status) VALUES(?,?,?,?,0,'Waiting for Cron')").bind(sid,owner,b.name,b.rev).run()
 return response({ok:true})
 }
 if(b.action==='staged'){
 await ghAuthorized(access,root)
 const row=await db.prepare('SELECT staged FROM km_sync WHERE sid=? AND repo=?').bind(sid,b.name).first()
 if(row?.staged)return response({project:JSON.parse(row.staged)})
 }
 return bad('Select a repository.')
 }catch(e){return bad(/^GitHub HTTP \d+$/.test(e.message)?e.message+' · Check installation permissions or reconnect.':['No files','Index too large'].includes(e.message)?e.message:'Cannot read this repository. Check access or reconnect.')}
}
