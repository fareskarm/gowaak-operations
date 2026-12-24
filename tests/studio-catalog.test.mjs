import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFile,readdir} from 'node:fs/promises';
import worker from '../dist/server/index.js';
function setup(){
 const db=new DatabaseSync(':memory:');
 function prepare(sql,params=[]){const stmt=db.prepare(sql);return {bind:(...p)=>prepare(sql,p),first:async()=>stmt.get(...params)||null,all:async()=>({results:stmt.all(...params)}),run:async()=>stmt.run(...params)};}
 const objects=new Map(),env={WORKSPACE_OWNER_EMAIL:'owner@example.test',DB:{prepare,batch:async items=>{for(const item of items)await item.run();}},BUCKET:{put:async(k,v)=>objects.set(k,v),head:async k=>objects.has(k)?{size:objects.get(k).length}:null,get:async k=>objects.has(k)?{body:objects.get(k)}:null}};
 async function api(path,input,method='POST',email='owner@example.test',origin='https://test.gowaak.test'){
  const headers={'Origin':origin,'Content-Type':input instanceof Uint8Array?'application/octet-stream':'application/json'};
  if(email)Object.assign(headers,{'oai-authenticated-user-id':email,'oai-authenticated-user-email':email});
  const response=await worker.fetch(new Request('https://test.gowaak.test/api/studio/'+path,{method,headers,body:method==='GET'?undefined:input instanceof Uint8Array?input:JSON.stringify(input)}),env);
  return {status:response.status,response,json:()=>response.json()};
 }
 return {db,env,objects,api};
}
test('studio files, permissions, category edits, bounded uploads, replacement, and recovery',async()=>{
 const {db,api,objects}=setup();for(const file of (await readdir('drizzle')).filter(x=>x.endsWith('.sql')).sort())db.exec(await readFile('drizzle/'+file,'utf8'));
 assert.equal((await api('catalog',null,'GET',null)).status,403);
 db.exec(`INSERT INTO roles VALUES ('reader','reader','["studio:view"]'); INSERT INTO members VALUES ('reader@example.test','Reader','reader',1);`);
 assert.equal((await api('catalog',null,'GET','reader@example.test')).status,200);
 assert.equal((await api('catalog',{action:'category',name:'No'},'POST','reader@example.test')).status,403);
 assert.equal((await api('catalog',{action:'category',name:'No'},'POST','owner@example.test','https://elsewhere.test')).status,403);
 const catalog=await (await api('catalog',null,'GET')).json();assert.equal(catalog.categories.length,8);const baselineObjects=objects.size;
 assert.equal(catalog.templates.filter(t=>t.prepared).length,1);
 let result=await (await api('catalog',{action:'category',name:'قماش'})).json();const root=result.categories.find(c=>c.name==='قماش');assert.ok(root.id);
 result=await (await api('catalog',{action:'category',name:'تيشيرت',parentId:root.id})).json();const child=result.categories.find(c=>c.name==='تيشيرت');
 assert.equal((await api('catalog',{action:'category',name:'تداخل زائد',parentId:child.id})).status,400);
 const bytes=new Uint8Array(30);bytes.set([56,66,80,83]);
 async function upload(replaces){const started=await (await api('catalog',{action:'begin',name:'قالب',categoryId:child.id,filename:'test.psd',size:30,replaces})).json();
  assert.equal((await api('catalog',{action:'finish',id:started.id})).status,409);
  assert.equal((await api('file?id='+started.id+'&part=0',new Uint8Array(29),'PUT')).status,400);
  assert.equal((await api('file?id='+started.id+'&part=0',bytes,'PUT')).status,200);
  assert.equal((await api('thumbnail?id='+started.id,new Uint8Array([137,80,78,71,13,10,26,10]),'PUT')).status,200);
  assert.equal((await api('catalog',{action:'finish',id:started.id})).status,200);return started.id;}
 const old=await upload();const replacement=await upload(old);
 const config={labels:{'0.1':'السطح'},links:{'1.1':'0.1'},variants:[{id:'round-white',name:'دائري أبيض',visibility:{'0':true,'1':false},colors:{'0.2':'#ffffff'}}]};
 assert.equal((await api('catalog',{action:'config',id:replacement,config})).status,200);
 const saved=(await (await api('catalog',null,'GET')).json()).templates.find(t=>t.id===replacement).config;assert.deepEqual(saved,config);
 const inspected={...config,mapping:{designIds:['0.1'],backgroundIds:['0'],colorIds:['2'],variantGroupIds:[]},report:{version:1,engine:2,checkedAt:Date.now(),status:'warn',layerCount:5,areaCount:1,fidelity:.03,checks:[{key:'area:0.1',label:'السطح',status:'pass',detail:'تجربة استبدال'}]}};
 assert.equal((await api('catalog',{action:'config',id:replacement,config:inspected})).status,200);
 assert.deepEqual((await (await api('catalog',null,'GET')).json()).templates.find(t=>t.id===replacement).config,inspected);
 assert.equal((await api('catalog',{action:'config',id:replacement,config:{...inspected,mapping:{...inspected.mapping,designIds:['bad']}}})).status,400);
 assert.equal((await api('catalog',{action:'config',id:replacement,config:{...inspected,report:{...inspected.report,checks:[{key:'bad',label:'bad',status:'unknown',detail:''}]}}})).status,400);
 assert.equal((await api('catalog',{action:'config',id:replacement,config},'POST','reader@example.test')).status,403);
 assert.equal((await api('catalog',{action:'config',id:replacement,config:{variants:[{id:'bad',name:'bad',colors:{'0':'script'}}]}})).status,400);

 let templates=(await (await api('catalog',null,'GET')).json()).templates;
 assert.equal(templates.find(t=>t.id===old).archived,true);assert.equal(templates.find(t=>t.id===replacement).archived,false);
 assert.equal((await api('file?id='+old+'&part=0',null,'GET')).status,200,'old project template remains available');
 assert.equal((await api('file?id='+old+'&part=0',null,'GET',null)).status,403,'private file stays authenticated');
 assert.equal((await api('catalog',{action:'restore',id:old})).status,200);
 assert.equal((await api('catalog',{action:'edit',id:replacement,name:'اسم جديد',categoryId:'accessories',target:'1.2'})).status,200);
 assert.equal((await api('catalog',{action:'archive',id:replacement})).status,200);
 assert.equal(objects.size,baselineObjects+4);
 const preparedBytes=new TextEncoder().encode('{"width":2,"height":2,"children":[]}');
 const prepared=await (await api('catalog',{action:'begin',name:'نسخة خفيفة',categoryId:child.id,filename:'prepared.gwmockup',size:preparedBytes.length})).json();
 assert.ok(prepared.id);assert.equal((await api('file?id='+prepared.id+'&part=0',preparedBytes,'PUT')).status,200);
 await api('thumbnail?id='+prepared.id,new Uint8Array([137,80,78,71,13,10,26,10]),'PUT');assert.equal((await api('catalog',{action:'finish',id:prepared.id})).status,200);
 const withSource={...inspected,reviewRequired:true,source:{id:'file-1',url:'https://drive.google.com/file/d/file-1/view',name:'original.psd',bytes:100}};
 assert.equal((await api('catalog',{action:'config',id:prepared.id,config:withSource})).status,200);
 assert.deepEqual((await (await api('catalog',null,'GET')).json()).templates.find(t=>t.id===prepared.id).config,withSource);
 assert.equal((await api('catalog',{action:'config',id:prepared.id,config:{...withSource,source:null}})).status,400);
 assert.equal((await api('catalog',{action:'config',id:prepared.id,config:{...withSource,source:{...withSource.source,url:'https://elsewhere.test/file'}}})).status,400);
 assert.equal((await api('catalog',{action:'begin',name:'Huge',categoryId:child.id,filename:'large.gwmockup',size:33*1024*1024})).status,400);
 db.close();
});
