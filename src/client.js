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
const names=['Overview','Code explorer','Dependency map','Handover lab','Knowledge search','Activity','Project report','AI assistant','Team coverage','Digital Twin']
let id='fastapi',P,F,N,L,projects,view=0,selected=0,byPath,ranked,edges,verified,total,timeout
const base=f=>f.path.split('/').pop()
const cut=(s,n=24)=>s.length>n?s.slice(0,n-1)+'…':s
function toast(s){clearTimeout(timeout);$('toast').hidden=false;$('toast').textContent=s;timeout=setTimeout(()=>$('toast').hidden=true,4000)}
let username=null,conversation=[],waiting=false
async function api(body,key=id,signal){
 let r=await fetch('/api?id='+encodeURIComponent(key),body?{signal,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(r.status===401&&username){location.replace('/?signin=1');throw Error('Session expired.')}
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
 const r=await api(null,key);username=r.username;P=r.project;monitorState=r.watch;projects=r.projects;N=r.notes;L=r.legacy;id=key;index()
 if(!keep){studioState=null;learned.clear();for(const path of r.studied||[])learned.add(path);team=null;conversation=[];selected=ranked[0].i;view=0;changeLog=null}
 if(P.practice==='checkout-v1'&&!team)team=readContributions(practiceLog,F)
 else if(keep&&team&&!team.demo){
 const counts=new Map([...team.counts].map(([f,m])=>[byPath.get(f.path),m]))
 team={...team,files:F,counts}
 }
 try{sessionStorage.km_current=id}catch{}
 $('error').textContent='';render()
}
function go(v,k=selected){publicPreview=false;exploreGuest=true;document.body.classList.remove("menuOpen");selected=k;view=v;$('modal').close();render();scrollTo(0,0)}
function render(){
 const landing=publicPreview||(!username&&!exploreGuest)
 document.body.classList.toggle('landing',landing)
 if(landing){
 $('top').innerHTML='<div class=brand>'+document.querySelector('.side .brand').innerHTML+'</div><div class=flex>'+themeControl()+(username?btn('Back to workspace','go(0)','primary','arrow'):btn('Sign in','authBox()')+btn('Get started','authBox(true)','primary','plus'))+'</div>'
 $('content').innerHTML=homeView()
 return
 }
 $('nav').innerHTML=btn('Home','publicPreview=true;render();scrollTo(0,0)','','grid')+names.map((name,k)=>(k===0?'<small>Workspace</small>':k===3?'<small>Continuity</small>':'')+btn(name,'go('+k+')',view===k?'active':'',['grid','code','network','lab','ask','activity','file','ask','network','grid'][k])).join('')+'<small>Practice</small><a href="/drills">'+icon('play')+'Training sandbox</a>'
 $('nav').innerHTML+='<small>Workspace tools</small>'+(username?btn('Review history','reviewHistory()','','book')+btn('Notifications','center(&quot;alerts&quot;)','','activity')+btn('My profile','center(&quot;profile&quot;)','','repo'):'')+themeControl()
 $('top').innerHTML='<div class=flex><button class=menuBtn onclick="document.body.classList.toggle(&quot;menuOpen&quot;)">Menu</button>'+icon('repo')+'<select aria-label="Current repository" onchange="load(this.value).catch(fail)">'+[{id:'fastapi',name:'fastapi/fastapi'},...projects].map(x=>'<option value="'+esc(x.id)+'" '+(x.id===id?'selected':'')+'>'+esc(x.name)+'</option>').join('')+'</select><span class=root>/ &nbsp; '+names[view]+'</span></div><div class=flex>'+(username?btn('@'+esc(username),'center(&quot;profile&quot;)','plain')+btn('GitHub','githubWorkspace()','','repo')+btn('Sign out','signOut()')+btn('Import<span class=wide> repository</span>','importBox()','primary','plus'):btn('Sign in','authBox()','','lock')+btn('Create account','authBox(true)','primary','plus'))+'</div>'
 $('content').innerHTML=[overview,explorer,graphPage,lab,mentor,activity,report,chatPage,teamPage,studioPage][view]()
 if(view===8&&team)twinShow(false)
}
function head(title,sub,action=''){return '<div class="row heading"><div><h1>'+title+'</h1><p>'+sub+'</p></div>'+action+'</div>'}
function stats(){
 let pending=F.filter(f=>f.incoming.length&&!f.note).length
 return '<div class=stats>'+[['Source files',F.length,total?total.toLocaleString('en-US')+' lines indexed':'Commit paths indexed','file',''],['Dependencies',edges,'Connections between files','network','sky'],['Handover gaps',pending,'Files others use that lack notes','risk','orange'],['Passing checks',N.length?verified+' / '+F.filter(f=>f.note).length:'—',N.length?'Right file came first':'Run a handover test','check','green']].map(([t,n,d,k,c])=>'<div class=stat><div class=row>'+t+badge(k,c)+'</div><strong>'+n+'</strong><small>'+d+'</small></div>').join('')+'</div>'
}
function state(f){return f.note?(f.after===1?'<span class="pill green">Ranked #1</span>':'<span class="pill orange">Review</span>'):'<span class="pill '+(f.incoming.length?'orange':'sky')+'">'+(f.incoming.length?'No handover':'Untracked')+'</span>'}
const fileLink=f=>btn(esc(f.path),'go(1,'+f.i+')','plain','file')
function table(rows){
 return '<div class=list><table><thead><tr><th>Source file</th><th>Used by</th><th>Uses</th><th>Names in code</th><th>Handover</th><th></th></tr></thead><tbody>'+rows.map(f=>'<tr><td>'+fileLink(f)+'</td><td>'+f.incoming.length+'</td><td>'+f.deps.length+'</td><td>'+f.symbols.length+'</td><td>'+state(f)+'</td><td>'+btn('Inspect','go(1,'+f.i+')','tiny')+'</td></tr>').join('')+'</tbody></table></div>'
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
 return dashboardIntro()+head('Project overview','See what needs a note and where to start.','<div class=flex>'+btn('Quick guide','plainGuide()','','book')+btn('Live example','pitch()','','play')+btn('Walkthrough','walkthrough()','','play')+btn('Team coverage','go(8)','','network')+btn('Ask AI','go(7)','primary','ask')+btn('View report','go(6)','','file')+btn('Download PDF','downloadSummary()','','down')+'</div>')+stats()+scorePanel()+'<details class=kmReports><summary>More details · file risks, GitHub, recent changes and activity</summary>'+riskMap()+impactPanel()+ghPanel()+decayPanel()+ghRisks()+trendPanel()+analytics()+'</details>'+
 '<div class=split><section><div class=row><h2>Dependency map</h2>'+btn('Explore','go(2,'+focus.i+')','plain','network')+'</div><small>Centered on '+esc(focus.path)+'</small>'+graph(focus)+'</section><section><h2>Handover priorities</h2><p>These files are used by the most other files.</p>'+
 (gaps.length?gaps.slice(0,4).map(f=>'<button class=entry onclick="go(3,'+f.i+')"><div><b class=truncate>'+esc(f.path)+'</b><div class=track><div style="width:'+100*f.incoming.length/focus.incoming.length+'%"></div></div></div><small>'+f.incoming.length+' files</small>'+icon('arrow')+'</button>').join(''):'<p>No outstanding gaps detected among connected files.</p>')+
 btn('Start handover','go(3,'+focus.i+')','primary','lab')+'</section></div><section><div class=row><h2>Most connected files</h2>'+btn('All files','go(1)','plain','arrow')+'</div>'+table(ranked.slice(0,6))+'</section>'
}
function chooser(){return '<label>Source file<select onchange="go(view,+this.value)">'+ranked.map(f=>'<option value="'+f.i+'" '+(selected===f.i?'selected':'')+'>'+esc(f.path)+'</option>').join('')+'</select></label>'}
function details(f){return btn('Ask AI about this file','go(7,'+f.i+')','plain','ask')+'<h2>'+esc(f.path)+'</h2><p>'+f.lines+' lines · '+f.symbols.length+' detected symbols</p>'+state(f)+'<hr><h3>Imported by</h3>'+links(f.incoming)+'<h3>Internal imports</h3>'+links(f.deps)+'<hr><h3>Detected symbols</h3><p>'+esc(f.symbols.join(', ')||'No declarations found')+'</p>'+(f.note?'<hr><h3>Latest handover</h3><p class=break>'+esc(f.note.note)+'</p><b>Check</b><p>'+esc(f.note.checkpoint)+'</p>':'')}
function links(paths){return '<div class=flex style="margin:10px 0 18px">'+(paths.map(p=>btn(esc(p),'go(view,'+byPath.get(p).i+')','tiny')).join('')||'<small>None resolved</small>')+'</div>'}
function explorer(){
 const f=F[selected]
 return head('Code explorer','Open a file to see the functions it contains and the files it uses.',btn('Write handover','go(3)','primary','lab'))+'<div class="split align"><section><h2>Files · '+F.length+'</h2><input aria-label="Filter files" placeholder="Filter by path or symbol" oninput="filterFiles(this.value)"><div id=files style="max-height:580px;overflow:auto">'+filesList(F)+'</div></section><section>'+details(f)+'</section></div>'
}
const filesList=rows=>rows.map(f=>'<button class=entry onclick="go(1,'+f.i+')" '+(f.i===selected?'style="color:#5948da;background:#f4f3ff"':'')+'>'+icon('file')+'<div class=truncate>'+esc(f.path)+'</div><small>'+f.incoming.length+' dependents</small></button>').join('')||'No matching files.'
function filterFiles(v){$('files').innerHTML=filesList(F.filter(f=>(f.path+' '+f.symbols.join(' ')).toLowerCase().includes(v.toLowerCase())))}
function graphPage(){let f=F[selected];return head('Dependency map','Select a file to see its connections. Open the center to inspect its file.',btn('Write handover','go(3)','primary','lab'))+'<div class="split align"><section>'+chooser()+graph(f)+impact(f)+'</section><section>'+details(f)+'</section></div>'}
function lab(){
 const f=F[selected],n=f.note
 return head('Handover lab','Can a new teammate find this file using a real support question?',btn('Search index','go(4)','','search'))+
 scorePanel()+monitorHint(f)+'<div class="split align"><section><h2>Write a handover</h2><small>'+(username?'Notes are saved to your account.':'Sign in before writing to save your notes.')+' Avoid confidential information.</small>'+chooser()+recoveryBox(f)+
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
const resultBox=(a,b)=>'<div class=info><div class=row><div><small>Without a note</small><h2>'+pos(a)+'</h2></div>'+icon('arrow')+'<div><small>With a note</small><h2>'+pos(b)+'</h2></div><span class="pill '+(b===1?'green':'orange')+'">'+(b===1?'Passed':'Review')+'</span></div></div>'
function formData(){return {kind:'note',path:F[selected].path,question:$('question').value.trim(),note:$('note').value.trim(),checkpoint:$('check').value.trim()}}
function testNote(){
 const d=formData(),f=F[selected]
 if(!words(d.question).length||d.note.length<15){toast('Add a specific question and at least 15 characters of guidance.');return false}
 const old=f.full;f.full=weights(words(f.path+' '+base(f)+' '+f.symbols.join(' ')+' '+d.note))
 const matches=search(d.question);$('trial').innerHTML=resultBox(position(d.question,f,false),position(d.question,f,true))+'<p>First match · '+esc(matches[0]?.f.path||'None')+'</p>'
 f.full=old;return true
}
async function saveNote(){
 if(!username)return authBox()
 if(!testNote())return
 const d=formData();if(!d.checkpoint)return toast('Enter the verification step before saving.')
 const before=measure().value,projectId=id
 try{await api(d);if(id!==projectId)return;await load(id,true);changeLog={before,after:measure().value,path:d.path};render();if(view===3)testNote();toast('Handover saved. All checks reranked.')}catch(e){fail(e)}
}
function mentor(){return head('Knowledge search','Type a question or keyword to search file names, functions and team notes.')+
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
 return head('Continuity report',esc(P.name)+' · '+esc(P.source)+' · '+new Date().toISOString().slice(0,10),'<div class=flex>'+btn('Export CSV','csv()','','down')+btn('Print full report','print()','','file')+btn('Download PDF','downloadSummary()','primary','down')+'</div>')+stats()+scorePanel()+decayPanel()+analytics()+
 (team&&!team.demo?teamSummary():'')+benchmark()+'<section><h2>Handover test results</h2><p>Every saved question is rerun against the current index. Earlier note versions are excluded.</p>'+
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
 $('modal').innerHTML='<div class=row><h2>Import a repository</h2>'+btn('Close',"$(&quot;modal&quot;).close()",'tiny','x')+'</div><p>Personal workspace. Use only authorized code. Index up to 500 Python, JavaScript or TypeScript files. Local files stay in your browser. GitHub files are parsed in your browser or on the Worker. Only paths, symbols, line counts and internal links are saved.</p>'+
 
 btn('Connected GitHub repositories','githubWorkspace()','primary','repo')+'<hr><h3>1. Choose a local folder</h3><p>Works with an extracted GitHub ZIP. Select a folder you have permission to analyze.</p><input type=file id=folder webkitdirectory multiple onchange="localFiles(this.files)"><hr><details><summary><b>2. Paste source files</b></summary><p>Start each file with three dashes, a space and its filename. Do not include secrets.</p><input id=title aria-label="Project name" placeholder="Project name" maxlength=100><textarea id=source aria-label="Source code" rows=7 placeholder="--- main.py&#10;from orders import checkout&#10;--- orders.py&#10;def checkout(): pass"></textarea>'+btn('Analyze pasted files','pasted()','','code')+'</details><hr><details open><summary><b>3. Public GitHub repository</b></summary><p>Choose direct browser access or the Worker. Both read up to 24 supported files (150 KB each) from the default branch.</p><label>Public GitHub URL or owner/repo<input id=url placeholder="owner/repository"></label>'+btn('Read via browser','directGit()','primary','repo')+btn('Read via Worker','github()','','repo')+'</details><div id=progress role=status></div><div class=alert id=problem role=alert></div><div id=review></div><hr><h3>Import a GitHub ZIP</h3><p>Choose a downloaded source archive. Parsing runs locally. No extraction needed.</p><input type=file accept=".zip" onchange="readZip(this.files[0])">'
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
 $('progress').textContent='Reading public code through KeepMind…'
 const result=await api({kind:'github',name})
 review(result.project)
 $('progress').textContent=result.project.source
 }catch(e){$('progress').textContent='';fail(e)}
}
let team=null,changeLog=null
const practiceFiles=[["app.py", "from orders import checkout\ndef submit(amount):\n    return checkout(amount)\n\n# Covered by test_submit\n"], ["orders.py", "from payments import charge\ndef checkout(price):\n    return charge(price)\n\n# Called from app.py\n"], ["payments.py", "def charge(amount):\n    return round(amount, 2)\n\n# Round to currency precision\n"], ["refunds.py", "from payments import charge\ndef refund(amount):\n    return -charge(amount)\n"], ["test_app.py", "from app import submit\ndef test_submit():\n    assert submit(10) == 10\n"]]
const practiceLog="@@d9f4a27421a39718fd1edbfb662d4d4a67ca7f77 Ananya\n\npayments.py\n@@d211cc2983a2b4074f0ee418e7cdf094d7d43841 Meera\n\napp.py\ntest_app.py\n@@c475da14bb09b25880dd6d4df99208601e2fd5a4 Ravi\n\napp.py\norders.py\nrefunds.py\n@@c0aba032009f33083f8efd7555914206c344c7ca Ananya\n\norders.py\npayments.py\n"
try{document.body.classList.toggle('night',localStorage.getItem('km_appearance')==='night')}catch{}
let key='fastapi'
try{key=sessionStorage.km_current||key}catch{}
load(key).then(()=>{if(!username&&location.search.includes('signin=1'))authBox();const state=new URLSearchParams(location.search).get('connection');if(state){history.replaceState(null,'','/');if(state==='ok'&&username)githubWorkspace();else toast('GitHub connection failed. Sign in and try again.')}}).catch(async()=>{try{await load()}catch(e){$('content').innerHTML='<section><h2>Could not load the database</h2><p>'+esc(e.message)+'</p>'+btn('Retry','location.reload()')+'</section>'}})
function intro(){
 return `<section style="background:linear-gradient(120deg,#191e42,#383180);color:white;padding:clamp(20px,3vw,38px)">
 <div style="font-size:12px;letter-spacing:1.3px;color:#bcbbff;font-weight:600">NANDHA KUMAR P &nbsp; / &nbsp; AI &amp; DATA SCIENCE</div>
 <h2 style="font-size:clamp(22px,2.4vw,32px);margin:12px 0;line-height:1.2;max-width:650px">Engineering handover dashboard</h2>
 <p style="max-width:670px;color:#e0e4fa;margin-bottom:19px">KeepMind maps dependencies and measures how a handover note changes the search results for a teammate’s question.</p>
 <div class=flex>${btn('Project walkthrough','walkthrough()','','play')}${btn('See the evidence','go(6)','','file')}</div></section>`
}
function walkthrough(){
 $('modal').innerHTML=`<div class=row><h2>KeepMind · Project walkthrough</h2>${btn('Close',"$(&quot;modal&quot;).close()",'tiny','x')}</div>
 <p>Presented by Nandha Kumar P</p><hr>
 <h3>1. Find a dependency</h3><p>In the FastAPI snapshot, 11 files import exceptions.py. A change here deserves a closer look.</p>
 <h3>2. Ask a support question</h3><p>“How do I reject a missing order with a 404?” A teammate may know the symptom without knowing the class name.</p>
 <h3>3. Measure the difference</h3><p>Compare the rank of exceptions.py before and after adding a note. The weighted keyword search excludes the test question from its index.</p>
 <div class=info id=previewTest>Run the example without saving anything to this workspace.</div><hr>
 ${btn('Run example','runExample()','primary','play')}`
 const dialog=$('modal'); if(!dialog.open)dialog.showModal(); dialog.scrollTop=0
}
async function runExample(el=$('previewTest')){
 try{
 const snapshot=id==='fastapi'&&P.files.some(f=>f.path==='exceptions.py')?P:(await api(null,'fastapi')).project
 const q='How do I reject a missing order with a 404?'
 const example='To reject a missing order, raise HTTPException with status_code=404 and a clear detail message.'
 const prev=[P,F,N,byPath,ranked,edges,verified,total,df]
 try{
 P=JSON.parse(JSON.stringify(snapshot,['files','name','source','path','lines','symbols','deps']))
 N=[{question:q,note:example,path:'exceptions.py'}];index()
 const f=byPath.get('exceptions.py')
 el.innerHTML='<b>Example handover</b><p>'+esc(example)+'</p>'+resultBox(f.before,f.after)+'<small>This checks search results only. It does not run the code.</small>'
 }finally{[P,F,N,byPath,ranked,edges,verified,total,df]=prev}
 }catch(e){el.textContent=e.message}
}

function authBox(create=false){
 const modal=$('modal')
 modal.innerHTML=`<div class=row><h2>${create?'Create a workspace':'Sign in to KeepMind'}</h2><button onclick="document.getElementById('modal').close()">Close</button></div>
 <p>${create?'Choose a username. KeepMind will generate your login key. No email required.':'Access your saved repository indexes, notes and training history.'}</p>
 <form id=identity><label>Username<input name=name autocomplete=username placeholder="nandha_26" required pattern="[a-zA-Z0-9_\\-]{3,32}" minlength=3 maxlength=32></label>
 ${create?'<small>3–32 letters, digits, underscores or hyphens. No spaces.</small><div class=info>Save the key in a password manager. There is no email reset. Never share it in a screenshot.</div><br>':'<label>Login key<input name=key type=password autocomplete=current-password required placeholder="Paste your saved login key"></label>'}
 <div id=authError class=alert role=alert></div><button class=primary type=submit>${create?'Generate my key':'Sign in'}</button></form>
 <hr><button class=plain onclick="authBox(${!create})">${create?'Already registered? Sign in':'New to KeepMind? Create account'}</button>`
 if(!modal.open)modal.showModal()
 $('identity').onsubmit=async event=>{
 event.preventDefault()
 const form=event.currentTarget,submit=form.querySelector('button')
 submit.disabled=true
 try{
 const d=await accountRequest({action:create?'register':'login',...Object.fromEntries(new FormData(form))})
 if(!create)return changedAccount()
 showKey(d)
 }catch(e){if($('authError'))$('authError').textContent=e.message}
 finally{submit.disabled=false}
 }
}
async function accountRequest(data){
 const r=await fetch('/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const result=await r.json()
 if(!r.ok)throw Error(result.error||'Account request failed.')
 return result
}
function showKey(d){
 const modal=$('modal')
 modal.innerHTML=`<h2>Save your login key now</h2><p>Username <b>@${esc(d.name)}</b></p><p>This key is shown once. Use it to sign in on another device. Anyone with it can access this account.</p>
 <label>Login key<input id=secret type=password readonly autocomplete=off></label>
 <div class=row><button id=show>Reveal</button><button id=copy>Copy key</button></div><hr>
 <label><input style="display:inline;width:auto" type=checkbox id=kept> I saved my key privately</label>
 <p id=authError role=status></p><button id=finish class=primary disabled>Open my workspace →</button>`
 const keyField=$('secret')
 keyField.value=d.key
 modal.oncancel=e=>e.preventDefault()
 $('show').onclick=()=>{keyField.type=keyField.type==='password'?'text':'password';$('show').textContent=keyField.type==='password'?'Reveal':'Hide'}
 $('copy').onclick=async()=>{try{await navigator.clipboard.writeText(d.key);$('copy').textContent='Copied'}catch{$('authError').textContent='Select Reveal and copy the key manually.'}}
 $('kept').onchange=()=>$('finish').disabled=!$('kept').checked
 $('finish').onclick=async()=>{
 try{await accountRequest({action:'login',name:d.name,key:d.key});changedAccount()}
 catch(e){$('authError').textContent=e.message}
 }
}
function changedAccount(){
 try{sessionStorage.removeItem('km_current');localStorage.setItem('km_change',String(Date.now()))}catch{}
 location.replace('/')
}
async function signOut(){try{await accountRequest({action:'logout'});changedAccount()}catch(e){fail(e)}}
window.addEventListener('storage',e=>{if(e.key==='km_change')location.replace('/')})
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})

function chatPage(){
 const intro=head('AI assistant',esc(P.name)+' · Repository questions and handovers',btn('Clear chat','resetChat()','','x'))
 if(!username)return intro+'<section><h2>Ask about your codebase</h2><p>Sign in to ask questions about dependencies, review change impact or draft a handover.</p>'+btn('Sign in','authBox()','primary','lock')+'</section>'
 return intro+`<section><div class=row><h2>Deep Code Intelligence</h2><button class=primary onclick="deepReview()">Review source</button></div><p class=break>${esc(F[selected].path)} · Choose a file in File in focus below. Preview code before sending.</p></section><div class="split align"><section>
 <div class=row><h2>Repository chat · metadata</h2><span class="pill sky">Workers AI</span></div>
 <div id=thread aria-live=polite style="max-height:430px;overflow:auto">${messagesHTML()}</div>
 <form onsubmit="event.preventDefault();sendChat()">
 <label>Your question<textarea maxlength=600 required id=prompt placeholder="Which files might need review if I change this module?"></textarea></label>
 <div class=row><small>Chat clears when you switch projects or reload.</small><button class=primary id=send ${waiting?'disabled':''}>${waiting?'Working…':'Send question'} ${icon('arrow')}</button></div>
 </form></section>
 <section><h2>File in focus</h2><label>Choose a file<select onchange="selected=+this.value;render()">${ranked.map(f=>'<option value="'+f.i+'" '+(selected===f.i?'selected':'')+'>'+esc(f.path)+'</option>').join('')}</select></label>
 ${contextPicker()}<small>Recent context includes up to four previous messages.</small><hr>
 <h3>Try a question</h3>${['Explain this file using its symbols and imports.','Which modules directly depend on this file?','Draft a handover with one verification step.','What should I ask the maintainer?'].map((t,k)=>btn(t,'suggestQuestion(this)','entry','ask')).join('')}
 <div class=info>Sending shares your question, recent turns, matched metadata and saved note excerpts with Cloudflare Workers AI. Do not enter secrets. Check answers against the source files.</div></section></div>`
}
function resetChat(){if(waiting)return toast('Wait for the reply before clearing.');conversation=[];render()}
function suggestQuestion(b){$('prompt').value=b.textContent.trim();$('prompt').focus()}
function messagesHTML(){
 if(!conversation.length)return '<div class=info>Choose a file and ask a question. You can open each evidence file from the reply.</div>'
 return conversation.map(t=>'<div class=kv><b>'+esc(t.author)+'</b>'+(t.role==='assistant'?(byPath.has(t.focus)?'<details><summary>Check snapshot dependencies</summary>'+impactFacts(byPath.get(t.focus))+'</details>':'')+formattedDraft(t.text).html:'<p class=break>'+esc(t.text)+'</p>')+
 (t.evidence||[]).map(e=>'<details><summary>'+esc(e.path)+'</summary><p>'+e.directDependents+' direct dependents · '+e.lines+' lines</p><p>Symbols · '+esc(e.symbols||'None')+'</p><p>Imports · '+esc(e.imports||'None')+'</p><p>'+esc(e.handover||'No saved handover')+'</p>'+btn('Inspect file','go(1,'+byPath.get(e.path).i+')','plain','arrow')+'</details>').join('')+'</div>').join('')
}
function refreshThread(){
 if(view!==7||!$('thread'))return
 $('thread').innerHTML=messagesHTML();$('thread').scrollTop=$('thread').scrollHeight
 $('send').disabled=waiting;$('send').textContent=waiting?'Working…':'Send question'
}
async function sendChat(){
 const q=$('prompt').value.trim()
 if(!q||waiting)return
 const chosen=[...document.querySelectorAll('input[name=related]:checked')].map(el=>F[+el.value].path)
 if(chosen.length>3)return toast('Choose up to three related files.')
 const turns=conversation,paths=[...new Set([F[selected].path,...(chosen.length?chosen:search(q).map(x=>x.f.path))])].slice(0,4)
 const history=turns.filter(t=>t.role).slice(-4).map(t=>({role:t.role,content:t.text.slice(0,600)}))
 turns.push({author:'You · '+paths[0],role:'user',text:q,focus:paths[0]})
 waiting=true;$('prompt').value='';refreshThread()
 try{
 const r=await api({kind:'ask',paths,q,history})
 turns.push({focus:paths[0],author:r.answer?'KeepMind · AI draft · Unverified':'Source matches only',role:r.answer?'assistant':null,text:r.answer||r.reason,evidence:r.evidence})
 }catch(e){turns.push({author:'Request failed',text:e.message})}
 finally{waiting=false;refreshThread()}
}

async function readZip(file){
 if(!file)return
 begin()
 try{
 if(file.size>25000000)throw Error('Choose a ZIP under 25 MB.')
 const rows=await zipRows(new Uint8Array(await file.arrayBuffer()))
 review(parseFiles(rows,file.name.replace(/\.zip$/i,'').slice(0,90)||'Source','Local ZIP · static scan'))
 $('review').scrollIntoView({block:'nearest'})
 }catch(e){$('progress').textContent='';fail(Error(e.message+' Try the extracted source folder instead.'))}
}
async function zipRows(bytes){
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const u=n=>v.getUint32(n,true),w=n=>v.getUint16(n,true)
 let end=bytes.length-22
 while(end>=0&&end>=bytes.length-65557&&(u(end)!==0x06054b50||end+22+w(end+20)!==bytes.length))end--
 if(end<0||end<bytes.length-65557||w(end+10)>10000)throw Error('Unsupported ZIP.')
 let offset=u(end+16),total=0
 const entries=[],decoder=new TextDecoder(),seen=new Set()
 const crcTable=Array.from({length:256},(_,x)=>{for(let k=0;k<8;k++)x=x&1?0xedb88320^(x>>>1):x>>>1;return x})
 for(let i=0;i<w(end+10);i++){
 const o=offset
 if(u(o)!==0x02014b50)throw Error('Invalid directory.')
 const path=decoder.decode(bytes.subarray(o+46,o+46+w(o+28)))
 offset+=46+w(o+28)+w(o+30)+w(o+32)
 if(!usable(path))continue
 if(path.length>480||path.includes('\\')||path.split('/').some(s=>!s||s==='..'||s==='.')||seen.has(path))throw Error('Invalid file name.')
 seen.add(path)
 const size=u(o+24),packed=u(o+20),method=w(o+10),p=u(o+42)
 total+=size
 if(total>15000000||size>2000000||entries.length>=500)throw Error('Limit is 500 source files, 2 MB each and 15 MB total.')
 if((w(o+8)&1)||![0,8].includes(method)||u(p)!==0x04034b50)throw Error('Unsupported archive format.')
 const start=p+30+w(p+26)+w(p+28)
 if(start+packed>u(end+16))throw Error('Invalid file bounds.')
 let stream=new Blob([bytes.subarray(start,start+packed)]).stream()
 if(method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'))
 const reader=stream.getReader(),out=new Uint8Array(size)
 let count=0,crc=-1
 while(true){
 const {done,value}=await reader.read()
 if(done)break
 if(count+value.length>size){await reader.cancel();throw Error('Invalid size.')}
 out.set(value,count);count+=value.length
 for(const b of value)crc=(crc>>>8)^crcTable[(crc^b)&255]
 }
 if(count!==size||((crc^-1)>>>0)!==u(o+16))throw Error('ZIP integrity check failed.')
 entries.push([path,decoder.decode(out)])
 }
 if(!entries.length)throw Error('No supported source files found.')
 const root=entries[0][0].split('/')[0]+'/'
 if(entries.every(([p])=>p.startsWith(root)))for(const e of entries)e[0]=e[0].slice(root.length)
 return entries
}

function readContributions(text,files,demo=false,exact=false){
 const lookup=new Map(files.map(f=>[f.path,f]))
 const first=files[0].path.split('/')[0]+'/'
 const prefix=files.every(f=>f.path.startsWith(first))?first:''
 const commits=new Set(),matched=new Set(),counts=new Map(),people=new Map()
 let current=null,author='',touched
 for(const line of text.replace(/^\uFEFF/,'').split(/\r?\n/)){
 const h=line.match(/^@@([a-f0-9]{40,64}) (.+)$/i)
 if(h){
 current=commits.has(h[1])?null:h[1];commits.add(h[1]);author=h[2].trim();touched=new Set()
 if(commits.size>5000)throw Error('Export 500 commits using the command below.')
 continue
 }
 if(!line||!current||!author)continue
 const file=lookup.get(line)||(!exact&&lookup.get(prefix+line))
 if(!file||touched.has(file))continue
 touched.add(file);matched.add(current)
 if(!counts.has(file))counts.set(file,new Map())
 const m=counts.get(file)
 m.set(author,(m.get(author)||0)+1)
 people.set(author,(people.get(author)||0)+1)
 }
 if(!matched.size)throw Error('No matching commits. Select the right project and export from its Git root using the command shown here.')
 const authors=[...people.keys()].sort((a,b)=>people.get(b)-people.get(a)||a.localeCompare(b))
 return {demo,files,counts,authors,people,matched:matched.size,total:commits.size,away:new Set([authors[0]])}
}
function simulate(t){
 const rows=[]
 for(const [file,m] of t.counts){
 const contributors=[...m].sort((a,b)=>b[1]-a[1])
 const remaining=contributors.filter(([name])=>!t.away.has(name))
 const sum=arr=>arr.reduce((n,p)=>n+p[1],0)
 rows.push({file,contributors,remaining,total:sum(contributors),lost:sum(contributors)-sum(remaining)})
 }
 rows.sort((a,b)=>a.remaining.length-b.remaining.length||b.file.incoming.length-a.file.incoming.length||b.lost/b.total-a.lost/a.total)
 const exposed=rows.filter(r=>!r.remaining.length)
 const downstream=new Set(exposed.flatMap(r=>r.file.incoming))
 return {rows,exposed,downstream,unknown:t.files.length-rows.length}
}
function demoTeam(){
 const files=parseFiles(practiceFiles,'Checkout','Practice').files
 files.forEach(f=>f.incoming=files.filter(g=>g.deps.includes(f.path)).map(g=>g.path))
 changeLog=null;team=readContributions(practiceLog,files,true);render()
}
async function chooseHistory(file){
 if(!file)return
 const target=id
 try{
 if(file.size>8000000)throw Error('History exceeds 8 MB. Export fewer commits.')
 const bytes=new Uint8Array(await file.arrayBuffer())
 if(target!==id||view!==8)return
 const text=new TextDecoder(bytes[0]===255&&bytes[1]===254?'utf-16le':'utf-8').decode(bytes)
 changeLog=null;team=readContributions(text,F);render()
 }catch(e){$('teamError').textContent=e.message}
}
function toggleAway(k,on){
 changeLog=null;const a=team.authors[k];if(on)team.away.add(a);else team.away.delete(a)
 $('simulation').innerHTML=teamSummary()
}
function teamSummary(){
 const {rows,exposed,downstream,unknown}=simulate(team)
 const missing=exposed.filter(r=>!r.file.note).length
 return (team.demo||view===6?'':scorePanel())+`<section><div class=row><h2>Absence simulation</h2><span class="pill ${team.demo?'orange':'sky'}">${team.demo||P.practice?'Practice · fictional team':'Imported history'}</span></div>
 <p>Away · ${esc([...team.away].join(', ')||'Nobody')}</p>
 <div class=info><b>${rows.length-exposed.length} of ${rows.length} matched files retain a contributor</b>
 <div class=track><div style="width:${100*(1-exposed.length/rows.length)}%"></div></div>
 <p>${exposed.length} without a remaining contributor · ${missing} of those lack handover notes · ${downstream.size} distinct direct dependents to review.</p></div>
 <p>${team.matched} of ${team.total} commits matched. ${unknown} of ${team.files.length} indexed files have no matched history and are excluded from coverage.</p>
 ${exposed.length?'<h3>Review first · '+esc(exposed[0].file.path)+'</h3>':''}
 <div class=list><table><thead><tr><th>File</th><th>Away / total touches</th><th>Remaining contributors</th><th>Imported by</th><th>Handover</th></tr></thead><tbody>
 ${rows.map(r=>'<tr><td><details><summary>'+esc(r.file.path)+'</summary>'+r.contributors.map(([a,c])=>'<small>'+esc(a)+' · '+c+(team.away.has(a)?' · away':'')+'</small>').join('')+'</details></td><td>'+r.lost+' / '+r.total+'</td><td>'+(r.remaining.map(([a])=>esc(a)).join(', ')||'<span class="pill orange">None</span>')+'</td><td>'+r.file.incoming.length+'</td><td>'+(team.demo?btn('Practice recovery','practiceRecovery('+team.files.indexOf(r.file)+')','tiny'):btn(r.file.note?'Review note':'Write note','go(3,'+r.file.i+')','tiny'))+'</td></tr>').join('')}
 </tbody></table></div><p><small>One touch means one commit changing a file. Names are grouped by exact spelling. Authors may include bots. Commit activity cannot prove expertise, and imports cannot prove a failure. A handover note does not create another contributor.</small></p></section>`
}
function teamPage(){
 const command='git -c core.quotePath=false log --no-merges --no-renames -n 500 --format="@@%H %aN" --name-only > keepmind-history.txt'
 return head('Team coverage','Explore what happens when one or more contributors are away.',btn('Try practice repo','demoTeam()','primary','play'))+
 (team?btn('Open Digital Twin dashboard','go(9)','primary')+twinPanel():'<section><h2>Developer Digital Twin</h2><p>Load Git history below or try the practice repo to explore a contributor’s files and handover notes.</p></section>')+ghPanel()+decayPanel()+ghRisks()+'<section><h2>Git history · '+esc(P.name)+'</h2><p>Source ZIPs contain no commit log. In a Git clone of this project, open Git Bash at the repository root and run</p><pre>'+esc(command)+'</pre><label>Choose keepmind-history.txt<input type=file accept=".txt,.log" onchange="chooseHistory(this.files[0])"></label><small>Processed in this tab only. Switching projects or reloading clears the simulation. Check that the history is from the same project. Renamed paths and unmatched files can be missed.</small><div id=teamError role=alert class=alert></div></section>'+
 (!team?'<section><h2>No history loaded</h2><p>Try the practice repository to explore a five-file checkout application with three fictional contributors.</p></section>':
 '<section><div class=row><h2>'+ (team.demo||P.practice?'Practice checkout · fictional authors':esc(P.name))+'</h2>'+btn('Everyone available','team.away.clear();changeLog=null;render()','tiny')+'</div><p>Tick contributors to simulate their absence. Counts show file touches.</p><div class=flex style="max-height:200px;overflow:auto">'+team.authors.map((a,k)=>'<label style="margin:4px;background:#f4f5fc;padding:10px;border-radius:9px"><input style="display:inline;width:auto;margin:0 7px 0 0" type=checkbox onchange="toggleAway('+k+',this.checked)" '+(team.away.has(a)?'checked':'')+'>'+esc(a)+' · '+team.people.get(a)+'</label>').join('')+'</div></section><div id=simulation>'+teamSummary()+'</div>')
}

function measure(files=F,history=team){
 const count=files.length
 const documented=files.filter(f=>f.note).length
 const found=files.filter(f=>f.note&&f.after===1).length
 const sim=history&&!history.demo?simulate(history):null
 const matched=sim?.rows.length||0
 const retained=matched-(sim?.exposed.length||0)
 const parts=[['Handover notes',documented,count,40],['First-place searches',found,count,30],['Contributor coverage',retained,matched,30]]
 const points=40*documented/count+30*found/count+(matched?30*retained/matched:0)
 return {value:Math.round(points*100/(matched?100:70)),parts,matched,count}
}
function scorePanel(){
 const {value,parts,matched,count}=measure()
 const change=changeLog?'<p>Last save · '+esc(changeLog.path)+' · '+changeLog.before+' → '+changeLog.after+' / 100</p>':''
 return `<section><div class=row><h2>Handover readiness score</h2><span class="pill ${matched?'sky':'orange'}">${matched?matched+' / '+count+' files with history':'Partial · no Git history'}</span></div>
 <div class=flex style="margin:14px 0"><div style="background:conic-gradient(#5846d8 ${value}%,#edecfa 0);padding:9px;border-radius:50%"><b style="display:grid;place-content:center;width:83px;height:83px;background:white;border-radius:50%;font-size:25px;text-align:center;color:#4938bb">${value}<small>of 100</small></b></div>
 ${parts.map(([name,n,d,w])=>'<div style="flex:1;min-width:135px"><small>'+name+'</small><h3>'+(d?n+' / '+d:'Unavailable')+'</h3><div class=track><div style="width:'+(d?100*n/d:0)+'%"></div></div></div>').join('')}</div>
 ${change}<small>${matched?'Away · '+esc([...team.away].join(', ')||'Nobody'):'Add Git history in Team coverage for the full score.'}</small>
 <details><summary>How the score works</summary><p>Experimental weights: 40 points for files with saved notes, 30 for files ranked first for their saved question, 30 for matched files with an available contributor. Each part uses its own fraction above. Without Git history, the first 70 points are scaled to 100. Compare scores only with the same history and absence settings. A search pass does not validate recovery or employee expertise.</p></details></section>`
}
async function practiceRecovery(k){
 if(!username)return authBox()
 if(!team?.demo)return
 const file=team.files[k],away=new Set(team.away)
 try{
 const project=parseFiles(practiceFiles,'Checkout practice','Practice · fictional contributors')
 project.practice='checkout-v1'
 let key=projects.find(p=>p.name===project.name)?.id
 if(key){const existing=await api(null,key);if(existing.project.practice!=='checkout-v1')key=null}
 if(!key)key=(await api({kind:'import',project})).id
 await load(key)
 team.away=away
 go(3,byPath.get(file.path).i)
 }catch(e){fail(e)}
}
function recoveryBox(f){
 if(!username)return '<div class=info>'+btn('Sign in for AI recovery','authBox()','plain','lock')+'</div>'
 return `<div class=info><div class=row><h3>Knowledge recovery</h3><small>${f.incoming.length} direct dependents</small></div>
 <p>Interview a maintainer or draft from the file index. Workers AI receives the selected file’s metadata, saved note excerpts and answers you submit. Keep secrets out.</p>
 <div id=interview></div><div class=flex style="margin-top:10px">${btn('Start AI interview','askExpert()','','ask')}${btn('Draft handover','createDraft()','primary','file')}</div>
 <div role=status id=recoveryStatus></div><div id=proposed></div></div>`
}
function interviewData(){
 return [...$('interview').querySelectorAll('textarea')].map(el=>({question:el.dataset.prompt,answer:el.value.trim()}))
}
async function recoveryRequest(mode){
 const node=$('recoveryStatus'),box=node.parentElement
 const answers=interviewData()
 if(answers.some(t=>!t.answer)){node.textContent='Answer the open question first. Enter “unknown” if unsure.';return}
 const f=F[selected]
 const buttons=box.querySelectorAll('button')
 buttons.forEach(b=>b.disabled=true)
 node.textContent='Checking the indexed evidence…'
 let answer='',reason=''
 try{
 const result=await api({kind:'ask',paths:[f.path],q:mode==='interview'?'Ask the maintainer one question.':draftPrompt(f),mode,interview:answers})
 answer=result.answer?.trim()||'';reason=result.reason||''
 }catch(e){reason=e.message}
 if(!node.isConnected)return
 buttons.forEach(b=>b.disabled=false)
 const target=f.symbols[0]||f.path
 if(mode==='interview'){
 const manual=['What problem does '+target+' solve for this team?','What can go wrong, and what should another developer inspect first?','What exact test and expected result would confirm recovery?']
 const q=answer&&answer.length<=350?answer:manual[answers.length]
 if(!q){node.textContent='Interview complete. Select Draft handover.';return}
 const label=document.createElement('label'),field=document.createElement('textarea')
 label.textContent=(answers.length+1)+'. '+q
 field.maxLength=500;field.dataset.prompt=q
 field.placeholder='Enter the maintainer’s answer'
 label.append(field);$('interview').append(label)
 const next=box.querySelector('button')
 next.textContent='Ask follow-up';next.hidden=answers.length>=2;next.style.display=answers.length>=2?'none':''
 node.textContent=(answer===q?'AI question':'Guided question · '+(reason||'AI response unavailable.'))+' · '+(answers.length+1)+'/3'
 field.focus()
 return
 }
 const template={question:'How do I check '+target+' when it fails?',note:'Inspect '+f.path+' and review '+target+'. '+answers.map(a=>a.answer).join(' '),checkpoint:''}
 if(P.practice==='checkout-v1'&&f.path==='payments.py'){
 template.question='How does charge handle rounding and non-numeric input?'
 template.note='In payments.py, charge(amount) returns round(amount, 2). For a string or None, TypeError propagates to the caller. No local exception handler is present. Review orders.py and refunds.py before changing this behavior.'
 template.checkpoint='Confirm charge(100.456) returns 100.46. Check separately that charge("hello") and charge(None) each raise TypeError.'
 }
 let proposal,generated=false
 try{
 const data=JSON.parse(answer.slice(answer.indexOf('{'),answer.lastIndexOf('}')+1))
 if(['question','note','checkpoint'].every(k=>typeof data[k]==='string'&&data[k].trim())&&data.note.length>=15){proposal=data;generated=true}
 }catch{}
 if(!proposal)proposal=template
 node.textContent=generated?'AI draft · Review each detail before saving.':'Editable template · '+(reason||'The model did not return a complete draft.')
 $('proposed').innerHTML='<hr><b>Suggested question</b><p>'+esc(proposal.question.slice(0,300))+'</p><b>Instructions</b><p class=break>'+esc(proposal.note.slice(0,1800))+'</p><b>Verification</b><p>'+esc(proposal.checkpoint.slice(0,500)||'Add a verification step manually.')+'</p><button id=acceptDraft>Use in editor</button>'
 $('acceptDraft').onclick=()=>{
 if(($('question').value||$('note').value||$('check').value)&&!confirm('Replace the current editor fields? Your saved version stays in Activity.'))return
 $('question').value=proposal.question.slice(0,300);$('note').value=proposal.note.slice(0,1800);$('check').value=proposal.checkpoint.slice(0,500)
 $('trial').textContent='Review the text and verification step, then Save & retest.'
 $('question').focus()
 }
}
function askExpert(){return recoveryRequest('interview')}
function createDraft(){return recoveryRequest('draft')}

function insights(){
 const checks=F.filter(f=>f.note),gaps=ranked.filter(f=>!f.note&&f.incoming.length)
 const before=checks.filter(f=>f.before===1).length,after=checks.filter(f=>f.after===1).length
 const affected=new Set(gaps.flatMap(f=>f.incoming)).size
 const groups=new Map()
 for(const f of F){
 const dir=f.path.includes('/')?f.path.slice(0,f.path.lastIndexOf('/')):'(root)'
 if(!groups.has(dir))groups.set(dir,[dir,0,0])
 const g=groups.get(dir);g[2]++;if(f.note)g[1]++
 }
 return {checks,gaps,before,after,affected,dirs:[...groups.values()].sort((a,b)=>(b[2]-b[1])-(a[2]-a[1])||b[2]-a[2])}
}
function analytics(){
 const {checks,gaps,before,after,affected,dirs}=insights(),n=checks.length
 const bar=(label,a,b,color)=>'<div style="margin:14px 0"><div class=row><span class=break>'+esc(label)+'</span><b>'+a+' / '+b+'</b></div><div class=track style="height:9px;margin-top:7px"><div style="background:'+color+';width:'+100*a/b+'%"></div></div></div>'
 return '<div class="split align"><section><h2>Search results</h2><small>Saved questions that ranked the intended file first</small>'+
 (n?bar('Code only',before,n,'#6554dc')+bar('With notes',after,n,'#078476')+'<p>'+checks.filter(f=>f.before!==1&&f.after===1).length+' gained first place · '+checks.filter(f=>f.before===1&&f.after!==1).length+' lost first place</p>':'<p>Save a handover to compare the two searches.</p>')+
 '<hr><h3>'+affected+' files depend directly on undocumented modules</h3><p>'+gaps.length+' imported files need notes. Each dependent is counted once.</p>'+
 (gaps.length?btn('Document '+esc(base(gaps[0])),'go(3,'+gaps[0].i+')','plain','arrow'):'')+'</section><section><h2>Notes by folder</h2><small>Up to five folders with the most undocumented files</small>'+dirs.slice(0,5).map(d=>bar(...d,'#6554dc')).join('')+'</section></div>'
}
function summaryPDF(){
 const {checks,gaps,before,after,affected}=insights(),s=measure()
 let body=''
 const ink='0.09 0.13 0.24',violet='0.34 0.26 0.82',green='0.02 0.49 0.45',white='1 1 1'
 function box(x,y,w,h,c){body+=c+' rg '+x+' '+(842-y-h)+' '+w+' '+h+' re f\n'}
 function line(x,y,size,t,c=ink,bold=false){
 const safe=String(t).replace(/[^ -~]/g,'?').replace(/[()\\]/g,m=>'\\'+m)
 body+='BT /'+(bold?'B':'R')+' '+size+' Tf '+c+' rg '+x+' '+(842-y)+' Td ('+safe+') Tj ET\n'
 }
 const clip=(t,n)=>t.length>n?'...'+t.slice(3-n):t
 box(0,0,595,134,ink);box(0,134,595,4,violet)
 line(36,35,12,'KEEPMIND    /    ENGINEERING',white,true)
 line(435,35,11,new Date().toISOString().slice(0,10)+' UTC',white)
 line(36,77,25,'Continuity report',white,true)
 line(36,108,11,clip(P.name,45)+(P.practice?'   /   FICTIONAL PRACTICE':''),white)
 line(36,182,23,s.value+' / 100',violet,true)
 line(180,179,12,s.matched?'Continuity score':'Partial score - no matched history',ink,true)
 line(36,206,10,s.count+' files    /    '+F.reduce((a,f)=>a+f.deps.length,0)+' internal imports    /    '+gaps.length+' handover gaps    /    '+affected+' affected files')
 const bar=(y,label,n,d,color)=>{
 line(36,y,11,label);box(213,y-9,270,9,'0.92 0.93 0.97')
 if(d)box(213,y-9,270*n/d,9,color)
 line(498,y,10,d?n+' / '+d:'N/A',ink,true)
 }
 s.parts.forEach(([l,n,d],i)=>bar(246+i*29,l,n,d,violet))
 line(36,332,10,s.matched?team.away.size+' contributors simulated away. Coverage uses matched files only.':'Notes and first-place searches are scaled to 100.')
 line(36,380,16,'First place on saved questions',ink,true)
 bar(410,'Code only',before,checks.length,violet);bar(439,'With notes',after,checks.length,green)
 line(36,488,16,'Handover priorities',ink,true);line(488,487,10,'Imported by')
 if(!gaps.length)line(36,525,11,'All imported files have notes.')
 gaps.slice(0,8).forEach((f,i)=>{
 const y=518+i*26
 if(i%2===0)box(31,y-15,532,23,'0.96 0.97 0.99')
 line(38,y,10,clip(f.path,47));line(508,y,10,f.incoming.length,violet,true)
 })
 line(36,740,10,'Up to eight undocumented files ordered by direct dependents. Long paths are shortened.')
 line(36,758,10,'Weights: notes 40%, first-place searches 30%, contributor coverage 30%.')
 line(36,776,10,'Static imports may be incomplete. Search rank does not validate the recovery procedure.')
 box(36,798,523,1,violet);line(36,819,9,'KeepMind    /    Repository snapshot                                               01    /    01')
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 4 0 R /B 5 0 R >> >> /Contents 6 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>','<< /Length '+body.length+' >>\nstream\n'+body+'endstream']
 let out='%PDF-1.4\n',refs='0000000000 65535 f \n'
 objects.forEach((o,i)=>{refs+=String(out.length).padStart(10,'0')+' 00000 n \n';out+=(i+1)+' 0 obj\n'+o+'\nendobj\n'})
 return out+'xref\n0 7\n'+refs+'trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n'+out.length+'\n%%EOF\n'
}
function downloadSummary(){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([summaryPDF()],{type:'application/pdf'}))
 a.download='KeepMind-'+new Date().toISOString().slice(0,10)+'.pdf'
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

function ghName(name){
 if(!/^[\w-]+\/[\w-][\w.-]*$/.test(name)||name.length>100)throw Error('Enter a public owner/repository.')
 return name
}
async function ghRead(name,path){
 const r=await fetch('https://api.github.com/repos/'+ghName(name)+path,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(16000)})
 if(!r.ok)throw Error('GitHub HTTP '+r.status+([403,429].includes(r.status)?' · Access limited. Retry later or use a ZIP and local history.':' · Check the public repository and revision.'))
 return r.json()
}
async function ghSnapshot(name,status){
 const [head]=await ghRead(name,'/commits?per_page=1')
 if(!/^[a-f0-9]{40}$/.test(head?.sha))throw Error('No commit found.')
 const tree=await ghRead(name,'/git/trees/'+head.commit.tree.sha+'?recursive=1')
 const files=tree.tree.filter(f=>f.type==='blob'&&f.mode!=='120000'&&f.size<=150000&&usable(f.path)&&f.path.length<=480&&!/[\r\n]/.test(f.path))
 files.sort((a,b)=>Number(/^(test|docs|example)/.test(a.path))-Number(/^(test|docs|example)/.test(b.path)))
 const rows=[]
 for(const f of files.slice(0,24)){
 status.textContent='Reading '+(rows.length+1)+' of '+Math.min(files.length,24)+' · '+f.path
 const data=await ghRead(name,'/git/blobs/'+f.sha)
 if(data.encoding!=='base64')throw Error('Unsupported file encoding.')
 rows.push([f.path,new TextDecoder().decode(Uint8Array.from(atob(data.content),c=>c.charCodeAt(0)))])
 }
 if(!rows.length)throw Error('No supported files found.')
 return {...parseFiles(rows,name,'GitHub · '+head.sha.slice(0,10)+' · '+rows.length+'/'+files.length+' eligible files'+(tree.truncated?' (partial tree)':'')),revision:head.sha}
}
async function directGit(){
 begin()
 const status=$('progress')
 try{
 const name=$('url').value.trim().replace(/^https:\/\/github.com\//i,'').replace(/\/$/,'').replace(/\.git$/,'')
 const p=await ghSnapshot(name,status)
 if(status.isConnected){review(p);status.textContent=p.source}
 }catch(e){status.textContent=e.message}
}
function ghPanel(){
 const linked=/^[a-f0-9]{40}$/.test(P.revision)&&/^[\w-]+\/[\w-][\w.-]*$/.test(P.name)
 if(!linked)return ''
 return '<section><div class=row><h2>GitHub · '+esc(P.name)+'</h2><small>'+P.revision.slice(0,10)+'</small></div><p>Check the default branch or load contributor activity at this revision. Public requests go directly to GitHub. History stays in this tab. Samples up to 10 non-merge commits from the last 20.</p><div class=flex>'+btn('Check for updates','ghCheck(this)','','repo')+btn('Load recent commits','ghHistory(this)','primary','network')+'</div><p role=status id=ghStatus></p>'+(team?.gh?'<small>GitHub sample · '+team.total+' non-merge commits · up to 100 files each. Unmatched paths are excluded.</small>':'')+'</section>'
}
async function ghCheck(button){
 const status=$('ghStatus'),name=P.name,rev=P.revision
 button.disabled=true
 status.textContent='Checking GitHub…'
 try{
 const [head]=await ghRead(name,'/commits?per_page=1')
 if(!status.isConnected)return
 if(head.sha===rev){status.textContent='Up to date · '+rev.slice(0,10);return}
 status.innerHTML='Default branch differs. Saving a new snapshot keeps your current notes on the original project. '+btn('Preview latest snapshot','ghRefresh()','tiny')
 }catch(e){status.textContent=e.message}finally{button.disabled=false}
}
function ghRefresh(){const name=P.name;importBox();$('url').value=name;directGit()}
async function recentTeam(name,rev,files,status){
 if(!/^[a-f0-9]{40}$/.test(rev))throw Error('Invalid revision.')
 const commits=(await ghRead(name,'/commits?sha='+rev+'&per_page=20')).filter(c=>c.parents.length<2).slice(0,10)
 const log=[]
 for(const c of commits){
 status.textContent='Reading commit '+(log.length+1)+' of '+commits.length
 const detail=await ghRead(name,'/commits/'+c.sha+'?per_page=100')
 const author=(c.author?.login||c.commit.author?.name||'Unknown').replace(/[\r\n]/g,' ')
 log.push('@@'+c.sha+' '+author+'\n'+detail.files.map(f=>f.filename).filter(p=>!/[\r\n]/.test(p)).join('\n'))
 }
 const result=readContributions(log.join('\n'),files,false,true)
 result.away.clear();result.gh=true
 return result
}
async function ghHistory(button){
 const status=$('ghStatus'),files=F
 button.disabled=true
 try{
 const data=await recentTeam(P.name,P.revision,files,status)
 if(!status.isConnected||files!==F)return
 team=data;changeLog=null;go(8)
 }catch(e){status.textContent=e.message}finally{button.disabled=false}
}
function ghRisks(){
 if(!team?.gh)return ''
 const risks=ranked.filter(f=>team.counts.get(f)?.size===1&&!f.note)
 return '<section><h2>Handover recommendations</h2><p>'+risks.length+(risks.length===1?' file has':' files have')+' one contributor in this sample and no note. Check ownership with your team.</p>'+risks.slice(0,5).map(f=>'<div class=row>'+fileLink(f)+btn('Write handover','go(3,'+f.i+')','tiny')+'</div>').join('')+'</section>'
}

function decayLinked(){
 return typeof P.revision==='string'&&/^[a-f0-9]{40}$/.test(P.revision)&&/^[\w-]+\/[\w-][\w.-]*$/.test(P.name)
}
var lastDecay
function decayRows(files,oldTree,newTree){
 const blobs=t=>new Map(t.tree.filter(x=>x.type==='blob'&&x.mode!=='120000').map(x=>[x.path,x.sha]))
 const a=blobs(oldTree),b=blobs(newTree)
 function state(path){
 if(!a.has(path))return 'Unverified'
 if(!b.has(path))return newTree.truncated?'Unverified':'Missing or moved'
 return a.get(path)===b.get(path)?'Unchanged':'File changed'
 }
 return files.filter(f=>f.note).map(f=>{
 const deps=f.deps.filter(p=>state(p)!=='Unchanged')
 let label=state(f.path)
 if(label==='Unchanged'&&deps.length)label=deps.some(p=>state(p)!=='Unverified')?'Dependency changed':'Unverified'
 return {file:f,label,deps}
 }).sort((x,y)=>Number(x.label==='Unchanged')-Number(y.label==='Unchanged')||y.file.incoming.length-x.file.incoming.length)
}
function decayPanel(){
 if(!decayLinked())return ''
 const n=F.filter(f=>f.note).length
 return monitorPanel()+'<section><div class=row><h2>Knowledge decay detection</h2><span class="pill sky">'+n+' saved handover'+(n===1?'':'s')+'</span></div><p>Compare files with saved notes and their indexed direct imports against the latest default branch. GitHub receives public repository requests only. Notes stay in KeepMind.</p>'+
 (n?btn('Check handovers','scanDecay(this)','primary','search'):'<p>Save a handover in Handover lab to enable this check.</p>')+
 '<div role=status id=decayResult>'+decayResult()+'</div></section>'
}
function decayResult(){
 const d=lastDecay
 if(!d||d.files!==F)return ''
 const rows=d.rows,stable=rows.filter(r=>r.label==='Unchanged').length,unknown=rows.filter(r=>r.label==='Unverified').length
 const url='https://github.com/'+P.name
 const link=(path,label)=>'<a style="color:#5744c9;text-decoration:underline" target="_blank" rel="noopener noreferrer" href="'+esc(url+path)+'">'+label+'</a>'
 const changed=d.head!==P.revision
 return '<div class=info style="margin-top:14px"><b>'+ (rows.length-stable-unknown)+' need review · '+stable+' unchanged · '+unknown+' unverified</b><p>'+P.revision.slice(0,10)+' → '+d.head.slice(0,10)+' · '+esc(d.time)+'</p>'+
 (changed?link('/compare/'+P.revision+'..'+d.head,'Compare revisions on GitHub'):'The saved revision matches the default branch.')+'</div>'+
 rows.map(({file:f,label,deps})=>'<div style="padding:14px 0;border-bottom:1px solid #e5e7ef"><div class=row><b class=break>'+esc(f.path)+'</b><span class="pill '+(label==='Unchanged'?'green':'orange')+'">'+label+'</span></div><p>'+esc(f.note.question)+'</p>'+
 (deps.length?'<p class=break>Direct imports to check · '+deps.map(esc).join(', ')+'</p>':'')+
 '<div class=flex>'+btn('Review handover','go(3,'+f.i+')','tiny')+(label==='Missing or moved'||label==='Unverified'?'':link('/blob/'+d.head+'/'+f.path.split('/').map(encodeURIComponent).join('/'),'View checked file'))+'</div></div>').join('')+
 '<p>Changes are review signals. Check the instructions against the code before editing. This scan uses the original snapshot as its baseline, even after a note edit. It does not update files or scores.</p>'
}
async function scanDecay(button){
 const target=$('decayResult'),files=F,name=P.name,base=P.revision
 if(!decayLinked())return
 lastDecay=null
 button.disabled=true
 target.textContent='Checking the default branch…'
 try{
 const [latest]=await ghRead(name,'/commits?per_page=1')
 const head=latest?.sha
 if(!/^[a-f0-9]{40}$/.test(head))throw Error('No valid revision found.')
 let rows
 if(head===base)rows=files.filter(f=>f.note).map(file=>({file,label:'Unchanged',deps:[]}))
 else{
 target.textContent='Comparing file versions and imports…'
 const original=await ghRead(name,'/commits/'+base)
 const tree=async c=>{
 const hash=c.commit.tree.sha
 if(!/^[a-f0-9]{40}$/.test(hash))throw Error('Invalid tree revision.')
 return ghRead(name,'/git/trees/'+hash+'?recursive=1')
 }
 rows=decayRows(files,await tree(original),await tree(latest))
 }
 if(files!==F||!target.isConnected)return
 lastDecay={files,head,rows,time:new Date().toLocaleString()}
 target.innerHTML=decayResult()
 }catch(e){target.textContent='Check incomplete. '+e.message}
 finally{button.disabled=false}
}

var monitorState
function monitorHint(f){
 const alert=monitorState?.history[0]?.alerts?.find(a=>a[0]===f.path)
 return alert?'<section><h2>'+esc(alert[1])+'</h2><p>Compare the revisions first. Add your findings in Knowledge recovery and select Draft handover. AI sees the saved index and your answers, without the latest source code.</p>'+btn('Draft review','createDraft()','primary','ask')+'</section>':''
}
function draftPrompt(f){
 const alert=monitorState?.history[0]?.alerts?.find(a=>a[0]===f.path)
 return alert?'Review the existing handover. The latest scan reported '+alert[1]+'. Use maintainer evidence for changes, mark unconfirmed changes unknown and propose a specific check.':'Draft a handover.'
}
async function toggleMonitor(action,button){
 const files=F,feedback=$('watchMessage')
 button.disabled=true;feedback.textContent='Contacting Worker…'
 try{
 const r=await api({kind:'watch',action})
 if(files!==F||!feedback.isConnected)return
 monitorState=r.watch
 $('watchPanel').outerHTML=monitorPanel()
 }catch(e){feedback.textContent=e.message;button.disabled=false}
}
function monitorPanel(){
 const w=monitorState,active=w?.enabled,list=w?.history||[],latest=list[0],alerts=latest?.alerts||[]
 const action=(title,key)=>btn(title,"toggleMonitor('"+key+"',this)",key==='enable'?'primary':'tiny')
 const date=x=>esc(new Date(x.time).toLocaleString())
 const scheduled=list.find(x=>x.source==='Scheduled')
 return '<section id=watchPanel><div class=row><h2>Background monitoring</h2><span class="pill '+(active?'sky':'orange')+'">'+(active?'Enabled':'Off')+'</span></div>'+
 '<p>Checks public GitHub revisions for saved notes. Requires a Cloudflare Cron Trigger. Results are stored in this workspace.</p><div class=flex>'+
 (active?action('Run server check','run')+action('Refresh results','refresh')+action('Pause monitoring','pause'):action('Enable monitoring','enable'))+'</div><p id=watchMessage role=status></p>'+
 (active?'<p>'+(scheduled?'Last scheduled attempt · '+date(scheduled):'Waiting for a scheduled run. A manual check does not confirm Cron setup.')+'</p>':'')+
 (latest?'<hr><h3>Notifications · '+latest.source+' · '+date(latest)+'</h3>'+
 (latest.error?'<p class=info>'+esc(latest.error)+' · Status unknown. Try Check handovers below for a browser check.</p>':
 '<p>'+alerts.length+' flagged out of '+latest.count+' saved handovers · '+esc(latest.head.slice(0,10))+'</p>'+
 (latest.head!==P.revision?'<a target="_blank" rel="noopener noreferrer" href="https://github.com/'+esc(P.name)+'/compare/'+P.revision+'..'+latest.head+'">Compare revisions on GitHub</a>':'')+
 alerts.map(([path,label])=>{const f=byPath.get(path);return '<div class=row style="margin:12px 0"><span class=break>'+esc(path)+' · '+esc(label)+'</span>'+(f?btn('Review note','go(3,'+f.i+')','tiny'):'')+'</div>'}).join(''))+
 '<hr><h3>Unchanged handovers · last 14 checks</h3><p>Compared with the original snapshot. Failed checks have no score.</p>'+
 list.map(x=>'<div style="margin:10px 0"><div class=row><small>'+date(x)+' · '+x.source+'</small><b>'+(x.error?'Failed':(x.count-(x.alerts?.length??x.flagged))+' / '+x.count)+'</b></div>'+(x.error?'':'<div class=track><div style="background:#008579;width:'+100*(1-(x.alerts?.length??x.flagged)/x.count)+'%"></div></div>')+'</div>').join(''):'')+'</section>'
}

async function githubWorkspace(action='list',args={}){
 if(!action)action='list'
 const modal=$('modal')
 if(!modal.open)modal.showModal()
 const close=btn('Close',"$(&quot;modal&quot;).close()",'tiny','x')
 modal.innerHTML='<div class=row><h2>GitHub repositories</h2>'+close+'</div><div id=connectedContent role=status>Connecting…</div><div id=problem role=alert></div><div id=progress></div><div id=review></div>'
 const box=$('connectedContent')
 modal.scrollTop=0
 function add(text,tag='p'){const e=document.createElement(tag);e.textContent=text;box.append(e);return e}
 function button(text,fn){const e=add(text,'button');e.style.margin='5px 6px 5px 0';e.onclick=fn;return e}
 const back=()=>githubWorkspace()
 try{
 const r=await api({kind:'connect',action,...args})
 if(!box.isConnected)return
 box.textContent=''
 if(r.url){location.assign(r.url);return}
 if(r.connected===false){
 add('Install the GitHub App on selected repositories first. Connect for this KeepMind session only, up to eight hours. Signing out clears access and queued updates. Saved indexes remain.')
 button('Connect GitHub',()=>githubWorkspace('start')).className='primary'
 return
 }
 if(r.ok)return back()
 if(r.project){
 const p=r.project
 button('Back to GitHub',back)
 add(p.source,'h3')
 add('Save index creates a separate snapshot. Existing notes stay on the original. Only use authorized repositories. AI actions can share metadata and note excerpts with Workers AI.')
 review(p)
 if(action==='preview'){
 add('Optional sync checks the default branch while connected. One repository per Cron run across the Worker. Updates are staged in D1 for review.')
 button('Enable sync for '+p.name,()=>githubWorkspace('sync',{name:p.name,rev:p.appRevision}))
 }
 return
 }
 if(r.repos){
 button('Back to accounts',back)
 add('Choose a repository. The Worker temporarily reads up to 20 supported files (150 KB each). Only metadata is indexed.')
 const input=add('','input');input.placeholder='Filter this page'
 const items=r.repos.map(x=>{const el=button(x.name+(x.private?' · Private':' · Public'),()=>githubWorkspace('preview',{name:x.name}));el.style.width='100%';return el})
 input.oninput=()=>items.forEach(el=>el.hidden=!el.textContent.toLowerCase().includes(input.value.toLowerCase()))
 if(!items.length)add('No available repositories. Check your installation access.')
 if(args.page>1)button('Previous',()=>githubWorkspace('repos',{...args,page:args.page-1}))
 if(r.more)button('Next',()=>githubWorkspace('repos',{...args,page:args.page+1}))
 return
 }
 add('@'+r.login,'h3')
 add('Access ends by '+new Date(r.expires).toLocaleString()+' or on KeepMind sign-out.')
 button('Refresh',back)
 button('Disconnect',()=>githubWorkspace('disconnect'))
 add('Disconnect clears this session and its staged updates. To revoke authorization, use GitHub Settings → Applications.')
 add('Installed accounts','h3')
 if(!r.accounts.length)add('Install your GitHub App on selected repositories, then refresh.')
 for(const account of r.accounts)button(account.name+' · Browse',()=>githubWorkspace('repos',{installation:account.id,page:1})).className='primary'
 if(r.jobs.length)add('Repository sync','h3')
 for(const job of r.jobs){
 add(job.repo,'b');add(job.status)
 if(job.ready)button('Review staged snapshot',()=>githubWorkspace('staged',{name:job.repo}))
 button('Stop sync',()=>githubWorkspace('stop',{name:job.repo}))
 }
 }catch(e){if(box.isConnected){box.textContent=e.message;if(action!=='list')button('Back',back)}}
}

function deepReview(){
 const f=F[selected],project=id,modal=$('modal')
 modal.style.width='min(1000px,96%)'
 modal.innerHTML=`<div class=row><h2>Deep Code Intelligence</h2><button id=leaveDeep>Close</button></div>
 <p class=break>${esc(f.path)} · ${f.lines} indexed lines</p>
 <p>Load a file for review. GitHub preview reads the saved revision through the Worker. Local files are previewed in this browser. KeepMind does not save the source in D1.</p>
 <div class=flex>${P.appRevision||P.revision?'<button id=readDeep class=primary>Preview GitHub file</button>':''}<label>Choose local file<input type=file id=localDeep accept=".py,.js,.ts,.jsx,.tsx,.mjs,.cjs,.mts,.cts"></label></div>
 <div id=deepForm hidden>
 <label>Review type<select id=deepMode><option value=explain>Explain code</option><option value=quality>Code quality</option><option value=fix>AI code correction</option><option value=readme>README draft</option><option value=handover>Handover draft</option></select></label>
 <label>Jump to function<select id=jumpDeep></select></label>
 <div class=flex><label>First line<input id=deepStart type=number min=1></label><label>Last line<input id=deepEnd type=number min=1></label></div>
 <p id=deepCount></p><button type=button class=tiny id=kmReturn hidden>Back to review</button><pre id=deepPreview style="max-height:280px;overflow:auto;white-space:pre;font-size:12px"></pre>
 <label>Optional question<input id=deepQ maxlength=400 placeholder="What triggers the alarm?"></label>
 <p>Common secret patterns are masked. Review every line and the file path. Detection can miss sensitive information.</p>
 <label><input type=checkbox id=deepOK style="display:inline;width:auto"> I have permission to send this file path, selected lines and question to Cloudflare Workers AI.</label>
 <div class=flex><button class=primary id=deepSend disabled>Analyze selected lines</button></div></div>
 <p role=status id=deepStatus></p><div id=deepOut></div>`
 modal.showModal();modal.scrollTop=0
 const box=$('deepForm'),status=$('deepStatus'),preview=$('deepPreview'),start=$('deepStart'),end=$('deepEnd'),jump=$('jumpDeep'),send=$('deepSend'),ok=$('deepOK'),mode=$('deepMode'),q=$('deepQ'),out=$('deepOut')
 let original=null,lines=[],origin='',version=0,request=0,valid=false
 const active=()=>box.isConnected&&modal.open&&id===project
 $('leaveDeep').onclick=()=>modal.close()
 modal.addEventListener('close',()=>{modal.style.width='';if(box.isConnected)modal.replaceChildren();lines=[];original=null},{once:true})
 function refresh(){
 version++;out.replaceChildren();status.textContent='';ok.checked=false;ok.disabled=false;send.disabled=true
 const a=+start.value,b=+end.value,part=lines.slice(a-1,b),size=part.join('\n').length
 valid=Number.isInteger(a)&&Number.isInteger(b)&&a>=1&&b>=a&&b<=lines.length&&part.length<=300&&size<=12000
 $('deepCount').textContent=origin+' · '+lines.length+' lines · '+size+' selected characters · '+part.filter(x=>x==='[REDACTED]').length+' masked lines'
 send.textContent=mode.value==='fix'?'Suggest & review corrections':'Analyze selected lines'
 if(mode.value==='fix')status.textContent='Two-stage review uses up to two AI requests. '+(original===null?'Masked GitHub file. You can download an edit plan or supply a matching local file for a full corrected copy.':'Preview only. Approve edits individually to download a separate copy.')
 $('kmReturn').hidden=true;preview.innerHTML=valid?colorCode(part,a):'Choose 1–300 lines within the file, up to 12,000 characters.'
 preview.scrollTop=0
 }
 function range(a,b){
 start.value=a;b=Math.min(lines.length,b,a+299)
 while(b>a&&lines.slice(a-1,b).join('\n').length>12000)b--
 end.value=b;refresh()
 }
 async function loadSource(file){
 const seq=++request;version++;box.hidden=true;out.replaceChildren();status.textContent='Loading preview…'
 try{
 let source,raw=null
 if(file){
 if(file.size>150000||file.name!==f.path.split('/').pop())throw Error('Select the matching filename, up to 150 KB.')
 raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer());source=safeLines(raw.replace(/^\uFEFF/,''))
 }else {const r=await api({kind:'sourcePreview',path:f.path},project);source=r.lines;raw=r.original??null}
 if(!active()||seq!==request)return
 original=raw;lines=source;if(lines.at(-1)==='')lines.pop()
 if(!lines.length)throw Error('Empty file.')
 origin=file?'Local copy · revision not verified':'GitHub · '+(P.appRevision||P.revision).slice(0,10)
 start.max=end.max=lines.length
 jump.replaceChildren(new Option('Whole file or first section','0'))
 const defs=[]
 lines.forEach((l,i)=>{const m=l.match(/^\s*(?:export\s+)?(?:async\s+)?(?:def|function|class|const|let|var)\s+([\w$]+)/)
 if(m&&defs.length<500){defs.push(i);jump.add(new Option(m[1]+' · L'+(i+1),String(defs.length)))}})
 jump.onchange=()=>{const k=+jump.value;range(k?defs[k-1]+1:1,k?defs[k]??lines.length:lines.length)}
 box.hidden=false;range(1,lines.length)
 }catch(e){if(active()&&seq===request)status.textContent=e.message}
 }
 if($('readDeep'))$('readDeep').onclick=()=>loadSource()
 $('localDeep').onchange=e=>{if(e.target.files[0])loadSource(e.target.files[0])}
 start.oninput=end.oninput=mode.onchange=q.oninput=refresh
 ok.onchange=()=>send.disabled=!valid||!ok.checked
 send.onclick=async()=>{
 if(!valid||!ok.checked||!active())return
 const v=++version,a=+start.value,b=+end.value,task=mode.value,question=q.value.trim()
 ok.checked=false;ok.disabled=true;send.disabled=true;out.replaceChildren()
 const excerpt=lines.slice(a-1,b)
 const local=task==='fix'?denominatorEvidence(excerpt,a):[]
 if(local.length){
 const report=document.createElement('div');report.className='info'
 report.textContent='Local check · '+local.join(' ')
 out.append(report)
 }
 status.textContent='Waiting for AI review… Up to 45 seconds.'
 status.scrollIntoView({block:'center'})
 const controller=new AbortController()
 const timer=setTimeout(()=>controller.abort(),45000)
 try{
 const {answer,edits,decisions}=await api({kind:'deep',path:f.path,lines:lines.slice(a-1,b),start:a,mode:task,q:question,consent:true},project,controller.signal)
 if(!active()||version!==v)return
 status.textContent='AI draft · '+f.path+' · L'+a+'–L'+b+' · Verify claims manually. No code ran.'
 if(task==='fix'){
 const checks=existingChecks(lines.slice(a-1,b),a)
 showCorrections(out,f.path,lines,original,checkedEdits({edits},lines.slice(a-1,b),a),decisions,checks)
 offerSave(out,f.path,task,origin+' · L'+a+'–L'+b+' · AI draft\n\n'+(edits.length?edits.map((e,i)=>'L'+e.start+' · '+(decisions[i]?.status||'pending')+' · '+e.reason+' '+(decisions[i]?.reason||'')).join('\n'):'No change proposed.'))
 status.scrollIntoView({block:'start'});return
 }
 installReview(out,answer,task,lines,a,b,status)
 offerSave(out,f.path,task,origin+' · L'+a+'–L'+b+' · AI draft\n\n'+answer)
 function action(label,fn){const el=document.createElement('button');el.textContent=label;el.onclick=fn;out.append(el)}
 action('Download report (HTML)',()=>exportReview(answer,f.path,origin,a,b,task))
 action('Download Markdown',()=>{const el=document.createElement('a');el.href=URL.createObjectURL(new Blob([answer],{type:'text/markdown'}));el.download=task==='readme'?'README.md':'KeepMind-'+task+'.md';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),5000)})
 if(task==='handover')action('Review in Handover lab',()=>{go(3,f.i);$('note').value=answer;if(question)$('question').value=question;$('check').value='';$('note').focus();toast('Review the draft and add a verification step before saving.')})
 status.scrollIntoView({block:'start'})
 }catch(e){
 if(active()&&version===v){
 status.textContent=(controller.signal.aborted?'AI review timed out after 45 seconds.':e.message)+' No changes applied. To retry, confirm permission again or select Explain code.'
 status.scrollIntoView({block:'center'})
 }
 }finally{clearTimeout(timer);if(active()&&version===v)ok.disabled=false}
 }
}

