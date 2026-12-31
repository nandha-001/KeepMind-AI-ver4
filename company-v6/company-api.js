/* Real organization data is separate from the legacy public demo tables.
 * The hosting platform owns authentication and injects the trusted identity headers.
 */
const kmIdentity=req=>{
 const id=req.headers.get('oai-authenticated-user-id'), email=req.headers.get('oai-authenticated-user-email');
 if(!id||!email||id.length>200||email.length>320)return null;
 let name=req.headers.get('oai-authenticated-user-full-name')||'';
 if(req.headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8'){try{name=decodeURIComponent(name)}catch{name=''}}
 return {id,email,name:name.trim().slice(0,100)||email.split('@')[0].slice(0,100)};
};
const kmErr=(error,status=400)=>response({error},status);
const kmUuid=()=>crypto.randomUUID();
const kmHash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),x=>x.toString(16).padStart(2,'0')).join('');
const kmToken=()=>Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');
const kmText=(v,max,min=1)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max;
const kmQuery=(db,sql,...args)=>db.prepare(sql).bind(...args);
const kmOne=async(db,sql,...args)=>await kmQuery(db,sql,...args).first();
const kmAll=async(db,sql,...args)=>(await kmQuery(db,sql,...args).all()).results;
const kmRun=async(db,sql,...args)=>await kmQuery(db,sql,...args).run();
const kmAudit=(db,org,actor,action,detail)=>kmQuery(db,'INSERT INTO km_audit(id,org_id,actor_id,action,detail) VALUES(?,?,?,?,?)',kmUuid(),org,actor,action,String(detail).slice(0,300));
const kmMember=(db,id)=>kmOne(db,'SELECT m.org_id,m.role,o.name FROM km_members m JOIN km_orgs o ON o.id=m.org_id WHERE m.user_id=?',id);
const kmDocs=(db,org)=>kmAll(db,'SELECT id,title,owner,type,text,verify,updated FROM km_docs WHERE org_id=? ORDER BY updated DESC,id LIMIT 250',org);
const kmReviewer=m=>['admin','manager'].includes(m.role);
function kmSafeResult(r){
 return {rows:r.rows.slice(0,6).map((row,i)=>{
 const doc=row.doc;
 let text='';
 if(i===0){
  const chunks=doc.text.match(/[^.!?\n]+[.!?]?/g)||[doc.text];
  const ranked=chunks.map((s,i)=>({s,i,n:smartTokens(s).filter(t=>row.hits.includes(t)).length})).sort((a,b)=>b.n-a.n||a.i-b.i);
  const start=ranked[0]?.i||0;let snippet=chunks.slice(Math.max(0,start-1),start+4).join('').trim();
  if(!snippet)snippet=doc.text.trim();text=snippet.slice(0,1800);
 }
 return {...row,doc:{id:doc.id,title:doc.title,owner:doc.owner,type:doc.type,updated:doc.updated,text,verify:doc.verify}};
 }),accepted:r.accepted,margin:r.margin,reason:r.reason};
}
async function companyApi(req,env){
 const user=kmIdentity(req);
 if(!user)return kmErr('Sign in to access a company account.',401);
 const db=env.DB;
 try {
  const m=await kmMember(db,user.id);
  if(req.method==='GET'){
   const profile=await kmOne(db,'SELECT display_name FROM km_users WHERE user_id=?',user.id);
   const account={name:profile?.display_name||user.name,email:user.email,member:m||null};
   if(!m)return response({account});
   const org=m.org_id;
   const docs=await kmDocs(db,org);
   const searches=await kmAll(db,'SELECT id,query,accepted,result_json,created FROM km_searches WHERE org_id=? AND actor_id=? ORDER BY created DESC,id DESC LIMIT 100',org,user.id);
   const reviews=await kmAll(db,`SELECT r.id,r.status,r.comment,r.created,r.reviewed_at,s.query,s.result_json,COALESCE(u.display_name,'Member') AS requester, COALESCE(v.display_name,'') AS reviewer
    FROM km_reviews r JOIN km_searches s ON s.id=r.search_id AND s.org_id=r.org_id
    LEFT JOIN km_users u ON u.user_id=r.actor_id LEFT JOIN km_users v ON v.user_id=r.reviewed_by
    WHERE r.org_id=? ${kmReviewer(m)?'':'AND r.actor_id=?'} ORDER BY r.created DESC,r.id DESC LIMIT 100`,org,...(kmReviewer(m)?[]:[user.id]));
   const cases=await kmAll(db,'SELECT id,query,expected FROM km_cases WHERE org_id=? ORDER BY created DESC LIMIT 100',org);
   const team=kmReviewer(m)?await kmAll(db,'SELECT m.user_id,m.role,u.display_name,m.created_at FROM km_members m JOIN km_users u ON m.user_id=u.user_id WHERE m.org_id=? ORDER BY m.created_at',org):[];
   const invites=m.role==='admin'?await kmAll(db,`SELECT i.id,i.email,i.role,i.expires_at,i.revoked,
    EXISTS(SELECT 1 FROM km_invite_redemptions r WHERE r.invite_id=i.id) AS redeemed FROM km_invites i WHERE i.org_id=? ORDER BY i.created_at DESC LIMIT 100`,org):[];
   const audit=kmReviewer(m)?await kmAll(db,`SELECT a.action,a.detail,a.created,COALESCE(u.display_name,'Member') AS actor FROM km_audit a LEFT JOIN km_users u ON a.actor_id=u.user_id WHERE a.org_id=? ORDER BY a.created DESC,a.id DESC LIMIT 100`,org):[];
   const counters=await kmOne(db,`SELECT (SELECT COUNT(*) FROM km_docs WHERE org_id=?) AS documents,
    (SELECT COUNT(*) FROM km_searches WHERE org_id=?) AS searches,
    (SELECT COUNT(*) FROM km_reviews WHERE org_id=? AND status='Pending') AS pending`,org,org,org);
   return response({account,docs,searches:searches.map(({result_json,...s})=>({...s,result:JSON.parse(result_json)})),reviews:reviews.map(({result_json,...r})=>({...r,result:JSON.parse(result_json)})),cases,team,invites,audit,counters});
  }
  if(req.method!=='POST')return kmErr('Method not allowed.',405);
  // Cross-site form and script requests cannot mutate account records.
  const origin=req.headers.get('origin');
  if(origin!==new URL(req.url).origin||req.headers.get('x-keepmind-request')!=='1'||!req.headers.get('content-type')?.startsWith('application/json'))return kmErr('Invalid request origin.',403);
  const raw=await req.text();
  if(raw.length>90000)return kmErr('Request is too large.',413);
  let b;try{b=JSON.parse(raw)}catch{return kmErr('Invalid JSON.')}
  if(!b||typeof b.kind!=='string')return kmErr('Invalid action.');
  if(!m){
   if(b.kind==='create-company'){
    if(!kmText(b.name,100,2))return kmErr('Enter a company name (2–100 characters).');
    const org=kmUuid();
    await db.batch([
     kmQuery(db,'INSERT OR IGNORE INTO km_users(user_id,display_name) VALUES(?,?)',user.id,user.name),
     kmQuery(db,'INSERT INTO km_orgs(id,name,created_by) VALUES(?,?,?)',org,b.name.trim(),user.id),
     kmQuery(db,'INSERT INTO km_members(user_id,org_id,role) VALUES(?,?,?)',user.id,org,'admin'),
     kmAudit(db,org,user.id,'Company created',b.name.trim())
    ]);
    return response({created:true});
   }
   if(b.kind==='join-company'){
    if(typeof b.token!=='string'||! /^[a-f0-9]{48}$/i.test(b.token.trim()))return kmErr('Enter a valid invitation code.');
    const hash=await kmHash(b.token.trim().toLowerCase());
    const invite=await kmOne(db,`SELECT id,org_id,role FROM km_invites WHERE token_hash=? AND email=? AND revoked=0 AND expires_at>? AND NOT EXISTS(SELECT 1 FROM km_invite_redemptions r WHERE r.invite_id=km_invites.id)`,hash,user.email.toLowerCase(),Date.now());
    if(!invite)return kmErr('Invitation unavailable, expired, used, or intended for a different account.',403);
    // Membership has a UNIQUE invite_id, so a token cannot create two members.
    const out=await db.batch([
     kmQuery(db,'INSERT OR IGNORE INTO km_users(user_id,display_name) VALUES(?,?)',user.id,user.name),
     kmQuery(db,`INSERT INTO km_members(user_id,org_id,role,invite_id) SELECT ?,org_id,role,id FROM km_invites WHERE id=? AND token_hash=? AND email=? AND revoked=0 AND expires_at>? AND NOT EXISTS(SELECT 1 FROM km_invite_redemptions r WHERE r.invite_id=km_invites.id)`,user.id,invite.id,hash,user.email.toLowerCase(),Date.now()),
     kmQuery(db,'INSERT INTO km_invite_redemptions(invite_id,user_id) SELECT invite_id,user_id FROM km_members WHERE user_id=? AND invite_id=?',user.id,invite.id)
    ]);
    if((out[1]?.meta?.changes??out[1]?.changes??0)!==1)return kmErr('Invitation was no longer valid.',409);
    await kmAudit(db,invite.org_id,user.id,'Member joined',invite.role).run();
    return response({joined:true});
   }
   return kmErr('Create or join a company first.',403);
  }
  const org=m.org_id, manages=kmReviewer(m), admin=m.role==='admin';
  if(b.kind==='profile'){
   if(!kmText(b.name,100,2))return kmErr('Enter a display name.');
   await kmRun(db,'UPDATE km_users SET display_name=? WHERE user_id=?',b.name.trim(),user.id);
   return response({saved:true});
  }
  if(b.kind==='rename-company'){
   if(!admin)return kmErr('Admin permission required.',403);
   if(!kmText(b.name,100,2))return kmErr('Enter a valid company name.');
   await db.batch([kmQuery(db,'UPDATE km_orgs SET name=? WHERE id=?',b.name.trim(),org),kmAudit(db,org,user.id,'Company renamed',b.name.trim())]);
   return response({saved:true});
  }
  if(b.kind==='invite'){
   if(!admin)return kmErr('Admin permission required.',403);
   if(!kmText(b.email,320)||!/^\S+@\S+\.\S+$/.test(b.email.trim())||!['manager','employee'].includes(b.role))return kmErr('Enter a valid email and team role.');
   const email=b.email.trim().toLowerCase(),token=kmToken(),hash=await kmHash(token),id=kmUuid();
   await db.batch([kmQuery(db,'INSERT INTO km_invites(id,org_id,email,role,token_hash,expires_at,created_by) VALUES(?,?,?,?,?,?,?)',id,org,email,b.role,hash,Date.now()+48*3600000,user.id),kmAudit(db,org,user.id,'Invitation created',b.role)]);
   return response({token,expiresInHours:48});
  }
  if(b.kind==='revoke-invite'){
   if(!admin)return kmErr('Admin permission required.',403);
   if(!kmText(b.id,100))return kmErr('Invalid invitation.');
   await kmRun(db,'UPDATE km_invites SET revoked=1 WHERE id=? AND org_id=?',b.id,org);
   return response({saved:true});
  }
  if(b.kind==='member-role'||b.kind==='remove-member'){
   if(!admin)return kmErr('Admin permission required.',403);
   const target=await kmOne(db,'SELECT role FROM km_members WHERE org_id=? AND user_id=?',org,b.userId);
   if(!target||target.role==='admin'||b.userId===user.id)return kmErr('Cannot change this membership.',403);
   if(b.kind==='member-role'){
    if(!['manager','employee'].includes(b.role))return kmErr('Invalid role.');
    await db.batch([kmQuery(db,'UPDATE km_members SET role=? WHERE org_id=? AND user_id=? AND role!=?',b.role,org,b.userId,'admin'),kmAudit(db,org,user.id,'Member role changed',b.role)]);
   }else{
    await db.batch([kmQuery(db,'DELETE FROM km_members WHERE org_id=? AND user_id=? AND role!=?',org,b.userId,'admin'),kmAudit(db,org,user.id,'Member access removed',target.role)]);
   }
   return response({saved:true});
  }
  if(b.kind==='add-document'){
   if(!manages)return kmErr('Admin or Manager permission required.',403);
   if(!kmText(b.title,120)||!kmText(b.text,25000,20)||!kmText(b.owner||'Not supplied',100)||!kmText(b.type||'Company document',60)||typeof (b.verify??'')!=='string'||(b.verify||'').length>500)return kmErr('Provide a title and 20–25,000 characters of authorized source text.');
   const count=await kmOne(db,'SELECT COUNT(*) AS n,COALESCE(SUM(LENGTH(text)),0) AS chars FROM km_docs WHERE org_id=?',org);
   if(count.n>=250||count.chars+b.text.length>1500000)return kmErr('Prototype source limit reached (250 records or 1.5 million characters).',409);
   const id=kmUuid();
   await db.batch([kmQuery(db,'INSERT INTO km_docs(id,org_id,title,owner,type,text,verify,created_by) VALUES(?,?,?,?,?,?,?,?)',id,org,b.title.trim(),(b.owner||'Not supplied').trim(),(b.type||'Company document').trim(),b.text.trim(),(b.verify||'').trim(),user.id),kmAudit(db,org,user.id,'Source added',b.title.trim())]);
   return response({id});
  }
  if(b.kind==='remove-document'){
   if(!manages)return kmErr('Admin or Manager permission required.',403);
   const d=await kmOne(db,'SELECT title FROM km_docs WHERE org_id=? AND id=?',org,b.id);
   if(!d)return kmErr('Source not found.',404);
   await db.batch([kmQuery(db,'DELETE FROM km_cases WHERE org_id=? AND expected=?',org,b.id),kmQuery(db,'DELETE FROM km_docs WHERE org_id=? AND id=?',org,b.id),kmAudit(db,org,user.id,'Source removed',d.title)]);
   return response({saved:true});
  }
  if(b.kind==='search'){
   if(!kmText(b.query,500,2))return kmErr('Enter a specific question (2–500 characters).');
   const q=b.query.trim(),documents=await kmDocs(db,org),result={evidence:kmSafeResult(retrieve(documents,q)),basic:kmSafeResult(retrieve(documents,q,'baseline'))},id=kmUuid();
   await kmRun(db,'INSERT INTO km_searches(id,org_id,actor_id,query,accepted,result_json) VALUES(?,?,?,?,?,?)',id,org,user.id,q,result.evidence.accepted?1:0,JSON.stringify(result));
   return response({id,result});
  }
  if(b.kind==='submit-review'){
   if(!kmText(b.searchId,100))return kmErr('Search not found.',404);
   const search=await kmOne(db,'SELECT id FROM km_searches WHERE id=? AND org_id=? AND actor_id=?',b.searchId,org,user.id);
   if(!search)return kmErr('Search not found.',404);
   const id=kmUuid();
   const out=await kmRun(db,'INSERT OR IGNORE INTO km_reviews(id,org_id,search_id,actor_id,status) VALUES(?,?,?,?,?)',id,org,b.searchId,user.id,'Pending');
   if((out.meta?.changes??out.changes??0)!==1)return kmErr('This search is already in the review queue.',409);
   await kmAudit(db,org,user.id,'Review requested',id).run();
   return response({id});
  }
  if(b.kind==='review'){
   if(!manages)return kmErr('Admin or Manager permission required.',403);
   if(!['Pending','Reviewed','Needs follow-up'].includes(b.status)||!kmText(b.comment,1000))return kmErr('Enter a review note and valid outcome.');
   const r=await kmOne(db,'SELECT id FROM km_reviews WHERE org_id=? AND id=?',org,b.id);
   if(!r)return kmErr('Review not found.',404);
   await db.batch([kmQuery(db,'UPDATE km_reviews SET status=?,comment=?,reviewed_by=?,reviewed_at=CURRENT_TIMESTAMP WHERE org_id=? AND id=?',b.status,b.comment.trim(),user.id,org,b.id),kmAudit(db,org,user.id,'Review outcome saved',b.status)]);
   return response({saved:true});
  }
  if(b.kind==='add-case'){
   if(!manages)return kmErr('Admin or Manager permission required.',403);
   if(!kmText(b.query,500,2))return kmErr('Enter a valid question.');
   if(b.expected!==null&&!await kmOne(db,'SELECT id FROM km_docs WHERE id=? AND org_id=?',b.expected,org))return kmErr('Expected source not found.',404);
   const n=await kmOne(db,'SELECT COUNT(*) AS n FROM km_cases WHERE org_id=?',org);
   if(n.n>=100)return kmErr('Maximum 100 evaluation cases per company.',409);
   await kmRun(db,'INSERT INTO km_cases(id,org_id,query,expected,created_by) VALUES(?,?,?,?,?)',kmUuid(),org,b.query.trim(),b.expected,user.id);
   return response({saved:true});
  }
  if(b.kind==='remove-case'){
   if(!manages)return kmErr('Admin or Manager permission required.',403);
   await kmRun(db,'DELETE FROM km_cases WHERE org_id=? AND id=?',org,b.id);
   return response({saved:true});
  }
  return kmErr('Unknown action.');
 }catch(e){console.error('Company request failed',e?.name||'Error');return kmErr('Unable to complete the request. If the record already exists, reload and try again.',409)}
}
