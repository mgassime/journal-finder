'use strict';
// Rank stable peer groups once, before visitors apply filters. Inputs come from the public snapshot.
// A profile starts with [OpenAlex ID, DOAJ ID, OpenAlex fields, DOAJ fields].
function rankDirectory(rows,profiles,categoryMap){
 const groups=Object.keys(categoryMap).filter(s=>s!=='Unclassified').sort().map(s=>[s,categoryMap[s],0]);
 const ids=new Map(groups.map(([name],i)=>[name,i]));
 const perGroup=groups.map(()=>[]);
 const pool=[];
 for(let i=0;i<rows.length;i++){
  const a=profiles[i][2];
  profiles[i].length=4;
  profiles[i].push(null,null,[]);
  if(!a||!Number.isFinite(a[0])||a[0]<0)continue;
  const history=a[9];
  if((history[4]||0)+(history[6]||0)<20||!(history[8]>0))continue;
  pool.push(i);
 }
 pool.sort((x,y)=>profiles[y][2][0]-profiles[x][2][0]);
 for(const i of pool){
  for(const cat of new Set(rows[i][2].split('; '))){
   const k=ids.get(cat);
   if(k!==undefined)perGroup[k].push(i);
  }
 }
 function rank(list,k){
  for(let i=0,j=0;i<list.length;i=j){
   const s=profiles[list[i]][2][0];
   for(j=i+1;j<list.length&&profiles[list[j]][2][0]===s;j++){}
   for(let l=i;l<j;l++){
    const p=profiles[list[l]];
    if(k<0){p[4]=i+1;p[5]=j-i}
    else p[6].push(k,i+1,j-i);
   }
  }
 }
 rank(pool,-1);
 perGroup.forEach((v,k)=>{groups[k][2]=v.length;if(v.length>=20)rank(v,k)});
 return {groups,n:pool.length};
}
module.exports={rankDirectory};
