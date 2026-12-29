var exploreGuest=false
function themeSwitch(){
 const dark=document.body.classList.toggle('night')
 try{localStorage.setItem('km_appearance',dark?'night':'day')}catch{}
 for(const n of document.querySelectorAll('.themeChoice'))n.textContent=dark?'Light mode':'Dark mode'
}
function themeControl(){return '<button class="themeChoice" onclick="themeSwitch()">'+(document.body.classList.contains('night')?'Light mode':'Dark mode')+'</button>'}
var publicPreview=false
function homeView(){
 return `<div class="kmSite">
 <div class="kmIntro">
 <div><div class="kmEyebrow"><i></i> SOFTWARE TEAM HANDOVERS</div>
 <h1>Keep the answers <br>when people <br><span>move on.</span></h1>
 <p>When the person who wrote the code is away, where do you start? KeepMind connects everyday questions to the right files and the notes your teammates left behind.</p>
 <div class=flex>${btn('Try the live example','showProof()','primary','play')}${btn(username?'Open workspace':'Explore sample project','go(0)','','arrow')}</div>
 <small>Free sample · No account or coding experience needed</small></div>
 <article class=kmProof><div class=row><b>Find the right file</b><span>FastAPI sample</span></div>
 <div class=kmQuestion><small>NEW TEAMMATE</small><p>“How do I reject a missing order with a 404?”</p><small>404 means the requested order wasn’t found.</small></div>
 <div id=kmProofBody aria-live=polite>${proofStart()}</div></article></div>
 <div class="kmSection row"><h2>How a handover works</h2>${btn('Quick guide','plainGuide()','plain','book')}</div>
 <div class=kmCards>${[['network','Find the files','See which other parts of the app use a file before changing it.','Explore the map',2],['lab','Leave a useful note','Explain what to do and how to check the result. Test whether the next person can find your note.','Try a handover',3],['grid','Spot missing knowledge','See which files only one person changed and where someone else may need guidance.','Explore Digital Twin',9]].map(([k,title,copy,link,v])=>`<button onclick="go(${v})">${badge(k,'sky')}<h3>${title}</h3><p>${copy}</p><strong>${link} →</strong></button>`).join('')}</div>
 <details class=kmAbout><summary>What happens to my code?</summary><p>The example uses a sample project. You can explore it without uploading anything. When importing your own work, review the file list first. AI tools may send your question, file details, notes or selected code to Cloudflare Workers AI. Only use material you have permission to share.</p></details>
 <footer class=row><small>Built by <b>Nandha Kumar P</b> · Artificial Intelligence &amp; Data Science</small>${btn('How it works','pitch()','plain','play')}</footer></div>`
}
function proofStart(){
 return '<div class=kmNote><b>Teammate’s note</b><p>If an order is missing, show a clear “order not found” message. The code uses HTTPException to do this.</p><small>Run the comparison to see the exact note.</small></div>'+btn('Compare search results','showProof()','primary','arrow')
}
async function showProof(){
 const el=$('kmProofBody')
 if(!el)return
 el.innerHTML='<div id=proofResult>Searching the sample…</div>'
 const target=$('proofResult')
 await runExample(target)
 if(!el.isConnected)return
 if(target.querySelector('.info'))target.insertAdjacentHTML('beforeend','<p>We asked the same question twice. The file we wanted was <b>exceptions.py</b>. “#1” means the file appeared first. This is one sample question.</p>')
 el.insertAdjacentHTML('beforeend',btn('Reset example','resetProof()','plain'))
 el.scrollIntoView({block:'nearest'})
}
function resetProof(){$('kmProofBody').innerHTML=proofStart()}
function plainGuide(){
 const box=sheet('KeepMind in plain English')
 box.innerHTML='<p>Imagine a teammate is on leave and a customer reports a problem. Start with their question, find the relevant file, then read the instructions left for you.</p>'+[
 ['Repository','The project folder containing the code.'],
 ['Dependency','A file or tool another part of the app needs. The map shows which files use each other.'],
 ['Handover','A short note telling the next person what to do and how to check it worked.'],
 ['Git history','A record of saved changes. Each saved change is called a commit.'],
 ['Digital Twin','A view of files someone worked on, based on recorded changes. It cannot know what a person was thinking.'],
 ['AI assistant','Drafts answers from available project information. Check the files before relying on an answer.']
 ].map(([name,desc])=>'<h3>'+name+'</h3><p>'+desc+'</p>').join('')
}
function dashboardIntro(){
 const gaps=ranked.filter(f=>!f.note&&f.incoming.length),f=gaps[0]||ranked.find(x=>!x.note)
 return `<section class=focusCard><div><div class=kicker>${username?'Welcome, @'+esc(username):'Guest workspace'} &nbsp; / &nbsp; ${F.filter(x=>x.note).length} of ${F.length} files documented</div><h1>${esc(P.name)}</h1><p>${esc(P.source)}</p></div>
 <div class=focusAction><small>Suggested next step</small><h3>${f?'Document '+esc(f.path):'Review the saved checks'}</h3><p>${f?(f.incoming.length?f.incoming.length+ ' other files use this file.':'Add the first note for this file.'):'Check whether your team can find the right files.'}</p>
 ${f?btn('Write a note','go(3,'+f.i+')','','arrow'):btn('Open report','go(6)','','file')}</div></section>`
}
function trendData(notes,files){
 const paths=new Set(files.map(f=>f.path)),seen=new Set(),data=[]
 for(const n of [...notes].reverse()){
 if(!paths.has(n.path))continue
 seen.add(n.path)
 const day=n.created.slice(0,10)
 if(data.at(-1)?.day!==day)data.push({day,count:0,saves:0})
 data.at(-1).count=seen.size;data.at(-1).saves++
 }
 return data.slice(-14)
}
function trendPanel(){
 const data=trendData(N,F)
 return '<section><div class=row><h2>Handover coverage over time</h2><small>Latest 14 active days · UTC</small></div><p>Distinct files with saved notes in this snapshot, cumulative by day.</p>'+
 (data.length?'<div class=trend>'+data.map((d,i)=>'<button title="'+d.day+'" onclick="trendPick('+i+')" aria-label="'+d.day+', '+d.count+' documented files"><b>'+d.count+'</b><span style="height:'+Math.max(4,100*d.count/F.length)+'px"></span><small>'+d.day.slice(5)+'</small></button>').join('')+'</div><div class=info id=trendDetail>'+trendText(data.at(-1))+'</div>':'<div class=info>Save a handover to start your history. '+btn('Open lab','go(3)','plain','arrow')+'</div>')+'</section>'
}
function trendText(d){return d.day+' · '+d.count+' of '+F.length+' files documented · '+d.saves+' saves that day'}
function trendPick(i){$('trendDetail').textContent=trendText(trendData(N,F)[i])}
function sheet(title){
 const modal=$('modal')
 modal.innerHTML='<div class=row><h2>'+esc(title)+'</h2><button onclick="this.closest(&quot;dialog&quot;).close()">Close</button></div><div id=sheetBody>Loading…</div>'
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
 return $('sheetBody')
}
async function center(which){
 const box=sheet(which==='profile'?'Developer profile':'Notifications')
 try{
 const {totals:t,notices}=await api({kind:'center'})
 if(!box.isConnected)return
 if(which==='profile'){
 box.innerHTML='<div class=info><h2>@'+esc(username)+'</h2><p>Current repository · '+esc(P.name)+'</p></div><div class=kmTiles><div class=p2><b>'+t.projects+'</b>Snapshots</div><div class=p1><b>'+t.notes+'</b>Note saves</div><div class=p2><b>'+t.reviews+'</b>Reviews</div></div><div class=flex>'+themeControl()+btn('Review history','reviewHistory()')+btn('Sign out','signOut()')+'</div>'
 return
 }
 box.innerHTML='<p>Latest checks for up to 40 monitored snapshots. Open GitHub to manage sync.</p>'
 let sync
 try{sync=await api({kind:'connect',action:'list'})}catch{}
 if(!box.isConnected)return
 for(const job of sync?.jobs||[])box.innerHTML+='<hr><b>'+esc(job.repo)+'</b><p>'+esc(job.status)+'</p>'+btn(job.ready?'Review update':'Manage sync','githubWorkspace()','plain','repo')
 if(!sync?.connected)box.innerHTML+='<p>GitHub sync status unavailable. Open GitHub to check the connection.</p>'
 if(!notices.length)box.innerHTML+='<div class=info>No monitored public snapshots. Enable monitoring on a public GitHub import to see scheduled results.</div>'
 const flagged=notices.reduce((n,w)=>n+(w.latest?.alerts?.length||0),0)
 if(notices.length)box.innerHTML+='<div class=info>'+flagged+' handovers flagged in latest checks · '+notices.filter(w=>w.latest?.error).length+' failed checks. Review changes before editing notes.</div>'
 for(const w of [...notices].sort((a,b)=>(b.latest?.alerts?.length||0)-(a.latest?.alerts?.length||0))){
 const x=w.latest
 const line=x?new Date(x.time).toLocaleString()+' · '+(x.error||x.alerts.length+' flagged out of '+x.count):'Waiting for the first check'
 const row=document.createElement('div')
 row.innerHTML='<hr><b>'+esc(w.name)+'</b><p>'+esc(line)+'</p><button>Open snapshot</button>'+flaggedRows(x)
 row.querySelectorAll('.reviewFlag').forEach((button,i)=>button.onclick=async()=>{try{$('modal').close();await load(w.project);const f=byPath.get(x.alerts[i][0]);if(f)go(3,f.i);else toast('File unavailable in this snapshot.')}catch(e){fail(e)}})
 row.querySelector('button').onclick=()=>{$('modal').close();load(w.project).then(()=>scrollTo(0,0)).catch(fail)}
 box.append(row)
 }
 box.innerHTML||='No alerts'
 }catch(e){box.textContent=e.message}
}
function offerSave(out,path,mode,body){
 const button=document.createElement('button')
 button.textContent='Save review'
 button.onclick=()=>{
 if(button.disabled)return
 button.disabled=true
 const form=document.createElement('div')
 form.innerHTML='<label>Review text saved to your account<textarea maxlength="14000" rows=8></textarea></label><p>Remove confidential details and source excerpts before saving. No source file is attached.</p><button class=primary>Confirm save</button> <button>Cancel</button><p role=status></p>'
 const input=form.querySelector('textarea'),[submit,cancel]=form.querySelectorAll('button')
 input.value=body
 cancel.onclick=()=>{form.remove();button.disabled=false}
 submit.onclick=async()=>{
 submit.disabled=true;cancel.disabled=true
 try{await api({kind:'reviewSave',path,mode,body:input.value,confirm:true});form.remove();button.textContent='Saved to review history'}
 catch(e){form.lastElementChild.textContent=e.message;submit.disabled=false;cancel.disabled=false}
 }
 out.append(form);input.focus()
 }
 out.append(button)
}
async function reviewHistory(){
 const box=sheet('Review history')
 try{
 const {items}=await api({kind:'reviewList'})
 if(!box.isConnected)return
 box.innerHTML='<p>'+esc(P.name)+' · Latest 30 saved reviews</p>'
 if(!items.length)box.innerHTML+='<div class=info>Open AI assistant → Review source. Choose Save review after reading a result.</div>'
 for(const item of items){
 const d=document.createElement('details')
 d.innerHTML='<summary>'+esc(item.path)+' · '+esc(item.mode)+' · '+new Date(item.stamp).toLocaleString()+'</summary>'+formattedDraft(item.body).html+'<button>Delete review</button>'
 d.querySelector('button').onclick=async()=>{if(confirm('Delete this saved review?'))try{await api({kind:'reviewDelete',key:item.id});reviewHistory()}catch(e){toast(e.message)}}
 box.append(d)
 }
 }catch(e){box.textContent=e.message}
}

