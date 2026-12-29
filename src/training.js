const tokens=s=>s.toLowerCase().match(/[a-z]+/g)||[]
const docs=services.map(s=>tokens(s.tickets.join(' ')))
const vocab=new Set(docs.flat())
function classify(q){
 const terms=tokens(q).filter(w=>vocab.has(w))
 if(!terms.length)return -1
 const scores=docs.map(d=>terms.reduce((a,w)=>a+Math.log((1+d.filter(x=>x===w).length)/(d.length+vocab.size)),0))
 return scores.indexOf(Math.max(...scores))
}
function check(i,j){
 const v=Number(services[i].options[j].match(/\d+/)[0])
 const results=[v>=4,v>=8,v*20>=60,v===12,v===19]
 return {passed:results[i],detail:[v+'s timeout for a 4s response',v+' slots for 8 requests',v*20+' emails/min for 60 emails','Build '+v+' selected. Healthy build is 12.',v+' cached vs 19 actual units'][i]}
}
const json=body=>Response.json(body,{headers:{'Cache-Control':'no-store'}})
const drills={async fetch(req,env,owner){
 const path=new URL(req.url).pathname
 if(path==='/drills')return new Response(training,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 if(path!='/drill-api')return new Response('',{status:404})
 const db=env.DB
 if(req.method==='POST'){
  if(req.headers.get('content-type')!=='application/json')return new Response('',{status:415})
  const {kind,i,j,text='',id}=await req.json()
  const valid=Number.isInteger(i)&&i>=0&&i<5
  if(typeof text!=='string'||text.length>2000)return new Response('',{status:400})
  if(kind==='classify')return json({i:classify(text)})
  let record
  if(kind==='test'&&valid&&Number.isInteger(j)&&j>=0&&j<3)record={i,j,...check(i,j)}
  if(kind==='approve'&&Number.isInteger(id)){
   const row=await db.prepare("SELECT payload FROM km_events WHERE owner=? AND id=? AND kind='test'").bind(owner,id).first()
   if(row){const t=JSON.parse(row.payload);if(t.passed&&check(t.i,t.j).passed)record={i:t.i,j:t.j,id}}
  }
  if(kind==='interview'&&valid&&text.trim())record={i,text:text.trim()}
  if(kind==='repo'&&text.trim())record={text}
  if(kind==='suite'&&valid){
   const rows=await db.prepare("SELECT payload FROM km_events WHERE owner=? AND kind='approve' ORDER BY id").bind(owner).all()
   const saved=Object.fromEntries(rows.results.map(r=>{const t=JSON.parse(r.payload);return [t.i,t.j]}))
   const results=services.map((s,k)=>{const j=saved[k]??(k===i?null:s.options.findIndex((_,n)=>check(k,n).passed));return j===null?false:check(k,j).passed})
   record={i,results,score:20*results.filter(Boolean).length}
  }
  if(!record)return new Response('Invalid action',{status:400})
  await db.prepare('INSERT INTO km_events(owner,kind,payload) VALUES(?,?,?)').bind(owner,kind,JSON.stringify(record)).run()
 }
 const events=(await db.prepare("SELECT id,kind,payload,created FROM km_events WHERE owner=? AND (id IN (SELECT id FROM km_events WHERE owner=? ORDER BY id DESC LIMIT 80) OR id IN (SELECT max(id) FROM km_events WHERE owner=? AND kind IN ('approve','interview','repo','suite') GROUP BY kind,json_extract(payload,'$.i'))) ORDER BY id DESC").bind(owner,owner,owner).all()).results.map(x=>({...x,...JSON.parse(x.payload),id:x.id,payload:undefined}))
 return json({services,events})
}}
