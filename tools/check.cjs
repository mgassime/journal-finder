// Run from the repository root with node tools/check.cjs. No dependencies.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const page=read('index.html');
const references=[...page.matchAll(/(?:src|href)="((?:assets|data)\/[^"]+)"/g)].map(m=>m[1]);
assert.ok(references.length>=11);
for(const f of references){
 const full=path.join(root,f);assert.ok(fs.statSync(full).size<25*1024*1024);
 if(f.endsWith('.js'))new Function(read(f));
}
const unpack=name=>{
 const s=read('data/'+name+'.js').match(/\.textContent="([A-Za-z0-9+/]+=*)";/);
 assert.ok(s,'Missing '+name+' data');return zlib.gunzipSync(Buffer.from(s[1],'base64')).toString('utf8');
};
const catalog=JSON.parse(page.match(/id="catMap">([^<]+)</)[1]);
const data=unpack('journals').trim().split('\n').map(JSON.parse);
const mod=Function(read('assets/profile.js')+'\n'+read('assets/model.js')+'\nreturn {installProfiles,pcRank,band,profileExport,profileColumns,makeModel,installIndexes,installEvidence,groupRows,applyFilter,categoryTotals,ixNames}')();
mod.installIndexes(JSON.parse(unpack('indexing')));mod.installEvidence(JSON.parse(unpack('publishing')));

