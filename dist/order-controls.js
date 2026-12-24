import {parseAmount,statuses,orderLines,updateStatuses} from "./model.js";
import {workbook} from "./workbook.js";

export const orderStages=["pending","ready","pendingPayment","paymentPaid","paymentFailed","production","awaitingShipment","shipped","delivered","canceled","returned","returnRequested","returnTransit","refunded"];
export const risks=[["high","High Risk"],["moderate","Moderate Risk"],["none","بدون تصنيف"]];
export const regions=["القاهرة","الجيزة","الإسكندرية","الدقهلية","الشرقية","القليوبية","كفر الشيخ","الغربية","المنوفية","البحيرة","الإسماعيلية","بورسعيد","السويس","دمياط","شمال سيناء","جنوب سيناء","الفيوم","بني سويف","المنيا","أسيوط","سوهاج","قنا","الأقصر","أسوان","البحر الأحمر","الوادي الجديد","مطروح"];
export const channels=["بيع مباشر","واتساب","إنستجرام","تجربة"];
export const paymentIds=["cod","paymob","Instapay","deposit & Cod","Vodafone Cash"];
export const orderSettings=(raw={})=>({
  payment:paymentIds.includes(raw.payment)?raw.payment:"cod",
  source:channels.includes(raw.source)?raw.source:"بيع مباشر",
  start:["pending","ready","pendingPayment"].includes(raw.start)?raw.start:"pending",
  ship:Number.isInteger(raw.ship)&&raw.ship>=0&&raw.ship<=999999999?raw.ship:0,
  rates:Object.fromEntries(regions.filter(name=>Number.isInteger(raw.rates?.[name])&&raw.rates[name]>=0&&raw.rates[name]<=999999999).map(name=>[name,raw.rates[name]])),
  requireAlt:raw.requireAlt===true,requireEmail:raw.requireEmail===true
});
export const cleanPhone=value=>String(value??"").trim().replace(/[٠-٩]/g,char=>"٠١٢٣٤٥٦٧٨٩".indexOf(char)).replace(/[^0-9+]/g,"");
const validPhone=value=>/^\+?\d{7,15}$/.test(value);
export function catalog(working,records=workbook["ar-products"].rows) {
  const known=new Set(working.map(p=>p.sku));
  return [...working.map(p=>({...p,variants:p.variants||(p.sku==="LS-156-02"?["١٥٫٦ بوصة"]:[])})),
    ...records.flatMap(row=>{
      if(!row[3]||!row[1]||known.has(row[3])) return [];
      known.add(row[3]);
      return [{sku:row[3],name:row[1],image:row[13]||row[14]||"",price:Math.round((Number(row[7])||Number(row[6])||0)*100),cost:Math.round((Number(row[8])||0)*100),
        stock:{},vendor:"",variants:String(row[10]||"").split(/\s*\/\s*/).filter(Boolean)}];
    })];
}
export function totals(lines,shipping,override) {
  const goods=lines.reduce((n,item)=>n+item.price*item.quantity,0);
  const total=override===""?goods+shipping:parseAmount(override);
  return {goods,shipping,total};
}
export function newOrder(data,fields,lines,settings,date) {
  if(!lines.length) throw Error("اختار منتج واحد على الأقل.");
  const customer=fields.customer.trim(),phone=cleanPhone(fields.phone),altPhone=cleanPhone(fields.altPhone);
  const email=fields.email.trim().toLowerCase(),address=fields.address.trim();
  if(!customer||!validPhone(phone)||!regions.includes(fields.city)||!address) throw Error("راجع الاسم والموبايل والمحافظة والعنوان.");
  if((fields.altPhone.trim()||settings.requireAlt)&&!validPhone(altPhone)) throw Error("راجع رقم الموبايل البديل.");
  if((email||settings.requireEmail)&&!/^\S+@\S+\.\S+$/.test(email)) throw Error("راجع البريد الإلكتروني.");
  const ship=parseAmount(fields.shipping);
  const {goods,total}=totals(lines,ship,fields.override);
  if(!Number.isSafeInteger(ship)||!Number.isSafeInteger(goods)||goods>999999999||!Number.isSafeInteger(total)||total<=0||total<ship) throw Error("راجع رسوم الشحن والإجمالي.");
  if(lines.some(l=>!Number.isInteger(l.quantity)||l.quantity<1||l.quantity>999)) throw Error("راجع كميات المنتجات.");
  const [first]=lines;
  return {
    id:"GW-"+data.seq,items:lines.map(({sku,name,variant,quantity,price,cost,image})=>({sku,name,variant,quantity,price,cost,image})),
    sku:first.sku,product:lines.length===1?first.name:first.name+" + "+(lines.length-1),
    variant:first.variant,quantity:lines.reduce((n,i)=>n+i.quantity,0),vendor:first.vendor,
    customer,phone,altPhone,email,city:fields.city,address,payment:fields.payment,source:fields.source,
    note:fields.note.trim(),customerNote:fields.customerNote.trim(),status:settings.start,created:date,
    due:null,delivered:null,amount:total,shipping:ship,productValue:goods,cost:lines.reduce((n,i)=>n+i.cost*i.quantity,0),
    ...(total<goods+ship?{discount:goods+ship-total}:total>goods+ship?{adjustment:total-goods-ship}:{})
  };
}

export function bulkLocal(data,key,ids,values,date) {
  const selected=new Set(ids);
  if(!selected.size) throw Error("حدد السجلات الأول.");
  if(key==="orders") return updateStatuses(data,ids,values.status,values.note,date);
  if(key==="stock-view") {
    const quantity=Number(values.quantity);
    if(!values.vendor||!Number.isInteger(quantity)||quantity<0||quantity>99999||!values.note.trim()) throw Error("راجع المورد والكمية وسبب التعديل.");
    return {...data,products:data.products.map(p=>selected.has(p.sku)?{
      ...p,stock:{...p.stock,[values.vendor]:quantity},
      stockHistory:[{date,vendor:values.vendor,before:p.stock[values.vendor]||0,quantity,note:values.note.trim()},...(p.stockHistory||[])]
    }:p)};
  }
  if(key==="vendor-view") {
    if(!["مورد","منافس","ماركت بليس"].includes(values.role)) throw Error("اختار النوع.");
    return {...data,suppliers:data.suppliers.map(p=>selected.has(p.id)?{...p,role:values.role,...(values.note.trim()?{note:values.note.trim()}:{})}:p)};
  }
  if(key==="ledger-view") {
    const expenses=data.entries.filter(entry=>selected.has(entry.id));
    if(expenses.some(e=>e.kind!=="expense")) throw Error("تعديل التصنيف الجماعي متاح للمصروفات فقط.");
    return {...data,entries:data.entries.map(e=>selected.has(e.id)?{...e,category:values.category}:e)};
  }
  throw Error("التعديل الجماعي مش متاح للعرض ده.");
}
