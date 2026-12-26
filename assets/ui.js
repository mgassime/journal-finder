const $=id=>document.getElementById(id);
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=k=>'<svg class="icon" aria-hidden="true"><use href="#i-'+k+'"/></svg>';
const opt=(v,t)=>'<option value="'+safe(v)+'">'+safe(t)+'</option>';
const home=JSON.parse($('catMap').textContent);

const FILE='Master_Journals_2026.xlsx',mobile=window.matchMedia('(max-width:980px)');
const state={cats:new Set()};
let db,source,group=[],view=[],visibleCats=[],painted=0,toastTimer,jobID=0,searchTimer,totals,extras;
const feeNames={none:'No APC or other fees',No:'No APC reported',Yes:'APC reported',unknown:'No APC data'};
function message(text,ms=5000){$('toast').textContent=text;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,ms);}
function sourceInfo(){
 $('sourceLabel').textContent=source.kind==='snapshot'?'Built-in data':source.kind==='auto'?'Folder workbook':source.kind==='csv'?'CSV loaded':'Excel loaded';
 $('fileName').textContent=source.name;$('allRecords').textContent='All '+fmt(db.list.length)+' records';
 const skipped=db.skipped;
 $('fileInfo').textContent=fmt(db.list.length)+' directory records across '+(db.areas.size-Number(db.areas.has('Unclassified')))+' subject areas and '+(db.cats.size-Number(db.cats.has('Unclassified')))+' categories. '+(source.kind==='snapshot'?'Using the included journal data.':source.kind==='auto'?'Loaded from the same folder.':'Opened on this device.')+(skipped>0?' Skipped '+fmt(skipped)+' repeated journal keys.':'');
 $('restore').hidden=source.kind==='snapshot';
 $('edition').textContent=source.kind==='snapshot'?'Open edition':'Local file';
}
const applyLocal=function(){
 const flags={sj:db.list.some(x=>x.mask&8),rank:db.list.some(x=>x.sjr!=null),sc:db.list.some(x=>x.indexInfo?.sc),wo:db.list.some(x=>x.indexInfo?.wo)};
 db.flags=flags;
 let cl=document.body.classList;
 cl.toggle('withRanks',flags.rank);cl.toggle('withCountry',db.countries.some(c=>c!=='Unspecified'));cl.toggle('withSjr',flags.sj);
 $('sourceChoices').querySelector('.src3').hidden=!flags.sj;
 let num=2;
 for(const [bit,present] of [[1,flags.sc],[8,flags.wo]]){
  const box=$('indexChoices').querySelector('[value="'+bit+'"]');
  box.parentElement.hidden=!present;box.disabled=!present;
  $('draftIndexes').querySelector('input[value="'+bit+'"]').closest('.ixGroup').hidden=!present;
  if(present)num++
 }
 $('indexChoices').style.setProperty('--ixN',num);
 for(const el of $('sortMobile').options)el.hidden=['rank','sjr','quartile','h'].includes(el.value)&&!flags.rank;
 $('quartile').parentElement.hidden=false;
 for(const el of $('access').options)el.hidden=['standard','diamond'].includes(el.value)&&!db.legacy;
};
function setData(data,meta){
 const fresh=makeModel(data,home,extras);
 if(!fresh.list.length||!fresh.areas.size||!fresh.cats.size)throw Error('This file has no usable journals.');
 db=fresh;source=meta;
 $('area').innerHTML=opt('','All subject areas')+byName(db.areas.keys()).map(s=>opt(s,s==='Unclassified'?'Missing subject':s)).join('');
 $('country').innerHTML=opt('','All countries and territories')+db.countries.map(s=>opt(s,s==='Unspecified'?'Missing country':s)).join('');
 $('basis').innerHTML=opt('','All methods')+db.bases.map(s=>opt(s,s)).join('');
 $('sourceChoices').innerHTML=SOURCES.map((s,i)=>'<label class="sourceCheck src'+i+'" title="Include journals listed in '+s+'"><input type="checkbox" value="'+(1<<i)+'" aria-label="'+s+'"><span class="tick">'+svg('check')+'</span><span class="srcname">'+s+'</span><span id="sn'+i+'" class="srcN"></span></label>').join('');
 applyLocal();$('preload').hidden=true;$('workspace').hidden=false;sourceInfo();reset();
}
function reset(all=false){
 if(!db)return;
 clearTimeout(searchTimer);
 Object.assign(state,{indexes:0,indexLogic:'any',collection:0,includeCited:false,author:VALID_AUTHOR,routes:0,hideExtras:false,publishers:new Set(),area:all!==true&&db.areas.has('Medicine')?'Medicine':'',logic:'any',sourceLogic:'any',mask:0,catSearch:'',search:'',access:'',quartile:'',min:'',country:'',basis:'',fee:'',sort:db.list.some(d=>d.global)?'global':'title',mode:'rank',jq:'',dir:1,page:1,size:25});
 for(const k of fields)state[k]='';prepareView();
 state.cats.clear();
 $('area').value=state.area;$('area').title=state.area||'All subject areas';$('access').value='';$('quartile').value='';$('search').value='';$('catSearch').value='';$('size').value='25';
 rebuild(true);
}
function drawSources(counts){
 const multi=nflags[state.mask]>1;
 $('clearSources').disabled=!state.mask;
 $('sAny').setAttribute('aria-pressed',String(state.sourceLogic==='any'));
 $('sAll').setAttribute('aria-pressed',String(state.sourceLogic==='all'));
 $('sAll').disabled=$('sAny').disabled=!multi;
 $('sourceMode').title=multi?'Match any or all of the selected sources':'Choose two or more sources to change the match mode';
 for(const [i,box] of [...$('sourceChoices').querySelectorAll('input')].entries()){
  box.checked=!!(state.mask & (1<<i));
  const label=box.parentElement;
  label.classList.toggle('chosen',box.checked);
  $('sn'+i).textContent=fmt(counts[i]);
  label.title=SOURCES[i]+' has '+fmt(counts[i])+' journals matching the other filters';
 }
}
function changeSources(){
 if(nflags[state.mask]<2)state.sourceLogic='any';
 totals=categoryTotals(db,state.area,state.mask,state.sourceLogic,state);updateCats();refresh();
}
function updateCats(toTop=false){
 const n=state.cats.size,needle=normalize(state.catSearch);
 const list=visibleCats.filter(c=>!needle||normalize(c).includes(needle));
 $('categoryCount').textContent=n?fmt(n)+' selected':fmt(visibleCats.length);
 $('areaTotal').textContent=fmt(totals.n);
 $('clearCats').disabled=n===0&&!state.catSearch;
 $('every').setAttribute('aria-pressed',String(!n));
 $('catMobileN').hidden=!n;$('catMobileN').textContent=n;
 $('matchBox').hidden=n<2;
 $('any').setAttribute('aria-pressed',state.logic==='any'?'true':'false');
 $('all').setAttribute('aria-pressed',state.logic==='all'?'true':'false');
 $('selSummary').textContent=n?(n===1?'1 category selected':n+' selected, matching '+state.logic):'Select one or more categories';
 const scroll=$('catList').scrollTop,focus=document.activeElement;
 const key=focus?.dataset?.cat;
 $('catList').innerHTML=list.map(c=>{
  const used=state.cats.has(c),index=visibleCats.indexOf(c);
  return '<label class="category'+(used?' selected':'')+'"><input class="sr" type="checkbox" data-cat="'+index+'" value="'+safe(c)+'" '+(used?'checked':'')+'><span class="tick">'+svg('check')+'</span><span>'+safe(c)+'</span><span class="cnt">'+fmt(totals.counts.get(c)||0)+'</span></label>';
 }).join('')||'<div class="no-cats">No categories match your search.</div>';
 $('catList').scrollTop=toTop?0:scroll;
 if(key!=null)$('catList').querySelector('[data-cat="'+key+'"]')?.focus({preventScroll:true});
}
function rebuild(toTop=false){
 if(state.cats.size<2)state.logic='any';
 visibleCats=areaCats(db,state.area);
 group=groupRows(db,state.area,state.cats,state.logic);
 if(toTop||!totals)totals=categoryTotals(db,state.area,state.mask,state.sourceLogic,state);
 updateCats(toTop);refresh();
}
function removeChip(key,t){return '<button class="chip" data-remove="'+safe(key)+'" aria-label="Remove '+safe(t)+'">'+safe(t)+svg('x')+'</button>';}
function renderChips(){
 const tags=[...state.cats].map(c=>removeChip('cat'+visibleCats.indexOf(c),c)),extra=[];
 if(state.country)extra.push(removeChip('country',state.country));
 if(state.basis)extra.push(removeChip('basis',state.basis));
 ixChips(tags);updatePubTags(tags);
 if(state.fee)extra.push(removeChip('fee',feeNames[state.fee]));
 if(state.min!=='')extra.push(removeChip('min','SJR ≥ '+state.min));
 fieldChips(extra);
 $('filterCount').textContent=extra.length;$('filterCount').hidden=!extra.length;
 $('more').classList.toggle('active',extra.length>0);
 $('chips').hidden=!tags.length&&!extra.length;
 $('chips').innerHTML=(state.cats.size>1?'<span class="logicLabel">'+(state.logic==='all'?'All of':'Any of')+'</span>':'')+tags.join('')+extra.join('');
 $('access').classList.toggle('active',!!state.access);
 $('quartile').classList.toggle('active',!!state.jq);
}
function stats(){
 const total=view.length;let open=0,free=0,charge=0;
 for (const d of view){
  if(d.ac==='open'||d.ac==='diamond')open++;
  if(d.routeBase&1)free++;else if(d.raw[16]==='Yes'||d.raw[17]==='Yes')charge++;
 }
 $('totalCount').textContent=fmt(total);$('openCount').textContent=fmt(open);$('diamondCount').textContent=fmt(free);
 $('openPct').textContent=total?(100*open/total).toFixed(1)+'%':'';
 $('diamondPct').textContent=total?(100*free/total).toFixed(1)+'%':'';
 const counts=[0,0,0,0,0];for(const d of view)counts[d.jq||0]++;
 const keys=[['Q1',counts[1],'#09866b'],['Q2',counts[2],'#3864d3'],['Q3',counts[3],'#9760c9'],['Q4',counts[4],'#cf813c'],['N/A',counts[0],'#b8c3d6']];
 $('graphic').innerHTML=keys.filter(v=>v[1]).map(([label,n,c])=>'<span style="--tint:'+c+';flex:'+n+'" title="'+label+' · '+fmt(n)+'"></span>').join('')||'<span style="--tint:#eaf0f7;flex:1"></span>';
 $('legend').innerHTML=keys.map(([label,n,c])=>'<span style="--tint:'+c+'" title="'+label+' · '+fmt(n)+'"><i></i>'+label+'<b>'+fmt(n)+'</b></span>').join('');
 $('applyCats').textContent='Show '+fmt(total);
}
function refresh(){
 state.page=1;const result=applyFilter(group,state);view=result.visible;drawSources(result.counts);drawIndexes(result.indexCounts);
 stats();renderChips();updateList();
}
function badge(q){return '<span class="badge q'+q+'" title="'+valueLabel(q)+'">'+(q?'Q'+q:'Missing')+'</span>';}
function accessTag(ac){
 const icon={diamond:'gem',open:'lock-open',unknown:'circle-help'}[ac];
 return '<span class="access '+ac+'" title="'+accessLabels[ac]+'" aria-label="'+accessLabels[ac]+'">'+(icon?svg(icon):'')+({open:'Open',diamond:'Diamond',standard:'Missing',unknown:'Missing'}[ac])+'</span>';
}
const tagRows=labelsFor.map((text,i)=>'<div class="tags">'+SOURCES.map((label,j)=>i&(1<<j)?'<span class="stag src'+j+'">'+label+'</span>':'').join('')+'</div>');
function feeText(d){
 const known=d.raw[16]==='Yes'||d.raw[17]==='Yes';
 const status=d.routeBase&1?'No fees':known?'Fees reported':'Missing';
 return '<td class="feeCell">'+('<span class="charge '+(d.routeBase&1?'free':known?'paid':'')+'" title="'+safe(feeSummary(d))+'">'+status+'</span>')+(d.routeBase&64?'<small>Waiver policy</small>':'')+'</td>';
}
function oneRow(d,i){return jRow(d,i)}
function pageCount(){return state.size?Math.max(1,Math.ceil(view.length/state.size)):1;}
function pageButton(n,text,label,disabled=false,current=false){
 return '<button data-page="'+n+'" aria-label="'+label+'"'+(current?' aria-current="page"':'')+(disabled?' disabled':'')+'>'+text+'</button>';
}
function pagination(start,end){
 const p=state.page,last=pageCount();
 let h=pageButton(p-1,svg('chevron-left'),'Previous page',p===1);
 const ns=new Set([1,last]);for(let j=Math.max(1,p-1);j<=Math.min(last,p+1);j++)ns.add(j);
 if(p===1&&last>=3)ns.add(3);if(p===last&&last>2)ns.add(last-2);if(last<=5)for(let j=1;j<=last;j++)ns.add(j);
 let prev=0;
 for(const j of [...ns].sort((a,b)=>a-b)){
  if(j>prev+1)h+='<span>…</span>';
  h+=pageButton(j,fmt(j),'Page '+j,false,p===j);
  prev=j;
 }
 h+=pageButton(p+1,svg('chevron-right'),'Next page',p===last);
 $('pages').innerHTML=h;$('pages').hidden=last===1;
 $('range').innerHTML=view.length?state.size?'<b>'+fmt(start+1)+'–'+fmt(end)+'</b> of '+fmt(view.length):'<b>'+fmt(view.length)+'</b> journals':'0 journals';
}
function maybeAppend(){
 const el=$('scroll');
 if(state.size||painted>=view.length||el.scrollHeight-el.scrollTop-el.clientHeight>1300)return;
 const end=Math.min(painted+100,view.length);let content='';
 for(let i=painted;i<end;i++)content+=oneRow(view[i],i);painted=end;
 $('body').insertAdjacentHTML('beforeend',content);
}
function updateList(){
 const n=view.length,p=state.page,sz=state.size;
 const from=sz?(p-1)*sz:0,end=Math.min(from+(sz||100),n);
 let html='';for(let i=from;i<end;i++)html+=oneRow(view[i],i);
 $('body').innerHTML=html;painted=end;
 $('scroll').scrollTop=0;$('empty').hidden=n!==0;$('export').disabled=n===0;
 $('sortMobile').value=state.sort;
 $('dirMobile').innerHTML=svg(state.dir===1?'arrow-up':'arrow-down');
 for(const b of document.querySelectorAll('[data-sort]')){
  const active=b.dataset.sort===state.sort;
  if(active)b.parentNode.setAttribute('aria-sort',state.dir===1?'ascending':'descending');else b.parentNode.removeAttribute('aria-sort');
  b.querySelector('use').setAttribute('href','#i-'+(active?(state.dir===1?'arrow-up':'arrow-down'):'arrow-up-down'));
 }
 pagination(from,end);
}
function sortBy(k){
 state.dir=k===state.sort?-state.dir:['sjr','h','sources','percentile','mean','oaH','i10','oaShare','annual','annualCited'].includes(k)?-1:1;state.sort=k;
 state.page=1;view=applyFilter(group,state).visible;updateList();
}
function show(dialog){
 if(!dialog.open)dialog.showModal();dialog.scrollTop=0;
}

