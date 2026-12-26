'use strict';
const viewCols={
 rank:[['title','Journal title','name'],['percentile','Specialty','jfield','Best matching Journal Finder quartile and rank. Sort by specialty percentile.'],['mean','2-yr mean','jmean','OpenAlex two-year citation average'],['global','Global','jglobal','Global Journal Finder rank'],['oaH','H-index','jh'],['i10','i10','ji10'],['oaShare','OA %','jopen','Open-access share of recorded publications']],
 publish:[['title','Journal title','name'],['weeks','Weeks','jspeed','Mean weeks from submission to publication'],['','APC','jprice'],['','Review','jreview'],['','Languages','jlang'],['','License','jlicense']],
 trends:[['title','Journal title','name'],['annual','Publications','jline','Annual publications 2021–2025, sorted by 2025'],['annualCited','Citations','jline','Annual citations 2021–2025, sorted by 2025'],['oaShare','OA %','jopen'],['global','Global','jglobal']],
 directory:[['title','Journal title','name'],['','Publication fees','jprice'],['sources','Sources','memberships'],['access','Access','oa']]
};
function prepareView(){
 const mode=state.mode;
 document.querySelectorAll('[data-panel]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.panel===mode)));
 $('ranking').dataset.mode=mode;
 $('jHeaders').innerHTML=viewCols[mode].map(([k,n,cls,title])=>'<th class="'+cls+'" scope="col" title="'+safe(title||n)+'">'+(k?'<button data-sort="'+k+'">'+n+svg('arrow-up-down')+'</button>':n)+'</th>').join('')+'<th class="go"><span class="sr">Details</span></th>';
 $('viewHint').textContent=mode==='trends'?'2021–2025 · latest counts shown':mode==='publish'?'DOAJ timing · list prices':mode==='rank'?'Independent quartiles':'About the data';
 $('sortMobile').innerHTML=[['global','Global rank'],['percentile','Specialty percentile'],['mean','2-year mean'],['title','Journal title'],['oaH','H-index'],['i10','i10-index'],['oaShare','Open access %'],['weeks','Weeks to publication'],['annual','2025 publications'],['annualCited','2025 citations'],['sources','Number of sources'],['access','Access']].map(([v,t])=>opt(v,t)).join('');
}
function jScale(d,j){
 const y=d.profile?.[2]?.[9];
 if(!y)return 'Missing';
 const series=jYears.map((yr,i)=>y[2*i+j]);
 if(series.every(v=>v==null))return 'Missing';
 const max=Math.max(...series,1);
 return '<div class="spark sp'+j+'" title="'+series.map((v,i)=>jYears[i]+' · '+dText(v)).join(' / ')+'">'+series.map(v=>'<i class="'+(v==null?'blank':'')+'" style="height:'+(v==null?5:Math.max(5,100*v/max))+'%"></i>').join('')+'<b>'+dText(series[4])+'</b></div>';
}
function jRow(d,i){
 const pub=d.pub||'Publisher missing',s=d.primary;
 const a=d.profile?.[2],b=d.profile?.[3],mode=state.mode;
 const route=d.routeBase&1?'No fees':d.routeBase&64?'Waiver policy':'';
 const small=(v,cls)=>'<span class="'+cls+'">'+safe(v)+'</span>';
 const inline=mode==='rank'?(s?'<span class="qPhone">'+badge(s.q)+'</span>':''):'';
 let name='<td class="name"><button type="button" dir="auto" aria-haspopup="dialog">'+inline+safe(d.title)+'</button><small title="'+safe(pub)+'" dir="auto">'+safe(pub)+'</small>'+(d.raw[18]?.startsWith('Crossref title')?'<span class="typeCheck">Title record · type unconfirmed</span>':'')+rowIndexes(d)+
 (state.routes?routeBadges(d):route?'<span class="jcost">'+safe(route)+'</span>':'')+
 (mode==='rank'&&s?'<span class="compactSpecialty">'+safe(s.name)+' · '+fmt(s.r)+' / '+fmt(s.n)+'</span>':'')+
 '<span class="phoneInfo">'+safe(mode==='publish'?[pLabel(d.profile,2),pLabel(d.profile,0),pLabel(d.profile,1)].filter(Boolean).join(' · '):mode==='directory'?labelsFor[d.mask]:'')+'</span></td>';
 const td=(key,html)=>'<td class="'+key+'">'+html+'</td>';
 const numeric=(key,v)=>td(key,dText(v));
 const share=td('jopen',asPct(d.oaShare));
 const global=numeric('jglobal',d.global);
 function one(k){const t=pLabel(d.profile,k);return '<div class="cut2" title="'+safe(t)+'">'+safe(t||'Missing')+'</div>'}
 let other='';
 if(mode==='rank'){
  const spec=s?'<span class="jsQ" title="'+safe(s.name+' · Rank '+fmt(s.r)+' of '+fmt(s.n)+' · Percentile '+pcDisplay(s.pct))+'">'+badge(s.q)+'<small>'+fmt(s.r)+' / '+fmt(s.n)+'</small></span>':'<span class="unrated">Unranked</span>';
  other=td('jfield',spec)+td('jmean',decimal(d.mean))+global+numeric('jh',d.oaH)+numeric('ji10',d.i10)+share;
 }else if(mode==='publish'){
  const price=d.listPrice?d.listPrice.split('; ').map(v=>safe(v)).join('<br>'):d.raw[16]==='No'?'No APC':'Missing';
  other=numeric('jspeed',d.weeks)+td('jprice',price)+td('jreview',one(2))+td('jlang',one(0))+td('jlicense',one(1));
 }else if(mode==='trends'){
  other=td('jline',jScale(d,0))+td('jline',jScale(d,1))+share+global;
 }else{
  other=feeText(d).replace('feeCell','jprice')+td('memberships',tagRows[d.mask])+td('oa',accessTag(d.ac));
 }
 return '<tr data-row="'+i+'">'+name+other+td('go',svg('chevron-right'))+'</tr>';
}
function openMethods(){
 if(state.mode==='directory'&&!$('detail').open){show($('about'));return}
 show($('methods'));
}
function bindProfiles(){
 $('allRecords').onclick=()=>reset(true);
 $('panelTabs').onclick=e=>{
  const k=e.target.closest('[data-panel]')?.dataset.panel;
  if(!k||state.mode===k)return;
  state.mode=k;prepareView();updateList()
 };
 $('jHeaders').onclick=e=>{const b=e.target.closest('button[data-sort]');if(b)sortBy(b.dataset.sort)};
 $('viewHint').onclick=openMethods;
 $('feeLimit').oninput=()=>{$('feeUnit').required=!!$('feeLimit').value};
 $('detailData').addEventListener('click',e=>{if(e.target.closest('[data-method]'))show($('methods'))});
 $('qHelp').onclick=()=>show($('methods'));
 $('showMethod').onclick=()=>show($('methods'));
}
