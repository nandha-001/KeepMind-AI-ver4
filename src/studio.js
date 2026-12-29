let studioState=null
function studioData(t,who){
 const files=t?t.files:F
 const rows=t?twinRank(t,t.authors[who],'').map(r=>r.f):ranked
 const solo=rows.filter(f=>t?.counts.get(f)?.size===1)
 const gaps=solo.filter(f=>!f.note)
 return {files,rows,solo,gaps,affected:new Set(gaps.flatMap(f=>f.incoming)).size}
}
function studioPick(who=0,index=0){
 studioState={team,who,index,turns:[],done:new Set(),draft:'',busy:false}
 render()
}
function studioDocs(f){
 return ['# '+f.path,'Symbols: '+(f.symbols.join(', ')||'None indexed'),'Imports: '+(f.deps.join(', ')||'None indexed'),'Imported by: '+(f.incoming.join(', ')||'None indexed'),'Handover: '+(f.note?.note||'Missing'),'Verification: '+(f.note?.checkpoint||'Missing')].join('\n\n')
}
function studioMap(f){
 const sides=[f.incoming,f.deps]
 const n=Math.max(1,...sides.map(a=>Math.min(5,a.length))),mid=n*26+32
 function node(path,x,y,focus=false){
 return '<g><title>'+esc(path)+'</title><rect x="'+x+'" y="'+(y-18)+'" width="200" height="36" rx="9" fill="'+(focus?'#5846cd':'#243855')+'"/><text x="'+(x+100)+'" y="'+(y+5)+'" text-anchor="middle" font-size="13" fill="white">'+esc(cut(base({path}),25))+'</text></g>'
 }
 return '<svg viewBox="0 0 760 '+(n*52+46)+'" style="min-width:650px;width:100%" role="img" aria-label="Direct imports for '+esc(f.path)+'"><defs><marker id="kmArrow" markerWidth="7" markerHeight="7" refX="6" refY="3" orient="auto"><path d="M0 0L6 3L0 6Z" fill="#8983dc"/></marker></defs>'+
 sides.map((paths,k)=>'<text x="'+(k?650:110)+'" y="20" text-anchor="middle" fill="currentColor">'+(k?'Imports':'Imported by')+' ('+paths.length+')</text>'+paths.slice(0,5).map((p,i)=>{
 const y=mid+(i-(Math.min(5,paths.length)-1)/2)*52
 return '<path d="'+(k?'M480 '+mid+' L548 '+y:'M210 '+y+' L278 '+mid)+'" stroke="#8983dc" stroke-width="2" marker-end="url(#kmArrow)"/>'+node(p,k?550:10,y)
 }).join('')).join('')+node(f.path,280,mid,true)+'</svg>'
}
function studioSteps(f,goal){
 const caller=f.incoming[0],dep=f.deps[0]
 return ['Read '+f.path+' and identify '+(f.symbols[0]||'its public entry point')+'.',
 caller?'Trace the call from '+caller+' into '+f.path+'.':'Look for an external caller. No internal importer is indexed.',
 dep?'Check how '+dep+' supports this file.':'Check external imports and configuration.',
 goal===1?'Test a failure case and check '+(caller||'the caller')+' for regressions.':goal===2?'Draft a handover explaining when to change '+f.path+'.':'Explain the module to a teammate using one example.',
 f.note?.checkpoint||'Record an expected result and a repeatable verification step.']
}
function studioPage(){
 if(!studioState||studioState.team!==team)studioState={team,who:0,index:0,turns:[],done:new Set(),draft:'',busy:false}
 const s=studioState,d=studioData(team,s.who),f=d.rows[s.index],live=username&&!team?.demo
 s.file=f
 const title=team?.demo?'Checkout · fictional team':P.name
 const options=(arr,i)=>arr.map((x,k)=>'<option value="'+k+'" '+(i===k?'selected':'')+'>'+esc(x)+'</option>').join('')
 return head('Digital Twin',esc(title),btn('Team coverage','go(8)','','network'))+`
 <section class=kmHero><small>KEEPMIND / 4.2</small><h2>${team?'If '+esc(team.authors[s.who])+' is away':'Explore the repository'}</h2>
 ${team?`<label>Contributor<select onchange="studioPick(+this.value)">${options(team.authors,s.who)}</select></label>
 <div class=kmMetrics>${[[d.rows.length,'Files touched'],[d.solo.length,'Sole contributor'],[d.gaps.length,'Without notes among those'],[d.affected,'Other files that use them']].map(([v,l])=>'<div><strong>'+v+'</strong>'+l+'</div>').join('')}</div>
 <p>These files may need a backup person. We flag files only this person changed when there is no handover note. The count depends on the history you loaded.</p>
 ${d.gaps.length?'<details><summary>Files to document first</summary>'+d.gaps.slice().sort((a,b)=>b.incoming.length-a.incoming.length).map(x=>'<p>'+esc(x.path)+' · '+x.incoming.length+' importers</p>').join('')+'</details>':''}
 ${team.demo?btn('Return to repository','team=null;studioPick()'):''}`:
 '<p>Load Git history in Team coverage to see contributor risk, or explore a fictional checkout team.</p>'+btn('Try practice repo','demoTeam()','primary','play')}
 </section>
 <section><label>Selected file<select onchange="studioPick(${s.who},+this.value)">${options(d.rows.map(x=>x.path),s.index)}</select></label>
 <h2>How this file connects to others</h2><div style="overflow:auto">${studioMap(f)}</div><small>Arrows point to the imported file. Up to five paths per side. Full paths appear in the documentation.</small></section>
 <div class=kmColumns><section><h2>Handover chat</h2><p>${live?'Workers AI receives your question, recent chat, selected file metadata, related paths and note excerpts. Avoid secrets.':'Local evidence only. AI requires a signed-in repository outside the practice demo.'}</p>
 <div id=kmThread aria-live=polite>${s.turns.map(t=>'<div class=info><b>'+esc(t.label)+'</b><p class=kmText>'+esc(t.content)+'</p></div>').join('')}</div>
 <form onsubmit="event.preventDefault();studioAsk(false)"><label>Ask about ${esc(base(f))}<textarea id=kmQuestion maxlength=600 required placeholder="What depends on this file?"></textarea></label>
 <button class=primary ${s.busy?'disabled':''}>${s.busy?'Working…':live?'Ask Workers AI':'Check local evidence'}</button></form>
 <small>Changing the contributor or file clears this chat and checklist.</small></section>
 <section><h2>Onboarding plan</h2><label>Learning goal<select onchange="studioState.goal=+this.value;studioState.done.clear();render()">${options(['Understand the module','Fix a bug','Prepare a handover'],s.goal||0)}</select></label>
 <p>${s.done.size} of 5 steps complete · this session</p>
 ${studioSteps(f,s.goal).map((x,i)=>'<label class=kmTask><input type=checkbox '+(s.done.has(i)?'checked':'')+' onchange="studioState.done[this.checked?&quot;add&quot;:&quot;delete&quot;]('+i+');render()">'+esc(x)+'</label>').join('')}</section></div>
 <section><div class=row><h2>Technical documentation</h2><div class=flex>${live?'<button '+(s.busy?'disabled':'')+' onclick="studioAsk(true)">Generate AI draft</button>':''}${btn('Download .txt','studioExport()','','down')}</div></div>
 ${s.status?'<p role=status>'+esc(s.status)+'</p>':''}
 <div class=kmText>${esc(studioDocument(s))}</div></section>`
}
function studioDocument(s){return studioDocs(s.file)+(s.draft?'\n\nAI draft · verify before sharing\n'+s.draft:'')}
function studioExport(){
 const a=document.createElement('a')
 a.download='KeepMind-documentation.txt'
 a.href=URL.createObjectURL(new Blob([studioDocument(studioState)],{type:'text/plain;charset=utf-8'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function studioLocal(f,q){
 if(/depend|caller|imported by|impact/i.test(q))return 'Direct importers of '+f.path+': '+(f.incoming.join(', ')||'None indexed')
 if(/symbol|function/i.test(q))return 'Symbols in '+f.path+': '+(f.symbols.join(', ')||'None indexed')
 if(/import/i.test(q))return 'Internal imports of '+f.path+': '+(f.deps.join(', ')||'None indexed')
 return 'Available evidence only\n'+studioDocs(f)
}
async function studioAsk(doc){
 const s=studioState,f=s.file
 if(s.busy)return
 const q=doc?'Document the selected module and its direct relationships.':$('kmQuestion').value.trim()
 if(!q)return
 const history=doc?[]:s.turns.slice(-4).map(t=>({role:t.role,content:t.content.slice(0,600)}))
 if(!doc)s.turns.push({role:'user',label:'You',content:q})
 s.busy=true;s.status=doc?'Preparing documentation…':''
 render()
 let r={}
 try{
 if(username&&!s.team?.demo){
 const related=!doc&&s.team?twinRank(s.team,s.team.authors[s.who],q).filter(r=>r.hits).slice(0,2).map(r=>r.f.path):[]
 const paths=[...new Set([f.path,...related,...f.incoming.slice(0,2),...f.deps,...f.incoming])].slice(0,4)
 r=await api({kind:'ask',mode:doc?'documentation':'twin',paths,q,history})
 }
 }catch(e){r={reason:e.message}}
 s.busy=false
 if(s!==studioState||s.team!==team)return
 if(doc){
 s.status=r.answer?'Draft ready. Check the cited paths.':r.reason||'Local documentation available.'
 if(r.answer)s.draft=r.answer
 }else{
 const sources=(r.evidence||[]).map(x=>x.path).join(', ')
 s.turns.push({role:'assistant',label:r.answer?'AI draft · unverified':'Local evidence',content:r.answer?r.answer+'\nSources · '+sources:(r.reason?r.reason+'\n':'')+studioLocal(f,q)})
 }
 if(view===9){render();if(!doc)$('kmQuestion').scrollIntoView({block:'center'})}
}
