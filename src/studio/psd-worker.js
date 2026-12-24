import {readPsd} from 'ag-psd';
import {decodeLayer,decodeComposite} from './adaptive-pixels.js';

const PREVIEW_BYTES=64*1024*1024;
function all(nodes) {return nodes.flatMap(node=>[node,...all(node.children||[])]);}
function area(rect) {return Math.max(0,(rect?.right||0)-(rect?.left||0))*Math.max(0,(rect?.bottom||0)-(rect?.top||0));}
function progress(message,percent) {if(typeof self!=='undefined')self.postMessage({progress:message,percent});}
function colorHex(color){return color&&['r','g','b'].every(k=>Number.isFinite(color[k]))?'#'+['r','g','b'].map(k=>Math.max(0,Math.min(255,Math.round(color[k]))).toString(16).padStart(2,'0')).join(''):null;}
function packedLayer(node,path,scale,mode,palette,hidden=false) {
  const placed=node.placedLayer,points=placed?.warp?.customEnvelopeWarp?.meshPoints;
  const supported=placed?.warp?.style==='custom'&&points?.length===16&&placed.width&&placed.height;
  const regular=supported&&points.every((p,i)=>Math.abs(p.x-i%4*placed.width/3)<.001&&Math.abs(p.y-Math.floor(i/4)*placed.height/3)<.001);
  const mask=node.mask;
  const result={id:path,name:node.name||'طبقة بدون اسم',left:(node.left||0)*scale,top:(node.top||0)*scale,
    width:((node.right||0)-(node.left||0))*scale,height:((node.bottom||0)-(node.top||0))*scale,
    hidden:Boolean(node.hidden),ancestorsHidden:hidden,opacity:node.opacity??1,blend:node.blendMode||'normal',clipping:Boolean(node.clipping),
    image:node.children?null:decodeLayer(node,scale,mode,false,palette),
    mask:mask?{disabled:mask.disabled,defaultColor:mask.defaultColor,positionRelativeToLayer:mask.positionRelativeToLayer,
      left:(mask.left||0)*scale,top:(mask.top||0)*scale,image:decodeLayer(node,scale,mode,true)}:null,
    fillColor:node.vectorFill?.type==='color'?colorHex(node.vectorFill.color):null,
    placed:placed?{sourceId:placed.id||null,width:placed.width,height:placed.height,transform:(placed.nonAffineTransform||placed.transform)?.map(v=>v*scale),
      mesh:supported&&!regular?points:null,warped:Boolean(placed.warp&&placed.warp.style!=='none'&&!supported),filters:Boolean(placed.filter?.list?.some(f=>f.enabled))}:null,
    unsupported:Boolean(node.adjustment||node.effects||node.vectorMask)};
  delete node.rawData;
  return result;
}
export async function convert(file,maxEdge=2400) {
  progress('بنقرأ بيانات القالب…',3);
  const buffer=file instanceof Blob?await file.arrayBuffer():file;
  if(buffer.byteLength<26)throw Error('الملف مش PSD صالح أو التحميل ناقص.');
  const header=new DataView(buffer),version=header.getUint16(4);
  if(header.getUint32(0)!==0x38425053||![1,2].includes(version))throw Error('اختار ملف PSD أو PSB صالح.');
  const width=header.getUint32(18),height=header.getUint32(14),mode=header.getUint16(24),bits=header.getUint16(22);
  if(!width||!height)throw Error('أبعاد الملف غير صالحة.');
  // Only metadata is parsed here. The original color channels are converted below.
  const parseMode=[7,8,9].includes(mode)?mode===9?3:1:mode;
  header.setUint16(24,parseMode);
  let psd;
  try {
    psd=readPsd(buffer,{useRawData:true,useImageData:true,skipThumbnail:true,skipLinkedFilesData:true,
      imageResourcesWhitelist:['alphaChannelNames','transparencyIndex'],throwForMissingFeatures:false,totalMemoryLimit:256*1024*1024});
  } finally {header.setUint16(24,mode);}
  const flat=all(psd.children||[]),pixels=flat.reduce((sum,n)=>sum+(n.children?0:area(n))+area(n.mask),width*height);
  const largest=flat.reduce((size,n)=>Math.max(size,(n.right||0)-(n.left||0),(n.bottom||0)-(n.top||0)),Math.max(width,height));
  const scale=Math.min(1,maxEdge/Math.max(1,largest),Math.sqrt(PREVIEW_BYTES/Math.max(4,pixels*4)));
  const previewWidth=Math.max(1,Math.ceil(width*scale)),previewHeight=Math.max(1,Math.ceil(height*scale));
  const notes=[];
  if(scale<.999)notes.push(`اتجهّزت معاينة خفيفة ${previewWidth} × ${previewHeight} بدل ${width} × ${height} بكسل.`);
  if(bits!==8)notes.push(`تم تحويل معاينة الألوان من ${bits} إلى 8 بت تلقائيًا.`);
  if(mode!==3)notes.push('تم تحويل ألوان المعاينة إلى RGB تلقائيًا. ألوان الطباعة ممكن تختلف حسب البروفايل.');
  let index=0;
  async function pack(nodes,parent='',hidden=false) {
    const result=[];
    for(let i=0;i<nodes.length;i++) {
      const node=nodes[i],path=parent?parent+'.'+i:String(i);
      progress(`بنجهّز الطبقة ${index+1} من ${flat.length}…`,Math.round(8+index/Math.max(1,flat.length)*80));
      const packed=packedLayer(node,path,scale,mode,psd.palette,hidden);index++;
      if(node.children)packed.children=await pack(node.children,path,hidden||node.hidden);
      result.push(packed);
      await new Promise(resolve=>setTimeout(resolve,0));
    }
    return result;
  }
  const children=await pack(psd.children||[]);
  progress('بنجهّز الصورة النهائية للقالب…',92);
  let composite=null;
  try{composite=decodeComposite(psd,scale,mode);}catch{notes.push('الصورة المجمّعة للقالب غير مكتملة. المعاينة بتستخدم الطبقات المقروءة.');}
  return {width:previewWidth,height:previewHeight,originalWidth:width,originalHeight:height,previewScale:scale,
    bitsPerChannel:bits,colorMode:mode,notes,composite,children};
}
async function readPrepared(file) {
 if(file.size>32*1024*1024)throw Error('قالب الويب أكبر من 32 MB.');
 const document=JSON.parse(await file.text());
 if(!Number.isInteger(document.width)||!Number.isInteger(document.height)||document.width<1||document.height<1||document.width>8192||document.height>8192||!Array.isArray(document.children))throw Error('بيانات قالب الويب غير صالحة.');
 let pixels=0,layers=0;function validate(value){if(!value||typeof value!=='object')return;if(value.encoding){if(!['png','webp'].includes(value.encoding)||!Number.isInteger(value.width)||!Number.isInteger(value.height)||value.width<1||value.height<1||value.width>8192||value.height>8192||typeof value.data!=='string'||value.data.length>44*1024*1024)throw Error('صورة طبقة القالب غير صالحة.');pixels+=value.width*value.height*4;if(pixels>76*1024*1024)throw Error('القالب محتاج معاينة أخف.');return;}if(value.id!==undefined&&++layers>3000)throw Error('عدد طبقات القالب أكبر من المسموح.');Object.values(value).forEach(validate);}validate(document);
 async function decode(value){if(!value||typeof value!=='object')return;if(value.encoding){const bytes=Uint8Array.from(atob(value.data),c=>c.charCodeAt(0)),image=await createImageBitmap(new Blob([bytes],{type:'image/'+value.encoding}));if(image.width!==value.width||image.height!==value.height){image.close();throw Error('أبعاد صورة القالب غير متطابقة.');}const canvas=new OffscreenCanvas(image.width,image.height),ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);value.data=ctx.getImageData(0,0,image.width,image.height).data;image.close();delete value.encoding;return;}for(const child of Object.values(value))await decode(child);}
 progress('بنفتح قالب المنتج الجاهز…',10);await decode(document);return document;
}
if(typeof self!=='undefined')self.onmessage=async({data})=>{
  const file=data.file||data;
  try {
    const result=await (data.prepared?readPrepared(file):convert(file,data.maxEdge||2400)),transfers=new Set();
    function collect(value){if(!value||typeof value!=='object')return;if(ArrayBuffer.isView(value))transfers.add(value.buffer);else Object.values(value).forEach(collect);}
    collect(result);self.postMessage({result},[...transfers]);
  } catch(error) {
    const memory=/memory|allocation|array buffer|arraybuffer|out of|invalid typed array length/i.test(error.message||'');
    self.postMessage({error:memory?'المتصفح وصل لحد الذاكرة أثناء قراءة الملف.':'تعذّرت قراءة جزء من القالب. '+(error.message||'البيانات ناقصة.'),retryable:memory});
  }
};
