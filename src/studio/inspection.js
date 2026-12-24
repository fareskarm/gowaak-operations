import {allLayers,mockup,canvas} from './render.js';
import {ancestors,effectivelyHidden} from './mockup-model.js';

import {isSceneColor} from './material-colors.js';

const designName=/design|artwork|print|replace|your|here|body|surface|^top$|تصميم|طباعة|سطح|جناب/i;
const decoration=/logo|watermark|copyright|لوجو|شعار/i;
const editableLogo=/your\s+logo|replace.{0,12}logo|logo.{0,18}double.click|شعارك/i;
const backgroundName=/background|backdrop|^bg\b|wall|خلفية/i;
function variantLabel(name){const clean=name.replace(/^\d+[\s.-]+/,'').replace(/\s*-\s*move or hide this group.*/i,'').trim();return ({ROUND:'دائري',SQUARE:'مربع','SOFT CYLINDER':'أسطواني ناعم','MIEXD 3 POUFS':'البوفات الثلاثة','MIXED 3 POUFS':'البوفات الثلاثة'})[clean.toUpperCase()]||clean.slice(0,100);}
const supported=new Set(['normal','pass through','multiply','screen','overlay','darken','lighten','color dodge','color burn','linear burn','linear dodge','hard light','soft light','difference','exclusion','hue','saturation','color','luminosity']);
export function validArea(node){
 if(node.children)return false;
 if(!node.placed)return Boolean(node.image&&node.width>0&&node.height>0);
 const p=node.placed,t=p.transform;if(!(p.width>0&&p.height>0)||t?.length!==8||!t.every(Number.isFinite))return false;
 let twice=0;for(let i=0;i<4;i++){const j=(i+1)%4;twice+=t[i*2]*t[j*2+1]-t[j*2]*t[i*2+1];}return Math.abs(twice)>.001;
}
function coverage(n,doc){if(n.placed?.transform?.length===8){const t=n.placed.transform,x=t.filter((_,i)=>i%2===0),y=t.filter((_,i)=>i%2);return (Math.max(...x)-Math.min(...x))*(Math.max(...y)-Math.min(...y))/(doc.width*doc.height);}return (n.width||0)*(n.height||0)/(doc.width*doc.height);}
export function detectTemplate(doc,saved){
 const nodes=allLayers(doc),smart=nodes.filter(n=>n.placed&&validArea(n)&&(!decoration.test(n.name)||editableLogo.test(n.name))),named=smart.filter(n=>designName.test(n.name));
 const byId=new Map(nodes.map(n=>[n.id,n]));
 const visiblePrint=smart.some(n=>designName.test(n.name)&&!n.hidden&&!n.ancestorsHidden);
 const areas=smart.filter(n=>{
  if(!named.length)return true;
  if(visiblePrint&&n.hidden&&!n.mask&&!n.id.includes('.')&&!/optional|all.over/i.test(n.name))return false;
  if(/\b(?:background|editable cutout mask|model cutout)\b/i.test(n.name))return false;
  if(!designName.test(n.name)&&isSceneColor(n,byId))return false;
  const t=n.placed.transform;
  if(n.opacity===0||[0,1].some(i=>{const axis=[t[i],t[i+2],t[i+4],t[i+6]];return Math.max(...axis)<=0||Math.min(...axis)>=(i?doc.height:doc.width);}))return false;
  return designName.test(n.name)||coverage(n,doc)>=.03;
 });
 const backgrounds=nodes.filter(n=>!n.children&&!n.placed&&backgroundName.test(n.name)&&coverage(n,doc)>.35);
 const colors=nodes.filter(n=>!n.children&&!n.placed&&!backgrounds.includes(n)&&!isSceneColor(n,byId)&&Boolean(n.fillColor||(/colou?r|frame|لون|إطار|برواز/i.test(n.name)&&n.image))&&!/shadow|highlight|contrast|noise|ظل|إضاءة/i.test(n.name)&&!decoration.test(n.name));
 const groups=nodes.filter(n=>n.children&&areas.some(a=>ancestors(a.id).includes(n.id)));
 const variants=groups.filter(n=>{const parent=ancestors(n.id).at(-1)||'';const siblings=groups.filter(other=>(ancestors(other.id).at(-1)||'')===parent);return siblings.length>1&&siblings.some(s=>s.hidden);});
 const proposed={designIds:areas.map(n=>n.id),backgroundIds:backgrounds.map(n=>n.id),colorIds:colors.map(n=>n.id),variantGroupIds:variants.map(n=>n.id)};
 const mapping=saved?Object.fromEntries(Object.keys(proposed).map(key=>[key,[...new Set((saved[key]||[]).filter(id=>nodes.some(n=>n.id===id)))]])):proposed;
 return {mapping,uncertain:!mapping.designIds.length||(!saved&&!named.length),excluded:nodes.filter(n=>n.placed&&!areas.includes(n)).map(n=>n.id)};
}
export function mappedTemplate(doc,config={}){
 const detected=detectTemplate(doc,config.mapping);
 // Migrate machine-selected print zones only when they match the old automatic selection.
 if(config.source&&config.mapping&&(config.report?.engine||1)<4){
  const auto=detectTemplate(doc).mapping.designIds;
  const nodes=allLayers(doc);
  const allowed=new Set(auto);
  // Retire unprintable placeholders in the imported library, keeping user-picked raster zones.
  detected.mapping.designIds=detected.mapping.designIds.filter(id=>{
   const n=nodes.find(n=>n.id===id);
   if(!n.placed||allowed.has(id))return true;
   return !(n.opacity===0||n.hidden||/background|editable cutout mask/i.test(n.name));
  });
  for(const id of auto)if(editableLogo.test(nodes.find(n=>n.id===id).name)&&!detected.mapping.designIds.includes(id))detected.mapping.designIds.push(id);
  if(!detected.mapping.designIds.length)detected.mapping.designIds=auto;
 }
 return detected;
}
export function configurationFor(doc,mapping,previous={}){
 const nodes=allLayers(doc),areas=nodes.filter(n=>mapping.designIds.includes(n.id)),links={},sources=new Map(),aliases=new Map();
 for(const n of areas){const source=n.placed?.sourceId;if(source&&!sources.has(source))sources.set(source,n.id);links[n.id]=source?sources.get(source):n.id;
  if(mapping.variantGroupIds.length&&designName.test(n.name)){const key=n.name.trim().toLowerCase()+':'+n.placed?.width+':'+n.placed?.height;if(aliases.has(key))links[n.id]=aliases.get(key);else aliases.set(key,links[n.id]);}}
 for(const[id,to]of Object.entries(previous.links||{}))if(mapping.designIds.includes(id)&&mapping.designIds.includes(to))links[id]=to;
 const groups=nodes.filter(n=>mapping.variantGroupIds.includes(n.id)),variants=[];
 for(const group of groups){const visibility={};for(const other of groups)visibility[other.id]=other.id!==group.id;for(const id of ancestors(group.id))visibility[id]=false;variants.push({id:'auto-group-'+group.id.replaceAll('.','-'),name:variantLabel(group.name),visibility,colors:{}});}
 const frameColors=nodes.filter(n=>mapping.colorIds.includes(n.id)&&/frame|إطار|برواز/i.test(n.name));
 if(frameColors.length){const bases=variants.length?variants.splice(0):[{id:'auto-frame',name:'برواز',visibility:{},colors:{}}];for(const base of bases)for(const[name,color]of [['أبيض','#ffffff'],['أسود','#161616']])variants.push({...base,id:base.id+'-'+(name==='أبيض'?'white':'black'),name:(base.name+' '+name).slice(0,100),colors:Object.fromEntries(frameColors.map(n=>[n.id,color]))});}
 const labels={...previous.labels};for(const n of areas)if(!labels[n.id]){const parent=nodes.find(p=>p.id===ancestors(n.id).at(-1))?.name||'';
  if(/back hoodie effect/i.test(parent))labels[n.id]='ضهر الهودي';
  if(/front hoodie effect/i.test(parent))labels[n.id]='وش الهودي';
  if(editableLogo.test(n.name))labels[n.id]='اللوجو';
  if(/ALL.OVER DESIGN/i.test(n.name))labels[n.id]='طباعة كاملة';
  if(/^body\b/i.test(n.name))labels[n.id]='الجناب';if(/^top\b|surface/i.test(n.name))labels[n.id]='السطح';}
 const same=JSON.stringify(previous.mapping)===JSON.stringify(mapping);
 return {...previous,mapping,links,labels,variants:same&&previous.variants?.length?previous.variants:[...(previous.variants||[]).filter(v=>!v.id.startsWith('auto-')), ...variants]};
}
function difference(a,b){const x=a.getContext('2d').getImageData(0,0,a.width,a.height).data,y=b.getContext('2d').getImageData(0,0,b.width,b.height).data;let sum=0,changed=0;for(let i=0;i<x.length;i+=4){let delta=Math.abs(x[i+3]-y[i+3]);for(let c=0;c<3;c++)delta+=Math.abs(x[i+c]*x[i+3]/255-y[i+c]*y[i+3]/255);sum+=delta;if(delta>8)changed++;}return {error:sum/(x.length*255),changed};}
const options={background:'transparent',printBackground:'transparent',fit:'cover',scale:100,rotation:0,x:0,y:0,flip:false};
export async function inspectTemplate(doc,mapping,progress=()=>{},cancelled=()=>false){
 const nodes=allLayers(doc),areas=nodes.filter(n=>mapping.designIds.includes(n.id)),checks=[];
 if(nodes.length>3000)throw Error('القالب فيه أكتر من 3000 طبقة. قسّمه لقوالب أصغر.');
 if(areas.length>100)throw Error('اختار لحد 100 منطقة طباعة في القالب.');
 if(Object.values(mapping).some(ids=>ids.length>100)||Object.values(mapping).reduce((n,ids)=>n+ids.length,0)>200)throw Error('قلّل التحديد إلى 100 طبقة لكل نوع و200 اختيار إجمالي.');
 const check=(key,label,status,detail)=>checks.push({key:String(key).slice(0,120),label:String(label).slice(0,160),status,detail:String(detail).slice(0,400)});
 check('layers','قراءة الطبقات',nodes.length?'pass':'fail',nodes.length+' طبقة');
 check('areas','مناطق الطباعة',areas.length&&areas.every(validArea)?'pass':'fail',areas.length+' منطقة محددة');
 const size=256,base=mockup(doc,null,null,options,size,{},{},{},true),original=mockup(doc,null,null,options,size);
 const fidelity=doc.composite?difference(base,original).error:null;
 check('fidelity','مطابقة معاينة PSD',fidelity===null||fidelity>.08?'warn':'pass',fidelity===null?'الملف بدون صورة مجمّعة للمقارنة.':'فرق البكسلات '+(fidelity*100).toFixed(1)+'٪ · ده مقياس تقريبي، راجع النتيجة بصريًا.');
 let tested=0;for(const area of areas){if(cancelled())throw Error('تم إلغاء فحص القالب.');progress('بنختبر منطقة '+(++tested)+' من '+areas.length+'…');await new Promise(r=>setTimeout(r,0));
  if(!validArea(area)){check('area:'+area.id,area.name,'fail','أبعاد أو منظور المنطقة غير صالح.');continue;}
  const visibility={};
  // Reveal a hidden variant only for that variant's test. The print leaf follows the normal editor path.
  for(const id of ancestors(area.id))if(nodes.find(n=>n.id===id)?.hidden)visibility[id]=false;
  const art=canvas(64);const c=art.getContext('2d');
  function probe(color){c.clearRect(0,0,64,64);c.fillStyle=color;c.fillRect(3,3,58,58);c.clearRect(12,12,14,14);return mockup(doc,null,null,options,size,visibility,{[area.id]:{canvas:art,options}});}
  if(area.hidden&&areas.some(other=>other!==area&&!other.hidden&&other.placed?.sourceId&&other.placed.sourceId===area.placed?.sourceId))visibility[area.id]=false;
  const delta=difference(probe('#222222'),probe('#f5f5f5'));
  check('area:'+area.id,area.name,delta.changed?'pass':'warn',delta.changed?delta.changed+' بكسل اتغيّر في اختبار الاستبدال.':'الاستبدال مش ظاهر؛ راجع ترتيب الطبقات والماسك والنسخة المعروضة.');
 }
 for(const node of nodes.filter(n=>mapping.backgroundIds.includes(n.id)||mapping.colorIds.includes(n.id))){if(cancelled())throw Error('تم إلغاء فحص القالب.');await new Promise(r=>setTimeout(r,0));const visibility={};for(const id of [...ancestors(node.id),node.id])visibility[id]=false;const baseline=mockup(doc,null,null,options,size,visibility,{});const color=mapping.colorIds.includes(node.id),changed=mockup(doc,null,null,options,size,color?visibility:{...visibility,[node.id]:true},{},color?{[node.id]:'#00edca'}:{});check('layer:'+node.id,(color?'لون: ':'خلفية: ')+node.name,difference(baseline,changed).changed?'pass':'warn','اختبار '+(color?'تغيير اللون':'إخفاء الخلفية')+'؛ راجع المعاينة لو الطبقة محجوبة.');}
 for(const variant of configurationFor(doc,mapping).variants){const image=mockup(doc,null,null,options,size,variant.visibility,{},variant.colors);const pixels=image.getContext('2d').getImageData(0,0,size,size).data;check('variant:'+variant.id,variant.name,pixels.some((v,i)=>i%4===3&&v>8)?'pass':'warn','اختبار إظهار نسخة المنتج.');}
 const advanced=nodes.filter(n=>n.unsupported||n.placed?.warped||n.placed?.filters||!supported.has(n.blend));
 check('effects','المؤثرات والمنظور',advanced.length?'warn':'pass',advanced.length?advanced.length+' طبقة فيها مؤثرات متقدمة؛ مش كل مؤثرات Photoshop بتتكرر في المتصفح.':'المؤثرات المقروءة مدعومة.');
 const encoded=await new Promise(r=>base.toBlob(r,'image/png'));check('export','تجربة تصدير PNG',encoded?.type==='image/png'?'pass':'fail','صورة اختبار 256 × 256');
 return {version:1,engine:4,checkedAt:Date.now(),layerCount:nodes.length,areaCount:areas.length,fidelity,checks,status:checks.some(c=>c.status==='fail')?'fail':checks.some(c=>c.status==='warn')?'warn':'pass'};
}
export function configureDocument(doc,config){doc.mapping=config.mapping;return doc;}
export function layerIsHidden(node,doc){return effectivelyHidden(node,doc);}
