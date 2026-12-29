async function workspaceAction(db,owner,id,b){
 await db.prepare('CREATE TABLE IF NOT EXISTS km_reviews (id INTEGER PRIMARY KEY AUTOINCREMENT,owner TEXT NOT NULL,project TEXT NOT NULL,path TEXT NOT NULL,mode TEXT NOT NULL,body TEXT NOT NULL,stamp INTEGER NOT NULL)').run()
 await db.prepare('CREATE INDEX IF NOT EXISTS km_review_index ON km_reviews(owner,project,id)').run()
 if(b.kind==='center'){
 const totals=await db.prepare('SELECT (SELECT COUNT(*) FROM km_projects WHERE owner=?) AS projects,(SELECT COUNT(*) FROM km_notes WHERE owner=?) AS notes,(SELECT COUNT(*) FROM km_reviews WHERE owner=?) AS reviews').bind(owner,owner,owner).first()
 await monitorInit(db)
 const watches=(await db.prepare('SELECT w.project,w.history,p.name FROM km_watch w JOIN km_projects p ON p.id=w.project AND p.owner=w.owner WHERE w.owner=? AND w.enabled=1 ORDER BY w.due DESC LIMIT 40').bind(owner).all()).results
 const notices=watches.map(w=>({project:w.project,name:w.name,latest:JSON.parse(w.history)[0]||null}))
 return response({totals,notices})
 }
 if(b.kind==='reviewList'){
 const items=(await db.prepare('SELECT id,path,mode,stamp,body FROM km_reviews WHERE owner=? AND project=? ORDER BY id DESC LIMIT 30').bind(owner,id).all()).results
 return response({items})
 }
 if(b.kind==='reviewDelete'){
 if(!Number.isSafeInteger(b.key))return bad()
 await db.prepare('DELETE FROM km_reviews WHERE id=? AND owner=? AND project=?').bind(b.key,owner,id).run()
 return response({ok:true})
 }
 const p=id==='fastapi'?snapshot:JSON.parse((await db.prepare('SELECT snapshot FROM km_projects WHERE owner=? AND id=?').bind(owner,id).first())?.snapshot||'null')
 if(!p?.files.some(f=>f.path===b.path)||!Object.hasOwn(reviewTasks(),b.mode)||!short(b.body,14000)||!b.body.trim()||b.confirm!==true)return bad('Check the file and review text before saving.')
 await db.prepare('INSERT INTO km_reviews(owner,project,path,mode,body,stamp) VALUES(?,?,?,?,?,?)').bind(owner,id,b.path,b.mode,b.body,Date.now()).run()
 return response({ok:true})
}