function impactRows(mode=0){
 const rows=ranked.filter(f=>f.incoming.length&&(mode===1||!f.note))
 const max=rows[0]?.incoming.length||1
 return '<small>'+rows.length+' imported files · Showing up to five by direct importers</small>'+rows.slice(0,5).map(f=>
 '<button class=impactRow onclick="go(2,'+f.i+')"><span>'+esc(f.path)+'</span><span class=impactTrack><i style="width:'+100*f.incoming.length/max+'%"></i></span><b>'+f.incoming.length+'</b></button>').join('')+
 (!rows.length?'<p>'+(mode?'No internal imports found in this snapshot.':'No imported files are missing notes.')+'</p>':'')
}
function impactPanel(){
 return '<section><div class=row><h2>Which files do teammates rely on?</h2><select aria-label="Filter imported files" style="width:auto" onchange="document.getElementById(&quot;impactList&quot;).innerHTML=impactRows(Number(this.value))"><option value=0>Missing notes</option><option value=1>All imported files</option></select></div><p>Select a file to see which modules import it.</p><div id=impactList aria-live=polite>'+impactRows()+'</div></section>'
}
function pitch(step=0){
 const slides=[
 ['Find a shared dependency','When a maintainer leaves, a teammate may know the symptom but have no idea which file to open. In our FastAPI sample, 11 files import exceptions.py. That makes it a useful place to start.'],
 ['Ask a teammate’s question','“How do I reject a missing order with a 404?” KeepMind searches file names and names found in the code. Then it repeats the search with a handover note. The question itself stays out of the index.'],
 ['Compare the search results','The same question runs twice on a temporary FastAPI sample. A rank of #1 means the intended file came first. This tests retrieval on one example. It does not prove the code works.']]
 const box=sheet('How it works · FastAPI')
 box.innerHTML='<p>Step '+(step+1)+' of 3 · No changes saved</p><h2>'+slides[step][0]+'</h2><p>'+slides[step][1]+'</p>'+(step===2?'<div class=info id=previewTest aria-live=polite>Comparing results…</div>':'')+'<hr><div class=flex>'+(step?btn('Back','pitch('+(step-1)+')'):'')+btn(['Show question','Run comparison','Restart'][step],'pitch('+((step+1)%3)+')','primary','play')+'</div>'
 if(step===2)runExample()
}