function details(d){
 const r=d.raw,sc=d.sc,df=v=>num(v)==null?'Missing':fmt(num(v));
 const pair=(k,v)=>'<dt>'+safe(k)+'</dt><dd>'+safe(v==null||v===''?'Missing':v)+'</dd>';
 const metric=(t,v)=>'<div><small>'+t+'</small><strong>'+safe(v)+'</strong></div>';
 let info='<div class="detail-tags">'+tagRows[d.mask]+accessTag(d.ac)+'</div>';
 info+='<h2 id="detailTitle" dir="auto">'+safe(d.title)+'</h2><p class="description">'+safe(d.pub||'Publisher missing')+'</p>';
 if(d.sjr!=null||sc)info+='<div class="numbers">'+metric('Local SJR rank',d.rank?fmt(d.rank):'Missing')+metric('SJR 2025',decimal(d.sjr))+metric('Local H-index',df(d.h))+'</div>';
 if(d.nlmID&&/^[a-zA-Z0-9]+$/.test(d.nlmID))info+='<div class="routeLinks">'+policyLink('https://www.ncbi.nlm.nih.gov/nlmcatalog/?term='+encodeURIComponent(d.nlmID+'[NlmId]'),'NLM Catalog')+'</div>';
 if(r[18])info+='<p class="reviewMsg">'+safe(r[18])+'</p>';
 info+=profileBlock(d)+ixPanel(d)+routePanel(d);
 info+='<h3>Subjects</h3><p class="sublabel"><b>'+safe(d.basis)+'</b> &nbsp; '+safe(Object.hasOwn(classifyInfo,d.basis)?classifyInfo[d.basis]:'')+'</p>';
 for(const cat of [...d.categories].sort((a,b)=>Number(state.cats.has(b))-Number(state.cats.has(a))||cmp(a,b))){
  const c=db.cats.get(cat),pos=c.ranks.get(d.index);
  if(!db.flags.rank){info+='<div class="line"><span><small>'+safe(c.area||d.areas.join(', '))+'</small>'+safe(cat)+'</span></div>';continue}
  info+='<div class="line"><span><small>'+safe(c.area||d.areas.join(', '))+'</small>'+safe(cat)+'</span><span class="position">'+(pos?fmt(pos)+' / '+fmt(c.ranked):'Unranked')+'</span>'+badge(d.quartiles?.get(cat)||0)+'</div>';
 }
 if(d.sjr!=null)info+='<p class="sublabel">Positions use all scored journals in each category.</p>';
 const publisherGroup=db.publishers.byName.get(d.pub);
 info+='<h3>Journal information</h3><dl>'+pair('Publisher',d.pub)+(publisherGroup?.names.length>1?pair('Publisher group',publisherGroup.name):'')+pair('Subject areas',d.areas.join('; '))+pair('ISSNs',d.issn)+pair('ISSN-L',r[6])+pair('Journal key',d.id)+pair('Classification',d.basis);
 if(r[18])info+=pair('Record review',r[18]);
 if(sc)info+=pair('Country',sc[20])+pair('Region',sc[21])+pair('Coverage',sc[23])+pair('Overall SCImago rank',df(sc[0]))+pair('Best quartile',valueLabel(d.best));
 info+='</dl><h3>Access and fees</h3><dl>'+pair('Access',accessLabels[d.ac])+pair('Publication fees (DOAJ)',feeSummary(d))+pair('DOAJ reports an APC',r[16])+pair('Other fees in DOAJ',r[17])+'</dl><p class="sublabel feeNote">Missing indicates unavailable data. Confirm current charges with the publisher.</p>';
 info+='<h3>Source records</h3><dl>';
 for(let i=0;i<SOURCES.length;i++)if(d.mask&(1<<i))info+=pair(SOURCES[i]+' ID',i===4?d.nlmID:r[8+i]);
 if(r[15])info+=pair('DOAJ subjects',r[15]);
 info+='</dl>';
 if(sc){
  info+='<h3>SCImago publication metrics</h3><dl>';
  for(const j of [11,12,13,14,15,16,17,18,19])info+=pair(j===18?'Female authors (%)':prevSchema[j].replace('3years','3 years').replace('2years','2 years'),num(sc[j])==null?'Missing':j>=16&&j<=18?num(sc[j]).toFixed(2):df(sc[j]));
  info+='</dl>'
 }
 const link=(label,url)=>'<a class="button outline" href="'+safe(url)+'" target="_blank" rel="noopener noreferrer">'+safe(label)+svg('external-link')+'</a>';
 const firstID=i=>split(r[i])[0]||'';
 let links='';
 if(/^\d+$/.test(firstID(11)))links+=link('SCImago','https://www.scimagojr.com/journalsearch.php?q='+firstID(11)+'&tip=sid');
 if(/^S\d+$/.test(firstID(8)))links+=link('OpenAlex','https://openalex.org/'+firstID(8));
 if(/^[a-f0-9]{32}$/i.test(firstID(10)))links+=link('DOAJ','https://doaj.org/toc/'+firstID(10));
 const issn=firstID(5);
 if(r[9]&&/^\d{4}-?\d{3}[\dX]$/i.test(issn))links+=link('Crossref metadata','https://api.crossref.org/journals/'+issn);
 if(!r[11]&&(issn||d.title!=='Missing'))links+=link('Check SCImago','https://www.scimagojr.com/journalsearch.php?q='+encodeURIComponent(issn||d.title));
 if(links)info+='<div class="links">'+links+'</div>';
 $('detailData').innerHTML=info;show($('detail'));
}
function side(open){
 if(!mobile.matches)open=false;
 $('side').classList.toggle('reveal',open);$('shade').hidden=!open;
 document.body.style.overflow=open?'hidden':'';
 document.querySelector('.main').inert=open;document.querySelector('.top').inert=open;
 if(open){$('side').setAttribute('role','dialog');$('side').setAttribute('aria-modal','true');$('closeCats').focus();}
 else{$('side').removeAttribute('role');$('side').removeAttribute('aria-modal');if(mobile.matches)$('showCats').focus();}
}

