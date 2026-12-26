function encodedBytes(id){
 const blob=$(id).textContent.trim(),a=new Uint8Array(Math.trunc(blob.length*.75));
 let n=0;
 for(let j=0;j<blob.length;j+=262144){
  const str=atob(blob.slice(j,j+262144));
  for(let i=0;i<str.length;i++)a[n++]=str.charCodeAt(i)
 }
 return a.subarray(0,n);
}
async function loadData(file){
 const job=++jobID;const initial=!db;
 const postpone=()=>new Promise(r=>setTimeout(r,0));
 let last=performance.now();
 async function progress(what,n){
  if(job!==jobID)throw Error('Replaced by another file');
  if(performance.now()-last>90||n==null){
   last=performance.now();
   const el=initial?$('loadText'):$('readStatus');
   if(el)el.textContent=what+(n?' · '+fmt(n):'…');
   await postpone();
  }
 }
 if(!initial){$('busy').hidden=false;$('readStatus').textContent='Reading your file…';}
 try{
  let name='OpenAlex · Crossref · DOAJ · NLM',kind='snapshot',bytes,input;
  if(file){
   if(!/\.(xlsx|csv)$/i.test(file.name))throw Error('Please select an .xlsx or .csv file.');
   if(file.size>150000000)throw Error('Choose a master workbook or CSV below 150 MB.');
   name=file.name;kind=/\.csv$/i.test(name)?'csv':'xlsx';bytes=new Uint8Array(await file.arrayBuffer());
  }
  if(jobID!==job)return;
  if(!research){
   await progress('Preparing rankings and publication profiles');
   const pr=await loadBytes(encodedBytes('proData'),'snapshot',progress);
   if(job!==jobID)return;
   installProfiles(pr.rows);setupProfileFilters();$('proData').textContent='';
  }
  if(!ixBook)installIndexes(JSON.parse(await collect(byteStream(encodedBytes('ixData'),'gzip'))));
  if(!routeBook.oa){installEvidence(JSON.parse(await collect(byteStream(encodedBytes('policies'),'gzip'))));routeSetup()}
  if(!extras)extras=Object.create(null);
  if(bytes){
   try{input=await loadBytes(bytes,kind,progress)}
   catch(e){if(kind!=='auto')throw e;kind='snapshot';message('Unable to read the folder workbook. Showing the built-in data.',7000)}
   bytes=null
  }
  if(jobID!==job)return;
  if(!input)input=await loadBytes(encodedBytes('snapshot'),'snapshot',progress);
  if(jobID!==job)return;
  await progress('Organizing journals and categories');
  if(jobID!==job)return;
  setData(input,{kind,name});
  if(!initial)message('Loaded '+fmt(db.list.length)+' records from '+(kind==='snapshot'?'the built-in copy':name)+'.',3500);
 }catch(e){
  if(jobID!==job)return;
  if(!db){$('preload').innerHTML='<strong>Unable to open the data</strong><p>'+safe(e.message)+'</p><button class="button outline" id="tryOpen">Open Excel</button>';$('tryOpen').onclick=()=>$('picker').click();}
  else message(e.message||'Could not read the file. Your previous list is unchanged.',7000);
 }finally{if(jobID===job)$('busy').hidden=true}
}
$('sourceChoices').onchange=e=>{
 if(e.target.type!=='checkbox')return;
 const bit=Number(e.target.value);
 state.mask=e.target.checked?state.mask|bit:state.mask&~bit;changeSources()
};
$('sAny').onclick=()=>{state.sourceLogic='any';changeSources()};
$('sAll').onclick=()=>{state.sourceLogic='all';changeSources()};
$('clearSources').onclick=()=>{state.mask=0;changeSources()};
$('area').onchange=e=>{
 state.area=e.target.value;$('area').title=state.area||'All subject areas';state.cats.clear();state.logic='any';
 state.catSearch='';$('catSearch').value='';rebuild(true);if(mobile.matches)side(true);
};
$('catList').onchange=e=>{
 const el=e.target.closest('input[data-cat]');if(!el)return;
 if(el.checked)state.cats.add(el.value);else state.cats.delete(el.value);
 rebuild();
};
$('every').onclick=$('clearCats').onclick=()=>{state.cats.clear();state.catSearch='';$('catSearch').value='';rebuild(true);};
$('catSearch').oninput=e=>{state.catSearch=e.target.value;updateCats(true)};
$('any').onclick=()=>{state.logic='any';rebuild()};
$('all').onclick=()=>{state.logic='all';rebuild()};
$('search').oninput=e=>{state.search=e.target.value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{searchTimer=0;refresh()},80)};
$('search').onkeydown=e=>{if(e.key==='Enter'){clearTimeout(searchTimer);searchTimer=0;refresh();}};
$('quartile').onchange=e=>{state.jq=e.target.value;refresh()};
$('access').onchange=e=>{state.access=e.target.value;refresh()};
$('reset').onclick=$('emptyReset').onclick=reset;
$('more').onclick=()=>{$('country').value=state.country;$('basis').value=state.basis;$('fee').value=state.fee;$('minimum').value=state.min;showProfileFilters(state);show($('advanced'))};
$('moreForm').onsubmit=e=>{e.preventDefault();state.country=$('country').value;state.basis=$('basis').value;state.fee=$('fee').value;state.min=$('minimum').value;readProfileFilters();$('advanced').close();changeSources()};
$('clearAdvanced').onclick=()=>{$('country').value='';$('basis').value='';$('fee').value='';$('minimum').value='';showProfileFilters({});$('moreForm').requestSubmit()};
$('chips').onclick=e=>{
 if(e.target.closest('[data-routes]')){openRoutes();return}
 if(e.target.closest('[data-edit]')){openPublishers();return}
 const tag=e.target.closest('[data-remove]');if(!tag)return;
 const id=tag.dataset.remove;
 if(id==='ixPub'||id==='ixWo'){if(id==='ixPub')state.includeCited=false;else state.collection=0;changeSources();return}
 if(id.startsWith('route')){setRoutes(state.routes&~Number(id.slice(5)));return}
 if(id.startsWith('cat')){state.cats.delete(visibleCats[Number(id.slice(3))]);rebuild()}
 else if(id.startsWith('pub')){const choice=selectedPubs()[Number(id.slice(3))];if(choice)for(const raw of choice.values)state.publishers.delete(raw);changeSources()}
 else{state[id]='';if(id==='feeUnit')state.feeLimit='';changeSources()}
};
$('sortMobile').onchange=e=>sortBy(e.target.value);
$('dirMobile').onclick=()=>sortBy(state.sort);
$('scroll').addEventListener('scroll',maybeAppend,{passive:true});
$('body').onclick=e=>{const row=e.target.closest('tr[data-row]');if(row)details(view[+row.dataset.row])};
$('pages').onclick=e=>{const el=e.target.closest('[data-page]');if(!el||el.disabled)return;state.page=+el.dataset.page;updateList()};
$('size').onchange=e=>{state.size=+e.target.value;state.page=1;updateList()};
$('showCats').onclick=()=>side(true);
$('closeCats').onclick=$('shade').onclick=$('applyCats').onclick=()=>side(false);
mobile.addEventListener('change',()=>{if(!$('shade').hidden)side(false)});
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>b.closest('dialog').close();
document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{
 if(e.target!==d)return;const r=d.getBoundingClientRect();
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
}));
$('info').onclick=$('qHelp').onclick=()=>{if(db)show($('about'))};
$('restore').onclick=()=>{$('about').close();loadData()};
$('import').onclick=()=>$('picker').click();
$('picker').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)loadData(f)};
$('export').onclick=()=>{if(searchTimer){clearTimeout(searchTimer);refresh()}exportCSV()};
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]'))return;
 if(e.key==='Escape'&&!$('shade').hidden){e.preventDefault();side(false)}
 if(e.key==='/'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName)&&db){
  e.preventDefault();$($('shade').hidden?'search':'catSearch').focus();
 }
});
let dragLevel=0;
window.addEventListener('dragenter',e=>{if(Array.from(e.dataTransfer?.types||[]).includes('Files')){e.preventDefault();dragLevel++;$('drop').hidden=false}});
window.addEventListener('dragover',e=>{e.preventDefault()});
window.addEventListener('dragleave',()=>{dragLevel=Math.max(0,dragLevel-1);if(!dragLevel)$('drop').hidden=true});
window.addEventListener('drop',e=>{
 e.preventDefault();$('drop').hidden=true;dragLevel=0;const f=e.dataTransfer?.files[0];
 if(f){document.querySelector('dialog[open]')?.close();if(!$('shade').hidden)side(false);loadData(f)}
});
bindProfiles();
loadData();
