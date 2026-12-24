// Workspace templates are shared with authorized studio members; PSD bytes stay private.
const builtinCategories=[
 {id:'apparel',name:'01 Apparel · الملابس',parentId:null},
 {id:'home',name:'02 Home · المنزل',parentId:null},
 {id:'accessories',name:'03 Accessories · الإكسسوارات',parentId:null},
 {id:'stickers',name:'04 Stickers · الاستيكرات',parentId:null},
 {id:'bags',name:'05 Bag · الحقائب',parentId:null},
 {id:'games',name:'06 Games · الألعاب',parentId:null},
 {id:'stationery',name:'07 Stationery · الأدوات المكتبية',parentId:null},
 {id:'mouse-pad',name:'02 mouse pad · ماوس باد',parentId:'accessories'}
];
const studioPartSize=8*1024*1024;
async function studioSnapshot(db) {
 const categories=(await db.prepare('SELECT id,name,parent_id AS parentId FROM studio_categories ORDER BY name').all()).results;
 const templates=(await db.prepare("SELECT id,name,category_id AS categoryId,filename,size,parts,status,target,replaces,updated,config FROM studio_templates WHERE status IN ('ready','archived') ORDER BY updated DESC").all()).results;
 return {categories:[...builtinCategories.filter(c=>!categories.some(x=>x.id===c.id)),...categories],templates:templates.map(t=>({...t,config:t.config?JSON.parse(t.config):{},remote:true,prepared:t.filename.endsWith('.gwmockup'),archived:t.status==='archived',thumbnailUrl:'/api/studio/thumbnail?id='+t.id}))};
}
async function studioApi(request,env,url,viewer) {
 if(!has(viewer,'studio:view'))return fail('الدور الحالي معندوش وصول للاستوديو.',403);
 const db=env.DB,route=url.pathname,id=url.searchParams.get('id');
 if(request.method==='GET') {
  if(route==='/api/studio/catalog'){await seedStudioSample(env);return reply(await studioSnapshot(db));}
  if(!/^[a-f0-9-]{36}$/.test(id||''))return fail('القالب غير موجود.',404);
  const template=await db.prepare("SELECT * FROM studio_templates WHERE id=? AND status IN ('ready','archived')").bind(id).first();
  if(!template)return fail('القالب غير موجود.',404);
  if(!env.BUCKET)return fail('مساحة القوالب غير متاحة.',503);
  let key;
  if(route==='/api/studio/thumbnail')key='studio/'+id+'/thumbnail';
  else if(route==='/api/studio/file') {
   const part=Number(url.searchParams.get('part'));
   if(!Number.isInteger(part)||part<0||part>=template.parts)return fail('جزء الملف غير موجود.',404);
   key='studio/'+id+'/'+part;
  } else return fail('المسار غير متاح.',404);
  const object=await env.BUCKET.get(key);
  if(!object)return fail('ملف القالب غير موجود.',404);
  return new Response(object.body,{headers:{'Content-Type':route.endsWith('thumbnail')?'image/png':'application/octet-stream','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }
 if(!has(viewer,'studio:edit')||request.headers.get('Origin')!==url.origin)return fail('معندكش صلاحية تعديل القوالب.',403);
 if(request.method==='PUT') {
  if(!env.BUCKET)return fail('مساحة حفظ القوالب لسه ما اتجهزتش.',503);
  const template=await db.prepare("SELECT * FROM studio_templates WHERE id=? AND status='uploading' AND creator=?").bind(id,viewer.email).first();
  if(!template)return fail('جلسة الرفع غير موجودة.',404);
  const thumb=route==='/api/studio/thumbnail',part=Number(url.searchParams.get('part'));
  if(!thumb&&(route!=='/api/studio/file'||!Number.isInteger(part)||part<0||part>=template.parts))return fail('راجع جزء الملف.');
  const limit=thumb?1024*1024:studioPartSize;
  const declared=Number(request.headers.get('Content-Length'));
  if(declared>limit)return fail('جزء الملف أكبر من الحجم المسموح.',413);
  // Every request is bounded to 8 MiB, even when the original PSD is hundreds of MiB.
  const reader=request.body?.getReader(),chunks=[];let size=0;
  if(!reader)return fail('الملف فاضي.');
  while(true){const item=await reader.read();if(item.done)break;size+=item.value.length;if(size>limit){await reader.cancel();return fail('جزء الملف أكبر من الحجم المسموح.',413);}chunks.push(item.value);}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  if(thumb){if(bytes.length<8||new DataView(bytes.buffer).getUint32(0)!==0x89504e47)return fail('صورة المعاينة غير صالحة.');}
  else {
   const expected=Math.min(studioPartSize,template.size-part*studioPartSize);
   if(size!==expected)return fail('جزء الملف ناقص. جرّب رفعه تاني.');
   if(part===0&&(size<26||(template.filename.endsWith('.gwmockup')?bytes[0]!==123:new DataView(bytes.buffer).getUint32(0)!==0x38425053)))return fail('ملف القالب غير صالح.');
  }
  await env.BUCKET.put('studio/'+id+'/'+(thumb?'thumbnail':part),bytes);
  return reply({ok:true});
 }
 if(request.method!=='POST'||!request.headers.get('Content-Type')?.startsWith('application/json'))return fail('الطريقة غير متاحة.',405);
 const raw=await request.text();if(raw.length>128000)return fail('راجع حجم البيانات.',413);
 const input=JSON.parse(raw),action=input.action;
 const categoryExists=async id=>builtinCategories.some(c=>c.id===id)||Boolean(await db.prepare('SELECT id FROM studio_categories WHERE id=?').bind(id).first());
 if(action==='category') {
  const name=field(input.name,100),parentId=field(input.parentId,60)||null,id=field(input.id,60)||crypto.randomUUID();
  if(!/^[a-zA-Z0-9-]{1,60}$/.test(id)||!name||parentId===id||parentId&&!await categoryExists(parentId))return fail('راجع اسم القسم والقسم الرئيسي.');
  if(parentId){const parent=builtinCategories.find(c=>c.id===parentId)||await db.prepare('SELECT parent_id AS parentId FROM studio_categories WHERE id=?').bind(parentId).first();if(parent?.parentId)return fail('اختار قسم رئيسي، وبعده نوع المنتج.');}
  if(builtinCategories.some(c=>c.id===id&&c.parentId!==parentId))return fail('القسم الأساسي ممكن تغيّر اسمه فقط.');
  if(await db.prepare('SELECT id FROM studio_categories WHERE parent_id=?').bind(id).first()&&parentId)return fail('القسم ده فيه منتجات فرعية ومينفعش نقله تحت منتج.');
  await db.prepare('INSERT INTO studio_categories (id,name,parent_id,updated) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,parent_id=excluded.parent_id,updated=excluded.updated').bind(id,name,parentId,Date.now()).run();
  return reply(await studioSnapshot(db));
 }
 if(action==='begin') {
  if(!env.BUCKET)return fail('مساحة حفظ القوالب غير متاحة.',503);
  const name=field(input.name,120),categoryId=field(input.categoryId,60),filename=field(input.filename,180),size=Number(input.size),replaces=field(input.replaces,60)||null;
  const prepared=/\.gwmockup$/.test(filename);
  if(!name||!await categoryExists(categoryId)||!Number.isSafeInteger(size)||size<26||size>(prepared?32*1024*1024:2*1024*1024*1024)||! /\.(?:ps[db]|gwmockup)$/.test(filename.toLowerCase()))return fail('راجع الاسم والقسم وحجم القالب.');
  if(replaces&&!await db.prepare("SELECT id FROM studio_templates WHERE id=? AND status='ready'").bind(replaces).first())return fail('القالب المراد استبداله اتغير. حدّث المكتبة.');
  const id=crypto.randomUUID(),parts=Math.ceil(size/studioPartSize);
  await db.prepare('INSERT INTO studio_templates (id,name,category_id,filename,size,parts,status,target,creator,replaces,updated) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(id,name,categoryId,filename,size,parts,'uploading',field(input.target,100)||null,viewer.email,replaces,Date.now()).run();
  return reply({id,parts,partSize:studioPartSize});
 }
 const tid=field(input.id,60),template=await db.prepare('SELECT * FROM studio_templates WHERE id=?').bind(tid).first();
 if(!template)return fail('القالب غير موجود.',404);
 if(action==='finish') {
  if(template.status!=='uploading'||template.creator!==viewer.email)return fail('جلسة الرفع غير متاحة.',409);
  for(let part=0;part<template.parts;part++){const object=await env.BUCKET.head('studio/'+tid+'/'+part);if(!object||object.size!==Math.min(studioPartSize,template.size-part*studioPartSize))return fail('الرفع مش مكتمل. الجزء '+(part+1)+' ناقص.',409);}
  if(!await env.BUCKET.head('studio/'+tid+'/thumbnail'))return fail('صورة القالب لسه ما اترفعتش.',409);
  const queries=[db.prepare("UPDATE studio_templates SET status='ready',updated=? WHERE id=?").bind(Date.now(),tid)];
  if(template.replaces)queries.push(db.prepare("UPDATE studio_templates SET status='archived',updated=? WHERE id=? AND status='ready'").bind(Date.now(),template.replaces));
  await db.batch(queries);return reply(await studioSnapshot(db));
 }
 if(!['ready','archived'].includes(template.status))return fail('القالب لسه مش جاهز.',409);
 if(action==='config') {
  const config=input.config,validId=id=>typeof id==='string'&&/^\d+(?:\.\d+)*$/.test(id),plain=value=>Boolean(value&&typeof value==='object'&&!Array.isArray(value));
  const checkMap=(value,test,max=3000)=>plain(value)&&Object.keys(value).length<=max&&Object.entries(value).every(([key,v])=>validId(key)&&test(v));
  if(!plain(config)||!checkMap(config.labels,v=>typeof v==='string'&&v.length<=100)||!checkMap(config.links,validId)||!Array.isArray(config.variants)||config.variants.length>100||!config.variants.every(v=>plain(v)&&typeof v.id==='string'&&/^[a-zA-Z0-9-]{1,60}$/.test(v.id)&&typeof v.name==='string'&&v.name.trim()&&v.name.length<=100&&checkMap(v.visibility,x=>typeof x==='boolean')&&checkMap(v.colors,x=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x))))return fail('راجع إعدادات مناطق الطباعة ونسخ المنتج.');
  if(new Set(config.variants.map(v=>v.id)).size!==config.variants.length)return fail('معرّف نسخة المنتج مكرر.');
  const extra={};
  if(config.source!==undefined){const s=config.source;if(!plain(s))return fail('مرجع القالب غير صالح.');let url;try{url=new URL(s.url);}catch{return fail('مرجع القالب غير صالح.');}if(!plain(s)||typeof s.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(s.id)||url.protocol!=='https:'||url.hostname!=='drive.google.com'||typeof s.name!=='string'||s.name.length>180||!Number.isSafeInteger(s.bytes)||s.bytes<26||s.bytes>2*1024*1024*1024)return fail('مرجع القالب غير صالح.');extra.source={id:s.id,url:url.href,name:s.name,bytes:s.bytes};}
  if(config.reviewRequired!==undefined){if(typeof config.reviewRequired!=='boolean')return fail('حالة مراجعة القالب غير صالحة.');extra.reviewRequired=config.reviewRequired;}
  if(config.mapping!==undefined){const keys=['designIds','backgroundIds','colorIds','variantGroupIds'];if(!plain(config.mapping)||!keys.every(k=>Array.isArray(config.mapping[k])&&config.mapping[k].length<=100&&config.mapping[k].every(validId)&&new Set(config.mapping[k]).size===config.mapping[k].length)||!config.mapping.designIds.length||keys.reduce((n,k)=>n+config.mapping[k].length,0)>200)return fail('راجع الطبقات المحددة للقالب.');extra.mapping=Object.fromEntries(keys.map(k=>[k,config.mapping[k]]));}
  if(config.report!==undefined){const r=config.report;if(!plain(r)||r.version!==1||r.engine!==undefined&&![1,2,3,4].includes(r.engine)||!Number.isFinite(r.checkedAt)||!['pass','warn','fail'].includes(r.status)||!Number.isInteger(r.layerCount)||r.layerCount<0||r.layerCount>3000||!Number.isInteger(r.areaCount)||r.areaCount<0||r.areaCount>100||!(r.fidelity===null||Number.isFinite(r.fidelity)&&r.fidelity>=0&&r.fidelity<=1)||!Array.isArray(r.checks)||r.checks.length>420||!r.checks.every(c=>plain(c)&&typeof c.key==='string'&&c.key.length<=120&&typeof c.label==='string'&&c.label.length<=160&&typeof c.detail==='string'&&c.detail.length<=400&&['pass','warn','fail'].includes(c.status)))return fail('تقرير فحص القالب غير صالح.');extra.report={version:r.version,...(r.engine!==undefined?{engine:r.engine}:{}),checkedAt:r.checkedAt,status:r.status,layerCount:r.layerCount,areaCount:r.areaCount,fidelity:r.fidelity,checks:r.checks.map(c=>({key:c.key,label:c.label,status:c.status,detail:c.detail}))};}
  await db.prepare('UPDATE studio_templates SET config=?,updated=? WHERE id=?').bind(JSON.stringify({labels:config.labels,links:config.links,variants:config.variants,...extra}),Date.now(),tid).run();
  return reply(await studioSnapshot(db));
 }
 if(action==='archive'||action==='restore')await db.prepare('UPDATE studio_templates SET status=?,updated=? WHERE id=?').bind(action==='archive'?'archived':'ready',Date.now(),tid).run();
 else if(action==='edit') {
  const name=field(input.name,120),categoryId=field(input.categoryId,60);
  if(!name||!await categoryExists(categoryId))return fail('راجع الاسم والقسم.');
  await db.prepare('UPDATE studio_templates SET name=?,category_id=?,target=?,updated=? WHERE id=?').bind(name,categoryId,field(input.target,100)||template.target,Date.now(),tid).run();
 } else return fail('الإجراء غير متاح.',404);
 return reply(await studioSnapshot(db));
}


async function seedStudioSample(env) {
 if(!env.BUCKET||typeof STUDIO_SAMPLE==='undefined'||!STUDIO_SAMPLE)return;
 const seed=STUDIO_SAMPLE;
 if(await env.DB.prepare('SELECT id FROM studio_templates WHERE id=?').bind(seed.id).first())return;
 const bytes=Uint8Array.from(atob(seed.fileBase64),c=>c.charCodeAt(0)),parts=Math.ceil(bytes.length/studioPartSize);
 for(let part=0;part<parts;part++)await env.BUCKET.put('studio/'+seed.id+'/'+part,bytes.subarray(part*studioPartSize,(part+1)*studioPartSize));
 await env.BUCKET.put('studio/'+seed.id+'/thumbnail',Uint8Array.from(atob(seed.thumbnailBase64),c=>c.charCodeAt(0)));
 await env.DB.prepare('INSERT OR IGNORE INTO studio_templates (id,name,category_id,filename,size,parts,status,target,creator,replaces,updated) VALUES (?,?,?,?,?,?,?,?,?,?,?)').bind(seed.id,seed.name,seed.categoryId,seed.filename,bytes.length,parts,'ready',seed.target,env.WORKSPACE_OWNER_EMAIL,null,Date.now()).run();
}