function csvCell(v){
 if(v==null)return '';
 if(typeof v==='number')return String(v);
 const text=String(v);return '"'+(/^[\s\u0000-\u001f]*[=+\-@]/.test(text)?"'":'')+text.replaceAll('"','""')+'"';
}
function csvParts(data,rows,selection){
 const cols=[...data.headers,'Local SJR rank','Local SJR quartile','Local H-index','Country','Access status','Source match','Category match','Publisher group','Publication fees (DOAJ)','Available routes to check','Waiver policy URL','Journal fee page','Author instructions','Selected publishing routes',...IX_HEADERS,...profileColumns];
 const ixChoice=selection.indexes?(selection.indexLogic||'any')+' of '+ixSelections(selection).join('; '):'All journals';
 const keep=cols.map((s,i)=>[s,i]).filter(([s,i])=>(data.flags?.sj||![11,12,13,14,20,21,22,23].includes(i))&&(data.flags?.sc||!s.startsWith('Scopus '))&&(data.flags?.wo||!(/^(Web of Science |WoS )/.test(s)))).map(([s,i])=>i);
 const project=row=>keep.map(i=>csvCell(row[i]==null||row[i]===''?'Missing':row[i]));
 let buffer=project(cols).join(',')+'\r\n';
 const out=['\uFEFF'];
 const bysource=selection.mask?selection.sourceLogic+' of '+namesFor(selection.mask).join('; '):'All sources';
 const bycat=selection.cats.size?selection.logic+' of '+[...selection.cats].join('; '):selection.area||'All subject areas';
 for(const d of rows){
  buffer+=project([...d.raw,d.rank,d.q?'Q'+d.q:'',d.h,d.sc?.[20],accessLabels[d.ac],bysource,bycat,data.publishers.byName.get(d.pub)?.name,feeSummary(d),...routeCSV(d,selection),...ixCSV(d,ixChoice),...profileExport(d)]).join(',')+'\r\n';
  if(buffer.length>600000){out.push(new TextEncoder().encode(buffer));buffer=''}
 }
 if(buffer)out.push(buffer);return out;
}
function exportCSV(){
 if(!view.length)return;
 const b=new Blob(csvParts(db,view,state),{type:'text/csv;charset=utf-8;'});
 const a=document.createElement('a');a.href=URL.createObjectURL(b);
 const topic=state.cats.size===1?[...state.cats][0]:state.area||'All';
 a.download='Journal_Finder_'+topic.replace(/[^a-zA-Z0-9]+/g,'_')+'_'+view.length+'.csv';
 document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
 message('Exported '+fmt(view.length)+' matching journals.',3000);
}
