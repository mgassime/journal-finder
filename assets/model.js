'use strict';
const fmt=n=>Number(n).toLocaleString('en-US'),decimal=v=>v==null?'Missing':Number(v).toFixed(3);
const split=v=>String(v??'').split(';').map(s=>s.trim()).filter(Boolean);
const normalize=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9\u00c0-\uffff]+/g,' ').trim();
const num=v=>v==null||v===''?null:Number.isFinite(+String(v).replace(',','.'))?+String(v).replace(',','.'):null;
const cmp=new Intl.Collator('en',{sensitivity:'base',numeric:true}).compare;
const fsort=(a,b)=>(b.sjr??-1)-(a.sjr??-1)||cmp(a.title,b.title)||a.index-b.index;
const valueLabel=(i)=>i?'Q'+i:'Unassigned';
const byName=coll=>[...coll].sort(cmp);
const accessLabels={open:'Open access',diamond:'Diamond OA',standard:'Not marked OA',unknown:'Missing'};
const SOURCES=['OpenAlex','Crossref','DOAJ','SCImago','NLM'];
const sourceID=new Map(SOURCES.map((s,i)=>[s.toLowerCase(),1<<i]));
const namesFor=mask=>SOURCES.filter((v,j)=>mask&(1<<j));
function getMask(str){let mask=0;for(const s of String(str??'').split(/[;,|]/))mask|=sourceID.get(s.trim().toLowerCase())||0;return mask}
function inSources(mask,wanted,logic){return !wanted||(logic==='all'?(mask&wanted)===wanted:(mask&wanted)!==0)}
const labelsFor=Array.from({length:32},(_,i)=>namesFor(i).join('; '));
const nflags=labelsFor.map((_,i)=>namesFor(i).length);
const classifyInfo={
 'Topics and title':'OpenAlex topics supplemented by journal title terms.',
 'Topics and DOAJ':'OpenAlex topics supplemented by subject headings in DOAJ.',
 'SCImago':'Supplied subject classification from SCImago.',
 'DOAJ mapped':'DOAJ subject headings mapped to the closest journal category.',
 'OpenAlex topics':'Inferred from the most common subfields of the journal’s articles.',
 'OpenAlex broad':'Only a broad field was supported by the article topics.',
 'OpenAlex limited':'Inferred from limited topic data. Check the journal’s scope.',
 'Title terms':'Inferred from terms in the journal title. Check its scope.',
 'Unclassified':'The workbook has insufficient subject information.'
};

// Journal-level evidence. Data is bundled for offline use and keyed by journal ID.
let routeBook={map:Object.create(null),countries:{},eligibility:{}};
function installEvidence(info){
 routeBook=info;routeBook.oa=new Set(info.oa);routeBook.byDOAJ=new Map(Object.values(info.map).map(e=>[e[0],e]));
 for(const k of Object.keys(routeBook.eligibility))routeBook.eligibility[k]=new Set(routeBook.eligibility[k]);
}
const routeSet=[
 {bit:1,name:'No publication fees',label:'No fees',help:'DOAJ reports no article processing charge (APC) and no other publication fees. Both fields must be available.'},
 {bit:32,name:'Subscribe to Open',label:'Subscribe to Open',help:'DOAJ identifies this model and reports no APC or other fees. Open access can depend on annual subscription support.'},
 {bit:64,name:'Waiver policy listed',label:'Waiver terms vary',help:'DOAJ lists a policy for an APC-charging journal. This wider search includes partial and discretionary offers. Country eligibility is unconfirmed.'}
];
const VALID_AUTHOR='*';
function prepareRoutes(d){
 const r=d.raw,e=(d.mask&4)&&r[10]?routeBook.byDOAJ?.get(r[10]):null;
 let base=feeMatch(d,'none')?1:0;
 if(e?.[5]&&(base&1))base|=32;
 if(e?.[4]&&r[16]==='Yes')base|=64;
 d.routeBase=base;d.proof=e||null;
}
function routeFlags(d){return d.routeBase}
function routeFilter(d,options){
 if(!options.routes)return true;
 if(options.hideExtras&&d.raw[17]==='Yes')return false;
 return !!(routeFlags(d,options.author)&options.routes);
}
function routeNames(bits){return routeSet.filter(r=>bits&r.bit).map(r=>r.name).join('; ')}
function routeCSV(d,s){const e=d.proof;return [routeNames(d.routeBase)||'Unverified',e?.[6],e?.[7],e?.[8],routeNames(s.routes)||'All journals']}

