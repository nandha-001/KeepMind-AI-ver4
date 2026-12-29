const cookieName='__Host-kmsession'
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('')
async function digest(text){
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('')
}
async function session(req,db){
 const value=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1)
 if(!value||!/^[a-f0-9]{48}$/.test(value))return null
 const hash=await digest(value)
 const user=await db.prepare('SELECT u.uid,u.name FROM km_sessions s JOIN km_users u ON u.uid=s.uid WHERE s.token=? AND s.expires>?').bind(hash,Date.now()).first()
 return user?{...user,hash}:null
}
function setCookie(result,value){
 const r=response(result)
 r.headers.set('Set-Cookie',cookieName+'='+value+'; Secure; Path=/; HttpOnly; SameSite=Lax; Max-Age='+(value?28800:0))
 return r
}
async function account(req,db,user){
 const raw=await req.text()
 if(raw.length>512)return bad()
 const {action,name:input,key}=JSON.parse(raw)
 if(action==='logout'){
 if(user){try{await unlinkSession(db,user.hash)}catch{}}
 if(user)await db.prepare('DELETE FROM km_sessions WHERE token=?').bind(user.hash).run()
 return setCookie({ok:true},'')
 }
 if(user)return response({error:'Already signed in. Reload the page.'},409)
 const name=typeof input==='string'?input.trim().toLowerCase():''
 if(!/^[a-z0-9_-]{3,32}$/.test(name))return bad('Use 3–32 letters, numbers, hyphens or underscores.')
 if(action==='register'){
 for(const sql of schema)await db.prepare(sql).run()
 const secret=token()
 const result=await db.prepare('INSERT OR IGNORE INTO km_users(uid,name,digest) VALUES (?,?,?)').bind(crypto.randomUUID(),name,await digest(name+':'+secret)).run()
 if(!Number(result.meta?.changes??result.changes))return response({error:'Username unavailable. Choose another.'},409)
 return response({name,key:secret})
 }
 if(action!=='login'||!short(key,64))return bad()
 let row
 try{row=await db.prepare('SELECT uid FROM km_users WHERE name=? AND digest=?').bind(name,await digest(name+':'+key.trim())).first()}catch(e){if(!String(e).includes('no such table'))throw e}
 if(!row)return response({error:'Check your username and login key.'},401)
 const value=token()
 await db.prepare('DELETE FROM km_sessions WHERE expires<=?').bind(Date.now()).run()
 await db.prepare('INSERT INTO km_sessions(token,uid,expires) VALUES (?,?,?)').bind(await digest(value),row.uid,Date.now()+28800000).run()
 return setCookie({ok:true},value)
}
