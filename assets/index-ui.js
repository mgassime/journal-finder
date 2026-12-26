const IX_URLS={
 sc:'https://www.elsevier.com/products/scopus/content',
 scFind:'https://www.scopus.com/sources.uri',
 nlm:'https://www.ncbi.nlm.nih.gov/nlmcatalog/',
 pm:'https://support.nlm.nih.gov/knowledgebase/article/KA-04961/en-us',
 pmCited:'https://www.nlm.nih.gov/bsd/serfile_addedinfo.html',
 med:'https://support.nlm.nih.gov/knowledgebase/article/KA-04143/en-us',
 mjl:'https://mjl.clarivate.com/',
 wo:'https://mjl.clarivate.com/collection-list-downloads',
};
function ixRefs(){
 return [[IX_URLS.pm,'PubMed coverage'],[IX_URLS.pmCited,'Any PubMed citation'],[IX_URLS.med,'MEDLINE status'],[IX_URLS.scFind,'Scopus Sources'],[IX_URLS.mjl,'Master Journal List'],['https://www.scimagojr.com/','SCImago']].map(([u,t])=>policyLink(u,t)).join('');
}
function setupIx(){
 $('indexSources').innerHTML=$('ixRefs').innerHTML=ixRefs();
 $('indexChoices').innerHTML=INDEXES.map((name,i)=>'<label class="sourceCheck ixBox" title="'+IX_LABELS[i]+'"><input type="checkbox" value="'+(1<<i)+'" aria-label="'+name+'"><span class="tick">'+svg('check')+'</span><span class="srcname">'+name+'</span><span class="srcN" id="ixN'+i+'"></span></label>').join('');
 const notes=['Active titles identified in your local file. Check current coverage at Scopus Sources.','NLM Catalog, 26 Dec 2026. The default includes MEDLINE and PubMed Central (PMC) journals.','NLM Catalog, 26 Dec 2026. Only titles marked as currently indexed qualify.','Collections reported in your local file. Check the current Master Journal List.'];
 const scope=[
  '',
  '<label class="ixScope"><span>PubMed scope</span><select id="pmScope"><option value="0">MEDLINE or PMC</option><option value="1">Any PubMed citation</option></select></label>',
  '',
  '<label class="ixScope"><span>WoS collection</span><select id="woScope">'+opt('0','All four collections')+WOS_CODES.map((t,j)=>opt(String(1<<j),t+' · '+WOS_NAMES[j])).join('')+'</select></label>'
 ];
 $('draftIndexes').innerHTML=INDEXES.map((name,i)=>'<div class="ixGroup"><label class="ixChoice"><input type="checkbox" aria-label="'+name+'" value="'+(1<<i)+'"><b>'+name+'</b><span id="idN'+i+'"></span></label><p>'+notes[i]+'</p>'+scope[i]+'</div>').join('');
 $('pmScope').onchange=()=>{ixDraft.includeCited=$('pmScope').value==='1';ixDraft.indexes|=2;previewIx()};
 $('woScope').onchange=()=>{ixDraft.collection=+$('woScope').value;ixDraft.indexes|=8;previewIx()};
}
function compactIx(f){
 if(!(f.indexes&2))f.includeCited=false;
 if(!(f.indexes&8))f.collection=0;
 if(nflags[f.indexes]<2)f.indexLogic='any';
}
function switchIx(prefix,f){
 for(const mode of ['Any','All']){
  const el=$(prefix+mode);
  el.disabled=nflags[f.indexes]<2;
  el.setAttribute('aria-pressed',String(f.indexLogic===mode.toLowerCase()));
 }
}
function drawIndexes(counts){
 switchIx('i',state);
 $('clearIndexes').disabled=!state.indexes;
 const narrow=state.collection||state.includeCited;
 $('indexHelp').classList.toggle('custom',!!narrow);
 $('indexMode').title=nflags[state.indexes]>1?'Choose how to combine the indexing filters':'Select several databases to change the match mode';
 for(const [i,box] of [...$('indexChoices').querySelectorAll('input')].entries()){
  const chosen=!!(state.indexes&(1<<i));
  box.checked=chosen;
  box.parentElement.classList.toggle('chosen',chosen);
  const desc=i===1&&state.includeCited?'Any recorded PubMed citation, including historical records':i===3&&state.collection?ixNames(state.collection,WOS_NAMES)[0]:IX_LABELS[i];
  box.parentElement.title=desc+' · '+fmt(counts[i])+' matches before selecting indexes';
  $('ixN'+i).textContent=fmt(counts[i]);
 }
 const names=ixSelections(state).join(' · ').replace('Web of Science','WoS');
 $('mobileIndex').classList.toggle('active',!!state.indexes);
 $('ixMobileText').textContent=names?(nflags[state.indexes]>1?(state.indexLogic==='all'?'All · ':'Any · '):'')+names:['PubMed','MEDLINE',db.flags.sc?'Scopus':'',db.flags.wo?'WoS':''].filter(Boolean).join(', ');
}
function ixChips(tags){
 if(state.includeCited)tags.push(removeChip('ixPub','PubMed · any citation'));
 if(state.collection)tags.push(removeChip('ixWo','WoS · '+ixNames(state.collection,WOS_CODES)[0]));
}
function rowIndexes(d){
 const x=d.indexInfo,b=d.indexMask,labels=[];
 if(b&1)labels.push('Scopus');
 if(b&2)labels.push('PubMed');
 if(b&4)labels.push('MEDLINE');
 if(b&8)labels.push('WoS');
 const extra=[];
 if(x?.sc&&!(b&1))extra.push('Scopus '+scState(x).toLowerCase());
 if(d.ixExtra)extra.push('PubMed citation only');
 const txt=labels.join(' · ');
 const title=labels.map(t=>t==='WoS'?'Web of Science ('+woState(x)+')':t).concat(extra).join(' · ')||'No verified indexing match';
 const unconfirmed=!txt&&!extra.length;
 return '<span class="ixStrip" title="'+safe(title)+'">'+(txt?'<span class="ixNow">'+svg('circle-check')+txt+'</span>':'')+(extra.length?'<span class="ixPast">'+safe(extra.join(' · '))+'</span>':'')+(unconfirmed?'<span class="ixNone">Indexing missing</span>':'')+'</span>';
}
function ixPanel(d){
 const x=d.indexInfo||{},s=x.sc,m=x.pm,w=x.wo,b=d.indexMask;
 const first=ixCodes(d.issn)[0],fallback=first?ixFmt(first):d.title;
 const pubcode=x.pmKey?ixFmt(x.pmKey):fallback;
 const nlmLink=IX_URLS.nlm+'?term='+encodeURIComponent(m||d.nlmID?(m?.[1]||d.nlmID)+'[NlmId]':pubcode);
 const pubLink='https://pubmed.ncbi.nlm.nih.gov/?term='+encodeURIComponent('"'+pubcode+'"[journal]');
 const scLink=s&&/^\d+$/.test(s[1])?'https://www.scopus.com/sourceid/'+s[1]:IX_URLS.scFind;
 const fact=(name,txt,level,details,url,label)=>'<div class="ixFact"><div><b>'+name+'</b><span class="ixStatus '+level+'">'+safe(txt)+'</span></div><p>'+safe(details)+'</p>'+policyLink(url,label)+'</div>';
 const scText=s?'Source '+s[1]+' · ISSN '+ixFmt(x.scKey)+(s[3]?' · Coverage '+s[3]:''):'Check the source list using '+fallback+'.';
 const medText=m?'NLM ID '+m[1]+(x.pmKey?' · ISSN '+ixFmt(x.pmKey):' · Matched by NLM ID'):'Look up the current indexing status in the NLM Catalog.';
 const pmTxt=m?['The journal has a PubMed citation. Ongoing coverage is unverified.','Listed through MEDLINE.','Listed in the PubMed Central journal subset.','Listed through MEDLINE and the PubMed Central journal subset.'][m[2]]:'No reliable match in the NLM lists. Search for individual articles.';
 const woTxt=w?ixNames(w[1],WOS_NAMES).join(' · ')+' · ISSN '+ixFmt(x.woKey):'Check the Master Journal List using '+fallback+'.';
 return '<section class="ixDetail"><div class="ixDetailTitle"><h3>Indexing</h3><span>2026 snapshots</span></div>'+
  fact('Scopus',s?scState(x)+' · local file':'Check online',b&1?'yes':s?'old':'',scText,scLink,s?'Source profile':'Scopus Sources')+
  fact('PubMed',b&2?'Listed':m?'Citation history only':'Unverified',b&2?'yes':m?'old':'',pmTxt,pubLink,'Articles')+
  fact('MEDLINE',medState(x),b&4?'yes':'',medText,nlmLink,'NLM Catalog')+
  fact('Web of Science',w?woState(x)+' · local file':'Check online',w?'yes':'',woTxt,IX_URLS.mjl,'Master Journal List')+
  '<p class="ixDates">PubMed and MEDLINE use U.S. National Library of Medicine (NLM) data from 25–26 Dec 2026. Data may be outdated. NLM does not endorse this tool. Use the official links for the current status.</p></section>';
}
let ixDraft=null,ixRows=[];
function openIx(){
 if(searchTimer){clearTimeout(searchTimer);searchTimer=0;refresh()}
 ixDraft={indexes:state.indexes,indexLogic:state.indexLogic,collection:state.collection,includeCited:state.includeCited};
 ixRows=applyFilter(group,{...state,indexes:0,sort:'rank',dir:1}).visible;
 $('indexDialog').querySelector('details').open=false;
 previewIx();show($('indexDialog'));$('indexDialog').querySelector('.ixScroll').scrollTop=0;
}
function previewIx(){
 compactIx(ixDraft);
 $('pmScope').value=ixDraft.includeCited?'1':'0';
 $('woScope').value=String(ixDraft.collection);
 $('clearDraftIx').disabled=!ixDraft.indexes;
 switchIx('id',ixDraft);
 let n=0;const counts=[0,0,0,0];
 for(const d of ixRows){
  const mask=ixEffective(d,ixDraft);
  for(let j=0;j<4;j++)if(mask&1<<j)counts[j]++;
  if(inSources(mask,ixDraft.indexes,ixDraft.indexLogic))n++;
 }
 for(const [j,box] of [...$('draftIndexes').querySelectorAll('input')].entries()){
  box.checked=!!(ixDraft.indexes&+box.value);
  $('idN'+j).textContent=fmt(counts[j]);
 }
 $('ixResult').textContent=fmt(n)+(n===1?' journal':' journals');
}
function useIx(f,e){
 if(e.target.type!=='checkbox')return;
 f.indexes=e.target.checked?f.indexes|+e.target.value:f.indexes&~(+e.target.value);
 compactIx(f);
 if(f===state)changeSources();else previewIx();
}
$('indexChoices').onchange=e=>useIx(state,e);
$('draftIndexes').onchange=e=>useIx(ixDraft,e);
$('indexHelp').onclick=$('mobileIndex').onclick=openIx;
$('iAny').onclick=()=>{state.indexLogic='any';changeSources()};
$('iAll').onclick=()=>{state.indexLogic='all';changeSources()};
$('idAny').onclick=()=>{ixDraft.indexLogic='any';previewIx()};
$('idAll').onclick=()=>{ixDraft.indexLogic='all';previewIx()};
$('clearIndexes').onclick=()=>{state.indexes=0;compactIx(state);changeSources()};
$('clearDraftIx').onclick=()=>{ixDraft.indexes=0;previewIx()};
$('applyIx').onclick=()=>{Object.assign(state,ixDraft);$('indexDialog').close();changeSources()};
$('indexDialog').addEventListener('close',()=>{ixRows=[];ixDraft=null});
setupIx();