// Indexing records are joined by checked ISSNs. Source badges and index flags are independent.
const INDEXES=['Scopus','PubMed','MEDLINE','Web of Science'];
const WOS_CODES=['SCIE','SSCI','AHCI','ESCI'];
const WOS_NAMES=['Science Citation Index Expanded','Social Sciences Citation Index','Arts & Humanities Citation Index','Emerging Sources Citation Index'];
const IX_LABELS=['Scopus status from your file','NLM Catalog journals in MEDLINE or the PubMed Central journal subset','Currently indexed for MEDLINE in the NLM snapshot','Web of Science collections from your file'];
const ixNames=(mask,items=INDEXES)=>items.filter((v,j)=>mask&(1<<j));
const ixFmt=s=>s.slice(0,4)+'-'+s.slice(4);
const ixCodes=s=>[...new Set((String(s||'').toUpperCase().match(/\b\d{4}[-\s]?\d{3}[\dX]\b/g)||[]).map(t=>t.replace(/[-\s]/g,'')))];
let ixBook=null;
function installIndexes(data){
 const groups=['sc','pm','wo'].map(k=>{
  const map=new Map();
  for(const entry of data[k]){
   for(let i=0;i<entry[0].length;i+=8){
    const key=entry[0].slice(i,i+8);
    if(map.has(key))throw Error('Ambiguous entry in the indexing snapshot.');
    map.set(key,entry);
   }
  }
  return map;
 });
 ixBook=groups;ixBook.ids=new Map(data.pm.map(e=>[e[1],e]));ixBook.catalog=new Map(Object.entries(data.catalog||{}));
}
const ixCodesFromNLM=s=>s.match(/.{8}/g)||[];
function matchIndexes(d){
 d.indexInfo=null;d.indexMask=0;d.ixExtra=0;
 if(!ixBook)return;
 d.nlmID=ixBook.catalog.get(d.id)||d.raw.catalogId||'';
 const keys=ixCodes(d.issn);
 if(!keys.length&&!d.nlmID)return;
 let matches=null;
 for(let j=0;j<3;j++){
  const map=ixBook[j];let found=null,issn='';
  if(j===1&&(d.nlmID||ixBook.catalog.size&&!d.raw.localEvidence&&d.raw.fromDirectory)){
   found=ixBook.ids.get(d.nlmID);if(found)issn=keys.find(x=>ixCodesFromNLM(found[0]).includes(x))||'';
  }else for(const code of keys){
   const entry=map.get(code);
   if(!entry)continue;
   if(found&&found!==entry){found=null;break}
   found=entry;issn=issn||code;
  }
  if(!found)continue;
  if(!matches)matches={sc:null,pm:null,wo:null,scKey:'',pmKey:'',woKey:''};
  if(j===0){
   matches.sc=found;matches.scKey=issn;
   if(found[2]===1)d.indexMask|=1;
  }else if(j===1){
   matches.pm=found;matches.pmKey=issn;
   if(found[2])d.indexMask|=2;
   else d.ixExtra=2;
   if(found[2]&1)d.indexMask|=4;
  }else{
   matches.wo=found;matches.woKey=issn;
   d.indexMask|=8;
  }
 }
 d.indexInfo=matches;
}
function ixEffective(d,f){
 let bits=d.indexMask;
 if(f.includeCited)bits|=d.ixExtra;
 if(f.collection&&bits&8&&!(d.indexInfo.wo[1]&f.collection))bits&=7;
 return bits;
}
function matchesIndexes(d,f){
 return !f.indexes||inSources(ixEffective(d,f),f.indexes,f.indexLogic);
}
function ixSelections(f){
 return ixNames(f.indexes).map(t=>t==='PubMed'&&f.includeCited?'PubMed (any citation)':t==='Web of Science'&&f.collection?'Web of Science ('+ixNames(f.collection,WOS_CODES).join(', ')+')':t);
}
function scState(x){return x?.sc?['','Active','Inactive','Discontinued'][x.sc[2]]:'Unverified'}
function pmState(x){
 return x?.pm?['Citation history only','MEDLINE','PMC journal subset','MEDLINE and PMC journal subset'][x.pm[2]]:'Unverified';
}
function medState(x){return x?.pm?.[2]&1?'Currently indexed':x?.pm?.[2]===2?'Outside current list':'Unverified'}
function woState(x){return x?.wo?ixNames(x.wo[1],WOS_CODES).join(', '):'Unverified'}
const IX_HEADERS=['Matched indexes','Scopus status (local file)','Scopus source ID','Scopus coverage','Scopus matched ISSN','PubMed evidence (NLM 25–26 Dec 2026, may be outdated)','MEDLINE (NLM 26 Dec 2026, may be outdated)','NLM ID','NLM matched ISSN','Web of Science Core Collection (local file)','WoS matched ISSN','Index filter'];
function ixCSV(d,filterText){
 const x=d.indexInfo;
 return [ixNames(d.indexMask).join('; ')||'No current match',x?.sc?scState(x):'',x?.sc?.[1],x?.sc?.[3],x?.scKey?ixFmt(x.scKey):'',pmState(x),medState(x),x?.pm?.[1]||d.nlmID,x?.pmKey?ixFmt(x.pmKey):'',x?.wo?woState(x):'',x?.woKey?ixFmt(x.woKey):'',filterText];
}

