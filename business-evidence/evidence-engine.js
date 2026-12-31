/* Transparent evidence retrieval, no language model, no hidden answer generation. */
const STOP = new Set('a an the is are was were be been being to of in on at as and or but if how what where when who which do does did should would could can it its we our i my you your their them this that these those for from with about before after must have has had by then they may only any all not no'.split(' '));
const ALIASES = {
 imperfections:'defect',imperfection:'defect',flaw:'defect',flaws:'defect',faulty:'defect',products:'batch',product:'batch',held:'hold',paused:'hold',pause:'hold',
 belt:'conveyor',shaking:'vibration',shake:'vibration',shudder:'vibration',unusually:'abnormal',unusual:'abnormal',machine:'equipment',
 crew:'shift',next:'receiving',turnover:'handover',tasks:'item',task:'item',delivery:'shipment',paperwork:'documentation',compliance:'conformity',stocktake:'count',
 measuring:'measurement',instrument:'gauge',overdue:'past',downtime:'outage',down:'outage',release:'deployment',releases:'deployment',app:'application',apps:'application',
 joiner:'employee',permissions:'access',permission:'access',signs:'approve',signoff:'approve',sign:'approve',alteration:'migration',table:'schema',structure:'schema',sql:'database',transferred:'handover',transfer:'handover',
 bug:'case',route:'assign',routeing:'assign',leaving:'departure',resigns:'departure',resignation:'departure',staff:'employee',obligations:'commitment',spending:'purchase',spend:'purchase',allocated:'budget',funds:'budget',permits:'approve',
 bill:'invoice',bills:'invoice',value:'amount',grievance:'complaint',unhappy:'complaint',client:'customer',clients:'customer',units:'item',balance:'quantity',corrected:'adjustment'
};
function baseTokens(value){
 return (String(value).toLowerCase().match(/[a-z0-9]+/g)||[]).filter(t=>t.length>1&&!STOP.has(t)).map(t=>t.endsWith('ies')&&t.length>4?t.slice(0,-3)+'y':t.endsWith('s')&&!t.endsWith('ss')&&t.length>4?t.slice(0,-1):t)
}
function smartTokens(value){return baseTokens(value).map(t=>ALIASES[t]||ALIASES[t+'s']||t)}
function freq(tokens){const f=new Map();for(const t of tokens)f.set(t,(f.get(t)||0)+1);return f}
function retrieve(docs,query,mode='evidence'){
 const enhanced=mode==='evidence', token=enhanced?smartTokens:baseTokens, terms=[...new Set(token(query))];
 if(!terms.length||!docs.length)return {rows:[],accepted:false,reason:'Enter a specific operational question.'};
 const indexed=docs.map(d=>({doc:d,title:freq(token(d.title+' '+d.type)),body:freq(token(d.text)),size:token(d.text).length}));
 const avg=indexed.reduce((s,x)=>s+x.size,0)/indexed.length||1;
 const df=new Map(terms.map(t=>[t,indexed.filter(x=>x.title.has(t)||x.body.has(t)).length]));
 const rows=indexed.map(x=>{
  const hits=terms.filter(t=>x.body.has(t)||x.title.has(t));
  const score=hits.reduce((sum,t)=>{
   const n=(x.body.get(t)||0)+(enhanced?2.4:1)*(x.title.get(t)||0);
   const idf=Math.log(1+(indexed.length-df.get(t)+.5)/(df.get(t)+.5));
   return sum+(enhanced?idf*(n*2.2)/(n+1.2*(.3+.7*x.size/avg)):n);
  },0);
  return {doc:x.doc,score,hits,coverage:hits.length/terms.length};
 }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score||a.doc.id.localeCompare(b.doc.id));
 const first=rows[0],second=rows[1],margin=first?(first.score-(second?.score||0))/first.score:0;
 const asksNumeric=/\b(exact|numeric|maximum|minimum|how many|how much|how long|threshold|duration|temperature|rupees|percentage)\b/i.test(query);
 const missingQuantity=enhanced&&asksNumeric&&first&&!/\b\d+(?:[.,]\d+)?\s*(?:%|percent|hours?|minutes?|days?|seconds?|degrees?|celsius|rupees?|inr|usd|dollars?|kg|mm|cm)\b/i.test(first.doc.text);
 const accepted=!!first&&(enhanced?first.hits.length>=2&&first.coverage>=.28&&margin>=.09&&!missingQuantity:true);
 return {rows,accepted,margin,reason:!first?'No matching source terms.':missingQuantity?'The top source does not provide an explicit quantity or unit requested.':accepted?'Matched evidence meets the retrieval gate.': 'Too little matching evidence or competing sources. Review the library rather than relying on an answer.'}
}
function evaluate(workspaces){
 return workspaces.flatMap(w=>w.tests.map(([query,expected])=>{
  const basic=retrieve(w.docs,query,'baseline'),advanced=retrieve(w.docs,query,'evidence');
  const rank=expected?advanced.rows.findIndex(x=>x.doc.id===expected)+1:0;
  const rawRank=expected?basic.rows.findIndex(x=>x.doc.id===expected)+1:0;
  return {workspace:w.name,query,expected,baseline:basic.rows[0]?.doc.id||null,advanced:advanced.accepted?advanced.rows[0].doc.id:null,rawRank,rank,passed:expected=== (advanced.accepted?advanced.rows[0].doc.id:null)};
 }))
}
function metrics(rows){
 const answerable=rows.filter(r=>r.expected),unknown=rows.filter(r=>!r.expected),mrr=field=>answerable.reduce((s,r)=>s+(r[field]?1/r[field]:0),0)/(answerable.length||1);
 return {count:rows.length,answerable:answerable.length,unknown:unknown.length,baselineCorrect:rows.filter(r=>r.baseline===r.expected).length,correct:rows.filter(r=>r.passed).length,baselineTop:answerable.filter(r=>r.baseline===r.expected).length,top:answerable.filter(r=>r.advanced===r.expected).length,baselineReject:unknown.filter(r=>!r.baseline).length,reject:unknown.filter(r=>!r.advanced).length,baselineMrr:mrr('rawRank'),mrr:mrr('rank')};
}