function exposure(f){
 const n=f.incoming.length
 return f.note?'Documented':n>=5?'High':n?'Medium':'Low'
}
function riskMap(){
 return '<section><div class=row><h2>Knowledge risk heatmap</h2>'+btn('My onboarding plan','learnPlan()','primary','book')+'</div><p>Start with files that have no notes. High means at least 5 other files use it, medium means 1–4, and low means none.</p><div class=riskTiles>'+ranked.map(f=>'<button class="riskCell '+exposure(f)+'" title="'+esc(f.path)+'" onclick="impactReview('+f.i+')"><small>'+exposure(f)+' · '+f.incoming.length+'</small><b>'+esc(f.path)+'</b></button>').join('')+'</div><small>Select a file to trace potential change impact.</small></section>'
}
function downstream(f){
 const seen=new Set([f.path]),queue=[{f,depth:0,chain:[f.path]}]
 for(const item of queue)for(const path of item.f.incoming){
 if(!seen.has(path)&&byPath.has(path)){seen.add(path);queue.push({f:byPath.get(path),depth:item.depth+1,chain:[path,...item.chain]})}
 }
 return queue.slice(1)
}
function impactReview(i){
 const f=F[i],rows=downstream(f),direct=rows.filter(r=>r.depth===1).length
 sheet('Change impact').innerHTML=impactFacts(f)+'<div class=flex>'+btn('View map','go(2,'+i+')')+btn('Repository chat','prepareImpact('+i+')','plain','ask')+'</div>'+(rows.length?'<hr><h3>Regression test plan</h3><p>No tests have run. AI receives the changed path and up to 40 importer paths with sample symbols. Remaining files use local suggestions.</p>'+(username?btn('Ask AI to select tests','pickTests('+i+',this)','primary','ask'):'Sign in for AI suggestions.')+'<div id=testPlan>'+showPlan(f)+'</div>':'')
}
function prepareImpact(i){
 if(!username){$('modal').close();authBox();return}
 const rows=downstream(F[i]).slice(0,3)
 go(7,i)
 for(const r of rows)$('ctx'+r.f.i).checked=true
 $('prompt').value='Assess a change to the first evidence file. Suggest regression tests for the selected files. Leave importer classification to the verified graph. Flag missing evidence.'
 $('prompt').focus()
}
const learned=new Set()
function learnPlan(goal=0){
 const files=goal===1?ranked.filter(f=>!f.note):goal===2?[...F].sort((a,b)=>a.lines-b.lines):ranked
 const box=sheet('My onboarding plan')
 box.innerHTML='<p>'+esc(P.name)+' · Choose a goal for up to five files. '+(username?'Reviewed files are saved to your account for this snapshot.':'Guest progress resets on reload or repository switch.')+'</p><select aria-label="Learning goal" onchange="learnPlan(+this.value)">'+['Trace shared modules','Close documentation gaps','Start with short files'].map((s,i)=>'<option '+(goal===i?'selected':'')+' value="'+i+'">'+s+'</option>').join('')+'</select><p id=planCount></p>'+files.slice(0,5).map((f,j)=>'<hr><label><input type=checkbox '+(learned.has(f.path)?'checked':'')+' onchange="recordStudy(this,'+f.i+')"> '+(j+1)+'. '+esc(f.path)+'</label><p>'+f.lines+' lines · '+f.incoming.length+' direct importers. '+(goal===1?'Write a support question and test retrieval.':goal===2?'Explain the purpose of this file in one sentence.':'Trace one import and describe what could break.')+'</p>'+btn(goal===1?'Open lab':'Inspect file','go('+(goal===1?3:1)+','+f.i+')')).join('')
 planCount(goal)
}
function planCount(goal){
 const inputs=$('sheetBody').querySelectorAll('input')
 $('planCount').textContent=inputs.length?[...inputs].filter(x=>x.checked).length+' of '+inputs.length+' reviewed':'No remaining gaps.'
}
function contextPicker(){
 return '<details open><summary>Include related files</summary><p>Choose up to three. Leave empty for automatic keyword matches.</p><div style="max-height:150px;overflow:auto">'+ranked.filter(f=>f.i!==selected).map(f=>'<label class=break><input type=checkbox name=related id=ctx'+f.i+' value='+f.i+'> '+esc(f.path)+'</label>').join('')+'</div></details>'
}
function flaggedRows(x){
 return (x?.alerts||[]).map(([path,status])=>'<p class=break>'+esc(status)+' · '+esc(path)+'</p><button class=reviewFlag>Review handover</button>').join('')
}

