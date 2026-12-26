function policyLink(url,text){
 if(!url||!/^https:\/\/[^\/\s?#]+/i.test(url))return '';
 return '<a target="_blank" rel="noopener noreferrer" href="'+safe(url)+'">'+safe(text)+svg('external-link')+'</a>';
}
function routeSetup(){
 $('author').innerHTML=$('routeLocation').innerHTML=opt('*','All locations');
 $('evidenceLinks').innerHTML=policyLink('https://doaj.org/terms/','DOAJ terms')+policyLink('https://help.openalex.org/access/pricing/','OpenAlex license')+policyLink('https://www.crossref.org/documentation/retrieve-metadata/rest-api/rest-api-metadata-license-information/','Crossref metadata')+policyLink('https://www.nlm.nih.gov/databases/download.html','NLM data conditions');
}
function routeStatus(tags){
 const bits=state.routes||0,selected=routeSet.filter(r=>bits&r.bit);
 $('author').value=state.author;
 for(const box of $('routeQuick').querySelectorAll('input'))box.checked=!!(+box.value&bits);
 $('clearRoutes').disabled=!bits;
 const moreCount=selected.length;
 for(const [id,n]of [['otherRoutes',moreCount],['mobileRoutes',selected.length]]){
  const el=$(id);el.classList.toggle('active',n>0);el.querySelector('b').hidden=!n;el.querySelector('b').textContent=n;
 }
 if(!bits)return;
 if(selected.length>1)tags.push('<span class="routeOr">Any selected route</span>');
 for(const r of selected){
  if(window.matchMedia('(max-width: 700px)').matches)tags.push(removeChip('route'+r.bit,r.name));
 }
 const cues=[];
 if(bits===1)cues.push('DOAJ reports no APC or other fees');
 if(bits&64)cues.push('Waivers may be partial');
 if(state.hideExtras)cues.push('Known extra fees excluded');
 if(cues.length)tags.push('<button class="feeHelp routeHint" data-routes title="Review publishing routes">'+svg('info')+safe(cues.join('  ·  '))+'</button>');
}
function routeBadges(d){
 if(!state.routes)return '';
 const hit=routeFlags(d,state.author)&state.routes;
 const txt=routeSet.filter(r=>(r.bit&hit)&&!(r.bit===64&&(hit&18))).map(r=>r.label);
 return '<span class="rowRoute">'+safe(txt.slice(0,2).join(' · '))+(d.raw[17]==='Yes'?'<em>Other fees reported</em>':'')+'</span>';
}
function routePanel(d){
 const e=d.proof,b=d.routeBase;
 const note=(label,s)=>'<div class="routeNote"><b>'+safe(label)+'</b><p>'+safe(s)+'</p></div>';
 let content=note(feeSummary(d),b&1?'DOAJ reports no APC and no other publication fees. Confirm the current author instructions.':d.raw[16]==='Yes'?'An article processing charge is listed. Confirm the current amount and any additional fees.':'Confirm current charges directly with the publisher.');
 if(b&64)content+=note('Waiver policy listed','The journal may offer a partial or full waiver. Check the eligibility requirements for your country, institution and article type.');
 if(b&32)content+=note('Subscribe to Open','Check whether library support covers the current volume.');
 if(d.raw[17]==='Yes')content+=note('Other charges reported','A waiver may leave additional costs to pay.');
 const links=e?[policyLink(e[8],'Author instructions'),policyLink(e[7],'Journal fees'),policyLink(e[6],'Waiver terms')].join(''):'';
 return '<section class="routeDetail"><h3>Publishing options</h3>'+content+(links?'<div class="routeLinks">'+links+'</div>':'')+'</section>';
}
let modeRows=[],draftRoutes=0;
function openRoutes(){
 if(searchTimer){clearTimeout(searchTimer);searchTimer=0;refresh()}
 draftRoutes=state.routes||0;
 $('routeLocation').value=state.author;$('omit').checked=state.hideExtras;
 modeRows=applyFilter(group,{...state,routes:0,sort:'rank',dir:1}).visible;
 $('routeList').innerHTML=routeSet.map(r=>'<label class="routeChoice"><input type="checkbox" aria-label="'+safe(r.name)+'" value="'+r.bit+'"><span class="tick">'+svg('check')+'</span><span><b>'+safe(r.name)+'</b><small>'+safe(r.help)+'</small></span><span class="routeQty" id="qty'+r.bit+'"></span></label>').join('');
 previewRoutes();$('routeList').scrollTop=0;show($('routeDialog'));
}
function previewRoutes(){
 const code=$('routeLocation').value,omit=$('omit').checked;
 const counts=Array(7).fill(0);let n=0;
 for(const d of modeRows){
  if(omit&&d.raw[17]==='Yes')continue;
  const flags=routeFlags(d,code);
  for(let i=0;i<7;i++)if(flags&(1<<i))counts[i]++;
  if(flags&draftRoutes)n++;
 }
 $('routeMatches').textContent=fmt(draftRoutes?n:modeRows.length)+((draftRoutes?n:modeRows.length)===1?' journal':' journals');
 $('draftClear').disabled=!draftRoutes;
 $('omit').disabled=!draftRoutes;
 for(const [i,box] of [...$('routeList').querySelectorAll('input')].entries()){
  box.checked=!!(draftRoutes&+box.value);
  $('qty'+box.value).textContent=fmt(counts[Math.log2(+box.value)]);
 }
}
function setRoutes(bits,hide=state.hideExtras){
 state.routes=bits;state.hideExtras=!!bits&&hide;
 changeSources();
}
$('routeQuick').onchange=e=>{const k=+e.target.value;setRoutes(e.target.checked?state.routes|k:state.routes&~k)};
$('author').onchange=e=>{state.author=e.target.value;changeSources()};
$('otherRoutes').onclick=$('mobileRoutes').onclick=openRoutes;
$('clearRoutes').onclick=()=>setRoutes(0);
$('routeList').onchange=e=>{const k=+e.target.value;draftRoutes=e.target.checked?draftRoutes|k:draftRoutes&~k;previewRoutes()};
$('routeLocation').onchange=$('omit').onchange=previewRoutes;
$('anyFree').onclick=()=>{draftRoutes=33;$('omit').checked=true;previewRoutes()};
$('draftClear').onclick=()=>{draftRoutes=0;$('omit').checked=false;previewRoutes()};
$('routeApply').onclick=()=>{state.author=$('routeLocation').value;$('routeDialog').close();setRoutes(draftRoutes,$('omit').checked)};
$('routeDialog').addEventListener('close',()=>{modeRows=[]});
