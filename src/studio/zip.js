const table=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
async function crc32(blob){let crc=0xffffffff;for(let start=0;start<blob.size;start+=1048576){const bytes=new Uint8Array(await blob.slice(start,start+1048576).arrayBuffer());for(const byte of bytes)crc=table[(crc^byte)&255]^(crc>>>8);}return (crc^0xffffffff)>>>0;}
function header(size){const bytes=new Uint8Array(size);return {bytes,v:new DataView(bytes.buffer)};}
export function safeName(value){return String(value||'gowaak-product').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').replace(/^\.+|[. ]+$/g,'').trim().slice(0,100)||'gowaak-product';}
export function uniqueNames(items){const used=new Set();return items.map(item=>{const name=safeName(item.name.replace(/\.(png|jpe?g|webp)$/i,'')),ext=item.format==='jpeg'?'jpg':item.format==='webp'?'webp':'png';let file=name+'.'+ext,index=2;while(used.has(file.toLocaleLowerCase()))file=name+' ('+(index++)+').'+ext;used.add(file.toLocaleLowerCase());return {...item,filename:file};});}
// STORE avoids recompressing PNG/JPEG/WebP and preserves the exported image bytes exactly.
export async function makeZip(items,progress=()=>{}){
 if(!items.length)throw Error('دفعة التحميل فاضية.');
 if(items.length>65535||items.reduce((n,i)=>n+i.blob.size,0)>0xf0000000)throw Error('الدفعة أكبر من حد ZIP الواحد. حمّلها على دفعتين.');
 const files=uniqueNames(items),parts=[],directory=[];let offset=0,centralSize=0;
 for(let index=0;index<files.length;index++){
  const item=files[index],name=new TextEncoder().encode(item.filename),crc=await crc32(item.blob),now=new Date(item.created||Date.now());
  const time=now.getHours()<<11|now.getMinutes()<<5|now.getSeconds()>>1,date=(Math.max(1980,now.getFullYear())-1980)<<9|(now.getMonth()+1)<<5|now.getDate();
  const {bytes:local,v:l}=header(30+name.length);l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint16(10,time,true);l.setUint16(12,date,true);l.setUint32(14,crc,true);l.setUint32(18,item.blob.size,true);l.setUint32(22,item.blob.size,true);l.setUint16(26,name.length,true);local.set(name,30);parts.push(local,item.blob);
  const {bytes:central,v:c}=header(46+name.length);c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(12,time,true);c.setUint16(14,date,true);c.setUint32(16,crc,true);c.setUint32(20,item.blob.size,true);c.setUint32(24,item.blob.size,true);c.setUint16(28,name.length,true);c.setUint32(42,offset,true);central.set(name,46);directory.push(central);centralSize+=central.length;offset+=local.length+item.blob.size;progress(index+1,files.length);
 }
 const {bytes:end,v:e}=header(22);e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,centralSize,true);e.setUint32(16,offset,true);
 return new Blob([...parts,...directory,end],{type:'application/zip'});
}
