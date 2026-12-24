// The library format is streamed: only one prepared template is held at a time.
export async function* libraryEntries(file){
 if(file.size>1024*1024*1024)throw Error('قسّم المكتبة لدفعات أقل من 1 GB.');
 const reader=file.stream().getReader(),decoder=new TextDecoder();let buffer='',header=null,count=0;
 try{while(true){const part=await reader.read();buffer+=decoder.decode(part.value||new Uint8Array(),{stream:!part.done});let end;
  while((end=buffer.indexOf('\n'))!==-1||part.done&&buffer.trim()){const line=end===-1?buffer:buffer.slice(0,end);buffer=end===-1?'':buffer.slice(end+1);if(!line.trim())continue;if(line.length>48*1024*1024)throw Error('أحد قوالب الدفعة أكبر من الحجم المسموح.');const item=JSON.parse(line.replace(/^\uFEFF/,''));
   if(!header){if(item.format!=='gowaak-library-v1'||!Number.isInteger(item.count)||item.count<1||item.count>200)throw Error('اختار ملف مكتبة جواك صالح.');header=item;yield {header};}
   else{if(++count>header.count)throw Error('عدد قوالب المكتبة غير متطابق.');yield {entry:item,index:count,total:header.count};}
  }if(buffer.length>48*1024*1024)throw Error('أحد قوالب الدفعة أكبر من الحجم المسموح.');if(part.done)break;
 }if(!header||count!==header.count)throw Error('ملف المكتبة ناقص.');}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
export function decodeLibraryEntry(entry){
 const meta=entry?.meta;if(!meta||typeof meta.id!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(meta.id)||typeof meta.name!=='string'||!meta.name.trim()||meta.name.length>120||meta.filename!==meta.id+'.gwmockup'||!Number.isSafeInteger(meta.size)||meta.size<26||meta.size>32*1024*1024||typeof meta.categoryId!=='string'||!/^[a-zA-Z0-9-]{1,60}$/.test(meta.categoryId)||typeof meta.categoryName!=='string'||meta.categoryName.length>100||!['apparel','home','accessories','stickers','bags','games','stationery'].includes(meta.rootId)||!meta.config?.mapping||typeof meta.needsReview!=='boolean')throw Error('بيانات أحد القوالب غير صالحة.');
 function bytes(value,max){if(typeof value!=='string'||value.length>max*1.34+8)throw Error('بيانات القالب أكبر من الحد المسموح.');const raw=atob(value);if(raw.length>max)throw Error('حجم القالب غير صالح.');return Uint8Array.from(raw,c=>c.charCodeAt(0));}
 const file=bytes(entry.fileData,32*1024*1024),thumbnail=bytes(entry.thumbnailData,1024*1024);if(file.length!==meta.size||file[0]!==123||thumbnail.length<8||new DataView(thumbnail.buffer).getUint32(0)!==0x89504e47)throw Error('ملف القالب أو صورته ناقص.');
 return {meta,file:new Blob([file],{type:'application/json'}),thumbnail:new Blob([thumbnail],{type:'image/png'})};
}