function makeModel(input,homes,extras={}){
 const {rows,headers}=input,areas=new Map(),cats=new Map(),byCategory=new Map(),countrySet=new Set(),basisSet=new Set(),seen=new Set();
 const assignment={...homes,...input.mapping},list=[],areaPool=new Map(),catPool=new Map(),sourcePool=new Map(),intern=new Map();
 const pooled=(map,key,fn)=>{if(!map.has(key))map.set(key,fn(key));return map.get(key)};
 const pickList=v=>[...new Set(split(v).map(s=>pooled(intern,s,t=>t)))];
 const validQuartile=s=>/^Q[1-4]$/i.test(s)?Number(s[1]):0;
 let skipped=0;
 for(let i=0;i<rows.length;i++){
  const r=rows[i];if(!r)continue;if(!r[0])r[0]='Missing';
  const k=String(r[19]||'row-'+(i+1)).trim();
  if(seen.has(k)){skipped++;continue}
  seen.add(k);
  const areaText=r[1]||'Unclassified',catText=r[2]||'Unclassified';
  const aa=pooled(areaPool,areaText,pickList),cc=pooled(catPool,catText,pickList);
  const basis=pooled(intern,r[3]||'Unclassified',v=>v);
  let mask=pooled(sourcePool,r[4]||'',getMask);
  if(!mask&&!r[4])for(let j=0;j<4;j++)if(r[8+j])mask|=1<<j;
  if(!mask&&r[4])throw Error('Unrecognized source entry. Expected OpenAlex, Crossref, DOAJ, NLM or SCImago.');
  const sid=r[11]&&String(r[11]).split(';')[0].trim();
  const sc=sid&&(mask&8)?(input.legacy?input.sc[sid]:extras[sid]):null;
  const ac=sc&&sc[6]==='Yes'&&sc[7]==='Yes'?'diamond':(mask&4)||((mask&1)&&routeBook.oa?.has(r[8]))||sc?.[6]==='Yes'?'open':sc&&sc[6]==='No'?'standard':'unknown';
  const country=sc?.[20]||'Unspecified';
  const best=validQuartile(String(r[13]||'').trim());
  let quartiles=null;
  if(r[14]){
   quartiles=new Map();
   for(const field of split(r[14])){
    const m=field.match(/\s*\(Q([1-4])\)\s*$/i);
    if(m)quartiles.set(field.slice(0,m.index).trim(),Number(m[1]));
   }
  }
  if(!quartiles&&cc.length===1&&best)quartiles=new Map([[cc[0],best]]);
  const d={raw:r,index:i,id:k,title:String(r[0]),pub:String(r[7]||'').trim(),issn:String(r[5]||''),country,mask,ac,sc,basis,areas:aa,categories:cc,
    quartiles,best,sjr:num(r[12]),h:num(sc?.[10]),rank:null,q:0,query:null};
  r[1]=aa.join('; ');r[2]=cc.join('; ');r[3]=basis;r[4]=labelsFor[mask]||r[4];
  for(const c of cc){
   if(!cats.has(c)){
    const area=Object.hasOwn(assignment,c)?assignment[c]:'';
    cats.set(c,{area,n:0,candidates:area?null:new Set(aa),ranks:new Map(),ranked:0});
   }
   const cat=cats.get(c);cat.n++;
   if(cat.candidates)for(const a of cat.candidates)if(!aa.includes(a))cat.candidates.delete(a);
  }
  if(input.fromDirectory)r.fromDirectory=true;
  prepareRoutes(d);matchIndexes(d);
  if(r.localEvidence){
   const [status,id,coverage,collections]=r.localEvidence;
   const code=({active:1,yes:1,inactive:2,discontinued:3})[status];
   const wc=WOS_CODES.reduce((v,k,i)=>collections.includes(k)?v|(1<<i):v,0);
   if((Number.isInteger(code)||wc)&&d.issn){
    const x=d.indexInfo||(d.indexInfo={});const key=ixCodes(d.issn)[0]||'';
    if(Number.isInteger(code)){x.sc=[key,id,code,coverage];x.scKey=key;if(code===1)d.indexMask|=1}
    if(wc){x.wo=[key,wc];x.woKey=key;d.indexMask|=8}
   }
  }
  if(typeof enrich==="function")enrich(d);
  list.push(d);countrySet.add(d.country);basisSet.add(basis);
 }
 list.sort(fsort);
 for(const d of list){
  for(const area of d.areas){
   if(!areas.has(area))areas.set(area,[]);
   areas.get(area).push(d);
  }
  if(d.sjr!=null)for(const c of d.categories){
   const cat=cats.get(c);cat.ranks.set(d.index,++cat.ranked)
  }
 }
 for(const [key,c] of cats){
  if(!c.area&&c.candidates?.size===1)c.area=Array.from(c.candidates)[0];
  byCategory.set(key,c.area);
 }
 return {headers,list,areas,cats,byCategory,publishers:publisherIndex(list),allCats:byName(cats.keys()),countries:byName(countrySet),bases:byName(basisSet),total:rows.length,skipped,legacy:input.legacy};
}
function areaCats(db,area){
 return area?db.allCats.filter(c=>db.byCategory.get(c)===area||(!db.byCategory.get(c)&&db.cats.get(c).candidates?.has(area))):db.allCats;
}
const rowsIn=(db,area)=>area?(db.areas.get(area)||[]):db.list;
function categoryTotals(db,area,mask,logic,options={}){
 const counts=new Map();let n=0;
 for(const d of rowsIn(db,area)){
  if(!matchesIndexes(d,options)||!inSources(d.mask,mask,logic)||(options.publishers?.size&&!options.publishers.has(d.pub))||!feeMatch(d,options.fee)||!routeFilter(d,options))continue;
  n++;
  for(const c of d.categories)counts.set(c,(counts.get(c)||0)+1)
 }
 return {counts,n}
}
function groupRows(db,area,selected,logic='any'){
 const wanted=[...selected],group=[];let pos=0;
 for(const d of rowsIn(db,area)){
  if(wanted.length&&(logic==='all'?!wanted.every(c=>d.categories.includes(c)):!wanted.some(c=>d.categories.includes(c))))continue;
  let q=5;
  if(!area&&!wanted.length)q=d.best||5;
  else if(d.quartiles)for(const [c,v] of d.quartiles){
   if(v&&(wanted.length?selected.has(c):!area||db.byCategory.get(c)===area||!db.byCategory.get(c)))q=Math.min(q,v);
  }
  d.q=q===5?0:q;d.rank=d.sjr==null?null:++pos;
  if(typeof chooseSpecialty==="function")chooseSpecialty(d,area,selected);
  group.push(d)
 }
 return group;
}
const searchKey=v=>normalize(String(v||'').replace(/\b(\d{4})[\s\-](\d{3}[0-9xX])\b/g,'$1$2'));
function matchesSearch(d,query,tokens){
 if(!d.query)d.query=searchKey([d.title,d.pub,d.issn,d.raw[6],d.id,d.nlmID,d.indexInfo?.pm?.[1],d.indexInfo?.sc?.[1],...d.raw.slice(8,12)].join(' '));
 return d.query.includes(query)||tokens.length>1&&tokens.every(t=>d.query.includes(t))
}
function orderRows(visible,sort='rank',order=1){
 if(sort==='rank'&&order===1)return visible;
 const get=d=>sort==='access'?accessLabels[d.ac]:sort==='quartile'?d.q||null:sort==='sources'?nflags[d.mask]:d[sort];
 return visible.sort((a,b)=>{
  const x=get(a),y=get(b);
  if(x==null||y==null)return x==null&&y==null?fsort(a,b):x==null?1:-1;
  return (typeof x==='number'?x-y:cmp(x,y))*order||fsort(a,b);
 });
}
function applyFilter(group,f){
 const text=searchKey(f.search),tokens=text.split(/\s+/);
 const minSjr=num(f.min),counts=[0,0,0,0,0],indexCounts=[0,0,0,0],visible=[];
 for(const d of group){
  if(typeof fitsProfile==='function'&&!fitsProfile(d,f))continue;
  if(f.quartile!==''&&f.quartile!=null&&d.q!==Number(f.quartile))continue;
  if(f.access&&!(f.access==='open'?d.ac==='open'||d.ac==='diamond':f.access===d.ac))continue;
  if(f.country&&d.country!==f.country||f.basis&&d.basis!==f.basis)continue;
  if(minSjr!=null&&(d.sjr==null||d.sjr<minSjr))continue;
  if(!routeFilter(d,f)||!feeMatch(d,f.fee)||(f.publishers?.size&&!f.publishers.has(d.pub)))continue;
  if(text&&!matchesSearch(d,text,tokens))continue;
  const fromSource=inSources(d.mask,f.mask,f.sourceLogic),hits=ixEffective(d,f);
  if(fromSource)for(let j=0;j<4;j++)if(hits&(1<<j))indexCounts[j]++;
  if(!inSources(hits,f.indexes,f.indexLogic))continue;
  for(let j=0;j<5;j++)if(d.mask&(1<<j))counts[j]++;
  if(fromSource)visible.push(d);
 }
 return {visible:orderRows(visible,f.sort,f.dir),counts,indexCounts};
}
function figures(rows){
 const mix=[0,0,0,0,0];let open=0,diamond=0,ranked=0;
 for(const d of rows){mix[d.q]++;if(d.ac==='open'||d.ac==='diamond')open++;if(d.ac==='diamond')diamond++;if(d.sjr!=null)ranked++}
 return {total:rows.length,open,diamond,ranked,mix};
}

