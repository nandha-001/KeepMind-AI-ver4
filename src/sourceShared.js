function safeLines(raw){
 let inside=false
 return raw.replace(/\r\n?/g,'\n').split('\n').map(line=>{
 if(/-----BEGIN .*PRIVATE KEY-----/i.test(line))inside=true
 const hide=inside||/-----END .*PRIVATE KEY-----|(?:password|passwd|secret|token|api[_-]?key|authorization|private[_-]?key|access[_-]?key|cookie|database_url)["']?\s*[:=]|(?:bearer|basic)\s+[\w.+\/-]{8,}|gh[pousr]_[\w]{12,}|github_pat_|AKIA[A-Z0-9]{16}|sk-[\w-]{12,}|https?:\/\/[^\s/]+:[^\s/]+@|[a-z]+:\/\/\S+@|[a-z0-9_+\-.]+@[a-z0-9.-]+\.[a-z]{2,}|[a-zA-Z0-9_+\/-]{40,}/i.test(line)
 if(/-----END .*PRIVATE KEY-----/i.test(line))inside=false
 return hide?'[REDACTED]':line
 })
}
function numbered(lines,start){return lines.map((line,i)=>'L'+(start+i)+' | '+line).join('\n')}
function reviewTasks(){
 return {fix:'Suggest focused corrections.',explain:'Explain actual behavior, inputs, outputs, side effects, and unknowns. Focus on the requested function if named.',quality:'Review maintainability, clarity, error handling and testability. Give evidence, consequence and a specific improvement for each finding. Avoid unsupported claims.',readme:'Write a short Markdown README for this excerpt. Cover observed purpose, dependencies and usage only when supported. Label unknown setup details and suggest tests.',handover:'Draft handover instructions in under 150 words. Include purpose, what to inspect, and one concrete proposed verification with expected result. Mark unknowns.'}
}
function checkedEdits(raw,lines,start){
 const error=()=>{throw Error('No usable edits. Choose a smaller function and describe one change.')}
 let obj
 try{
 obj=raw
 if(typeof raw==='string'){
 const str=raw.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')
 obj=JSON.parse(str)
 }
 if(Array.isArray(obj)&&obj.length)obj={edits:obj}
 if(!Array.isArray(obj?.edits)||obj.edits.length>4)error()
 obj={edits:obj.edits.map(e=>{
 const asLines=x=>typeof x==='string'?x.replace(/\r\n/g,'\n').split('\n'):x
 const num=x=>typeof x==='string'&&/^L?\d+$/.test(x)?Number(x.replace(/^L/,'')):x
 return {...e,start:num(e.start),end:num(e.end),before:asLines(e.before),after:asLines(e.after)}
 })}
 }catch{error()}
 let last=start-1
 return [...obj.edits].sort((a,b)=>a?.start-b?.start).map(e=>{
 if(!e||!Number.isInteger(e.start)||!Number.isInteger(e.end)||e.start<=last||e.end<e.start||e.end>=start+lines.length||e.end-e.start>=30)error()
 const before=lines.slice(e.start-start,e.end-start+1)
 if(before.some(s=>s.includes('[REDACTED]'))||!Array.isArray(e.before)||JSON.stringify(before)!==JSON.stringify(e.before))error()
 if(!Array.isArray(e.after)||!e.after.length||e.after.length>50||e.after.some(s=>typeof s!=='string'||/[\r\n\x00-\x08\x0b-\x1f\u202a-\u202e\u2066-\u2069]/.test(s))||typeof e.reason!=='string'||!e.reason.trim()||e.reason.length>500)error()
 const replacement=e.after.join('\n')
 if(!replacement.trim()||replacement.length>5000||replacement===before.join('\n')||safeLines(replacement+'\n'+e.reason).includes('[REDACTED]'))error()
 last=e.end
 return {start:e.start,end:e.end,before,after:e.after,reason:e.reason}
 })
}

function existingChecks(lines,start){
 const checks=[]
 lines.forEach((s,i)=>{
 if(/^\s*(#|\/\/)/.test(s))return
 const m=s.match(/\/\s*\(\s*([A-Za-z_]\w*)\s*\+\s*((?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)\s*\)/)
 if(m&&Number(m[2])>0&&Number.isFinite(Number(m[2])))checks.push({kind:'offset',line:start+i,name:m[1],offset:m[2],detail:'At '+m[1]+' = 0, the denominator is '+m[2]+'. For ordinary non-negative distances it stays positive. Check whether negative values are possible.',test:'Check '+m[1]+' = 0 with numerator 1. Expect 1 / '+m[2]+'. Also compare a normal positive input. Confirm the intended result for a zero distance.'})
 else if(/^\s*(?:if\s*\(?\s*(?:not\s+\w+|\w+\s*(?:===?|!==?|<=|>=)\s*(?:0|None|null))|except\b|catch\s*\()/.test(s))checks.push({kind:'guard',line:start+i,detail:'An existing condition or exception handler may cover this case. Check its scope.'})
 })
 return checks
}
function localHold(e,checks){
 const after=e.after.join('\n')
 for(const c of checks){
 if(c.kind!=='offset')continue
 const relevant=c.line>=e.start&&c.line<=e.end||c.line===e.end+1
 if(relevant&&after.includes(c.name)&&(/(?:==+|<=|>=)\s*0\b|\bif\s+not\b|\bif\s+0\s*==/.test(after)||/divi\w*\s+by\s+zero|zero\s+denominator/i.test(e.reason))){
 return 'L'+c.line+' already offsets the denominator. A zero input does not make this denominator zero. Establish the allowed input range before changing this calculation.'
 }
 }
 const old=e.before.map(x=>x.trim()).filter(Boolean)
 if(old.length&&old.every((x,i)=>x===e.after[i]?.trim())&&e.after.length===old.length)return 'Only surrounding whitespace changed. Check indentation manually.'
 return ''
}

function denominatorEvidence(lines,start){
 return existingChecks(lines,start).filter(c=>c.kind==='offset').map(c=>{
 const i=c.line-start
 const prev=(lines[i-1]||'').trim()
 const name=c.name
 const assignment=prev.match(/^([a-zA-Z_]\w*)\s*=\s*(?:(\d+(?:\.\d+)?)\s*\*\s*)?np\.linalg\.norm\(\s*\w+\s*-\s*\w+\s*\)\s*(?:#.*)?$/)
 const matches=assignment&&assignment[1]===name&&(!assignment[2]||Number(assignment[2])>0)&&lines[i].trim().startsWith('return ')
 return matches?'L'+(c.line-1)+' calculates '+name+' from a non-negative NumPy norm. L'+c.line+' adds '+c.offset+'. For finite distances, including zero, the denominator stays positive. No extra zero guard is needed for this expression. Check separately what a zero distance should mean for the application.':'L'+c.line+' · '+c.detail
 })
}
