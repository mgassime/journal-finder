let draft=new Set(),pubStats=null,pubSelectedOnly=false,pubLimit=75,pubOpen=new Set(),pubClosed=new Set();
function selectedPubs(){
 return publisherChoices(db.publishers,state.publishers);
}
function updatePubTags(tags){
 const choices=selectedPubs(),n=choices.length;
 $('pubBadge').hidden=!n;$('pubBadge').textContent=fmt(n);
 $('pubButton').classList.toggle('active',!!n);
 $('pubButton').title=n?choices.slice(0,10).map(c=>c.label).join(', ')+(n>10?'…':''):'Find and select publishers';
 if(n>3)tags.push('<button class="chip" data-edit="publishers">'+svg('building-2')+fmt(n)+' publishers</button>');
 else choices.forEach((choice,i)=>tags.push(removeChip('pub'+i,choice.label)));
 routeStatus(tags);
}
function openPublishers(){
 if(searchTimer){clearTimeout(searchTimer);searchTimer=0;refresh()}
 const rows=applyFilter(group,{...state,publishers:null,sort:'rank',dir:1}).visible;
 pubStats=publisherStats(db.publishers,rows);
 draft=new Set(state.publishers);pubSelectedOnly=false;$('pubSearch').value='';
 resetPubView();show($('publishers'));$('pubSearch').focus({preventScroll:true});
}
function resetPubView(){
 pubLimit=75;pubOpen.clear();pubClosed.clear();renderPublishers(true);
}
function renderPublishers(top=false,focusKey=''){
 const field=$('pubList'),offset=field.scrollTop,index=db.publishers;
 const choices=publisherChoices(index,draft);
 const results=publisherResults(index,pubStats,draft,$('pubSearch').value,pubSelectedOnly);
 let total=0;
 if(!draft.size)total=pubStats.total;else for(const raw of draft)total+=pubStats.count.get(raw)||0;
 $('pubMatches').textContent=fmt(total)+(total===1?' journal':' journals');
 $('pubSelectedN').textContent=fmt(choices.length);
 $('pubClear').disabled=!draft.size;
 $('pubAll').setAttribute('aria-pressed',String(!pubSelectedOnly));
 $('pubChosen').setAttribute('aria-pressed',String(pubSelectedOnly));
 const rowHTML=(node,name,slot,n,checked,mixed,expanded,grouped)=>{
  const id=node.id,role=slot<0?'g':'m',key=role+id+(slot>=0?'-'+slot:'');
  const desc=grouped?'<small>'+fmt(node.names.length)+' names'+(node.hint?' · '+safe(node.hint):'')+'</small>':'';
  const toggle=grouped?'<button aria-label="'+(expanded?'Collapse ':'Expand ')+safe(name)+'" class="hint pubExpand" data-open="'+id+'" data-focus="e'+id+'" aria-expanded="'+expanded+'" title="Choose individual names">'+svg('chevron-down')+'</button>':'';
  return '<div class="pubRow'+(slot>=0?' pubChild':'')+(checked||mixed?' pubChecked':'')+'">'+
  '<label><input type="checkbox" data-focus="'+key+'" data-pub="'+id+'" data-slot="'+slot+'" aria-label="'+safe(name)+(grouped?' group':'')+'" '+(checked?'checked ':'')+(mixed?'data-mixed="1" ':'')+'>'+
  '<span class="tick">'+svg('check')+'</span><span class="pubText"><span dir="auto">'+safe(name)+'</span>'+desc+'</span>'+
  '<span class="pubN" title="Journals matching your other filters">'+fmt(n)+'</span></label>'+toggle+'</div>';
 };
 let html='';
 for(const {node,n,names,aliasHit} of results.slice(0,pubLimit)){
  const grouped=node.names.length>1;
  let picked=0;for(const raw of node.names)if(draft.has(raw))picked++;
  const full=picked===node.names.length;
  const partialOnly=pubSelectedOnly&&!full;
  const expanded=grouped&&(pubOpen.has(node.id)||((aliasHit||partialOnly)&&!pubClosed.has(node.id)));
  html+=rowHTML(node,node.name,-1,n,full,picked>0&&!full,expanded,grouped);
  if(expanded){
   const sorted=names.filter(s=>!partialOnly||draft.has(s)).sort((a,b)=>(pubStats.count.get(b)||0)-(pubStats.count.get(a)||0)||cmp(a,b));
   for(const raw of sorted){
    html+=rowHTML(node,pubName(raw),node.names.indexOf(raw),pubStats.count.get(raw)||0,draft.has(raw),false,false,false);
   }
  }
 }
 if(!html)html='<div class="no-cats">'+(pubSelectedOnly&&!draft.size?'No publishers selected. Choose All to browse.':!pubStats.total&&!draft.size?'No journals match your other filters. Try broadening them.':'No matching publishers. Try another name or broaden your filters.')+'</div>';
 if(pubLimit<results.length)html+='<button id="pubNext" class="text-btn" data-next="true">Show more publishers</button>';
 field.innerHTML=html;
 for(const el of field.querySelectorAll('input[data-mixed]'))el.indeterminate=true;
 field.scrollTop=top?0:offset;
 if(focusKey)field.querySelector('[data-focus="'+focusKey+'"]')?.focus({preventScroll:true});
}
$('pubButton').onclick=openPublishers;
$('pubSearch').oninput=resetPubView;
$('pubSearch').onkeydown=e=>{
 if(e.key==='Escape'&&e.target.value){e.preventDefault();e.target.value='';resetPubView()}
 if(e.key==='Enter')e.preventDefault();
};
$('pubAll').onclick=()=>{pubSelectedOnly=false;$('pubSearch').value='';resetPubView()};
$('pubChosen').onclick=()=>{pubSelectedOnly=true;$('pubSearch').value='';resetPubView()};
$('pubClear').onclick=()=>{draft.clear();pubSelectedOnly=false;$('pubSearch').value='';resetPubView()};
$('pubList').onclick=e=>{
 const el=e.target.closest('button');if(!el)return;
 if(el.dataset.next){pubLimit+=75;renderPublishers();return}
 if(el.dataset.open!=null){
  const id=+el.dataset.open,expanded=el.getAttribute('aria-expanded')==='true';
  if(expanded){pubOpen.delete(id);pubClosed.add(id)}else{pubClosed.delete(id);pubOpen.add(id)}
  renderPublishers(false,el.dataset.focus);
 }
};
$('pubList').onchange=e=>{
 const el=e.target.closest('input[data-pub]');if(!el)return;
 const node=db.publishers.catalog[+el.dataset.pub],slot=+el.dataset.slot;
 for(const raw of slot===-1?node.names:[node.names[slot]]){if(el.checked)draft.add(raw);else draft.delete(raw)}
 renderPublishers(false,el.dataset.focus)
};
$('pubApply').onclick=()=>{state.publishers=new Set(draft);$('publishers').close();changeSources()};
$('publishers').addEventListener('close',()=>{pubStats=null;draft.clear();$('pubList').replaceChildren()});