// Name-based publisher filters. Exact names in the source file remain selectable.
const publisherFamilies=[
 ['Springer Nature',/^(?:(?!springer publishing company\b)springer(?:open\b|\b)|bmc$|biomed central\b|nature (?:portfolio|research|publishing group)$|palgrave macmillan\b|adis springer healthcare\b)/,'Springer, BMC, Nature Portfolio, Palgrave Macmillan'],
 ['Elsevier',/^(?:reed )?elsevier\b/,'Elsevier BV, Elsevier Ltd, Elsevier Inc.'],
 ['Wiley',/^(?:john )?wiley\b/,'John Wiley & Sons, Wiley-Blackwell, Wiley-VCH'],
 ['Taylor & Francis',/^(?:taylor and francis|informa uk taylor and francis|routledge)\b/,'Taylor & Francis, Routledge'],
 ['Wolters Kluwer',/^(?:wolters kluwer|ovid technologies wolters kluwer|medknow|lippincott williams (?:and )?wilkins)\b/,'Medknow, Lippincott, Wolters Kluwer'],
 ['SAGE',/^sage(?: publications| publishing| periodicals|$)/],
 ['Frontiers',/^frontiers media\b/],
 ['MDPI',/^(?:mdpi(?: ag)?$|multidisciplinary digital publishing institute\b)/],
 ['Thieme',/^(?:georg )?thieme\b/],
 ['Karger',/^(?:s )?karger\b/],
 ['De Gruyter',/^(?:walter )?de gruyter\b/],
 ['Hindawi',/^hindawi\b/],
 ['Bentham Science',/^bentham science\b/],
 ['Oxford University Press',/^oxford university press\b/],
 ['Cambridge University Press',/^cambridge university press\b/]
];
const pubKey=s=>normalize(String(s??'').replace(/&/g,' and ')).replace(/\b(b|s|a|l) (v|a|s|l)\b/g,'$1$2');
const pubName=v=>v||'Missing publisher';
function publisherIndex(list){
 const catalog=[],lookup=new Map(),byName=new Map(),families=new Map();
 for(const d of list){
  if(byName.has(d.pub))continue;
  const raw=d.pub,key=pubKey(pubName(raw)),match=raw&&publisherFamilies.find(([,pattern])=>pattern.test(key));
  let node=match?families.get(match[0]):null;
  if(!node){
   const name=match?match[0]:pubName(raw);
   node={id:catalog.length,name,key:match?pubKey(name):key,hint:match?.[2]||'',names:[],unknown:!raw};
   catalog.push(node);if(match)families.set(name,node)
  }
  node.names.push(raw);
  byName.set(raw,node);lookup.set(raw,raw?(key==='bmc'?'bmc biomed central':/\bbiomed central\b/.test(key)?key+' bmc':key):'publisher unavailable missing unknown unlisted')
 }
 for(const node of catalog){
  if(node.names.length===1){node.name=pubName(node.names[0]);node.hint='';node.key=lookup.get(node.names[0])}
  else node.names.sort(cmp);
 }
 return {catalog,byName,lookup};
}
function feeMatch(d,fee){
 if(!fee)return true;
 const apc=d.raw[16],other=d.raw[17];
 if(fee==='none')return apc==='No'&&other==='No';
 if(fee==='unknown')return !['Yes','No'].includes(apc);
 return apc===fee;
}
function feeSummary(d){
 const a=d.raw[16],b=d.raw[17];
 if(feeMatch(d,'none'))return 'No APC or other fees reported';
 if(a==='Yes')return b==='Yes'?'APC and other fees reported':'APC reported';
 if(b==='Yes')return 'Other fees reported';
 if(a==='No')return 'No APC reported, other fees unknown';
 return 'Missing';
}
function publisherChoices(index,selection){
 const done=new Set(),items=[];
 for(const raw of selection){
  const g=index.byName.get(raw);if(!g||done.has(g))continue;
  if(g.names.every(n=>selection.has(n))){
   done.add(g);items.push({label:g.name,values:g.names})
  }else items.push({label:pubName(raw),values:[raw]});
 }
 return items;
}
function publisherStats(index,rows){
 const count=new Map(),all=[];
 for(const d of rows)count.set(d.pub,(count.get(d.pub)||0)+1);
 for(const node of index.catalog){
  let n=0;for(const raw of node.names)n+=count.get(raw)||0;
  all.push({node,n});
 }
 all.sort((a,b)=>Number(a.node.unknown)-Number(b.node.unknown)||b.n-a.n||cmp(a.node.name,b.node.name));
 return {count,all,total:rows.length};
}
function publisherResults(index,stats,selected,needle,only){
 const query=pubKey(needle),tokens=query.split(/\s+/).filter(Boolean);
 const match=s=>tokens.every(t=>s.includes(t)),results=[];
 for(const entry of stats.all){
  const {node,n}=entry;
  if((only||!n)&&!node.names.some(v=>selected.has(v)))continue;
  const nameHit=match(node.key);
  const names=nameHit?node.names:node.names.filter(v=>(!only||selected.has(v))&&match(index.lookup.get(v)));
  if(!names.length)continue;
  results.push({node,n,names,aliasHit:!nameHit&&node.names.length>1,priority:node.key===query?0:node.key.startsWith(query)?1:names.some(v=>index.lookup.get(v)===query)?2:names.some(v=>index.lookup.get(v).startsWith(query))?3:nameHit?4:5})
 }
 if(query)results.sort((a,b)=>a.priority-b.priority);
 return results;
}
