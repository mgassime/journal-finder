'use strict';
// The complete directory supplies the peer sets, including after a user opens a smaller workbook.
let research=null;
const fields=['missingKey','minMean','minH','minI10','minShare','minPct','maxWeeks','tongue','licenseType','reviewType','theme','feeUnit','feeLimit','hasSubmit'];
const jYears=[2021,2022,2023,2024,2025];
const fieldNames={missingKey:'',minMean:'2-year mean ≥ ',minH:'H-index ≥ ',minI10:'i10 ≥ ',minShare:'Open share ≥ ',minPct:'Specialty percentile ≥ ',maxWeeks:'Weeks ≤ ',tongue:'Language · ',licenseType:'License · ',reviewType:'Review · ',theme:'Topic · ',feeUnit:'APC currency · ',feeLimit:'APC ≤ ',hasSubmit:'Submission page available'};
const cleanSplit=s=>String(s||'').split(/,\s*/).map(v=>v.trim()).filter(Boolean);
const available=x=>x!==''&&x!==undefined&&x!==null;
const dText=x=>available(x)?fmt(x):'Missing';
const asPct=x=>available(x)?Number(x).toFixed(1)+'%':'Missing';
const pcRank=(r,t,n)=>100*(n-(r-1)-t/2)/n;
const band=x=>x==null?0:x>=75?1:x>=50?2:x>=25?3:4;
const pcDisplay=x=>x!=null?(Math.floor((x+1e-9)*100)/100).toFixed(2):'Missing';
const isKnown=(d,k)=>d.profile?.[2]?.[k]??null;
function installProfiles(rows){
 const meta=rows[0];
 if(meta?.v!==1||!meta.groups||!meta.n)throw Error('The journal profiles have a different format.');
 const oa=new Map(),doaj=new Map(),lang=new Set(),licenses=new Set(),reviews=new Set(),currencies=new Set(),topics=new Set();
 const labels=meta.strings;
 for(let i=1;i<rows.length;i++){
  const p=rows[i],a=p[2],b=p[3];
  if(p[0])oa.set(p[0],p);
  if(p[1])doaj.set(p[1],p);
  if(b){
   for(const [j,pool] of [lang,licenses,reviews].entries())for(const x of cleanSplit(labels[b[j]]))pool.add(x);
  }
  if(a)for(const id of a[8])topics.add(labels[id]);
  const price=b?b[4]:a?.[10];
  if(price)for(const m of price.matchAll(/\b([A-Z]{3})\b/g))currencies.add(m[1]);
 }
 research={meta,oa,doaj,labels,lang,licenses,reviews,currencies,topics};
}
const pLabel=(p,i)=>research?.labels[p?.[3]?.[i]]||'';
const topicNames=d=>(d.profile?.[2]?.[8]||[]).map(i=>research.labels[i]).filter(Boolean);
const codeCountry=typeof Intl.DisplayNames==='function'?new Intl.DisplayNames(['en'],{type:'region'}):null;
const countryKeys=new Map();
function sourceCountry(code){
 if(!code||!/^[A-Z]{2}$/.test(code))return '';
 if(!countryKeys.has(code))countryKeys.set(code,codeCountry?.of(code)||code);
 return countryKeys.get(code);
}
function enrich(d){
 if(!research)return;
 const aKey=d.raw[8],bKey=d.raw[10],a=research.oa.get(aKey),b=research.doaj.get(bKey);
 if(a&&b&&a!==b)return;
 const p=a||b;
 if(!p)return;
 d.profile=p;
 d.mean=p[2]?.[0]??null;
 d.oaH=p[2]?.[1]??null;
 d.i10=p[2]?.[2]??null;
 d.global=p[4];d.weeks=p[3]?.[3]??null;
 d.oaShare=p[2]?.[3]>0&&p[2][4]!=null?100*p[2][4]/p[2][3]:null;
 d.annual=p[2]?.[9][8]??null;d.annualCited=p[2]?.[9][9]??null;
 d.listPrice=p[3]?p[3][4]:p[2]?.[10]||null;
 if(d.country==='Unspecified')d.country=sourceCountry(p[2]?.[6])||p[3]?.[10]||'Unspecified';
}
function specialtyList(d,area='',selected=null){
 const a=d.profile?.[6]||[],out=[];
 for(let i=0;i<a.length;i+=3){
  const [name,field,n]=research.meta.groups[a[i]];
  if(selected?.size?!selected.has(name):area&&area!==field)continue;
  const r=a[i+1],ties=a[i+2],pct=pcRank(r,ties,n);
  out.push({name,field,r,n,ties,pct,q:band(pct)});
 }
 return out.sort((x,y)=>y.pct-x.pct||cmp(x.name,y.name));
}
function chooseSpecialty(d,area,selected){
 const best=specialtyList(d,area,selected)[0];
 d.primary=best||null;d.jq=best?.q||0;d.percentile=best?.pct??null;
}
function submissionLink(d){
 const b=d.profile?.[3];
 if(b?.[9]!=null)return b[5+b[9]];
 const site=d.profile?.[2]?.[7];
 if(site&&/^https:\/\/(?:[\w-]+\.)*(?:editorialmanager\.com|manuscriptcentral\.com|manuscriptmanager\.net)\/[^?#]+/i.test(site))return site;
 return '';
}
function fitsProfile(d,f){
 if(f.missingKey){const empty={issn:!d.issn,publisher:!d.pub,subject:d.basis==='Unclassified',score:d.mean==null,fee:!['Yes','No'].includes(d.raw[16]),weeks:d.weeks==null,indexing:!(d.indexMask||d.ixExtra),review:!!d.raw[18]};if(!empty[f.missingKey])return false}
 if(f.jq==='top'?(d.jq!==1&&d.jq!==2):available(f.jq)&&Number(f.jq)!==d.jq)return false;
 if(available(f.minMean)&&!(d.mean!=null&&d.mean>=+f.minMean))return false;
 if(available(f.minH)&&!(d.oaH!=null&&d.oaH>=+f.minH))return false;
 if(available(f.minI10)&&!(d.i10!=null&&d.i10>=+f.minI10))return false;
 if(available(f.minShare)&&!(d.oaShare!=null&&d.oaShare>=+f.minShare))return false;
 if(available(f.minPct)&&!(d.percentile!=null&&d.percentile>=+f.minPct))return false;
 if(available(f.maxWeeks)&&!(d.weeks!=null&&d.weeks<=+f.maxWeeks))return false;
 if(f.tongue&&!cleanSplit(pLabel(d.profile,0)).includes(f.tongue))return false;
 if(f.licenseType&&!cleanSplit(pLabel(d.profile,1)).includes(f.licenseType))return false;
 if(f.reviewType&&!cleanSplit(pLabel(d.profile,2)).includes(f.reviewType))return false;
 if(f.hasSubmit&&!submissionLink(d))return false;
 if(f.theme&&!topicNames(d).some(t=>normalize(t).includes(normalize(f.theme))))return false;
 if(f.feeUnit||available(f.feeLimit)){
  if(!d.listPrice)return false;
  if(!d.listPrice.split(';').some(x=>{const [v,k]=x.trim().split(/\s+/);return k===f.feeUnit&&(!available(f.feeLimit)||+v<=+f.feeLimit)}))return false;
 }
 return true;
}
function setupProfileFilters(){
 const {lang,licenses,reviews,currencies,topics}=research;
 for(const [id,pool,label] of [['tongue',lang,'All languages'],['licenseType',licenses,'All licenses'],['reviewType',reviews,'All review types'],['feeUnit',currencies,'All currencies']]){
  $(id).innerHTML=opt('',label)+byName(pool).map(x=>opt(x,x)).join('');
 }
 $('themeList').innerHTML=byName(topics).map(t=>opt(t,'')).join('');
}
function showProfileFilters(s){
 for(const k of fields){if(k==='hasSubmit')$(k).checked=!!s[k];else $(k).value=s[k]??''}
 $('feeUnit').required=!!$('feeLimit').value;
}
function readProfileFilters(){
 for(const k of fields)state[k]=k==='hasSubmit'?($('hasSubmit').checked?'1':''):$(k).value.trim();
}
function fieldChips(extras){
 for(const k of fields)if(available(state[k]))extras.push(removeChip(k,fieldNames[k]+(k==='hasSubmit'?'':k==='missingKey'?$('missingKey').querySelector('option[value="'+state[k]+'"]').textContent:state[k])+(k==='minShare'?'%':'')));
}
function journalLinks(d){
 const p=d.profile,a=p?.[2],b=p?.[3],send=submissionLink(d),primary=b?.[6]||d.proof?.[8];
 const items=[[send,'Submissions'],[primary,'Author guidelines'],[a?.[7]||b?.[5],'Journal website'],[b?.[7],'Aims and scope'],[b?.[8],'Peer review']];
 const used=new Set(),links=[];
 for(const [url,label] of items){
  if(!url||used.has(url))continue;
  used.add(url);links.push(policyLink(url,send===primary&&url===send?'Submissions & guidelines':label));
 }
 return links.length?'<div class="routeLinks journalLinks">'+links.join('')+'</div>':'';
}
function methodNote(){
 return '<p class="sublabel methodNote">Journal Finder ranks journals by the OpenAlex two-year citation mean. Q1 is the highest quarter in each specialty. These independent rankings are separate from provider rankings. <button type="button" class="text-btn" data-method>How we rank</button></p>';
}
function profileBlock(d){
 const p=d.profile,a=p?.[2],b=p?.[3],global=d.global;
 const cell=(k,v)=>'<div><small>'+safe(k)+'</small><b>'+safe(v)+'</b></div>';
 const pair=(k,v)=>'<dt>'+safe(k)+'</dt><dd>'+safe(v||'Missing')+'</dd>';
 let out=journalLinks(d);
 out+='<h3>Journal Finder rankings</h3>';
 if(!p)return out+'<p class="sublabel">Unranked. OpenAlex indicators and DOAJ publishing information are missing for this record.</p><dl>'+['Citation mean','H-index','i10-index','Open access share','Time to publication','Review process','Languages','Licenses'].map(k=>pair(k,'Missing')).join('')+'</dl>';
 const sp=specialtyList(d);
 if(global){
  const n=research.meta.n,px=pcRank(global,p[5],n);
  out+='<div class="worldRank"><b>Global rank</b><span>'+fmt(global)+' of '+fmt(n)+'</span><small>Percentile '+pcDisplay(px)+'</small></div>';
  for(const z of sp)out+='<div class="specRank'+(d.primary?.name===z.name?' highlighted':'')+'">'+badge(z.q)+'<div><b>'+safe(z.name)+'</b><small>'+safe(z.field)+' · Percentile '+pcDisplay(z.pct)+'</small></div><span>'+fmt(z.r)+' / '+fmt(z.n)+'</span></div>';
  if(!sp.length)out+='<p class="sublabel">This journal has no specialty with at least 20 eligible journals.</p>';
 }else{
  const msg=!a?'No matched OpenAlex record.':((a[9][4]||0)+(a[9][6]||0)<20)?'Fewer than 20 publications recorded for 2023–2024.':!(a[9][8]>0)?'No publications recorded for 2025.':'No usable two-year citation average.';
  out+='<p class="sublabel">Unranked. '+msg+'</p>';
 }
 out+=methodNote();
 if(!a)out+='<p class="sublabel">OpenAlex indicators and annual trends are missing.</p>';
 if(a){
  out+='<h3>OpenAlex indicators</h3><div class="impactGrid">'+cell('2-year citation mean',decimal(d.mean))+cell('H-index',dText(d.oaH))+cell('i10-index',dText(d.i10))+cell('Publications',dText(a[3]))+cell('Citations',dText(a[5]))+cell('Open access share',asPct(d.oaShare))+'</div>';
  out+='<p class="sublabel">OpenAlex snapshot, October 2026. The mean uses 2025 citations to 2023–2024 publications. Open share uses all recorded publications.</p>';
  if(topicNames(d).length)out+='<h3>Leading research topics</h3><div class="topicWrap">'+topicNames(d).map(t=>'<span>'+safe(t)+'</span>').join('')+'</div>';
  const y=a[9];
  out+='<h3>Annual trends</h3>';
  if(y.some(v=>v!=null)){
   out+='<div class="yearSeries"><div class="yearLabels"><b>Year</b><b>Publications</b><b>Citations</b></div>';
   const max=[0,1].map(k=>Math.max(1,...jYears.map((yr,i)=>y[i*2+k]||0)));
   jYears.forEach((yr,i)=>{
    out+='<div><b>'+yr+'</b>';
    for(let k=0;k<2;k++){const v=y[2*i+k];out+='<span class="barVal c'+k+'" style="--pct:'+((v||0)/max[k]*100).toFixed(2)+'%">'+dText(v)+'</span>'}
    out+='</div>';
   });
   out+='</div><p class="sublabel">Annual counts from OpenAlex. Each column uses its own scale. Missing indicates unavailable data.</p>';
  }else out+='<p class="sublabel">No annual data available for 2021–2025.</p>';
 }
 out+='<h3>Publishing information</h3><dl>'+pair('Time to publication',d.weeks?d.weeks+' weeks on average':'')+pair('APC list price',d.listPrice||(d.raw[16]==='No'?'No APC reported':'Missing'))+pair('Price source',d.listPrice?(b?'DOAJ':'OpenAlex'):'')+pair('Review process',pLabel(p,2))+pair('Languages',pLabel(p,0))+pair('License options',pLabel(p,1))+pair('Country or territory',d.country==='Unspecified'?'':d.country)+'</dl>';
 out+='<p class="sublabel">DOAJ estimates weeks from submission to publication. The list price may differ from the final charge. Check current fees, waiver eligibility and submission instructions with the publisher.</p>';
 return out;
}
const profileColumns=['JF specialty','JF quartile','JF specialty rank','JF specialty pool','JF specialty percentile','JF global rank','JF global pool','JF global percentile','JF all specialties including rank, pool, percentile and quartile','OpenAlex 2-year mean (2025)','OpenAlex h-index','OpenAlex i10-index','OpenAlex publications','OpenAlex citations','OpenAlex OA publications','OpenAlex OA share (%)','Journal country','Top OpenAlex topics',...jYears.flatMap(y=>[y+' publications',y+' citations']),'DOAJ mean weeks to publication','APC price and currency','APC price source','DOAJ languages','DOAJ licenses','DOAJ peer review','Journal website','Submissions page','Aims and scope','Review policy','JF data edition'];
function profileExport(d){
 const p=d.profile,a=p?.[2],b=p?.[3],z=d.primary;
 const full=specialtyList(d).map(v=>v.name+' | '+v.r+'/'+v.n+' | '+pcDisplay(v.pct)+' | Q'+v.q).join('; ');
 return [z?.name,z?'Q'+z.q:'',z?.r,z?.n,z?pcDisplay(z.pct):'',d.global,d.global?research.meta.n:'',d.global?pcDisplay(pcRank(d.global,p[5],research.meta.n)):'',full,d.mean,d.oaH,d.i10,a?.[3],a?.[5],a?.[4],d.oaShare!=null?Number(d.oaShare.toFixed(3)):'',d.country==='Unspecified'?'':d.country,topicNames(d).join('; '),...(a?.[9]??Array(10).fill(null)),d.weeks,d.listPrice,d.listPrice?(b?'DOAJ':'OpenAlex'):'',pLabel(p,0),pLabel(p,1),pLabel(p,2),a?.[7]||b?.[5],submissionLink(d),b?.[7],b?.[8],'October 2026 OpenAlex, 2025 citation window'];
}