const ix=JSON.parse(unpack('indexing')),fees=JSON.parse(unpack('publishing'));
assert.deepEqual(fs.readdirSync(path.join(root,'data')).sort(),['indexing.js','journals.js','profiles.js','publishing.js']);
assert.deepEqual(ix.sc,[]);assert.deepEqual(ix.wo,[]);
assert.equal(ix.pm.length,38156);assert.ok(ix.pm.every(e=>e.length===3&&Number.isInteger(e[2])&&e[2]>=0&&e[2]<=3));
assert.ok(Object.values(fees.map).every(e=>e.length===9&&!e[1]&&!e[2]&&!e[3]));
assert.equal(Object.keys(fees.eligibility).length,0);
const seen=new Set();
for(const row of data){
 assert.ok(row.length===20&&!row.slice(11,15).some(Boolean));
 assert.ok(row[4].split('; ').every(s=>['OpenAlex','Crossref','DOAJ','NLM'].includes(s)));
 for (const code of row[5].split('; ').filter(Boolean)){
  assert.ok(/^[0-9]{4}-[0-9]{3}[X0-9]$/.test(code));seen.add(code);
 }
}
const [reference,...profiles]=unpack('profiles').trim().split('\n').map(JSON.parse);
mod.installProfiles([reference,...profiles]);
const db=mod.makeModel({headers:[],rows:data,fromDirectory:true},catalog,{});
assert.equal(db.list.length,276702);
const area='Medicine',card='Cardiology and Cardiovascular Medicine';
const med=mod.groupRows(db,area,new Set()),cv=mod.groupRows(db,area,new Set([card]));
const filter=(list,indexes,indexLogic='all',opts={})=>mod.applyFilter(list,{indexes,indexLogic,...opts}).visible;
assert.equal(med.length,44919);
assert.equal(cv.length,2790);
assert.equal(filter(db.list,9,'any').length,0);
assert.equal(filter(db.list,0,'any',{routes:1}).length,14650);
const e=cv.find(d=>d.issn.includes('1471-2261'));
assert.equal(e.title,'BMC Cardiovascular Disorders');
assert.equal(e.indexInfo.pm[1],'100968539');assert.equal(e.indexMask,6);
assert.ok(e.routeBase&64);assert.ok(!(e.routeBase&1));
assert.ok(filter(cv,6,'all',{routes:1}).every(d=>d.raw[16]==='No'&&d.raw[17]==='No'));
assert.equal(filter(cv,6,'all').length,filter(cv,4).length);
assert.ok(filter(cv,6,'any').length>=filter(cv,6,'all').length);
assert.ok(filter(cv,2,'any',{includeCited:true}).length>=filter(cv,2).length);
const readCSV=Function('self',read('assets/workbook.js')+'\nreturn parseCSV;')({});
const sample='Journal title,Areas,Categories,Sources,ISSNs,Scopus status,Web of Science Core Collection\nExample,Medicine,Cardiology and Cardiovascular Medicine,OpenAlex,1471-2261,Active,SCIE';
const local=mod.makeModel(readCSV(new TextEncoder().encode(sample)),catalog,{});
assert.equal(local.list[0].indexMask,15);
for(const arr of [db.list,med,cv]){
 console.log({total:arr.length,PubMed:filter(arr,2).length,MEDLINE:filter(arr,4).length,waiver:filter(arr,0,'any',{routes:64}).length,free:filter(arr,0,'any',{routes:1}).length});
}
console.log('Passed. Bundled records contain no restricted list fields. Checked '+seen.size+' distinct ISSNs.');
const {rankDirectory}=require('./ranks.cjs');
const fresh=profiles.map(p=>p.slice(0,4));
const recalculated=rankDirectory(data,fresh,catalog);
assert.equal(fresh.length,data.length);
assert.equal(recalculated.n,78276);
assert.deepEqual(recalculated.groups,reference.groups);
let nRanked=0;
for(const [j,p]of profiles.entries()){
 const row=data[j],a=p[2],b=p[3];
 assert.equal(p[0],row[8]);assert.equal(p[1],row[10]);
 assert.equal(p[4],fresh[j][4]);assert.equal(p[5],fresh[j][5]);assert.deepEqual(p[6],fresh[j][6]);
 if(p[6].length)nRanked++;
 assert.ok(!a||a.length===13&&a[9].length===10);assert.ok(!b||b.length===11);
 for(const link of [a?.[7],...(b?b.slice(5,9):[])].filter(Boolean)){
  const u=new URL(link);assert.ok(u.protocol==='https:'&&!u.username&&!u.password);
  assert.ok(!/[?&](token|password|secret|access_token|auth|apikey|email)=/i.test(link));
 }
}
assert.equal(nRanked,78269);
assert.equal(mod.band(75),1);assert.equal(mod.band(50),2);assert.equal(mod.band(25),3);assert.equal(mod.band(24.99),4);
assert.equal(e.primary.r,144);assert.equal(e.primary.n,971);assert.equal(e.jq,1);
assert.equal(e.global,7632);assert.equal(e.oaH,96);assert.equal(e.i10,2936);assert.equal(e.weeks,19);
assert.equal(e.oaShare,100);
assert.equal(mod.profileExport(e).length,mod.profileColumns.length);
const choose=opts=>filter(cv,0,'any',opts);
assert.deepEqual([1,2,3,4,0].map(jq=>choose({jq:String(jq)}).length),[243,243,241,244,1819]);
assert.equal(choose({jq:'top'}).length,486);
assert.equal(choose({minPct:75}).length,243);
assert.ok(choose({minI10:2000,tongue:'English',feeUnit:'USD',feeLimit:3500,minMean:'2',minShare:60,minH:95,maxWeeks:19}).includes(e));
assert.ok(!choose({maxWeeks:18}).includes(e));
assert.ok(!choose({feeUnit:'USD',feeLimit:3250}).includes(e));
const filtered=filter(cv,6,'all',{jq:'1',search:'1471-2261'});assert.equal(filtered[0]?.primary.r,144);
console.log('Full ranking recomputation passed, including specialty quartiles, coverage, links, prices and filters.');
assert.equal(new Set(Object.values(ix.catalog)).size,42192);
assert.deepEqual([1,2,4,16].map(mask=>filter(db.list,0,'any',{mask}).length),[217114,186260,23809,42192]);
for (const [idx,n] of [[8,217114],[9,186260],[10,23809]])assert.equal(new Set(data.map(x=>x[idx]).filter(Boolean)).size,n);
assert.equal(filter(db.list,0,'any',{missingKey:'issn'}).length,96885);
assert.equal(filter(db.list,0,'any',{missingKey:'publisher'}).length,77176);
assert.equal(filter(db.list,0,'any',{missingKey:'subject'}).length,50203);
assert.ok(filter(db.list,0,'any',{missingKey:'issn'}).some(x=>x.global));
assert.ok(filter(db.list,0,'any',{missingKey:'fee'}).every(x=>!(x.routeBase&1)));
console.log('All source identifiers represented. Cardiology + both NLM indexes + no fees:',filter(cv,6,'all',{routes:1}).length);
