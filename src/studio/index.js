import {grip} from '../../dist/reorder.js';
import {materialGroups} from './material-colors.js';
import {listItems,saveItem,deleteItems} from './storage.js';
import {replacementVisibility,allLayers,candidates,artSize,mockup,demoMockup} from './render.js';
import {designLayers,areaLinks,areaKey,ancestors,effectivelyHidden,parentLayers} from './mockup-model.js';
import {DesignEditor} from './design-editor.js';
import {TemplateLibrary} from './template-library.js';
import {makeZip,safeName,uniqueNames} from './zip.js';
import {mountStickers} from './stickers.js';
import {mappedTemplate,configurationFor,configureDocument} from './inspection.js';

const defaults={fit:'contain',scale:100,rotation:0,x:0,y:0,flip:false,background:'transparent',printBackground:'transparent',size:2048,format:'png'};
let state,host,ui,controller,frame,parser,editor,library,boardObserver,loadToken=0,areaTransition=Promise.resolve();
const thumbnailUrls=new Map();
function fresh(owner) {
  return {owner,templates:[],batch:[],batchUndo:[],batchName:'صور جواك',loaded:false,template:null,document:null,target:null,image:null,artBlob:null,artName:'',
    options:{...defaults},areas:{},links:{},labels:{},variants:[],layerColors:{},sessions:{},panX:0,panY:0,panning:false,restoring:false,variantDirty:false,workspaceBackground:'transparent',activeVariant:null,variantName:'',variantUndo:null,productMode:'variants',layerParent:'',layerSearch:'',visibility:{},tab:'design',tool:'design',zoom:100,split:false,splitRatio:50,layerMode:'design',patternSize:160,patternGap:12,
    brand:{id:'kit',colors:['#f9ed37','#252629','#f291b1'],logos:[]},mobilePane:'canvas',busy:'',error:'',warning:'',imageName:'',history:[],future:[]};
}
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const button=(title,action,glyph='',extra='')=>`<button type="button" data-studio-action="${action}" ${extra}>${glyph?ui.icon(glyph):''}${title}</button>`;
const selected=value=>value?'selected':'';
const locked=()=>!ui.can('studio','edit');
function guard(action) {if(!ui.can('studio',action))throw Error('الدور الحالي معندوش صلاحية للإجراء ده.');}
function checkpoint() {editor?.record();}
function status(message) {ui.toast(message);}
function fail(error) {state.error=error.message||String(error);state.busy='';paint();ui.toast(state.error,'error');}
function target() {return state.document?allLayers(state.document).find(l=>l.id===state.target):{width:900,height:700};}
function label(title,field,description='') {return `<label class="studio-field"><span>${title}</span>${field}${description?`<small>${description}</small>`:''}</label>`;}
function hasActiveDesign(){return Boolean(editor?.hasContent());}
function displayedVisibility(){
 if(!state.document)return state.visibility;
 const edited={};
 for(const node of designLayers(state.document)){
  const area=state.areas[areaKey(node.id,state.links)];
  if(area&&(area.hasContent||area.touched))edited[node.id]=true;
 }
 return replacementVisibility(state.document,edited,state.visibility);
}
function hasDesign(){return hasActiveDesign()||Object.values(state.areas).some(a=>a.hasContent||a.touched);}
function canRenderVariant(variant){
  return hasDesign()||Object.keys(variant?.colors||state.layerColors).length>0||Object.keys(variant?.visibility||state.visibility).length>0;
}
function property(title,key,type='number',extra='') {
  const item=editor?.inspector(),value=item?.[key]??'';
  return label(title,`<input data-studio-property="${key}" type="${type}" value="${esc(value)}" aria-label="${title}" ${extra} ${!item||locked()?'disabled':''}>`);
}
function alignmentControls(item){
  const positions=[['left','شمال',0],['middle-x','وسط أفقي',1],['right','يمين',2],['top','فوق',0],['middle-y','وسط رأسي',1],['bottom','تحت',2]];
  return '<div class="studio-alignment" dir="ltr" role="group" aria-label="محاذاة العنصر لمساحة الطباعة">'+positions.map(([key,name,index],i)=>{
    const axis=[3,12,21][index],start=[3,5,7][index],short=[3,8,13][index];
    const icon=`<svg aria-hidden="true" viewBox="0 0 24 24"><g transform="${i<3?'':'matrix(0 1 1 0 0 0)'}"><path d="M${axis} 2v20" stroke="currentColor" fill="none"/><rect x="${start}" y="6" width="14" height="4" rx="1"/><rect x="${short}" y="14" width="8" height="4" rx="1"/></g></svg>`;
    return button(icon,'align:'+key,'',`title="محاذاة ${name}" aria-label="محاذاة ${name}" ${locked()||item.locked?'disabled':''}`);
  }).join('')+'</div>';
}
function designControls() {
  const item=editor?.inspector();
  return `<div class="studio-add-layer">${button('صورة','art','add',locked()?'disabled':'')}${button('نص','add-text','',locked()?'disabled':'')}${button('شكل','tool:shapes','',locked()?'disabled':'')}</div>
    ${item?`<div class="studio-selected"><strong>${esc(item.name)}</strong><small>اسحب من الأركان لتغيير الحجم، ومن الدائرة للدوران.</small></div>
    <div class="studio-size-fields">${property('العرض بالبكسل','width','number','min="1" max="20000"')}${property('الارتفاع بالبكسل','height','number','min="1" max="20000"')}</div>
    <label class="studio-check"><input type="checkbox" data-studio-uniform ${editor.uniform?'checked':''}>الحفاظ على النسبة</label>
    <div class="studio-size-fields">${property('الحجم %','scale','number','min="1" max="1000"')}${property('الدوران °','rotation','number','min="-360" max="360"')}</div>
    ${item.type==='i-text'||item.type==='text'?property('محتوى النص','text','text','maxlength="500"'):''}
    <div class="studio-size-fields">${property('الشفافية %','opacity','number','min="0" max="100"')}${item.type!=='image'?property('اللون','fill','color'):''}</div>
    <div class="actions">${button('ملء','edit:fit')}${button('عكس','edit:flip')}</div>
    ${alignmentControls(item)}
    <div class="actions">${button('نسخ','object:duplicate')}${button('حذف','object:delete')}</div>`:
    `<div class="studio-no-selection"><span>${ui.icon('tune')}</span><p>اختار عنصر من التصميم لتعديل حجمه ومكانه.</p>${button('رفع صورة','art','add',locked()?'disabled':'')}</div>`}`;
}
function swatches(action,current) {
  const colors=['transparent','#ffffff','#ececeb','#252629','#f9ed37','#f291b1','#3f6b8b','#65c5b1',...state.brand.colors].filter((v,i,a)=>a.indexOf(v)===i);
  return `<div class="studio-swatches">${colors.map(color=>button('',action+':'+color,'',`class="studio-swatch ${color==='transparent'?'transparent':''}" style="--swatch:${color}" aria-label="${color==='transparent'?'شفاف':color}" aria-pressed="${current===color}" ${locked()?'disabled':''}`)).join('')}</div>`;
}
function productColorControls(){
  if(!state.document)return '';
  const groups=materialGroups(state.document);
  if(!groups.length)return button('تحديد طبقات لون المنتج','inspect-template','',locked()?'disabled':'');
  const nodes=new Map(allLayers(state.document).map(n=>[n.id,n]));
  return '<h2>لون المنتج</h2>'+groups.map(group=>{
    const id=group.ids[0],color=state.layerColors[id]||nodes.get(id)?.fillColor||'#ffffff';
    return label(group.title==='لون القماش'?'لون القماش بالكامل':esc(group.title),`<input type="color" data-material-color="${id}" value="${color}" ${locked()?'disabled':''}>`)+
      (group.ids.some(k=>state.layerColors[k])?button('استعادة اللون الأصلي','material-reset:'+id,'',locked()?'disabled':''):'');
  }).join('');
}
function setMaterial(id,color){
  guard('edit');
  const group=materialGroups(state.document).find(g=>g.ids[0]===id);
  if(!group)return;
  for(const key of group.ids){if(color)state.layerColors[key]=color;else delete state.layerColors[key];}
  state.variantDirty=Boolean(state.activeVariant);schedule();
}
function extraControls() {
  if(state.tool==='shapes')return `<h2>إضافة شكل</h2><div class="studio-shape-list">${button('مربع','add-shape:rect')}${button('دائرة','add-shape:circle')}${button('مثلث','add-shape:triangle')}</div>`;
  if(state.tool==='repeat')return `<h2>Repeat pattern</h2><p class="hint">اختار طبقة من التصميم، وبعدها نوع التكرار.</p><div class="studio-repeat-grid">${[['none','بدون'],['full-drop','Full drop'],['half-drop','Half-drop'],['brick','Brick'],['diamond','Diamond'],['tossed','Tossed'],['mirror','Mirror'],['border','Border']].map(([key,name])=>button(name,'repeat:'+key,'',`aria-pressed="${(editor?.inspector()?.pattern||'none')===key}" ${locked()?'disabled':''}`)).join('')}</div>
    ${label('حجم وحدة الباترن بالبكسل',`<input type="number" data-studio-pattern="size" value="${state.patternSize}" min="30" max="500" aria-label="حجم وحدة الباترن">`)}
    ${label('المسافة بين الوحدات',`<input type="number" data-studio-pattern="gap" value="${state.patternGap}" min="0" max="150" aria-label="المسافة بين الوحدات">`)}
    ${button('تطبيق المقاسات','repeat-update','tune',locked()?'disabled':'')}`;
  if(state.tool==='background')return `${productColorControls()}<h2>خلفية الطباعة ومساحة العمل</h2><strong class="hint">خلفية ملف الطباعة · ${esc(state.document?areaName(target()):'المنطقة الحالية')}</strong>${swatches('print-bg',state.options.printBackground)}
    ${label('لون مخصص للطباعة',`<input type="color" data-studio-print-color value="${state.options.printBackground==='transparent'?'#ffffff':state.options.printBackground}" aria-label="لون خلفية الطباعة" ${locked()?'disabled':''}>`)}
    <strong class="hint">خلفية مساحة العمل</strong>${swatches('workspace-bg',state.workspaceBackground)}
    ${label('لون مساحة العمل',`<input type="color" data-studio-workspace-color value="${state.workspaceBackground==='transparent'?'#ececeb':state.workspaceBackground}" aria-label="لون مساحة العمل">`)}<small class="hint">بتغيّر مساحة الشغل والمعاينة بس، ومش بتدخل في الصورة المصدّرة أو ملف الطباعة.</small>`;
  if(state.tool==='brand') {
    const logos=[null,...state.brand.logos];
    return `<h2>هوية جواك</h2><p class="hint">اختار نص أو شكل لتطبيق لون البراند.</p>${swatches('brand-color','')}
    <div class="studio-brand-add"><input type="color" id="studio-brand-color" value="#f9ed37" aria-label="لون جديد للبراند">${button('حفظ لون','brand-save-color','add',locked()?'disabled':'')}</div>
    <div class="section-head"><h3>اللوجوهات</h3>${button('إضافة','brand-upload','add',locked()?'disabled':'')}</div>
    <div class="studio-brand-logos">${logos.map((logo,i)=>logo?button(`<img src="${thumbnail({id:'logo-'+logo.id,thumbnail:logo.blob})}" alt="${esc(logo.name)}">`,'brand-logo:'+(i-1),'',`aria-label="إضافة ${esc(logo.name)}" ${locked()?'disabled':''}`):button(`<img src="/brand-mark.png" alt="لوجو جواك">`,'brand-logo:builtin','',`aria-label="إضافة لوجو جواك للتصميم" ${locked()?'disabled':''}`)).join('')}</div>`;
  }
  return null;
}
function thumbnail(template) {
  if(!template)return demoMockup(null,defaults,240).toDataURL('image/png');
  if(template.thumbnailUrl)return template.thumbnailUrl;
  if(!template.thumbnail)return '';
  if(!thumbnailUrls.has(template.id))thumbnailUrls.set(template.id,URL.createObjectURL(template.thumbnail));
  return thumbnailUrls.get(template.id);
}
function templateGrid() {
  const templates=[null,...state.templates.filter(t=>!t.archived)];
  return `<div class="studio-template-top"><h2>قوالب المنتجات</h2>${button('إضافة PSD جديد','upload','add',`class="primary" ${locked()?'disabled':''}`)}${button('الأقسام وإدارة القوالب','library','box')}</div>
    <div class="studio-template-grid">${templates.map(template=>{
      const src=thumbnail(template),name=template?.name||'ماوس باد · تجربة';
      return button(`<span class="studio-template-picture">${src?`<img src="${src}" alt="${esc(name)}" loading="lazy">`:ui.icon('box')}</span><strong>${esc(name)}</strong>`,template?'template:'+state.templates.indexOf(template):'template-demo','',`class="studio-template-card" aria-pressed="${template?state.template?.id===template.id:!state.template}"`);
    }).join('')}</div><small class="hint">القوالب محفوظة على اللوحة. دفعة التحميل على المتصفح ده.</small>`;
}
function controls() {
  const extra=extraControls();if(extra)return extra;
  if(state.tool==='batch')return batchControls();
  if(state.tool==='variants')return productControls();
  if(state.tool==='design')return designControls();
  if(state.tool==='templates')return templateGrid();
  if(state.tool==='layers') {
    if(state.layerMode==='design') {
      const items=[...(editor?.objects()||[])].reverse();
      return `<div class="studio-layer-mode">${button('التصميم','layers-mode:design','',`aria-pressed="true"`)}${button('قالب PSD','layers-mode:psd')}</div>
        <div class="studio-design-layers" data-layer-order>${items.map(item=>`<div data-sort-id="${item.studioId}" class="studio-design-layer ${editor?.inspector()?.id===item.studioId?'active':''}">${grip(esc(item.studioName),locked())}${button(esc(item.studioName),'select:'+item.studioId,'',`class="studio-layer-select"`)}${button(item.visible?'◉':'○','object:visible:'+item.studioId,'',`aria-label="إظهار أو إخفاء ${esc(item.studioName)}"`)}${button(item.lockMovementX?'فتح':'قفل','object:lock:'+item.studioId,'',`aria-label="قفل ${esc(item.studioName)}"`)}</div>`).join('')||'<p class="empty">ضيف صورة أو نص أو شكل.</p>'}</div>
        <div class="actions">${button('نسخ','object:duplicate')}${button('حذف','object:delete')}</div>${button('إضافة عنصر','tool:design','add')}`;
    }
    return psdControls();
  }

  return designControls();
}
function templateNotes() {
  const smart=state.document?candidates(state.document):[];
  const chosen=target();
  const alerts=[...(state.document?.notes||[])];
  if(state.document&&!smart.length)alerts.push('القالب مفيهوش Smart Object مباشر. اختار طبقة صورة من منطقة التصميم عشان تستبدلها.');
  if(chosen&&state.document&&effectivelyHidden(chosen,state.document,displayedVisibility()))alerts.push('منطقة التصميم مخفية. اعرض الطبقة والمجموعات اللي فوقها من تبويب الطبقات.');
  if(state.document&&allLayers(state.document).some(l=>l.unsupported||l.placed?.warped||l.placed?.filters||!['normal','pass through','multiply','screen','overlay','darken','lighten','color dodge','color burn','linear burn','linear dodge','hard light','soft light','difference','exclusion','hue','saturation','color','luminosity'].includes(l.blend)))
    alerts.push('القالب فيه Warp أو مؤثرات متقدمة. استبدال التصميم بيستخدم منظور الأركان والطبقات المتاحة، والنتيجة تقريبية. راجعها قبل النشر أو الطباعة.');
  return alerts;
}
function view() {
  const smart=state.document?candidates(state.document):[];
  const alerts=templateNotes();
  const layerChoices=state.document?artboardItems():[];
  return `<div class="studio-header"><div><h1>استوديو المنتجات</h1><p>من ملف الطباعة لصورة المنتج، في مساحة واحدة.</p></div><div class="actions">
    ${button('صانع الاستيكرز','stickers-mode')}
    ${button('إضافة PSD','upload','add',locked()?'disabled':'')}
    ${state.template?button('فحص وتهيئة القالب','inspect-template','tune',locked()?'disabled':''):''}
    </div></div>
    <input type="file" id="studio-psd-file" accept=".psd,.psb" hidden><input type="file" id="studio-art-file" accept="image/png,image/jpeg,image/webp" multiple hidden><input type="file" id="studio-logo-file" accept="image/png,image/jpeg,image/webp" hidden>
    <div class="studio-mobile-panes" aria-label="أقسام الاستوديو">${[['canvas','مساحة العمل'],['tools','الأدوات والقوالب'],['preview','المعاينة والتحميل']].map(([key,title])=>button(title,'pane:'+key,'',`aria-pressed="${state.mobilePane===key}"`)).join('')}</div>
    <div class="studio-context panel">
    ${label('قالب المنتج',`<select data-studio-template aria-label="قالب المنتج"><option value="demo" ${selected(!state.template)}>ماوس باد · قالب تجربة</option>${state.templates.map((t,i)=>t.archived&&t.id!==state.template?.id?'':`<option value="${i}" ${selected(state.template?.id===t.id)}>${esc(t.name)}${t.archived?' · مؤرشف':''}</option>`).join('')}</select>`)}
    ${label('منطقة التصميم',`<select data-studio-target aria-label="منطقة التصميم" ${!layerChoices.length||locked()?'disabled':''}>${layerChoices.length?layerChoices.map(l=>`<option value="${l.id}" ${selected(l.key===areaKey(state.target||'demo',state.links))}>${esc(areaName(l))}${l.copies>1?' · '+l.copies+' مواضع مرتبطة':l.placed?' · Smart Object':''}</option>`).join(''):'<option>واجهة الماوس باد</option>'}</select>`)}
    ${button('رفع التصميم','art','add',`class="primary studio-upload-design" ${locked()?'disabled':''}`)}
    <span class="badge neutral"><bdi>1:1</bdi> صورة مربعة</span></div>
    <div class="studio-workspace" data-mobile-pane="${state.mobilePane}" data-split="${state.split}" data-workspace-transparent="${state.workspaceBackground==='transparent'}" style="--studio-workspace-bg:${state.workspaceBackground};--design-share:${state.splitRatio}fr;--preview-share:${100-state.splitRatio}fr">
      <section class="panel studio-tools"><div class="studio-tool-tabs" role="group" aria-label="أدوات الاستوديو">${[['design','التصميم','tune'],['layers','الطبقات','order'],['repeat','الباترن','box'],['brand','البراند','spark'],['background','الخلفية','sun'],['templates','القوالب','box'],['variants','نسخ المنتج','box'],['batch','الدفعة ('+state.batch.length+')','download']].map(([key,title,glyph])=>button(title,'tool:'+key,glyph,`aria-pressed="${state.tool===key||key==='design'&&['adjust','shapes'].includes(state.tool)}"`)).join('')}</div><div class="studio-tool-body">${controls()}</div></section>
      <section class="panel studio-editor"><div class="studio-editor-toolbar"><div class="periods" aria-label="مساحة العمل">${button('ملف الطباعة','tab:design','',`aria-pressed="${state.tab==='design'}"`)}${button('المنتج','tab:mockup','',`aria-pressed="${state.tab==='mockup'}"`)}</div>
        <div class="studio-zoom">${button('−','zoom:-25','','aria-label="تصغير المعاينة"')}<output>${state.zoom}%</output>${button('+','zoom:25','','aria-label="تكبير المعاينة"')}${button('ملاءمة','zoom:fit')}</div>
        <div class="actions">${button('','undo','right',`class="icon-button" aria-label="تراجع" ${editor?.history.length&&!locked()?'':'disabled'}`)}${button('','redo','arrow',`class="icon-button" aria-label="إعادة" ${editor?.future.length&&!locked()?'':'disabled'}`)}</div></div>
        <div class="studio-stage" data-studio-drop><div id="studio-design-host" ${state.tab==='design'?'':'hidden'}>${artboardsView()}</div><canvas id="studio-editor-canvas" width="1000" height="1000" aria-label="معاينة المنتج في مساحة العمل" ${state.tab==='mockup'?'':'hidden'}></canvas></div>
        <div class="studio-canvas-foot"><span>${state.tab==='design'?'اختار المنطقة لتعديلها · عجلة الماوس للزووم · Space للسحب':'معاينة المنتج على مساحة مربعة'}</span>${button(state.split?'عرض عادي':'تقسيم الشاشة','split','',`aria-pressed="${state.split}"`)}</div>
      </section>
      <div class="studio-split-handle" role="separator" tabindex="0" aria-label="تغيير نسبة تقسيم الشاشة" aria-orientation="vertical" aria-valuenow="${state.splitRatio}" aria-valuemin="25" aria-valuemax="75" ${state.split?'':'hidden'}></div>
      <section class="panel studio-preview"><div class="section-head"><h2>معاينة مباشرة</h2><span class="studio-live">Live</span>${button(state.split?'تصغير':'تكبير','split','',`class="studio-expand" aria-label="تكبير أو تصغير المعاينة المباشرة"`)}</div><div class="studio-preview-square"><canvas id="studio-preview-canvas" width="720" height="720" aria-label="معاينة المنتج المباشرة"></canvas></div>
        <div class="studio-preview-caption"><strong>${esc(state.template?.name||'ماوس باد · نموذج تجربة')}</strong><small>${state.activeVariant?esc(state.variants.find(v=>v.id===state.activeVariant)?.name||'')+(state.variantDirty?' · معدّلة':''):state.template?layerChoices.length+' مناطق طباعة · '+allLayers(state.document).length+' طبقة':'قالب توضيحي لتجربة تحريك التصميم'}</small></div>
        <div class="studio-export-name">${label('اسم الصورة',`<input data-studio-image-name maxlength="100" value="${esc(state.imageName)}" placeholder="${esc(state.template?.name||'صورة جواك')}" aria-label="اسم الصورة" ${ui.can('studio','export')?'':'readonly'}>` )}</div>
        ${label('مقاس التحميل',`<select data-studio-option="size" aria-label="مقاس التحميل">${[1024,2048,3000].map(n=>`<option value="${n}" ${selected(state.options.size===n)}>${n} × ${n} px</option>`).join('')}</select>`)}
        ${label('صيغة الصورة',`<select data-studio-option="format" aria-label="صيغة الصورة"><option value="png" ${selected(state.options.format==='png')}>PNG · جودة كاملة</option><option value="jpeg" ${selected(state.options.format==='jpeg')}>JPG · حجم أقل</option><option value="webp" ${selected(state.options.format==='webp')}>WebP · حجم أصغر</option></select>`)}
        ${button('تحميل الآن','download','download',`class="primary studio-download" ${!ui.can('studio','export')?'disabled':''}`)}
        <p class="hint">الصورة النهائية دايمًا مربعة. أبعاد ملف الطباعة ونسبته بيتحددوا من منطقة التصميم في القالب.</p>
        ${button('إضافة لدفعة التحميل','batch-add','add',`class="studio-download" ${!ui.can('studio','export')?'disabled':''}`)}
        ${alerts.length?button('تفاصيل تجهيز القالب','template-info','tune','class="studio-template-info"'):''}
      </section>
    </div>
    <div class="studio-busy" ${state.busy?'':'hidden'} role="status" aria-live="polite"><span class="studio-spinner"></span><strong data-studio-progress>${esc(state.busy)}</strong>${parser?button('إلغاء التحليل','cancel','close'):''}</div>`;
}
function currentArea(){const key=areaKey(state.target||'demo',state.links);return state.areas[key]||(state.areas[key]={background:'transparent',scene:null,canvas:null,hasContent:false,touched:false,history:[],future:[]});}
function stashArea(){if(!editor||state.restoring)return;const area=currentArea();area.scene=editor.snapshot();area.hasContent=editor.hasContent();area.background=state.options.printBackground;area.canvas=area.hasContent||area.touched?editor.artCanvas():null;area.history=editor.history;area.future=editor.future;}
function activateArea(id,stash=true){
 const run=areaTransition.catch(()=>{}).then(()=>activateAreaNow(id,stash));areaTransition=run;return run;
}
async function activateAreaNow(id,stash=true){
 if(stash)stashArea();state.restoring=true;state.target=id;const area=currentArea(),[width,height]=artSize(target());
 state.options.printBackground=area.background;
 try{await editor.restore(area.scene||{width,height,objects:[],meta:{printBackground:area.background}});editor.setSize(width,height);editor.zoom=100;editor.history=area.history||[];editor.future=area.future||[];}finally{state.restoring=false;}
 paint();
}
function renderBindings(colors=state.layerColors){
 const coloredMaterial=Object.keys(colors).length>0&&materialGroups(state.document).some(g=>g.ids.some(id=>colors[id]));
 const active=currentArea();active.hasContent=editor.hasContent();active.background=state.options.printBackground;active.canvas=active.hasContent||active.touched?editor.artCanvas():null;
 const bindings={};for(const node of designLayers(state.document)){const area=state.areas[areaKey(node.id,state.links)];if(area?.canvas)bindings[node.id]={canvas:area.canvas,options:{printBackground:coloredMaterial&&!area.touched?'transparent':area.background}};}return bindings;
}
function saveSession(){stashArea();const id=state.template?.id||'demo';state.sessions[id]={document:state.document,target:state.target,areas:state.areas,links:state.links,labels:state.labels,variants:state.variants,visibility:state.visibility,layerColors:state.layerColors,activeVariant:state.activeVariant};const keys=Object.keys(state.sessions);while(keys.length>2)delete state.sessions[keys.shift()];}
function areaName(node){return node?(state.labels[node.id]||node.name):'منطقة الطباعة';}
function configuration(){return {...state.template?.config,labels:state.labels,links:state.links,variants:state.variants};}
async function saveConfiguration(){if(state.template)await library.updateConfig(state.template,configuration());}
function applyWorkspaceBackground(){const root=host.querySelector('.studio-workspace');if(root){root.style.setProperty('--studio-workspace-bg',state.workspaceBackground);root.dataset.workspaceTransparent=String(state.workspaceBackground==='transparent');}}
async function setWorkspaceBackground(color,persist=true){if(color!=='transparent'&&!/^#[0-9a-f]{6}$/i.test(color))color='transparent';state.workspaceBackground=color;applyWorkspaceBackground();if(persist)await saveItem(state.owner,'studio-ui',{id:'workspace',background:color});}
function productControls(){
 if(!state.document)return '<h2>نسخ المنتج ومناطق الطباعة</h2><p class="hint">اختار قالب PSD علشان تجهّز مناطق الطباعة وأشكال المنتج.</p>';
 const tabs=`<div class="studio-layer-mode">${button('نسخ المنتج','product-mode:variants','',`aria-pressed="${state.productMode==='variants'}"`)}${button('مناطق الطباعة','product-mode:areas','',`aria-pressed="${state.productMode==='areas'}"`)}</div>`;
 if(state.productMode==='areas'){
  const nodes=designLayers(state.document);
  return tabs+`<p class="hint">كل منطقة بتحتفظ بتصميمها. اربط النسخ لو عايزهم يستخدموا نفس التصميم.</p><div class="studio-area-list">${nodes.map(node=>{
   const key=areaKey(node.id,state.links),linked=key!==node.id;
   return `<div class="studio-area-card ${state.target===node.id?'active':''}">${button(esc(areaName(node)),'area:'+node.id,'',`aria-pressed="${state.target===node.id}"`)}<input data-studio-area-label="${node.id}" value="${esc(areaName(node))}" aria-label="اسم منطقة ${esc(node.name)}" maxlength="100" ${locked()?'readonly':''}><label>التصميم المستخدم<select data-studio-area-link="${node.id}" aria-label="ربط تصميم ${esc(node.name)}" ${locked()?'disabled':''}><option value="${node.id}" ${selected(!linked)}>تصميم مستقل لهذه المنطقة</option>${nodes.filter(n=>n.id!==node.id&&areaKey(n.id,state.links)!==node.id).map(n=>`<option value="${n.id}" ${selected(linked&&key===areaKey(n.id,state.links)&&n.id===key)}>نفس تصميم: ${esc(areaName(n))}</option>`).join('')}</select></label><small>${effectivelyHidden(node,state.document,state.visibility)?'مخفية في الشكل الحالي':state.areas[key]?.hasContent?'فيها تصميم':'جاهزة لرفع التصميم'}</small></div>`;
  }).join('')}</div>`;
 }
 const active=state.variants.find(v=>v.id===state.activeVariant);
 return tabs+`<p class="hint">اظهر أو اخفي طبقات المنتج، وبعدها احفظ الشكل باسم زي برواز أبيض أو بوف مربع.</p>
  ${label('اسم نسخة المنتج',`<input data-studio-variant-name maxlength="100" value="${esc(state.variantName)}" placeholder="مثال: برواز أسود" aria-label="اسم نسخة المنتج" ${locked()?'readonly':''}>`)}
  <div class="actions">${button('حفظ كنسخة جديدة','variant-save','add',locked()?'disabled':'')}${active?button('تحديث النسخة','variant-update','',locked()?'disabled':''):''}</div>
  <div class="studio-variant-list">${state.variants.map(v=>`<div class="studio-variant-row">${button(esc(v.name),'variant:'+v.id,'',`aria-pressed="${state.activeVariant===v.id}"`)}${button('×','variant-remove:'+v.id,'',`aria-label="إزالة نسخة ${esc(v.name)}" ${locked()?'disabled':''}`)}</div>`).join('')||'<p class="empty">لسه مفيش نسخ محفوظة للقالب.</p>'}</div>
  ${button('طبقات ومجموعات المنتج','product-layers','order')}${button('إضافة كل النسخ للدفعة','variants-batch','download',`class="primary" ${state.variants.length&&ui.can('studio','export')?'':'disabled'}`)}
  <small class="hint">النسخ بتحفظ إظهار الطبقات وألوانها. تعديل تصميم منطقة مرتبطة بيظهر في كل نسخها.</small>${state.variantUndo?button('تراجع عن إزالة النسخة','variant-undo','right',locked()?'disabled':''):''}`;
}
function psdControls(){
 const nodes=state.document?allLayers(state.document):[],parent=nodes.find(n=>n.id===state.layerParent),query=state.layerSearch.trim().toLocaleLowerCase();
 const items=query?nodes.filter(n=>n.name.toLocaleLowerCase().includes(query)):state.document?parentLayers(state.document,state.layerParent):[];
 return `<div class="studio-layer-mode">${button('التصميم','layers-mode:design')}${button('قالب PSD','layers-mode:psd','',`aria-pressed="true"`)}</div>
 <input data-studio-layer-search value="${esc(state.layerSearch)}" placeholder="ابحث عن طبقة أو مجموعة" aria-label="البحث في طبقات PSD">
 <div class="studio-layer-breadcrumb">${button('كل الطبقات','layer-parent:','',parent?'':'disabled')}${parent?button('↳ '+esc(parent.name),'layer-parent:'+ancestors(parent.id).at(-1)):''}</div>
 <div class="studio-layer-list">${items.map(l=>{const visibility=displayedVisibility(),ownHidden=visibility[l.id]??l.hidden,hidden=effectivelyHidden(l,state.document,visibility);return `<div class="studio-layer ${l.id===state.target?'active':''}"><span>${ui.icon(l.children?'box':'order')}<span>${esc(l.name)}<small>${l.children?'مجموعة':l.placed?'Smart Object':'طبقة'}${hidden&&!ownHidden?' · داخل مجموعة مخفية':''}</small></span></span><div class="studio-layer-actions">${l.children?button('فتح','layer-parent:'+l.id):l.placed?(designLayers(state.document).some(n=>n.id===l.id)?button('تصميم','area:'+l.id):button('تهيئة','inspect-template')):`<input type="color" data-studio-layer-color="${l.id}" value="${state.layerColors[l.id]||l.fillColor||'#ffffff'}" aria-label="لون بديل لطبقة ${esc(l.name)}" title="تغيير لون طبقة الإطار أو اللون" ${locked()?'disabled':''}>`}${button(ownHidden?'إظهار':'إخفاء','layer:'+l.id,'',`aria-label="${ownHidden?'إظهار':'إخفاء'} ${esc(l.name)}" ${locked()?'disabled':''}`)}${state.layerColors[l.id]?button('↶','layer-color-reset:'+l.id,'',`aria-label="استعادة لون ${esc(l.name)}" ${locked()?'disabled':''}`):''}</div></div>`;}).join('')||'<p class="empty">مفيش طبقات مطابقة.</p>'}</div>`;
}
async function linkArea(id,other){
 guard('edit');stashArea();const previous={...state.links},oldKey=areaKey(id,previous);state.links[id]=other;
 try{areaKey(id,state.links);}catch(error){state.links=previous;throw error;}
 const key=areaKey(id,state.links);
 if(key===id&&!state.areas[id]&&state.areas[oldKey]){const old=state.areas[oldKey];state.areas[id]={...old,scene:old.scene?structuredClone(old.scene):null,history:[],future:[]};}
 await activateArea(state.target,false);await saveConfiguration();paint();status('اتحفظ ربط مناطق الطباعة.');
}
async function saveVariant(update=false){
 guard('edit');if(!state.template)throw Error('اختار قالب PSD الأول.');const name=state.variantName.trim();if(!name)throw Error('اكتب اسم نسخة المنتج.');
 const record={id:update&&state.activeVariant?state.activeVariant:crypto.randomUUID(),name,visibility:{...state.visibility},colors:{...state.layerColors}};
 if(update)state.variants=state.variants.map(v=>v.id===record.id?record:v);else state.variants.push(record);
 state.activeVariant=record.id;state.variantDirty=false;await saveConfiguration();paint();status('اتحفظ شكل «'+name+'».');
}
async function addVariantsToBatch(){
 guard('export');if(!state.variants.length)throw Error('احفظ نسخ المنتج الأول.');
 const count=state.variants.length;for(let i=0;i<count;i++){const v=state.variants[i],item=await renderExport(v);state.batch.push(await saveItem(state.owner,'batch',{id:crypto.randomUUID(),...item,created:Date.now()}));}
 state.busy='';state.tool='batch';paint();status('اتضافت '+count+' نسخ للدفعة، وكل نسخة باسم مستقل.');
}

function artboardItems(){
 const nodes=designLayers(state.document);if(!nodes.length)return [{id:'demo',name:'ملف الطباعة',width:900,height:700,key:'demo',copies:1}];
 const groups=new Map();for(const node of nodes){const key=areaKey(node.id,state.links);if(!groups.has(key)){const root=nodes.find(n=>n.id===key)||node;groups.set(key,{...root,key,copies:0});}groups.get(key).copies++;}return [...groups.values()];
}
function artboardsView(){const active=areaKey(state.target||'demo',state.links);return `<div class="studio-artboards-root">${artboardItems().map(node=>{const area=state.areas[node.key],isActive=node.key===active,name=node.id==='demo'?'ملف الطباعة':areaName(node),width=Math.round(node.placed?.width||node.width),height=Math.round(node.placed?.height||node.height);return `<article class="studio-artboard ${isActive?'active':''}" data-studio-board="${node.key}" aria-label="منطقة الطباعة ${esc(name)}"><header>${button(esc(name),'area:'+(node.id==='demo'?'':node.id),'',`aria-pressed="${isActive}" title="${esc(name)}"`)}</header><div class="studio-artboard-page">${isActive?`<div data-studio-board-host="${node.key}" class="studio-artboard-editor"></div>`:`<canvas data-studio-board-preview="${node.key}" data-studio-action="area:${node.id==='demo'?'':node.id}" aria-label="اختيار منطقة ${esc(name)}"></canvas>`}${!area?.hasContent&&!area?.touched&&!(isActive&&hasActiveDesign())?button('رفع تصميم','area-upload:'+(node.id==='demo'?'':node.id),'add',`class="studio-board-upload" aria-label="رفع تصميم لمنطقة ${esc(name)}" ${locked()?'disabled':''}`):''}</div><footer><bdi>${width} × ${height} px</bdi>${node.copies>1?` · ${node.copies} مواضع مرتبطة`:''}</footer></article>`;}).join('')}</div>`;}
function layoutArtboards(){
 const viewport=host?.querySelector('#studio-design-host'),root=viewport?.querySelector('.studio-artboards-root');if(!viewport||!root||!viewport.clientWidth||!viewport.clientHeight)return;
 const items=artboardItems(),columns=items.length<3?items.length:Math.min(3,Math.ceil(Math.sqrt(items.length*viewport.clientWidth/viewport.clientHeight))),rows=Math.ceil(items.length/columns),gap=24,cw=Array(columns).fill(0),rh=Array(rows).fill(0);
 for(let i=0;i<items.length;i++){const n=items[i];n.pageWidth=Math.max(1,n.placed?.width||n.width);n.pageHeight=Math.max(1,n.placed?.height||n.height);cw[i%columns]=Math.max(cw[i%columns],n.pageWidth);rh[Math.floor(i/columns)]=Math.max(rh[Math.floor(i/columns)],n.pageHeight);}
 const scale=Math.max(.001,Math.min((viewport.clientWidth-40-gap*(columns-1))/cw.reduce((a,b)=>a+b,0),(viewport.clientHeight-40-rows*50-gap*(rows-1))/rh.reduce((a,b)=>a+b,0)));
 const widths=cw.map(w=>Math.max(120,w*scale)),heights=rh.map(h=>Math.max(36,h*scale)+50),width=widths.reduce((a,b)=>a+b,0)+gap*(columns-1),height=heights.reduce((a,b)=>a+b,0)+gap*(rows-1),correction=Math.min(1,(viewport.clientWidth-24)/width,(viewport.clientHeight-24)/height);
 root.style.width=width+'px';root.style.height=height+'px';root.style.transform=`translate(calc(-50% + ${state.panX}px),calc(-50% + ${state.panY}px)) scale(${correction*state.zoom/100})`;
 for(let i=0;i<items.length;i++){const n=items[i],card=[...root.querySelectorAll('[data-studio-board]')].find(el=>el.dataset.studioBoard===n.key);if(!card)continue;const col=i%columns,row=Math.floor(i/columns),pageWidth=Math.max(24,n.pageWidth*scale),pageHeight=Math.max(16,n.pageHeight*scale);card.style.width=widths[col]+'px';card.style.left=(widths.slice(0,col).reduce((a,b)=>a+b,0)+col*gap)+'px';card.style.top=(heights.slice(0,row).reduce((a,b)=>a+b,0)+row*gap)+'px';const page=card.querySelector('.studio-artboard-page');page.style.width=pageWidth+'px';page.style.height=pageHeight+'px';}
 editor?.canvas.calcOffset();editor?.fit();
}
function drawArtboards(){const items=artboardItems();for(const canvas of host.querySelectorAll('[data-studio-board-preview]')){const area=state.areas[canvas.dataset.studioBoardPreview],node=items.find(i=>i.key===canvas.dataset.studioBoardPreview),[w,h]=artSize(node);canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d');ctx.clearRect(0,0,w,h);if(area?.background&&area.background!=='transparent'){ctx.fillStyle=area.background;ctx.fillRect(0,0,w,h);}if(area?.canvas)ctx.drawImage(area.canvas,0,0,w,h);}}

function paint() {
  if(!host?.isConnected||host.dataset.page!=='studio')return;
  if(state.stickerMode){mountStickers(host,ui,()=>{state.stickerMode=false;paint();},async file=>{state.stickerMode=false;paint();await loadArt(file);});return;}
  const oldBody=host.querySelector('.studio-tool-body');
  const scrollKey=[state.tool,state.layerMode,state.layerParent,state.template?.id,state.productMode].join('|');
  const top=oldBody?.dataset.scrollKey===scrollKey?oldBody.scrollTop:0;
  host.innerHTML=view();
  const body=host.querySelector('.studio-tool-body');if(body){body.dataset.scrollKey=scrollKey;body.scrollTop=top;}
  layoutArtboards();
  const active=areaKey(state.target||'demo',state.links),container=[...host.querySelectorAll('[data-studio-board-host]')].find(el=>el.dataset.studioBoardHost===active);
  if(container)editor?.mount(container,locked());
  boardObserver?.disconnect();const viewport=host.querySelector('#studio-design-host');if(viewport){boardObserver=new ResizeObserver(layoutArtboards);boardObserver.observe(viewport);}
  schedule();
}
function refreshTools() {
  if(state.restoring||!host?.isConnected||host.dataset.page!=='studio')return;
  if(!document.activeElement?.hasAttribute('data-studio-property')){
    const body=host.querySelector('.studio-tool-body');if(body)body.innerHTML=controls();
  }
  const empty=host.querySelector('.studio-stage-empty');if(empty&&hasActiveDesign())empty.remove();
  if(hasActiveDesign())host.querySelector('[data-studio-board-host]')?.parentElement.querySelector('.studio-board-upload')?.remove();
  host.querySelector('[data-studio-action="undo"]')?.toggleAttribute('disabled',!editor?.history.length||locked());
  host.querySelector('[data-studio-action="redo"]')?.toggleAttribute('disabled',!editor?.future.length||locked());
}
function ensureEditor() {
  if(editor)return;
  editor=new DesignEditor({getMeta:()=>({printBackground:state.options.printBackground}),setMeta:value=>{state.options.printBackground=value.printBackground||'transparent';},
    change:()=>{if(state.restoring)return;const area=currentArea();area.hasContent=editor.hasContent();area.canvas=null;schedule();},selection:refreshTools,
    zoom:value=>{state.zoom=value;const output=host.querySelector('.studio-zoom output');if(output)output.textContent=value+'%';}});
}
function draw() {
  frame=null;
  if(state.restoring||!host?.isConnected)return;
  const preview=host.querySelector('#studio-preview-canvas'),editorCanvas=host.querySelector('#studio-editor-canvas');
  if(!preview||!editorCanvas||!editor)return;
  try {
    editor.setSize(...artSize(target()));
    const image=hasActiveDesign()?editor.artCanvas():null,bindings=renderBindings();
    const options={...state.options,fit:'contain',scale:100,rotation:0,x:0,y:0,flip:false};
    const shot=state.document?mockup(state.document,target(),image,options,720,state.visibility,bindings,state.layerColors,true):demoMockup(image,options,720);
    const p=preview.getContext('2d');p.clearRect(0,0,720,720);p.drawImage(shot,0,0);
    const e=editorCanvas.getContext('2d');e.clearRect(0,0,1000,1000);
    if(state.tab==='mockup')e.drawImage(shot,0,0,1000,1000);drawArtboards();
    host.querySelectorAll('[data-studio-output]').forEach(n=>{const k=n.dataset.studioOutput;n.textContent=state.options[k]+(k==='rotation'?'°':'%');});
  } catch(error) {const message='تعذّر رسم المعاينة. اختار منطقة تصميم مختلفة.';if(state.error!==message){state.error=message;ui.toast(message,'error');}}
}
function schedule(){if(frame)cancelAnimationFrame(frame);frame=requestAnimationFrame(draw);}
async function analyze(file,maxEdge=2400,prepared=false) {
  return new Promise((resolve,reject)=>{
    const worker=new Worker('/studio-psd-worker.js',{type:'module'});parser=worker;
    let timer;
    const resetTimer=()=>{clearTimeout(timer);timer=setTimeout(()=>finish(Error('توقفت استجابة محلل القالب. جرّب إعادة فتح الملف.')),180000);};
    function finish(error,result){clearTimeout(timer);worker.terminate();if(parser===worker)parser=null;error?reject(error):resolve(result);}
    worker.onmessage=({data})=>{
      if(data.progress){resetTimer();state.busy=data.progress;const progress=library?.dialog?.querySelector('[data-library-progress]');if(progress)progress.textContent=data.progress;const line=host.querySelector('[data-studio-progress]');if(line)line.textContent=data.progress;return;}
      if(data.error&&data.retryable&&maxEdge>1200){
        clearTimeout(timer);worker.terminate();parser=null;state.busy='بنجرّب معاينة أخف تلقائيًا…';paint();
        analyze(file,1200,prepared).then(resolve,reject);return;
      }
      data.error?finish(Error(data.error)):finish(null,data.result);
    };
    worker.onerror=()=>finish(Error('تعذّر تشغيل محلل PSD.'));
    worker.onmessageerror=()=>finish(Error('تعذّر نقل طبقات القالب.'));
    worker.postMessage({file,maxEdge,prepared});resetTimer();
    worker.cancel=()=>finish(Error('تم إلغاء تحليل القالب.'));
    paint();
  });
}
async function chooseTemplate(template,document) {
  if(!template)throw Error('القالب مش موجود. حدّث المكتبة.');
  if(template.config?.reviewRequired){ui.toast('القالب ده محتاج مراجعة الفحص واعتماد الطبقات قبل الاستخدام.');return library.action('inspect:'+template.id);}
  const token=++loadToken;saveSession();const carry=hasActiveDesign()?{...currentArea(),scene:editor.snapshot(),canvas:editor.artCanvas(),history:[],future:[]}:null;
  state.busy='بنفتح قالب المنتج…';paint();const cached=state.sessions[template.id];
  const parsed=document||cached?.document||await analyze(await library.blob(template),2400,template.prepared);if(token!==loadToken)return;
  template.config=configurationFor(parsed,mappedTemplate(parsed,template.config).mapping,template.config);configureDocument(parsed,template.config);
  const chosen=designLayers(parsed).some(n=>n.id===template.target)?template.target:designLayers(parsed)[0]?.id||null;
  state.template=template;state.document=parsed;state.layerParent='';state.layerSearch='';state.panX=0;state.panY=0;state.zoom=100;
  if(cached)Object.assign(state,cached);
  else {state.areas={};state.links=areaLinks(parsed,template.config?.links);state.labels={...(template.config?.labels||{})};state.variants=structuredClone(template.config?.variants||[]);state.visibility={};state.layerColors={};state.activeVariant=null;state.target=chosen;if(carry)state.areas[areaKey(chosen,state.links)]=carry;}
  state.links=areaLinks(parsed,template.config.links);state.labels={...template.config.labels};state.variants=structuredClone(template.config.variants);state.variantName=state.variants.find(v=>v.id===state.activeVariant)?.name||'';state.variantDirty=false;if(!designLayers(parsed).some(n=>n.id===state.target))state.target=chosen;
  await activateArea(state.target,false);state.busy='';state.warning='';paint();
  if(!template.thumbnail&&!template.remote){try{template.thumbnail=await createThumbnail(parsed);const saved=await saveItem(state.owner,'template',template);state.template=saved;state.templates=state.templates.map(t=>t.id===saved.id?saved:t);}catch(error){ui.toast(error.message,'error');}}
}
async function createThumbnail(document) {
  const shot=mockup(document,null,null,defaults,240,{},{},{},true);
  return new Promise((resolve,reject)=>shot.toBlob(blob=>blob?resolve(blob):reject(Error('تعذّر حفظ صورة القالب.')),'image/png'));
}
async function uploadTemplate(file) {
  guard('edit');if(!file)return;
  library.open('upload',null,file);
}
async function loadArt(file) {
  guard('edit');if(!file)return;
  if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('اختار صورة PNG أو JPG أو WebP.');
  if(file.size>40*1024*1024)throw Error('ملف الطباعة أكبر من 40 MB. صدّر نسخة أخف للمعاينة.');
  state.busy='بنجهّز ملف الطباعة…';state.error='';paint();
  let image;
  try{image=await createImageBitmap(file);}catch{throw Error('الصورة غير صالحة أو الصيغة مش مدعومة. جرّب تصدير PNG جديد.');}
  if(image.width*image.height>64000000){image.close();throw Error('الصورة أكبر من 64 ميجابكسل. قلّل الأبعاد وارفعها تاني.');}
  state.image?.close();state.image=image;state.artBlob=file;state.artName=file.name;state.options={...state.options,scale:100,rotation:0,x:0,y:0,flip:false};
  state.history=[];state.future=[];state.busy='';paint();
  await editor.addImage(file,file.name);schedule();refreshTools();
}
async function renderExport(variant=null) {
  guard('export');if(!canRenderVariant(variant))throw Error('ضيف تصميمك الأول عشان تحمّل صورة المنتج.');
  const base=safeName(state.imageName.trim()||state.template?.name||'صورة جواك'),name=variant?base+' - '+safeName(variant.name):base;
  state.busy='بنجهّز الصورة المربعة…';paint();
  await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
  const options={...state.options,fit:'contain',scale:100,rotation:0,x:0,y:0,flip:false};
  if(options.format==='jpeg'&&options.background==='transparent')options.background='#ffffff';
  const image=hasActiveDesign()?editor.artCanvas():null,bindings=renderBindings(variant?.colors||state.layerColors);
  const out=state.document?mockup(state.document,target(),image,options,options.size,variant?.visibility||state.visibility,bindings,variant?.colors||state.layerColors,true):demoMockup(image,options,options.size);
  const blob=await new Promise(resolve=>out.toBlob(resolve,'image/'+options.format,.95));
  if(!blob)throw Error('تعذّر تصدير الصورة. جرّب مقاس تحميل أصغر.');
  if(blob.type!=='image/'+options.format)throw Error('المتصفح مش بيدعم الصيغة دي. اختار صيغة تانية.');
  return {blob,size:options.size,format:options.format,name};
}
function saveDownload(blob,name) {
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function download() {
  const item=await renderExport();saveDownload(item.blob,item.name+'.'+(item.format==='jpeg'?'jpg':item.format==='webp'?'webp':'png'));
  state.busy='';paint();status('الصورة جاهزة للتحميل · '+item.size+' × '+item.size+' px');
}
function batchControls() {
  const total=state.batch.reduce((n,i)=>n+i.blob.size,0);
  return `<div class="section-head"><h2>دفعة التحميل</h2><span class="badge neutral">${state.batch.length} صورة</span></div>
    ${label('اسم ملف ZIP',`<input data-studio-batch-name value="${esc(state.batchName)}" maxlength="100" aria-label="اسم ملف ZIP">`)}
    <div class="studio-batch-list">${state.batch.map(item=>`<div class="studio-batch-item"><img src="${thumbnail({id:'batch-'+item.id,thumbnail:item.blob})}" alt="${esc(item.name)}"><div><input data-studio-batch-item="${item.id}" value="${esc(item.name)}" maxlength="100" aria-label="اسم صورة ${esc(item.name)}"><small>${item.size} × ${item.size} · ${item.format==='jpeg'?'JPG':item.format==='webp'?'WebP':'PNG'}</small></div>${button('×','batch-remove:'+item.id,'',`aria-label="إزالة ${esc(item.name)} من الدفعة"`)}</div>`).join('')||'<div class="studio-batch-empty"><strong>جهّز أول صورة</strong><p>اكتب اسمها تحت المعاينة المباشرة، وبعدها اضغط إضافة لدفعة التحميل.</p></div>'}</div>
    <small class="hint">${(total/1048576).toFixed(1)} MB · الصور محفوظة مؤقتًا على المتصفح ده، وبتفضل موجودة لو قفلت الصفحة.</small>
    ${button('تحميل الدفعة ZIP','batch-download','download',`class="primary" ${state.batch.length&&ui.can('studio','export')?'':'disabled'}`)}
    <div class="actions">${button('إضافة الصورة الحالية','batch-add','add',canRenderVariant()&&ui.can('studio','export')?'':'disabled')}${button('تفريغ الدفعة','batch-clear','',state.batch.length?'':'disabled')}</div>
    ${state.batchUndo.length?button('تراجع عن الإزالة','batch-undo','right'):''}`;
}
async function addToBatch() {
  const item=await renderExport();
  const name=item.name,record=await saveItem(state.owner,'batch',{id:crypto.randomUUID(),name,...item,created:Date.now()});
  state.batch.push(record);state.busy='';paint();status('اتضافت «'+name+'» للدفعة. ارفع التصميم اللي بعده.');
}
async function downloadBatch() {
  guard('export');if(!state.batch.length)throw Error('دفعة التحميل فاضية.');
  state.busy='بنجهّز ملف ZIP…';paint();const snapshot=[...state.batch];
  const zip=await makeZip(snapshot,(done,total)=>{const line=host.querySelector('[data-studio-progress]');if(line)line.textContent='بنجهّز الدفعة… '+done+' / '+total;});
  saveDownload(zip,safeName(state.batchName)+'.zip');state.busy='';paint();status('تم تجهيز '+snapshot.length+' صورة في ZIP واحد. الدفعة لسه محفوظة لحد ما تفرّغها.');
}
async function removeBatch(ids) {
  const items=state.batch.filter(item=>ids.includes(item.id));await deleteItems(state.owner,'batch',ids);state.batchUndo=items;
  state.batch=state.batch.filter(item=>!ids.includes(item.id));paint();status('اتشالت '+items.length+' صورة من الدفعة. تقدر تتراجع من الزر تحت.');
}
async function action(value) {
  if(state.busy&&value!=='cancel')return;
  if(value==='cancel'){parser?.cancel();return;}
  if(value==='stickers-mode'){state.stickerMode=true;paint();return;}
  if(value==='inspect-template'){guard('edit');return library.action('inspect:'+state.template.id);}
  if(value==='upload'){guard('edit');library.open('upload');return;}
  if(value==='variants-batch')return addVariantsToBatch();
  if(value==='variant-save')return saveVariant();
  if(value==='variant-update')return saveVariant(true);
  if(value==='product-layers'){state.tool='layers';state.layerMode='psd';paint();return;}
  if(value==='variant-undo'){guard('edit');if(state.variantUndo){state.variants.push(state.variantUndo);state.variantUndo=null;await saveConfiguration();paint();}return;}
  if(value==='library'){library.open();return;}
  if(value==='art'){guard('edit');host.querySelector('#studio-art-file').click();return;}
  if(value==='download')return download();
  if(value==='batch-add')return addToBatch();
  if(value==='batch-download')return downloadBatch();
  if(value==='batch-clear')return removeBatch(state.batch.map(item=>item.id));
  if(value.startsWith('batch-remove:'))return removeBatch([value.split(':')[1]]);
  if(value==='batch-undo'){for(const item of state.batchUndo)await saveItem(state.owner,'batch',item);state.batch=[...state.batch,...state.batchUndo].sort((a,b)=>a.created-b.created);state.batchUndo=[];paint();return;}
  if(value==='template-info'){ui.toast(templateNotes().join(' '));return;}
  if(value==='dismiss-error'){state.error='';paint();return;}
  const [kind,key]=value.split(':');
  if(value==='split'){state.split=!state.split;paint();return;}
  if(value==='brand-upload'){guard('edit');host.querySelector('#studio-logo-file').click();return;}
  if(value==='brand-save-color') {
    guard('edit');const color=host.querySelector('#studio-brand-color').value;
    state.brand.colors=[...new Set([...state.brand.colors,color])];
    await saveItem(state.owner,'brand',state.brand);paint();status('اتحفظ لون البراند.');return;
  }
  if(kind==='brand-logo') {
    guard('edit');const logo=key==='builtin'?{name:'لوجو جواك',blob:await (await fetch('/brand-mark.png')).blob()}:state.brand.logos[Number(key)];
    if(logo)await editor.addImage(logo.blob,logo.name);state.tool='design';state.tab='design';paint();return;
  }
  if(kind==='brand-color'){guard('edit');if(!editor.inspector()||editor.inspector().type==='image')throw Error('اختار نص أو شكل لتطبيق لون البراند.');editor.update('fill',key);return;}
  if(kind==='print-bg'){guard('edit');checkpoint();currentArea().touched=true;state.options.printBackground=key;editor.setBackground(key);schedule();return;}
  if(kind==='workspace-bg'){await setWorkspaceBackground(key);paint();return;}
  if(kind==='area-upload'){guard('edit');await activateArea(key||null);host.querySelector('#studio-art-file').click();return;}
  if(kind==='area'){await activateArea(key||null);state.tool='design';state.tab='design';paint();return;}
  if(kind==='product-mode'){state.productMode=key;paint();return;}
  if(kind==='layer-parent'){state.layerParent=key==='undefined'?'':key;paint();return;}
  if(kind==='material-reset'){setMaterial(key,null);paint();return;}
  if(kind==='layer-color-reset'){guard('edit');delete state.layerColors[key];state.variantDirty=Boolean(state.activeVariant);paint();return;}
  if(kind==='variant'){const v=state.variants.find(v=>v.id===key);if(v){state.visibility={...v.visibility};state.layerColors={...v.colors};state.activeVariant=v.id;state.variantDirty=false;state.variantName=v.name;paint();}return;}
  if(kind==='variant-remove'){guard('edit');state.variantUndo=state.variants.find(v=>v.id===key);state.variants=state.variants.filter(v=>v.id!==key);if(state.activeVariant===key)state.activeVariant=null;await saveConfiguration();paint();return;}
  if(kind==='select'){editor.select(key);return;}
  if(kind==='layers-mode'){state.layerMode=key;paint();return;}
  if(kind==='object'){guard('edit');await editor.command(key,value.split(':')[2]);return;}
  if(kind==='align'){guard('edit');editor.align(key);return;}
  if(kind==='edit'){guard('edit');editor.update(key,0);return;}
  if(value==='add-text'){guard('edit');editor.addText();state.tool='design';state.tab='design';paint();return;}
  if(kind==='add-shape'){guard('edit');editor.addShape(key);state.tool='design';state.tab='design';paint();return;}
  if(kind==='repeat'||value==='repeat-update') {
    guard('edit');if(!editor.selected())throw Error('اختار طبقة من التصميم الأول.');
    const mode=kind==='repeat'?key:editor.inspector().pattern==='none'?'full-drop':editor.inspector().pattern;
    await editor.repeat(mode,state.patternSize,state.patternGap);state.tab='design';paint();return;
  }
  if(kind==='pane'){state.mobilePane=key;paint();return;}
  if(kind==='zoom'){state.zoom=key==='fit'?100:Math.max(25,Math.min(400,state.zoom+Number(key)));if(key==='fit'){state.panX=0;state.panY=0;}layoutArtboards();const output=host.querySelector('.studio-zoom output');if(output)output.textContent=state.zoom+'%';return;}
  if(kind==='tool'){state.tool=key;paint();return;}
  if(kind==='tab'){state.tab=key;paint();return;}
  if(kind==='template')return chooseTemplate(state.templates[Number(key)]);
  if(value==='template-demo'){saveSession();state.template=null;state.document=null;state.areas={};state.links={};state.labels={};state.variants=[];state.visibility={};state.layerColors={};state.activeVariant=null;await activateArea(null,false);return;}
  guard('edit');
  if(kind==='layer'){const node=allLayers(state.document).find(l=>l.id===key);state.visibility[key]=!(displayedVisibility()[key]??node.hidden);state.variantDirty=Boolean(state.activeVariant);paint();return;}
  if(value==='undo'||value==='redo') {
    await editor[value]();paint();return;
  }
  checkpoint();
  if(value==='flip')state.options.flip=!state.options.flip;
  if(value==='center'){state.options.x=0;state.options.y=0;}
  if(value==='reset')state.options={...defaults,size:state.options.size,format:state.options.format};
  paint();
}
function attach() {
  controller?.abort();controller=new AbortController();const signal=controller.signal;
  host.addEventListener('list-reordered',event=>{if(event.target.matches('[data-layer-order]')&&!locked()){editor.reorder(event.detail.id,event.detail.target);host.querySelector('[data-sort-id="'+CSS.escape(event.detail.id)+'"] [data-grip]')?.focus({preventScroll:true});}},{signal});
  host.addEventListener('click',event=>{
    const button=event.target.closest('[data-studio-action]');if(button)Promise.resolve(action(button.dataset.studioAction)).catch(fail);
  },{signal});
  host.addEventListener('change',event=>{
    const el=event.target;
    if(el.id==='studio-psd-file')uploadTemplate(el.files[0]).catch(fail);
    if(el.id==='studio-art-file')(async()=>{for(const file of el.files)await loadArt(file);})().catch(fail);
    if(el.id==='studio-logo-file')(async()=>{
      guard('edit');const file=el.files[0];if(!file)return;
      if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>20*1024*1024)throw Error('اختار صورة لوجو لحد 20 MB.');

      state.brand.logos.push({id:crypto.randomUUID(),blob:file,name:file.name});await saveItem(state.owner,'brand',state.brand);paint();status('اتحفظ اللوجو في هوية البراند.');
    })().catch(fail);
    if(el.hasAttribute('data-studio-batch-item')){const item=state.batch.find(i=>i.id===el.dataset.studioBatchItem);if(item){item.name=safeName(el.value);el.value=item.name;saveItem(state.owner,'batch',item).catch(fail);}return;}
    if(el.hasAttribute('data-studio-area-link')){linkArea(el.dataset.studioAreaLink,el.value).catch(fail);return;}
    if(el.hasAttribute('data-studio-area-label')){guard('edit');state.labels[el.dataset.studioAreaLabel]=el.value.trim().slice(0,100);saveConfiguration().then(paint).catch(fail);return;}
    if(el.hasAttribute('data-material-color')){try{setMaterial(el.dataset.materialColor,el.value);refreshTools();}catch(error){fail(error);}return;}
    if(el.hasAttribute('data-studio-layer-color')){try{guard('edit');state.layerColors[el.dataset.studioLayerColor]=el.value;state.variantDirty=Boolean(state.activeVariant);paint();}catch(error){fail(error);}return;}
    if(el.hasAttribute('data-studio-workspace-color')){setWorkspaceBackground(el.value).catch(fail);return;}
    if(el.hasAttribute('data-studio-uniform')){editor.setUniform(el.checked);}
    if(el.hasAttribute('data-studio-pattern')){const n=Number(el.value);if(!Number.isFinite(n))return;if(el.dataset.studioPattern==='size')state.patternSize=Math.max(30,Math.min(500,n));else state.patternGap=Math.max(0,Math.min(150,n));}
    if(el.hasAttribute('data-studio-template')){
      if(el.value==='demo')action('template-demo').catch(fail);else chooseTemplate(state.templates[Number(el.value)]).catch(fail);
    }
    if(el.hasAttribute('data-studio-target')){
      activateArea(el.value).catch(fail);
    }
  },{signal});
  host.addEventListener('input',event=>{
    const el=event.target;
    if(el.hasAttribute('data-material-color')){if(!locked())setMaterial(el.dataset.materialColor,el.value);return;}
    if(el.hasAttribute('data-studio-variant-name')){state.variantName=el.value;return;}
    if(el.hasAttribute('data-studio-layer-search')){state.layerSearch=el.value;const body=host.querySelector('.studio-tool-body');const start=el.selectionStart;body.innerHTML=psdControls();const input=body.querySelector('[data-studio-layer-search]');input.focus();input.setSelectionRange(start,start);return;}
    if(el.hasAttribute('data-studio-workspace-color')){setWorkspaceBackground(el.value,false).catch(fail);return;}
    if(el.hasAttribute('data-studio-batch-name')){state.batchName=el.value;return;}
    if(el.hasAttribute('data-studio-property')){if(locked()||el.value==='')return;try{editor.update(el.dataset.studioProperty,el.value);}catch(error){fail(error);}return;}
    if(el.hasAttribute('data-studio-print-color')){if(locked())return;checkpoint();currentArea().touched=true;state.options.printBackground=el.value;editor.setBackground(el.value);return;}
    if(el.hasAttribute('data-studio-image-name')){if(!ui.can('studio','export'))return;state.imageName=el.value;return;}
    if(el.hasAttribute('data-studio-option')){
      const key=el.dataset.studioOption;
      if(!['size','format'].includes(key)&&locked())return;
      const value=['scale','rotation','x','y','size'].includes(key)?Number(el.value):el.value;
      if(state.options[key]===value)return;
      checkpoint();state.options[key]=value;schedule();
      host.querySelectorAll('[data-studio-action=undo]').forEach(b=>b.disabled=false);
      host.querySelectorAll('[data-studio-action=redo]').forEach(b=>b.disabled=true);
    }
    if(el.hasAttribute('data-studio-transparent')){if(locked())return;checkpoint();state.options.background=el.checked?'transparent':'#ececeb';paint();}
  },{signal});
  host.addEventListener('dragover',event=>{if(event.target.closest('[data-studio-drop]')){event.preventDefault();event.dataTransfer.dropEffect='copy';}},{signal});
  host.addEventListener('drop',event=>{
    if(!event.target.closest('[data-studio-drop]'))return;event.preventDefault();const file=event.dataTransfer.files[0];
    if(file)(/\.ps[db]$/i.test(file.name)?uploadTemplate(file):loadArt(file)).catch(fail);
  },{signal});
  let splitDrag=false,boardDrag=null;
  host.addEventListener('pointerdown',event=>{
    if(state.panning&&event.target.closest('.studio-stage')){boardDrag={x:event.clientX,y:event.clientY};host.querySelector('.studio-stage').setPointerCapture(event.pointerId);event.preventDefault();return;}
    if(!event.target.matches('.studio-split-handle'))return;
    splitDrag=true;event.target.setPointerCapture(event.pointerId);event.preventDefault();
  },{signal});
  host.addEventListener('pointermove',event=>{
    if(boardDrag){state.panX+=event.clientX-boardDrag.x;state.panY+=event.clientY-boardDrag.y;boardDrag={x:event.clientX,y:event.clientY};layoutArtboards();return;}
    if(!splitDrag)return;
    const area=host.querySelector('.studio-workspace'),rect=area.getBoundingClientRect(),tools=host.querySelector('.studio-tools').getBoundingClientRect();
    state.splitRatio=Math.max(25,Math.min(75,Math.round((rect.right-tools.width-15-event.clientX)/(rect.width-tools.width-45)*100)));
    area.style.setProperty('--design-share',state.splitRatio+'fr');area.style.setProperty('--preview-share',100-state.splitRatio+'fr');event.target.setAttribute('aria-valuenow',state.splitRatio);
  },{signal});
  const endDrag=()=>{splitDrag=false;boardDrag=null;};
  host.addEventListener('pointerup',endDrag,{signal});host.addEventListener('pointercancel',endDrag,{signal});
  host.addEventListener('focusout',event=>{if(event.target.hasAttribute('data-studio-property'))setTimeout(refreshTools,0);},{signal});
  document.addEventListener('keydown',event=>{
    if(state.stickerMode)return;
    if(document.querySelector('.studio-library-dialog[open]')||host.dataset.page!=='studio'||document.activeElement?.matches('input,textarea,select,[contenteditable]')||editor.selected()?.isEditing)return;
    if(event.target.matches('.studio-split-handle')&&['ArrowLeft','ArrowRight'].includes(event.key)){event.preventDefault();state.splitRatio=Math.max(25,Math.min(75,state.splitRatio+(event.key==='ArrowLeft'?5:-5)));paint();return;}
    const modifier=event.ctrlKey||event.metaKey;
    if(event.code==='Space'){event.preventDefault();state.panning=true;editor.canvas.skipTargetFind=true;host.querySelector('.studio-stage')?.classList.add('is-panning');}
    if(modifier&&event.key.toLowerCase()==='z'){event.preventDefault();action(event.shiftKey?'redo':'undo').catch(fail);}
    if(modifier&&event.key.toLowerCase()==='s'){event.preventDefault();download().catch(fail);}
    if(modifier&&event.key.toLowerCase()==='d'){event.preventDefault();editor.command('duplicate').catch(fail);}
    if(['Delete','Backspace'].includes(event.key)&&editor.selected()){event.preventDefault();if(!locked())editor.command('delete').catch(fail);}
    if(event.key==='Escape'){editor.canvas.discardActiveObject();editor.canvas.requestRenderAll();refreshTools();}
  },{signal});
  host.addEventListener('wheel',event=>{if(!event.target.closest('#studio-design-host'))return;event.preventDefault();event.stopPropagation();state.zoom=Math.max(25,Math.min(400,Math.round(state.zoom*(event.deltaY>0?.9:1.1))));layoutArtboards();const output=host.querySelector('.studio-zoom output');if(output)output.textContent=state.zoom+'%';},{signal,capture:true,passive:false});
  document.addEventListener('keyup',event=>{if(event.code==='Space'){state.panning=false;editor.canvas.skipTargetFind=false;host.querySelector('.studio-stage')?.classList.remove('is-panning');}},{signal});
}
export function mountStudio(container,context) {
  host=container;ui=context;
  if(state?.owner!==context.owner){state?.image?.close();parser?.cancel();editor?.dispose();editor=null;library?.dispose();library=null;state=fresh(context.owner);}
  ensureEditor();
  if(!library)library=new TemplateLibrary({canEdit:()=>!locked(),toast:(message,type)=>ui.toast(message,type),
    changed:templates=>{state.templates=templates;paint();},
    choose:async(template,document)=>{await chooseTemplate(template,document);state.tool='design';paint();},
    analyze,thumbnail:createThumbnail,target:document=>candidates(document)[0]?.id||null,
    loaded:template=>state.template?.id===template.id?state.document:state.sessions[template.id]?.document,
    busy:message=>{state.busy=message;const overlay=host.querySelector('.studio-busy');if(overlay)overlay.hidden=!message;const line=host.querySelector('[data-studio-progress]');if(line)line.textContent=message;},
    saveLocal:item=>saveItem(state.owner,'template',item),listLocal:()=>listItems(state.owner,'template')});
  attach();paint();
  if(!state.loaded){state.loaded=true;Promise.all([listItems(state.owner,'template'),listItems(state.owner,'brand'),listItems(state.owner,'batch'),listItems(state.owner,'studio-ui')]).then(([templates,brands,batch,prefs])=>{state.templates=templates;if(prefs[0]?.background&&(prefs[0].background==='transparent'||/^#[0-9a-f]{6}$/i.test(prefs[0].background)))state.workspaceBackground=prefs[0].background;state.batch=batch.sort((a,b)=>a.created-b.created);if(brands[0])state.brand=brands[0];paint();return library.load(templates);}).then(async()=>{const sample=state.templates.find(t=>t.prepared&&!t.archived);if(sample&&!state.template&&!hasDesign()){await chooseTemplate(sample);paint();}}).catch(fail);}
}