function colorCode(lines,offset){
 const token=/(#.*|\/\/.*)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')|\b(def|async|await|class|return|from|import|as|if|else|elif|while|for|in|and|or|not|try|except|finally|raise|with|function|const|let|var|export|new|throw|catch|break|continue|pass|True|False|None|null|true|false)\b|\b(\d+(?:\.\d+)?)\b|\b([\w$]+)(?=\s*\()/g
 return lines.map((s,i)=>{
 let body='',pos=0
 for(const m of s.matchAll(token)){
 body+=esc(s.slice(pos,m.index))+'<span class="tok'+m.slice(1).findIndex(v=>v!==undefined)+'">'+esc(m[0])+'</span>'
 pos=m.index+m[0].length
 }
 return '<span class="kmLine"><span class="kmNum">L'+(i+offset)+'</span>'+body+esc(s.slice(pos))+'</span>'
 }).join('')
}
function formattedDraft(text,range=null,quality=false){
 const rows=text.replace(/\r/g,'').split('\n'),refs=new Set(),counts=[0,0,0]
 let invalid=0,missing=0,html='',list='',sectionOpen=false
 function inline(s){
 let t='',at=0
 for(const m of s.matchAll(/`([^`]+)`|\*\*(.+?)\*\*|\[(L\d+(?:[-–]L?\d+)?(?:,\s*L\d+(?:[-–]L?\d+)?)*)\]/g)){
 t+=esc(s.slice(at,m.index));at=m.index+m[0].length
 if(m[1])t+='<code>'+esc(m[1])+'</code>'
 else if(m[2])t+='<strong>'+esc(m[2])+'</strong>'
 else if(!range)t+=esc(m[0])
 else{
 for(const piece of m[3].split(',')){
 const label='['+piece.trim()+']'
 const [x,y=x]=piece.trim().replaceAll('L','').split(/[-–]/).map(Number)
 if(x>=range[0]&&x<=y&&y<=range[1]){
 refs.add(x+'-'+y)
 t+='<button type=button class=kmRef data-start="'+x+'" data-end="'+y+'">'+esc(label)+'</button> '
 }else{invalid++;t+='<span class=kmBad>'+esc(label)+' outside selection</span> '}
 }
 }
 }
 return t+esc(s.slice(at))
 }
 function close(){if(list)html+='</'+list+'>';list=''}
 const cells=s=>s.trim().replace(/^\||\|$/g,'').split('|').map(v=>v.trim())
 for(let i=0;i<rows.length;i++){
 const s=rows[i].trim(),li=s.match(/^(?:([-*+])|\d+[.)])\s+(.+)/)
 if(li){
 const kind=li[1]?'ul':'ol'
 if(kind!==list){close();list=kind;html+='<'+kind+'>'}
 html+='<li>'+inline(li[2])+'</li>';continue
 }
 close()
 if(!s)continue
 if(s.startsWith('```')){
 const code=[]
 while(++i<rows.length&&!rows[i].trim().startsWith('```'))code.push(rows[i])
 html+='<pre>'+esc(code.join('\n'))+'</pre>';continue
 }
 if(s.includes('|')&&rows[i+1]?.includes('|')&&cells(rows[i+1]).every(v=>/^:?-{3,}:?$/.test(v))){
 const headers=cells(s)
 const priority=headers.findIndex(h=>/^priority$/i.test(h.replaceAll('*','')))
 html+='<div class=kmTable><table><thead><tr>'+headers.map(h=>'<th>'+inline(h)+'</th>').join('')+'</tr></thead><tbody>'
 i++
 while(i+1<rows.length&&rows[i+1].includes('|')){
 const data=cells(rows[++i]),level=['high','medium','low'].indexOf(data[priority]?.replaceAll('*','').toLowerCase())
 const fields=data.map(inline)
 if(quality&&level>=0){
 counts[level]++
 if(!fields.some(h=>h.includes('<button ')))missing++
 fields[priority]='<b class="kmPriority p'+level+'">'+fields[priority]+'</b>'
 }
 html+='<tr>'+fields.map(h=>'<td>'+h+'</td>').join('')+'</tr>'
 }
 html+='</tbody></table></div>';continue
 }
 const h=s.match(/^#{1,6}\s+(.+)$/)||s.match(/^\*\*(.+?)\*\*$/)
 if(h){
 if(sectionOpen)html+='</details>'
 sectionOpen=true
 html+='<details open><summary><h3 style="display:inline">'+inline(h[1])+'</h3></summary>'
 }else html+=/^---+$/.test(s)?'<hr>':'<p>'+inline(s)+'</p>'
 }
 close()
 if(sectionOpen)html+='</details>'
 let summary=''
 if(quality){
 const total=counts.reduce((a,b)=>a+b,0)
 summary=total?'<div class=kmTiles>'+counts.map((v,i)=>'<div class="p'+i+'"><b>'+v+'</b> '+['High','Medium','Low'][i]+'</div>').join('')+'</div><small>AI priorities from '+total+' classified rows · '+missing+' without a valid line reference. Verify before acting.</small>':'<p class=info>No structured priorities returned. Review the draft manually.</p>'
 }
 return {html:'<div class=kmDraft>'+summary+html+'</div>',refs,invalid,counts,missing}
}
function installReview(out,answer,task,lines,a,b,status){
 const draft=formattedDraft(answer,[a,b],task==='quality')
 const body=document.createElement('div')
 body.innerHTML=draft.html;out.append(body)
 if(!draft.refs.size)status.textContent+=' No in-range citations detected.'
 if(draft.invalid)status.textContent+=' '+draft.invalid+' out-of-range references flagged.'
 body.onclick=e=>{
 const ref=e.target.closest('.kmRef')
 if(!ref)return
 const x=+ref.dataset.start,y=+ref.dataset.end
 if(!draft.refs.has(x+'-'+y))return
 const viewer=$('deepPreview')
 for(let i=0;i<viewer.children.length;i++)viewer.children[i].classList.toggle('kmHit',i+a>=x&&i+a<=y)
 const first=viewer.children[x-a]
 viewer.scrollTop=first.offsetTop-viewer.children[0].offsetTop
 viewer.scrollLeft=0
 viewer.scrollIntoView({block:'center'})
 const back=$('kmReturn')
 back.hidden=false;back.textContent='L'+x+'–L'+y+' · Back to review'
 back.onclick=()=>{ref.scrollIntoView({block:'center'});ref.focus({preventScroll:true})}
 }
}
function exportReview(answer,path,origin,a,b,task){
 const rendered=formattedDraft(answer).html
 const content='<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>KeepMind review</title><style>body{font:16px/1.6 system-ui;max-width:900px;margin:5% auto;padding:20px;color:#192441;overflow-wrap:anywhere}h1,h3{color:#4935a6}pre{white-space:pre-wrap}td,th{padding:8px;border:1px solid #ddd;text-align:left;vertical-align:top}table{width:100%;border-collapse:collapse}code,pre,th{background:#f2f2fc}tr{break-inside:avoid}</style><h1>KeepMind · '+esc(task)+'</h1><b>'+esc(path)+'</b><p>'+esc(origin)+' · L'+a+'–L'+b+' · AI draft. No code executed.</p><hr>'+rendered+'</html>'
 const el=document.createElement('a');el.href=URL.createObjectURL(new Blob([content],{type:'text/html;charset=utf-8'}));el.download='KeepMind-'+task+'.html';el.click();setTimeout(()=>URL.revokeObjectURL(el.href),30000)
}

function applyReviewed(raw,preview,edits){
 if(!edits.length||typeof raw!=='string')throw Error('Approve at least one edit and choose the original file.')
 const bom=raw.startsWith('\uFEFF')?'\uFEFF':''
 const parts=raw.slice(bom.length).split(/(\r\n|\n|\r)/)
 const masked=safeLines(raw.slice(bom.length))
 if(masked.at(-1)==='')masked.pop()
 if(masked.length!==preview.length||masked.some((s,i)=>s!==preview[i]))throw Error('Local file does not match the preview. Load the correct version.')
 const approved=checkedEdits({edits},preview,1)
 for(const e of approved.reverse()){
 const i=2*(e.start-1),end=2*e.end-1
 const sep=parts[i+1]||parts[1]||'\n'
 parts.splice(i,end-i,e.after.join(sep))
 }
 return bom+parts.join('')
}
function showCorrections(out,path,lines,original,edits,decisions=[],checks=[]){
 function add(parent,tag,text,css){
 const node=document.createElement(tag);node.textContent=text
 if(css)node.className=css
 parent.append(node);return node
 }
 add(out,'h2','Suggestion verification')
 add(out,'p','Static checks and an AI second opinion. Tests below are suggested only. Review the evidence before exporting.')
 for(const c of checks){
 const item=add(out,'details','')
 item.open=c.kind==='offset'
 add(item,'summary','L'+c.line+' · '+(c.kind==='offset'?'Existing denominator offset':'Possible existing safeguard'))
 add(item,'pre',lines[c.line-1])
 add(item,'p',c.detail)
 if(c.test)add(item,'p','Suggested test · '+c.test)
 }
 if(!edits.length){add(out,'p','No correction required based on the available evidence. This is not a guarantee of correctness.','info');return}
 const eligible=[]
 edits.forEach((e,i)=>{
 const decision=decisions[i],reason=localHold(e,checks)
 if(!reason&&decision?.status==='review'){eligible.push({...e,assessment:decision});return}
 const card=add(out,'section','','fixCard')
 add(card,'b','L'+e.start+'–L'+e.end+' · '+(reason||decision?.status==='held'?'Withheld from export':'Verification incomplete'),'pill orange')
 add(card,'p',reason||decision?.reason||'Missing assessment. Retry this function.')
 if(decision?.test)add(card,'p','Suggested test · '+decision.test)
 const d=add(card,'details','')
 add(d,'summary','Compare withheld proposal')
 add(d,'pre','Original\n'+e.before.join('\n')+'\n\nProposed\n'+e.after.join('\n'))
 })
 add(out,'p',eligible.length+' ready for manual review · '+(edits.length-eligible.length)+' withheld')
 edits=eligible
 if(!edits.length)return
 add(out,'h2','Review proposed changes')
 add(out,'p','Red shows original lines. Green shows their replacements. Review each change and test the downloaded copy. No changes are pushed to GitHub.')
 const choices=edits.map(e=>{
 const card=add(out,'section','','fixCard')
 add(card,'h3','L'+e.start+'–L'+e.end)
 add(card,'p',e.reason)
 add(card,'b','AI second opinion · L'+e.assessment.line)
 add(card,'p',e.assessment.reason)
 add(card,'p','Suggested test · '+e.assessment.test,'info')
 const grid=add(card,'div','','fixGrid')
 for(const [name,source,sign,css] of [['Original',e.before,'−','fixOld'],['Proposed',e.after,'+','fixNew']]){
 const pane=add(grid,'div','',css)
 add(pane,'b',name)
 add(pane,'pre',source.map(s=>sign+' '+s).join('\n'))
 }
 const label=add(card,'label','')
 const input=add(label,'input','');input.type='checkbox';input.onchange=update
 add(label,'span','Approve this replacement for export')
 return input
 })
 const name=path.split('/').pop().replace(/[^A-Za-z0-9_.-]/g,'_')
 if(original===null){
 add(out,'p','KeepMind masked some lines. To preserve them, select the matching original file locally. Only unmasked lines can be compared. Verify the version yourself. The full file stays in this browser.')
 const input=add(out,'input','');input.type='file'
 let serial=0
 input.onchange=async()=>{
 const n=++serial;original=null;update()
 try{
 const file=input.files[0]
 if(!file||file.name!==path.split('/').pop()||file.size>150000)throw Error('Choose the matching filename, up to 150 KB.')
 const raw=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(await file.arrayBuffer())
 if(n!==serial)return
 applyReviewed(raw,lines,[edits[0]])
 original=raw;update()
 }catch(e){if(n===serial)msg.textContent=e.message}
 }
 }
 const msg=add(out,'p','');msg.setAttribute('role','status')
 const save=add(out,'button','Download corrected copy','primary')
 const plan=add(out,'button','Download approved edits (JSON)')
 function approved(){return edits.filter((_,i)=>choices[i].checked)}
 function update(){
 const count=approved().length
 save.disabled=!count||original===null;plan.disabled=!count
 msg.textContent=count+' of '+edits.length+' approved · '+(original===null?'Original file required for full export':'Full copy available after approval')
 }
 function download(file,text){
 const a=document.createElement('a');a.download=file
 a.href=URL.createObjectURL(new Blob([text],{type:'application/octet-stream'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 }
 save.onclick=()=>{try{download('reviewed-'+name,applyReviewed(original,lines,approved()))}catch(e){msg.textContent=e.message}}
 plan.onclick=()=>{if(approved().length)download(name+'.edits.json',JSON.stringify({path,edits:approved()},null,2))}
 update()
}
// Contributor names and raw history stay in the browser.
function twinRank(t,author,q){
 const terms=[...new Set(q.toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])].filter(w=>w.length>2)
 return [...t.counts].filter(([,m])=>m.has(author)).map(([f,m])=>{
 const index=[f.path,...f.symbols,...f.deps,f.note?.question,f.note?.note,f.note?.checkpoint].join(' ').toLowerCase()
 return {f,touches:m.get(author),hits:terms.filter(w=>index.includes(w)).length}
 }).sort((a,b)=>b.hits-a.hits||b.touches-a.touches||a.f.path.localeCompare(b.f.path))
}
function twinPanel(){
 return `<section><div class=row><h2>Developer Digital Twin</h2><span class="pill sky">4.0 · Handover</span></div>
 <p>Explore a contributor’s work through matched commits and project notes. File edits alone cannot establish expertise or intent.</p>
 <label>Contributor<select id=twinWho onchange="twinShow(false)">${team.authors.map((a,k)=>'<option value="'+k+'">'+esc(a)+'</option>').join('')}</select></label>
 <form onsubmit="event.preventDefault();twinShow(false)"><label>Find evidence<input id=twinQ maxlength=600 placeholder="Which files handle checkout?" oninput="twinShow(false)"></label>
 <div class=flex><button type=submit>Search locally</button>${team.demo||!username?'':'<button type=button class=primary onclick="twinShow(true)">Ask Workers AI</button>'}</div></form>
 <small>${team.demo?'Practice data · local search only.':!username?'Sign in to generate a handover.':'AI receives your question and up to four matching paths with indexed metadata and saved note excerpts. History and contributor selection stay local. Leave out secrets.'}</small>
 <div id=twinResults aria-live=polite></div></section>`
}
async function twinShow(ai){
 const q=$('twinQ').value.trim(),author=team.authors[+$('twinWho').value]
 const rows=twinRank(team,author,q),matches=rows.filter(r=>!q||r.hits)
 const out=$('twinResults')
 out.innerHTML='<p>'+rows.length+' files touched · '+rows.filter(r=>r.f.note).length+' with handover notes</p><div id=twinDraft></div>'+(!matches.length?'<p>No matching evidence. Try a file name or symbol.</p>':matches.slice(0,12).map(({f,touches},i)=>
 '<details '+(i===0?'open':'')+'><summary class=break>'+esc(f.path)+' · '+touches+' commits</summary><p>'+f.incoming.length+' direct dependents · Symbols: '+esc(f.symbols.slice(0,8).join(', ')||'None indexed')+'</p><p>'+esc(f.note?.note||'No handover recorded.')+'</p><p>Verify · '+esc(f.note?.checkpoint||'No verification step recorded.')+'</p>'+(team.demo?'':btn('Inspect file','go(1,'+f.i+')','plain','arrow'))+'</details>').join(''))
 if(!ai||team.demo||!username||!matches.length)return
 const draft=$('twinDraft')
 if(!q){draft.textContent='Enter a question first.';return}
 draft.textContent='Preparing handover…'
 try{
 const r=await api({kind:'ask',mode:'twin',q,paths:matches.slice(0,4).map(r=>r.f.path)})
 draft.innerHTML='<div class=info><b>'+(r.answer?'AI handover · unverified':'Local evidence only')+'</b><p class=break style="white-space:pre-wrap">'+esc(r.answer||r.reason)+'</p>Sources · '+(r.evidence||[]).map(e=>esc(e.path)).join(' · ')+'</div>'
 }catch(e){draft.textContent=e.message}
}
