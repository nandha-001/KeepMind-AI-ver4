const $=s=>document.getElementById(s)
const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;')
const paths={
grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
file:'M5 2h9l5 5v15H5z M14 2v6h5 M9 13h6m-6 4h4',
network:'M5 7a2.5 2.5 0 1 1 .1 0M19 7a2.5 2.5 0 1 1 .1 0M12 22a2.5 2.5 0 1 1 .1 0M5 7l7 10 7-10M8 4.5h8',
lab:'M8 3h8m-6 0v7l-7 10q0 1 2 1h14q2 0 2-1l-7-10V3M7 15h10',
ask:'M12 2l2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5zM19 2v4m-2-2h4',
activity:'M3 11A9 9 0 1 1 5 18M3 4v7h6m3-4v6l4 2',
plus:'M12 5v14M5 12h14',book:'M12 6Q6 2 2 5v15q5-3 10 0 5-3 10 0V5q-5-3-10 1v14',
repo:'M5 4v12a3 3 0 0 0 3 3h12V2H8a3 3 0 0 0-3 3m0 11a3 3 0 0 1 3-3h12M9 17v5l3-2 3 2v-5',
arrow:'M4 12h16m-6-6 6 6-6 6',down:'M12 2v13m-5-5 5 5 5-5M4 15v6h16v-6',
x:'M6 6l12 12M6 18 18 6',check:'M20 6 9 17l-5-5',
risk:'M12 3 2 21h20zM12 9v5m0 3v.5',code:'M8 6l-6 6 6 6M16 6l6 6-6 6M14 3l-4 18',
play:'M6 3l15 9-15 9z',lock:'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3',
search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 6 6'}
const icon=k=>'<svg class=ic aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
const badge=(k,c='')=>'<span class="badge '+c+'">'+icon(k)+'</span>'
const btn=(t,cmd,c='',k='')=>'<button class="'+c+'" onclick="'+cmd+'">'+(k?icon(k):'')+t+'</button>'
const names=['Overview','Code explorer','Dependency map','Handover lab','Knowledge search','Activity','Project report']
let id='fastapi',P,F,N,L,projects,view=0,selected=0,byPath,ranked,edges,verified,total,timeout
const base=f=>f.path.split('/').pop()
const cut=(s,n=24)=>s.length>n?s.slice(0,n-1)+'…':s
function toast(s){clearTimeout(timeout);$('toast').hidden=false;$('toast').textContent=s;timeout=setTimeout(()=>$('toast').hidden=true,4000)}
async function api(body,key=id){
 let r=await fetch('/api?id='+encodeURIComponent(key),body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(!r.ok)throw Error((await r.json().catch(()=>({}))).error||'Connection failed. Reload to retry.')
 return r.json()
}
function fail(e){if($('modal').open&&$('problem'))$('problem').textContent=e.message;else toast(e.message)}
const words=s=>(s.replace(/([a-z])([A-Z])/g,'$1 $2').toLowerCase().match(/[a-z0-9]+/g)||[]).filter(t=>t.length>1&&!'how can where what which do to the this does of and into in is on an are there for from py js ts file with that should would when'.split(' ').includes(t)).map(w=>w.length>4?w.replace(/s$/,''):w)
function weights(tokens){let map=new Map();for(let t of tokens)map.set(t,(map.get(t)||0)+1);return map}
let df
function search(q,mode=true){
 const terms=[...new Set(words(q))]
 return F.map(f=>{
 let m=mode===true?f.full:mode===false?f.bare:(mode.path===f.path?mode.map:f.bare)
 let hit=terms.filter(t=>m.has(t))
 const score=hit.reduce((a,t)=>a+Math.log(1+(F.length+.5)/((df.get(t)||0)+.5))*(1+Math.log(m.get(t))),0)
 return {f,score,hit}
 }).filter(s=>s.score>0).sort((a,b)=>b.score-a.score||a.f.path.localeCompare(b.f.path))
}
function position(q,f,mode){
 const results=search(q,mode),idx=results.findIndex(r=>r.f===f)
 return idx<0?null:idx+1
}
const pos=n=>n?'#'+n:'No match'
function index(){
 F=P.files;byPath=new Map(F.map(f=>[f.path,f]));df=new Map();edges=0;total=0
 F.forEach((f,i)=>{
 f.i=i;f.incoming=[];f.note=N.find(n=>n.path===f.path);total+=f.lines
 f.deps=[...new Set(f.deps)].filter(p=>p!==f.path&&byPath.has(p))
 let tokens=words(f.path+' '+base(f)+' '+f.symbols.join(' '))
 f.bare=weights(tokens);f.full=weights(tokens.concat(words(f.note?.note||'')))
 for(let t of f.bare.keys())df.set(t,(df.get(t)||0)+1)
 })
 F.forEach(f=>f.deps.forEach(p=>{byPath.get(p).incoming.push(f.path);edges++}))
 ranked=[...F].sort((a,b)=>b.incoming.length-a.incoming.length||b.deps.length-a.deps.length||b.lines-a.lines)
 verified=0;for(const f of F)if(f.note){f.after=position(f.note.question,f,true);f.before=position(f.note.question,f,false);if(f.after===1)verified++}
}
async function load(key='fastapi',keep=false){
 const r=await api(null,key);P=r.project;projects=r.projects;N=r.notes;L=r.legacy;id=key;index()
 if(!keep){selected=ranked[0].i;view=0}
 try{localStorage.km_current=id}catch{}
 $('error').textContent='';render()
}
function go(v,k=selected){selected=k;view=v;$('modal').close();render();scrollTo(0,0)}
function render(){
 $('nav').innerHTML=names.map((name,k)=>(k===0?'<small>Workspace</small>':k===3?'<small>Continuity</small>':'')+btn(name,'go('+k+')',view===k?'active':'',['grid','code','network','lab','ask','activity','file'][k])).join('')+'<small>Practice</small><a href="/drills">'+icon('play')+'Training sandbox</a>'
 $('top').innerHTML='<div class=flex>'+icon('repo')+'<select aria-label="Current repository" onchange="load(this.value).catch(fail)">'+[{id:'fastapi',name:'fastapi/fastapi'},...projects].map(x=>'<option value="'+esc(x.id)+'" '+(x.id===id?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select><span class=root>/ &nbsp; '+names[view]+'</span></div><div class=flex><span class="wide quiet">Public workspace</span>'+btn('Import<span class=wide> repository</span>','importBox()','primary','plus')+'</div>'
 $('content').innerHTML=[overview,explorer,graphPage,lab,mentor,activity,report][view]()
}
function head(title,sub,action=''){return '<div class="row heading"><div><h1>'+title+'</h1><p>'+sub+'</p></div>'+action+'</div>'}
function stats(){
 let pending=F.filter(f=>f.incoming.length&&!f.note).length
 return '<div class=stats>'+[['Source files',F.length,total?total.toLocaleString('en-US')+' lines indexed':'Commit paths indexed','file',''],['Dependencies',edges,'Resolved internal imports','network','sky'],['Handover gaps',pending,'Imported files without notes','risk','orange'],['Passing checks',N.length?verified+' / '+F.filter(f=>f.note).length:'—',N.length?'Target ranked first':'Run a handover test','check','green']].map(([t,n,d,k,c])=>'<div class=stat><div class=row>'+t+badge(k,c)+'</div><strong>'+n+'</strong><small>'+d+'</small></div>').join('')+'</div>'
}
function state(f){return f.note?(f.after===1?'<span class="pill green">Ranked #1</span>':'<span class="pill orange">Review</span>'):'<span class="pill '+(f.incoming.length?'orange':'sky')+'">'+(f.incoming.length?'No handover':'Untracked')+'</span>'}
const fileLink=f=>btn(esc(f.path),'go(1,'+f.i+')','plain','file')
function table(rows){
 return '<div class=list><table><thead><tr><th>Source file</th><th>Imported by</th><th>Imports</th><th>Symbols</th><th>Handover</th><th></th></tr></thead><tbody>'+rows.map(f=>'<tr><td>'+fileLink(f)+'</td><td>'+f.incoming.length+'</td><td>'+f.deps.length+'</td><td>'+f.symbols.length+'</td><td>'+state(f)+'</td><td>'+btn('Inspect','go(1,'+f.i+')','tiny')+'</td></tr>').join('')+'</tbody></table></div>'
}
function graph(f){
 let nodes=[...new Set([...f.incoming,...f.deps])].slice(0,10).map(x=>byPath.get(x))
 if(!nodes.length)return '<div class=info>No internal connections resolved for this file. '+btn('Browse files','go(1)','plain')+'</div>'
 let lines='',marks=''
 nodes.forEach((n,i)=>{
 let angle=-Math.PI/2+2*Math.PI*i/nodes.length,x=300+208*Math.cos(angle),y=164+118*Math.sin(angle),size=8+Math.min(9,n.incoming.length*.7)
 let color=f.incoming.includes(n.path)?'#7665ee':'#18ad99'
 lines+='<path d="M300 164 Q'+((x+300)/2+22)+' '+((y+164)/2-17)+' '+x+' '+y+'" stroke="'+color+'" opacity=".42" fill="none" stroke-width="2"/>'
 marks+='<g onclick="go(2,'+n.i+')"><title>'+esc(n.path)+'</title><circle cx="'+x+'" cy="'+y+'" r="'+(size+5)+'" fill="'+color+'" opacity=".12"/><circle cx="'+x+'" cy="'+y+'" r="'+size+'" fill="'+color+'" stroke="white" stroke-width="2"/><text x="'+x+'" y="'+(y+(y<120?-size-8:size+17))+'" text-anchor="middle">'+esc(cut(nodes.some(v=>v!==n&&base(v)===base(n))?n.path:base(n),19))+'</text></g>'
 })
 return '<div class=map><svg viewBox="0 0 600 338" aria-label="Dependency map">'+lines+marks+'<g onclick="go(1,'+f.i+')"><circle cx="300" cy="164" r="39" fill="#ece9ff"/><circle cx="300" cy="164" r="30" fill="#5846d8"/><path d="M288 164l8-8m-8 8 8 8m16-8-8-8m8 8-8 8" stroke="white" stroke-width="3" fill="none"/><text x="300" y="218" text-anchor="middle">'+esc(cut(base(f)))+'</text></g></svg></div><div class=row><small><span class=dot></span>Imports this file &nbsp; <span class=dot style="--c:#18ad99"></span>Used by this file</small><small>'+nodes.length+' neighbors shown</small></div>'
}
function overview(){
 const gaps=ranked.filter(f=>!f.note&&f.incoming.length)
 const focus=gaps[0]||ranked[0]
 return intro()+head('Repository overview',esc(P.source)+' · '+esc(P.name),btn('View report','go(6)','','file'))+stats()+
 '<div class=split><section><div class=row><h2>Dependency map</h2>'+btn('Explore','go(2,'+focus.i+')','plain','network')+'</div><small>Centered on '+esc(focus.path)+'</small>'+graph(focus)+'</section><section><h2>Handover priorities</h2><p>Files with the most direct dependents</p>'+
 (gaps.length?gaps.slice(0,4).map(f=>'<button class=entry onclick="go(3,'+f.i+')"><div><b class=truncate>'+esc(f.path)+'</b><div class=track><div style="width:'+100*f.incoming.length/focus.incoming.length+'%"></div></div></div><small>'+f.incoming.length+' files</small>'+icon('arrow')+'</button>').join(''):'<p>No outstanding gaps detected among connected files.</p>')+
 btn('Start handover','go(3,'+focus.i+')','primary','lab')+'</section></div><section><div class=row><h2>Most connected files</h2>'+btn('All files','go(1)','plain','arrow')+'</div>'+table(ranked.slice(0,6))+'</section>'
}
function chooser(){return '<label>Source file<select onchange="go(view,+this.value)">'+ranked.map(f=>'<option value="'+f.i+'" '+(selected===f.i?'selected':'')+'>'+esc(f.path)+'</option>').join('')+'</select></label>'}
function details(f){return '<h2>'+esc(f.path)+'</h2><p>'+f.lines+' lines · '+f.symbols.length+' detected symbols</p>'+state(f)+'<hr><h3>Imported by</h3>'+links(f.incoming)+'<h3>Internal imports</h3>'+links(f.deps)+'<hr><h3>Detected symbols</h3><p>'+esc(f.symbols.join(', ')||'No declarations found')+'</p>'+(f.note?'<hr><h3>Latest handover</h3><p class=break>'+esc(f.note.note)+'</p><b>Check</b><p>'+esc(f.note.checkpoint)+'</p>':'')}
function links(paths){return '<div class=flex style="margin:10px 0 18px">'+(paths.map(p=>btn(esc(p),'go(view,'+byPath.get(p).i+')','tiny')).join('')||'<small>None resolved</small>')+'</div>'}
function explorer(){
 const f=F[selected]
 return head('Code explorer','Inspect real paths, symbols and internal imports.',btn('Write handover','go(3)','primary','lab'))+'<div class="split align"><section><h2>Files · '+F.length+'</h2><input aria-label="Filter files" placeholder="Filter by path or symbol" oninput="filterFiles(this.value)"><div id=files style="max-height:580px;overflow:auto">'+filesList(F)+'</div></section><section>'+details(f)+'</section></div>'
}
const filesList=rows=>rows.map(f=>'<button class=entry onclick="go(1,'+f.i+')" '+(f.i===selected?'style="color:#5948da;background:#f4f3ff"':'')+'>'+icon('file')+'<div class=truncate>'+esc(f.path)+'</div><small>'+f.incoming.length+' dependents</small></button>').join('')||'No matching files.'
function filterFiles(v){$('files').innerHTML=filesList(F.filter(f=>(f.path+' '+f.symbols.join(' ')).toLowerCase().includes(v.toLowerCase())))}
function graphPage(){let f=F[selected];return head('Dependency map','Choose a node to recenter the map. Open the center to inspect its file.',btn('Write handover','go(3)','primary','lab'))+'<div class="split align"><section>'+chooser()+graph(f)+impact(f)+'</section><section>'+details(f)+'</section></div>'}
function lab(){
 const f=F[selected],n=f.note
 return head('Handover lab','Can a new teammate find this file using a real support question?',btn('Search index','go(4)','','search'))+
 '<div class="split align"><section><h2>Write a handover</h2><small>Saved notes are public. Do not include confidential information.</small>'+chooser()+
 '<label>Teammate’s question<textarea id=question maxlength=300 placeholder="What should someone ask to find this file?">'+esc(n?.question)+'</textarea></label>'+
 '<label>Handover instructions<textarea id=note maxlength=1800 placeholder="Explain what to inspect, which symbol to use and why.">'+esc(n?.note)+'</textarea></label>'+
 '<label>How should they verify it?<input id=check maxlength=500 placeholder="A command or expected behavior" value="'+esc(n?.checkpoint)+'"></label>'+
 '<div class=row>'+btn('Test retrieval','testNote()','','play')+btn('Save & retest','saveNote()','primary','check')+'</div><div id=trial aria-live=polite></div></section><div>'+
 (id==='fastapi'?'<section><h2>Try a real lookup</h2><p>Help someone locate the FastAPI class for rejecting a missing order with a 404 response.</p>'+btn('Load example for exceptions.py','exampleNote()','plain','arrow')+'</section>':'')+
 '<section><h2>Evidence</h2><p>'+esc(f.path)+' · '+f.incoming.length+' direct dependents</p><p>'+esc(f.symbols.slice(0,14).join(', ')||'No symbols detected')+'</p><div class=info><b>What the test measures</b><p>Search compares paths and symbols with and without handover text. It excludes the question and verification field from the index. Passing means the target ranks first. No code is executed.</p></div>'+(n?resultBox(f.before,f.after):'')+'</section></div></div>'
}
function exampleNote(){
 if(($('note').value||$('question').value||$('check').value)&&!confirm('Replace the unsaved form with the example? Saved versions stay in Activity.'))return
 go(3,byPath.get('exceptions.py').i)
 $('question').value='How do I reject a missing order with a 404?'
 $('note').value='To reject a missing order, raise HTTPException with status_code=404 and a clear detail message. Inspect the HTTPException class in exceptions.py for its accepted arguments.'
 $('check').value='Request a missing order in a test client. Assert HTTP 404 and inspect the detail field.'
}
const resultBox=(a,b)=>'<div class=info><div class=row><div><small>Code only</small><h2>'+pos(a)+'</h2></div>'+icon('arrow')+'<div><small>With notes</small><h2>'+pos(b)+'</h2></div><span class="pill '+(b===1?'green':'orange')+'">'+(b===1?'Passed':'Review')+'</span></div></div>'
function formData(){return {kind:'note',path:F[selected].path,question:$('question').value.trim(),note:$('note').value.trim(),checkpoint:$('check').value.trim()}}
function testNote(){
 const d=formData(),f=F[selected]
 if(!words(d.question).length||d.note.length<15){toast('Add a specific question and at least 15 characters of guidance.');return false}
 const old=f.full;f.full=weights(words(f.path+' '+base(f)+' '+f.symbols.join(' ')+' '+d.note))
 const matches=search(d.question);$('trial').innerHTML=resultBox(position(d.question,f,false),position(d.question,f,true))+'<p>First match · '+esc(matches[0]?.f.path||'None')+'</p>'
 f.full=old;return true
}
async function saveNote(){
 if(!testNote())return
 const d=formData();if(!d.checkpoint)return toast('Enter the verification step before saving.')
 try{await api(d);await load(id,true);testNote();toast('Handover saved. All checks reranked.')}catch(e){fail(e)}
}
function mentor(){return head('Knowledge search','Search code symbols and the latest handovers using weighted keyword retrieval.')+
 '<section><form onsubmit="event.preventDefault();findAnswers()"><label>Ask about the current repository<input id=q maxlength=300 placeholder="Where do I validate request parameters?" required></label><div class=row>'+btn('Search repository','void 0','primary','search')+'<small>TF–IDF · Results linked to source files</small></div></form><div id=answers></div></section>'+
 '<section><h2>Recent questions</h2>'+ (F.filter(f=>f.note).slice(0,10).map(f=>btn(esc(f.note.question),'askSaved('+f.i+')','entry','ask')).join('')||'<p>Save a handover to add its question here.</p>'+btn('Open handover lab','go(3)','plain','arrow'))+'</section>'}
function askSaved(k){$('q').value=F[k].note.question;findAnswers()}
function findAnswers(){
 const rows=search($('q').value).slice(0,6)
 $('answers').innerHTML=rows.map(({f,hit},i)=>'<hr><small>Result '+(i+1)+' · matched '+esc(hit.join(', '))+'</small><div>'+fileLink(f)+'</div><p class=break>'+esc(f.note?.note||'No saved handover. Match based on code metadata.')+'</p>'+(f.note?'<b>Verification</b><p>'+esc(f.note.checkpoint)+'</p>':'')+'<small>'+esc(f.symbols.slice(0,8).join(' · '))+'</small>').join('')||'<div class=info>No evidence found. Try a file name, class or function.</div>'
}
function activity(){return head('Activity','Saved handover versions for this project. Timestamps in UTC.')+
 '<section><h2>Handover history</h2>'+(N.map(n=>'<hr><small>'+esc(n.created)+' UTC · '+esc(n.path)+'</small><h3>'+esc(n.question)+'</h3><p class=break>'+esc(n.note)+'</p><p>Verify · '+esc(n.checkpoint)+'</p>'+btn('Inspect file','go(1,'+byPath.get(n.path).i+')','plain','arrow')).join('')||'<p>No handovers saved yet.</p>'+btn('Create a handover','go(3)','plain','plus'))+'</section>'+
 '<section><h2>Training sandbox</h2><p>Separate practice history for the five simulated services.</p><a href="/drills">Open drills and history →</a></section>'}
function report(){
 const tests=F.filter(f=>f.note)
 return head('Continuity report',esc(P.name)+' · '+esc(P.source)+' · '+new Date().toISOString().slice(0,10),'<div class=flex>'+btn('Export CSV','csv()','','down')+btn('Print / PDF','print()','primary','file')+'</div>')+stats()+
 benchmark()+'<section><h2>Handover test results</h2><p>Every saved question is rerun against the current index. Earlier note versions are excluded.</p>'+
 (tests.map(f=>'<hr><h3>'+esc(f.path)+'</h3><p>'+esc(f.note.question)+'</p>'+resultBox(f.before,f.after)+'<p class=break>'+esc(f.note.note)+'</p><p>Verify · '+esc(f.note.checkpoint)+'</p>').join('')||btn('Create the first check','go(3)','plain','arrow'))+
 '</section><section><h2>How to interpret this report</h2><p>Priority is the number of distinct files directly importing a file. A gap means no handover in KeepMind for a file with dependents. Static analysis misses dynamic, aliased and unresolved imports. A rank of #1 confirms findability for the saved query only. It does not verify the procedure or measure an employee’s expertise.</p></section><section><h2>Source inventory</h2>'+table(ranked)+'</section>'
}
function csv(){
 const rows=[['Repository','File','Lines','Symbols','Imported by','Imports','Question','Code rank','With notes','Instructions','Verification'],...ranked.map(f=>[P.name,f.path,f.lines,f.symbols.length,f.incoming.length,f.deps.length,f.note?.question,f.note?pos(f.before):'',f.note?pos(f.after):'',f.note?.note,f.note?.checkpoint])]
 const data=rows.map(r=>r.map(x=>{let s=String(x??'');if(/^\s*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(',')).join('\r\n')
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:'text/csv;charset=utf-8'}));a.download='KeepMind-report.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function impact(f){
 const seen=new Set([f.path]),queue=[[f]],paths=[]
 for(let chain of queue){
 for(let path of chain.at(-1).incoming){
 if(seen.has(path))continue
 seen.add(path)
 const route=[...chain,byPath.get(path)]
 queue.push(route);paths.push(route)
 }}
 return '<div class=info><b>Change impact · '+paths.length+' potential dependent files</b><p>'+f.incoming.length+' direct · '+(paths.length-f.incoming.length)+' indirect. Import paths indicate where to review a change, not confirmed breakage.</p></div>'+
 (paths.length?'<details style="margin-top:14px"><summary>Trace downstream imports</summary>'+paths.reverse().map(c=>'<div class=kv>'+esc(c.map(x=>x.path).join(' → '))+'</div>').join('')+'</details>':'')
}
function benchmark(){
 if(id!=='fastapi')return ''
 const qs=[['How do I reject a missing order with a 404?','exceptions.py'],['Where is the HTTPException class defined?','exceptions.py'],['How does the jsonable encoder work?','encoders.py'],['Where is the APIRouter class?','routing.py'],['Where is OAuth2PasswordBearer defined?','security/oauth2.py'],['Where is the docs Swagger UI HTML generated?','openapi/docs.py'],['How does dependency resolution solve dependencies?','dependencies/utils.py'],['Where are API key header credentials processed?','security/api_key.py']]
 let a=0,b=0
 const rows=qs.map(([q,path])=>{
 const f=byPath.get(path),x=position(q,f,false),y=position(q,f,true)
 a+=Number(x===1);b+=Number(y===1)
 return '<tr><td style="white-space:normal">'+esc(q)+'</td><td>'+fileLink(f)+'</td><td>'+pos(x)+'</td><td>'+pos(y)+'</td></tr>'
 })
 return '<section><div class=row><h2>FastAPI retrieval benchmark</h2><span class="pill sky">Top 1 · '+a+'/8 → '+b+'/8</span></div><p>Eight fixed queries compare the code index against the same index with saved handovers. Includes the example question. This is a small regression suite, not a general accuracy estimate.</p><div class=list><table><thead><tr><th>Test question</th><th>Expected file</th><th>Code</th><th>With notes</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div></section>'
}
function pasted(){
 begin()
 const src=$('source').value,entries=[]
 for(const m of src.matchAll(/^--- +([^\n]+)\n([\s\S]*?)(?=^--- +|$(?![\s\S]))/gm))if(usable(m[1].trim()))entries.push([m[1].trim(),m[2]])
 if(!entries.length||entries.length>500||src.length>1500000||new Set(entries.map(e=>e[0])).size!==entries.length){
 $('progress').textContent='';$('problem').textContent='Use unique paths and start each file with --- filename.py. Maximum 500 files and 1.5 million characters.';return}
 review(parseFiles(entries,$('title').value.trim()||'Pasted source','Pasted files · static scan'))
}
function importBox(){
 $('modal').innerHTML='<div class=row><h2>Import a repository</h2>'+btn('Close',"$(&quot;modal&quot;).close()",'tiny','x')+'</div><p>Public workspace. Use only public code and notes. Index up to 500 Python, JavaScript or TypeScript files. Source text stays in your browser. Only paths, symbols, line counts and internal links are saved.</p>'+
 
 '<hr><h3>1. Choose a local folder</h3><p>Works with an extracted GitHub ZIP. Select a folder you have permission to analyze.</p><input type=file id=folder webkitdirectory multiple onchange="localFiles(this.files)"><hr><details><summary><b>2. Paste source files</b></summary><p>Start each file with three dashes, a space and its filename. Do not include secrets.</p><input id=title aria-label="Project name" placeholder="Project name" maxlength=100><textarea id=source aria-label="Source code" rows=7 placeholder="--- main.py&#10;from orders import checkout&#10;--- orders.py&#10;def checkout(): pass"></textarea>'+btn('Analyze pasted files','pasted()','','code')+'</details><hr><details><summary><b>3. Public GitHub repository</b></summary><p>Requires GitHub access. Reads up to 50 supported files from the default branch.</p><label>Public GitHub URL or owner/repo<input id=url placeholder="owner/repository"></label>'+btn('Read public repository','github()','','repo')+'</details><div id=progress role=status></div><div class=alert id=problem role=alert></div><div id=review></div>'
 $('modal').showModal()
}
let pending
const usable=p=>!/(^|\/)(node_modules|\.\w+|venv|dist|build|vendor|__pycache__|coverage|out|target)(\/|$)/.test(p)&&/\.(py|[cm]?[jt]sx?)$/i.test(p)&&!/(\.min\.js|\.d\.ts)$/.test(p)
function parseFiles(entries,name,source){
 const paths=new Set(entries.map(e=>e[0])),files=[]
 for(const [path,src] of entries){
 const py=path.endsWith('.py'),deps=new Set(),symbols=new Set()
 for(const m of src.matchAll(py?/^\s*(?:async\s+)?(?:class|def)\s+(\w+)/gm:/\b(?:class|function|const|let|var|interface|enum|type)\s+([A-Za-z_$][\w$]*)/g))symbols.add(m[1])
 function add(ref){
 let parts=[]
 if(py){
 const dots=ref.match(/^\.+/)?.[0]?.length||0
 if(dots)parts=path.split('/').slice(0,-dots)
 parts.push(...ref.slice(dots).split('.').filter(Boolean))
 }else{
 if(!ref.startsWith('.'))return
 parts=path.split('/').slice(0,-1)
 for(let item of ref.split('/')){if(item==='..')parts.pop();else if(item!=='.')parts.push(item)}
 }
 let prefix=parts.join('/')
 let candidates=py?[prefix,'src/'+prefix]:[prefix]
 if(py&&parts[0]===name.split('/').pop())candidates.push(parts.slice(1).join('/'))
 for(const c of candidates)for(const ending of py?['.py','/__init__.py']:['','.js','.jsx','.ts','.tsx','.mjs','.cjs','/index.js','/index.ts','/index.tsx','/index.jsx']){
 if(paths.has(c+ending)&&c+ending!==path){deps.add(c+ending);return}
 }
 }
 if(py){for(const m of src.matchAll(/^\s*(?:from\s+([.\w]+)\s+import\s+(\w+|\*)|import\s+([.\w]+))/gm)){add(m[1]||m[3]);if(m[1]&&m[2]!=='*')add(m[1]+(m[1].endsWith('.')?'':'.')+m[2])}}
 else for(const m of src.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"]([^'"]+)['"]/g))add(m[1])
 files.push({path,lines:src.split(/\r?\n/).length-(src.endsWith('\n')?1:0),symbols:[...symbols].slice(0,200),deps:[...deps]})
 }
 return {name,source,files}
}
function review(p){
 pending=p;$('progress').textContent='';$('review').innerHTML='<div class=info><b>'+esc(p.name)+'</b><p>'+p.files.length+' files · '+p.files.reduce((n,f)=>n+f.deps.length,0)+' internal imports</p>'+btn('Save index','commitProject()','primary','check')+'</div>'
}
async function commitProject(){try{let result=await api({kind:'import',project:pending});await load(result.id);$('modal').close();toast('Repository indexed')}catch(e){fail(e)}}
function begin(){pending=null;$('problem').textContent='';$('review').innerHTML='';$('progress').textContent='Reading files…'}
async function localFiles(list){
 begin()
 try{const selected=[...list],name=selected[0]?.webkitRelativePath.split('/')[0]||'Local source'
 const files=selected.filter(f=>usable(f.webkitRelativePath.split('/').slice(1).join('/')))
 if(!files.length||files.length>500||files.reduce((n,f)=>n+f.size,0)>15000000)throw Error('Select a folder with 1–500 supported files, up to 15 MB total.')
 const rows=[];for(const f of files)rows.push([f.webkitRelativePath.split('/').slice(1).join('/'),await f.text()])
 review(parseFiles(rows,name,'Local folder · static scan'))
 }catch(e){$('progress').textContent='';fail(e)}
}
async function github(){
 begin()
 try{
 const name=$('url').value.trim().replace(/^https:\/\/github.com\//i,'').replace(/\/$/,'').replace(/\.git$/,'')
 if(!/^[\w-]+\/[\w.-]+$/.test(name)||name.split('/')[1].startsWith('.'))throw Error('Enter owner/repository or a public GitHub repository URL.')
 const get=async url=>{let r=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(18000)});if(!r.ok)throw Error('GitHub returned '+r.status);return r}
 const tree=await (await get('https://api.github.com/repos/'+name+'/git/trees/HEAD?recursive=1')).json()
 if(tree.truncated)throw Error('GitHub truncated this repository. Choose a folder instead.')
 const all=tree.tree.filter(x=>x.type==='blob'&&usable(x.path)&&x.size<=300000)
 if(!all.length)throw Error('No supported source files found.')
 const files=all.slice(0,50),rows=[]
 for(let i=0;i<files.length;i+=5){
 $('progress').textContent='Reading '+Math.min(i+5,files.length)+' / '+files.length+' files…'
 rows.push(...await Promise.all(files.slice(i,i+5).map(async x=>[x.path,await (await get('https://raw.githubusercontent.com/'+name+'/'+tree.sha+'/'+x.path.split('/').map(encodeURIComponent).join('/'))).text()])))
 }
 const label=tree.sha.slice(0,8)+' · '+files.length+' of '+all.length+' eligible files'
 review(parseFiles(rows,name,label));$('progress').textContent=label+' · up to 300 KB each'
 }catch(e){$('progress').textContent='';fail(Error(e.message+'. If GitHub is unavailable, choose an extracted folder instead.'))}
}
let key='fastapi'
try{key=localStorage.km_current||key}catch{}
load(key).catch(async()=>{try{await load()}catch(e){$('content').innerHTML='<section><h2>Could not load the database</h2><p>'+esc(e.message)+'</p>'+btn('Retry','location.reload()')+'</section>'}})
function intro(){
 return `<section style="background:linear-gradient(120deg,#191e42,#383180);color:white;padding:clamp(20px,3vw,38px)">
 <div style="font-size:12px;letter-spacing:1.3px;color:#bcbbff;font-weight:600">NANDHA KUMAR P &nbsp; / &nbsp; AI &amp; DATA SCIENCE</div>
 <h2 style="font-size:clamp(22px,2.4vw,32px);margin:12px 0;line-height:1.2;max-width:650px">Can a new developer find the right file when the expert is away?</h2>
 <p style="max-width:670px;color:#e0e4fa;margin-bottom:19px">KeepMind maps dependencies and measures how a handover note changes the search results for a teammate’s question.</p>
 <div class=flex>${btn('Project walkthrough','walkthrough()','','play')}${btn('See the evidence','go(6)','','file')}</div></section>`
}
function walkthrough(){
 $('modal').innerHTML=`<div class=row><h2>KeepMind · Project walkthrough</h2>${btn('Close',"$(&quot;modal&quot;).close()",'tiny','x')}</div>
 <p>Presented by Nandha Kumar P</p><hr>
 <h3>1. Find a dependency</h3><p>In the FastAPI snapshot, 11 files import exceptions.py. A change here deserves a closer look.</p>
 <h3>2. Ask a support question</h3><p>“How do I reject a missing order with a 404?” A teammate may know the symptom without knowing the class name.</p>
 <h3>3. Measure the difference</h3><p>Compare the rank of exceptions.py before and after adding a note. The weighted keyword search excludes the test question from its index.</p>
 <div class=info id=previewTest>Run the example without saving anything to this public workspace.</div><hr>
 ${btn('Run example','runExample()','primary','play')}`
}
async function runExample(){
 const el=$('previewTest')
 try{
 const snapshot=id==='fastapi'?P:(await api(null,'fastapi')).project
 const q='How do I reject a missing order with a 404?'
 const example='To reject a missing order, raise HTTPException with status_code=404 and a clear detail message.'
 const prev=[P,F,N,byPath,ranked,edges,verified,total,df]
 try{
 P=JSON.parse(JSON.stringify(snapshot,['files','name','source','path','lines','symbols','deps']))
 N=[{question:q,note:example,path:'exceptions.py'}];index()
 const f=byPath.get('exceptions.py')
 el.innerHTML='<b>Example handover</b><p>'+esc(example)+'</p>'+resultBox(f.before,f.after)+'<small>One example measures file retrieval only. No application code was executed.</small>'
 }finally{[P,F,N,byPath,ranked,edges,verified,total,df]=prev}
 }catch(e){el.textContent=e.message}
}
