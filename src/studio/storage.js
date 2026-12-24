let database;
async function open() {
  if(!database) database=new Promise((resolve,reject)=>{
    const request=indexedDB.open('gowaak-product-studio',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('items',{keyPath:'key'});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>{database=null;reject(Error('المتصفح مش قادر يفتح مساحة الحفظ. تقدر تكمّل وتحمّل الصورة.'));};
  });
  return database;
}
export async function listItems(owner,kind) {
  const db=await open();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('items','readonly');
    const request=tx.objectStore('items').getAll();
    request.onsuccess=()=>resolve(request.result.filter(item=>item.owner===owner&&item.kind===kind).sort((a,b)=>b.updated-a.updated));
    request.onerror=()=>reject(request.error);
  });
}
export async function saveItem(owner,kind,item) {
  const db=await open();
  const record={...item,owner,kind,key:owner+':'+kind+':'+item.id,updated:Date.now()};
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('items','readwrite');
    tx.objectStore('items').put(record);
    tx.oncomplete=()=>resolve(record);
    tx.onabort=tx.onerror=()=>reject(Error('مساحة المتصفح مش كافية للحفظ. حمّل الصورة وجرّب تفريغ مساحة على الجهاز.'));
  });
}
export async function deleteItems(owner,kind,ids) {
 const db=await open();return new Promise((resolve,reject)=>{const tx=db.transaction('items','readwrite');for(const id of ids)tx.objectStore('items').delete(owner+':'+kind+':'+id);tx.oncomplete=()=>resolve();tx.onabort=tx.onerror=()=>reject(Error('تعذّر تعديل دفعة التحميل. جرّب تاني.'));});
}