async function recordStudy(input,i){
 const path=F[i].path,done=input.checked,project=id
 input.disabled=true
 try{
 if(username)await api({kind:'study',path,done},project)
 if(project!==id)return
 if(done)learned.add(path);else learned.delete(path)
 if(input.isConnected)planCount()
 else if($('planCount'))learnPlan(+$('sheetBody').querySelector('select').value)
 }catch(e){input.checked=!done;toast('Progress could not be saved. Try again.')}
 finally{input.disabled=false}
}
function impactFacts(f){
 const rows=downstream(f),direct=rows.filter(r=>r.depth===1)
 return '<div class=info><b>Verified against snapshot · '+esc(f.path)+'</b><p>'+direct.length+' direct · '+(rows.length-direct.length)+' indirect importers. Each file appears once at its shortest distance. Runtime effects are unverified.</p></div>'+
 [direct,rows.filter(r=>r.depth>1)].map((group,i)=>group.length?'<details '+(i?'open':'')+'><summary>'+(i?'Indirect':'Direct')+' importers ('+group.length+')</summary>'+group.map(r=>'<p class=break>'+esc(r.chain.join(' → '))+'</p>').join('')+'</details>':'').join('')
}
function showPlan(f,picks=[]){
 const rows=downstream(f)
 const tests=['Import the module and exercise one public entry point before and after the change. Compare results.','Trigger a known failure and compare the exception type and message with the baseline.','Run the same valid input before and after the change. Compare output types and values.','Exercise a consumer through an integration test and compare its observable behavior.']
 return rows.map((r,i)=>{
 const code=picks[i],ai=Number.isInteger(code)&&code>=0&&code<4
 return '<hr><b class=break>'+esc(r.f.path)+'</b><br><small>'+(ai?'AI selection':'Local suggestion')+' · Unverified · '+r.depth+' hop(s)</small><p>'+tests[ai?code:r.depth===1?0:3]+'</p>'+btn('Inspect file','go(1,'+r.f.i+')','plain','code')
 }).join('')
}
async function pickTests(i,button){
 const f=F[i],out=$('testPlan'),project=id
 button.disabled=true;button.textContent='Selecting tests…'
 try{
 const r=await api({kind:'pickTests',path:f.path},project,AbortSignal.timeout(45000))
 if(out.isConnected&&id===project)out.innerHTML='<p>'+esc(r.reason||'Review each suggestion before running tests.')+'</p>'+showPlan(f,r.picks)
 }catch(e){if(out.isConnected)out.innerHTML='<p>'+(e.name==='TimeoutError'?'Request timed out after 45 seconds.':'Could not complete the request.')+' Local suggestions shown.</p>'+showPlan(f)}
 finally{button.disabled=false;button.textContent='Ask AI to select tests'}
}
