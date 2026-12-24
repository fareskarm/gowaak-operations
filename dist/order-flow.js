import {orderLines,statuses,parseAmount,today} from "./model.js";

import {supplierMode,walletName,walletList} from "./finance-wallets.js";
import {returnBasis,apportion} from "./round-accounts.js";
import {photoUrl,normalizeOrderNumber} from "./order-detail-tools.js";

export const finalStates=["paid","returned","canceled"];
export const easyStatus={pending:"pending",ready:"confirmed",vendor:"confirmed",pendingPayment:"pending_payment",paymentPaid:"paid",paymentFailed:"paid_failed",production:"processing",awaitingShipment:"waiting_for_pickup",shipped:"in_delivery",delivered:"delivered",paid:"delivered",canceled:"canceled",returned:"returning_from_delivery",returnRequested:"request_refund",returnTransit:"refund_in_progress",refunded:"refunded"};
export const uuidPattern=/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
const paymentAccounts=new Map([["paymob","Paymob"],["instapay","البنك"],["vodafone cash","المحفظة"]]);
const legacySource=o=>String(o.payment).toLowerCase()==="paymob"?"Paymob":o.vendor;
export const sourceOf=o=>o.collector||paymentAccounts.get(String(o.payment).toLowerCase())||o.vendor;
export const remaining=o=>Math.max(0,o.amount-(o.deposit||0)+(o.depositRefund||0));
const valid=(condition,message)=>{if(!condition)throw Error(message);};
function cash(value){const result=parseAmount(value);valid(Number.isSafeInteger(result),"راجع المبلغ بالجنيه.");return result;}
function name(value){const text=String(value??"").trim().slice(0,120);valid(!Object.hasOwn(Object.prototype,text)&&text!=="prototype","راجع الاسم.");return text;}
const variant=line=>String(line.variant||"ستاندرد").trim();
const stockCode=line=>JSON.stringify([line.sku,variant(line)]);
function defaultVariant(p){return p.stockVariant||((p.variants?.length===1&&p.variants[0])||(p.sku==="LS-156-02"?"١٥٫٦ بوصة":"ستاندرد"));}
export function availableStock(data,line){
  const p=data.products.find(x=>x.sku===line.sku);
  if(!p)return {};
  return p.stockVariants?.[stockCode(line)]||(defaultVariant(p)===variant(line)?p.stock||{}:{});
}
function moveStock(data,line,location,delta,basis){
  if(!delta)return 0;
  let p=data.products.find(x=>x.sku===line.sku);
  if(!p){valid(delta>0,"القطعة مش موجودة في المخزن.");p={sku:line.sku,name:line.name,vendor:location,stock:{},stockVariant:variant(line),price:line.price||0,cost:line.cost||0};data.products.push(p);}
  if(!p.stockVariants)p.stockVariants={[stockCode({sku:p.sku,variant:defaultVariant(p)})]:{...p.stock}};
  const counts=p.stockVariants[stockCode(line)]??={};
  valid((counts[location]||0)+delta>=0,"الكمية المتاحة غير كافية: "+line.name+" · "+variant(line)+" · "+location);
  const count=counts[location]||0;
  const values=(p.stockValues??={})[stockCode(line)]??={};
  const previous=values[location]??(count*(p.cost??line.cost??0));
  const value=basis??(delta>0?delta*(line.cost||0):apportion(previous,[-delta,count+delta])[0]);
  valid(delta>0||previous>=value,"راجع قيمة المخزون المرتبطة بحركة القطعة.");
  values[location]=previous+(delta>0?value:-value);
  counts[location]=count+delta;
  p.stock[location]=(p.stock[location]||0)+delta;
  return value;
}
function post(data,o,label,account,delta,date,category){
  if(!delta)return;
  data.entries.unshift({id:"TX-"+data.seq++,kind:"movement",label:label+" · "+o.id,category,account,amount:Math.abs(delta),delta,date,round:data.round,orderId:o.id});
}
// Keep a receipt of each cost already posted. A status retry, correction or
// supplier change then posts only the difference against the original wallet.
export function reconcileSupplier(data,o,date,activate=false){
  const old=o.supplierBill;
  if(!old&&!activate&&!o.walletVersion)return;
  if(!o.vendor)return;
  const mode=old?.account===o.vendor?old.mode:supplierMode(data,o.vendor);
  const executing=["production","awaitingShipment","shipped","delivered","paid","returnRequested","returnTransit","returned"].includes(o.status);
  const active=executing || (o.status==="paymentPaid" && old?.started);
  const received=(o.deposit||0)-(o.depositRefund||0)+(o.gatewayReceived||0);
  let amount=0;
  if(mode!=="manual"&&active&&(mode==="prepaid"||o.status==="paid"||o.status==="returned"||o.amount>0&&received>=o.amount)){
    amount=o.status==="returned"?(o.returnLoss||0):(o.cost||0)+(o.supplierShipping??o.shipping??0);
  }
  if(o.status==="canceled")amount=o.canceledSupplierCost||0;
  if(old?.charged&&old.account!==o.vendor)post(data,o,"عكس تكلفة المورد",old.account,old.charged,date,"محفظة المورد");
  const previous=old?.account===o.vendor?old.charged:0;
  if(previous!==amount)post(data,o,"تسوية تكلفة التنفيذ والشحن",o.vendor,previous-amount,date,"محفظة المورد");
  o.supplierBill={account:o.vendor,mode,charged:amount,started:Boolean(active)};
}
function log(o,who,text,date){(o.notes??=[]).push({text,author:who,created:date});}
export function migrateFlow(data,date=today()){
  data.round??=date.slice(0,7); data.rounds??=[data.round];data.withdrawals??=[];
  for(const o of data.orders){o.round??=data.round;if(o.status==="delivered"&&o.settled)o.status="paid";if(o.status==="paid")o.paidAt??=o.delivered||o.created;}
  return data;
}
function editOrder(data,o,v,who,date){
  valid(!o.archived,"استرجع الأوردر من الأرشيف قبل التعديل.");
  const fields=v.fields||{},original=orderLines(o);
  valid(Array.isArray(v.lines)&&v.lines.length>0&&v.lines.length<=200,"اختار من ١ إلى ٢٠٠ بند.");
  const lines=v.lines.map(l=>{
    const sku=name(l.sku),label=name(l.name),quantity=Number(l.quantity);
    valid(sku&&label&&Number.isInteger(quantity)&&quantity>=1&&quantity<=999,"راجع اسم المنتج والكود والكمية.");
    valid([l.price,l.cost].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999),"راجع سعر وتكلفة الوحدة.");
    valid(!l.image||photoUrl(l.image),"رابط الصورة لازم يبدأ بـ https.");
    return {sku,name:label,quantity,variant:name(l.variant),price:l.price,cost:l.cost,image:photoUrl(l.image)};
  });
  const goods=lines.reduce((sum,l)=>sum+l.price*l.quantity,0),shipping=cash(fields.shipping),discount=cash(fields.discount),adjustment=cash(fields.adjustment);
  const amount=goods+shipping+adjustment-discount,deposit=cash(fields.deposit);
  valid(amount>=0&&amount<=999999999&&deposit>=(o.depositRefund||0)&&deposit-(o.depositRefund||0)+(o.gatewayReceived||0)<=amount,"راجع الإجمالي والعربون والمبالغ المحصّلة أو المردودة بالفعل.");
  const next={};
  for(const key of ["customer","phone","altPhone","email","city","address","customerNote","note","source","payment","vendor","coupon","utm","campaign","due","taager","extra","extra2"]){
    const raw=String(fields[key]??o[key]??"").trim();valid(raw.length<=600,"البيانات طويلة جدًا.");next[key]=raw;
  }
  valid(next.customer,"اكتب اسم العميل.");
  if(next.phone!==String(o.phone||"")||next.altPhone!==String(o.altPhone||"")){
    for(const phone of [next.phone,next.altPhone].filter(Boolean))valid(/^[+0-9٠-٩ ()-]{7,24}$/.test(phone),"راجع رقم الموبايل.");
  }
  valid(!next.email||/^\S+@\S+\.\S+$/.test(next.email),"راجع البريد الإلكتروني.");
  valid(!next.due||/^\d{4}-\d{2}-\d{2}$/.test(next.due),"راجع موعد التنفيذ.");
  if(fields.margin!==undefined&&fields.margin!=="")next.margin=cash(fields.margin);
  if(fields.easyNumber!==undefined){
    const number=normalizeOrderNumber(fields.easyNumber);
    valid(!String(fields.easyNumber??"").trim()||number,"اكتب رقم الأوردر زي ما هو ظاهر في EasyOrders.");
    next.easyNumber=number;
  }
  if(fields.uuid!==undefined){
    const uuid=name(fields.uuid).toLowerCase();
    valid(!uuid||uuidPattern.test(uuid),"راجع UUID.");
    valid(!o.uuid||uuid===o.uuid.toLowerCase(),"معرّف الربط مرتبط بتاريخ هذا الأوردر.");
    valid(!uuid||!data.orders.some(x=>x.id!==o.id&&x.uuid?.toLowerCase()===uuid),"المعرّف مرتبط بأوردر تاني.");next.uuid=uuid;
  }
  const allocation=o.allocation??(o.method==="stock"?original.map((l,index)=>({index,location:o.vendor,quantity:l.quantity})):[]);
  // Keep inventory movement rows attached to their original variants when lines move.
  const remap=rows=>rows.map(row=>{
    const old=original[row.index],index=v.lines.findIndex((l,i)=>l.originalIndex===row.index&&stockCode(lines[i])===stockCode(old));
    valid(index>=0&&lines[index].quantity>=row.quantity,"البند "+old.name+" مرتبط بحركة مخزن. ارجع عن الحركة من حالة الأوردر قبل تغيير المتغير أو حذف الكمية المسحوبة.");
    return {...row,index};
  });
  const allocations=[];
  for(const row of allocation){
    const old=original[row.index],index=v.lines.findIndex(l=>l.originalIndex===row.index);
    const same=index>=0&&stockCode(lines[index])===stockCode(old);
    const retained=same?Math.min(row.quantity,lines[index].quantity):0;
    const value=row.value??(old.cost||0)*row.quantity;
    const [kept,released]=apportion(value,[retained,row.quantity-retained]);
    if(retained<row.quantity)moveStock(data,old,row.location,row.quantity-retained,released);
    if(retained)allocations.push({...row,index,quantity:retained,value:kept});
  }
  const returns=remap(o.returnStock||[]);
  if(o.dispositions?.length&&o.status==="returned"){
    valid(lines.length===original.length&&v.lines.every((l,i)=>l.originalIndex===i&&stockCode(lines[i])===stockCode(original[i])&&lines[i].quantity===original[i].quantity),"غيّر حالة المرتجع الأول عشان تراجع توزيع القطع، وبعد التعديل سجّل المرتجع بالتوزيع الجديد.");
  }
  const changedItems=lines.length!==original.length||lines.some((l,i)=>stockCode(l)!==stockCode(original[i])||l.cost!==original[i].cost||l.quantity!==original[i].quantity);
  const cost=changedItems?lines.reduce((n,l,i)=>n+l.cost*(l.quantity-allocations.filter(a=>a.index===i).reduce((sum,a)=>sum+a.quantity,0)),0):o.cost;
  if(o.status==="returned"&&o.returnLoss&&cost!==o.cost)throw Error("راجع حالة المرتجع وتكلفة التصنيع المسجّلة قبل تغيير التكلفة.");
  next.collector=o.collector||"";
  valid(next.vendor || !o.supplierBill?.charged,"اختار المورد البديل قبل نقل التكلفة من محفظته.");
  const from=o.collectionSource||legacySource(o),to=sourceOf(next);
  if(o.status==="paid"&&o.collectionPosted!==undefined){
    const received=amount-deposit+(o.depositRefund||0)-(o.gatewayReceived||0);
    valid(to||!received,"حدّد حساب المورد للتحصيل.");
    if(from!==to)post(data,o,"تصحيح حساب التحصيل",from,-o.collectionPosted,date,"تصحيح التحصيل");
    post(data,o,"تعديل التحصيل",to,received-(from===to?o.collectionPosted:0),date,"تصحيح التحصيل");o.collectionPosted=received;o.collectionSource=to;
  }
  post(data,o,"تعديل العربون","البنك",deposit-(o.deposit||0),date,"عربون");
  Object.assign(o,next,{items:lines,sku:lines[0].sku,product:lines[0].name+(lines.length>1?" + "+(lines.length-1):""),variant:lines[0].variant,quantity:lines.reduce((n,l)=>n+l.quantity,0),amount,deposit,shipping,discount,adjustment,productValue:goods,cost});
  if(o.allocation||allocation.length){o.allocation=allocations;if(o.method==="stock"&&!allocations.length)o.method="production";}
  if(o.returnStock)o.returnStock=returns;
  reconcileSupplier(data,o,date);
  log(o,who,"تعديل بيانات الأوردر",date);
}
export function changeFlow(data,action,v,who,date=today()){
  const ids=[...new Set(v.ids||[])],orders=ids.map(id=>data.orders.find(o=>o.id===id));
  valid(orders.every(Boolean),"فيه أوردر مش موجود.");
  if(action==="trash"||action==="untrash"){
    valid(orders.length&&orders.every(o=>Boolean(o.trashedAt)===(action==="untrash")),"راجع الأوردرات المحددة.");
    for(const o of orders){o.trashedAt=action==="trash"?date:null;log(o,who,o.trashedAt?"نقل للمحذوفات":"استرجاع من المحذوفات",date);}return;
  }
  valid(!orders.some(o=>o.trashedAt),"استرجع الأوردر من المحذوفات الأول.");
  if(action==="edit"){valid(orders.length===1,"اختار أوردر واحد.");return editOrder(data,orders[0],v,who,date);}
  if(action==="round"){
    const next=name(v.round);valid(/^\d{4}-(0[1-9]|1[0-2])$/.test(next)&&next>data.round&&!data.rounds.includes(next),"اختار شهر راوند أحدث من الراوند الحالي.");
    valid(!data.orders.some(o=>!o.archived&&!o.trashedAt)||v.carry==="yes","أكّد ترحيل الأوردرات المفتوحة الأول.");
    data.round=next;data.rounds.push(next);return;
  }
  if(action==="archive"||action==="restore"){
    valid(orders.length,"حدّد الأوردرات الأول.");
    const wrong=orders.filter(o=>action==="archive"?o.archived||!finalStates.includes(o.status):!o.archived);
    valid(!wrong.length,"التحديد فيه أوردرات غير مؤهلة: "+wrong.map(o=>o.id+" ("+statuses[o.status]?.[0]+")").join("، "));
    for(const o of orders){o.archived=action==="archive";log(o,who,o.archived?"نقل للأرشيف":"استرجاع للراوند "+data.round,date);}return;
  }
  if(action==="returnFees"){data.returnFees=Boolean(v.enabled);return;}
  valid(orders.length,"اختار أوردر.");
  if(action==="deposit"){
    valid(orders.length===1,"اختار أوردر واحد.");const o=orders[0];
    valid(!o.archived&&!finalStates.includes(o.status),"استرجع الأوردر وعدّل حالته قبل تسجيل عربون.");
    const deposit=cash(v.amount);valid(deposit+(o.gatewayReceived||0)<=o.amount,"العربون أكبر من إجمالي الأوردر.");
    valid(deposit>=(o.depositRefund||0),"العربون أقل من المبلغ المردود بالفعل.");
    post(data,o,"تعديل العربون","البنك",deposit-(o.deposit||0),date,"عربون");o.deposit=deposit;reconcileSupplier(data,o,date);return;
  }
  valid(action==="status"&&Object.hasOwn(easyStatus,v.status),"اختار حالة صالحة.");
  for(const o of orders){
    valid(!o.archived,"استرجع "+o.id+" من الأرشيف الأول.");if(o.status===v.status)continue;
    if(!o.items?.length)o.items=orderLines(o);
    const lines=o.items, prior=o.status, to=v.status,reason=name(v.note);
    if(to==="canceled"||to==="returned")valid(reason,"اكتب سبب الإلغاء أو المرتجع للأوردر "+o.id);
    if(orders.length>1&&(["production","returned"].includes(to)||to==="canceled"&&(o.deposit||o.supplierBill?.charged)))throw Error("افتح كل أوردر لوحده لتحديد بيانات التجهيز أو المرتجع والعربون.");
    if(prior==="returned"){
      for(const row of o.returnStock||[])moveStock(data,lines[row.index],row.location,-row.quantity,row.value);
      o.returnStock=[];
      if(o.returnLoss)data.entries.unshift({id:"TX-"+data.seq++,kind:"cost-adjustment",amount:o.returnLoss,account:o.vendor||"المورد",category:"تصحيح خسارة مرتجع",label:"عكس تكلفة المرتجع · "+o.id,date,orderId:o.id});
      o.returnLoss=0;o.returnedAt=null;
    }
    if(prior==="paid"){
      if(o.collectionPosted)post(data,o,"تصحيح التحصيل",o.collectionSource||legacySource(o),-o.collectionPosted,date,"تصحيح التحصيل");o.collectionPosted=0;o.paidAt=null;o.settled=false;
    }
    if(to==="production"){
      const originalVendor=o.vendor;valid(name(v.vendor),"حدّد المورد.");o.vendor=walletName(data,name(v.vendor));
      if(v.collector!==undefined)o.collector=walletName(data,name(v.collector));
      const uuid=name(o.uuid||v.uuid).toLowerCase();
      valid(uuidPattern.test(uuid)||(!uuid&&v.manual==="yes"&&o.source!=="EasyOrders"),"أدخل UUID صحيح من EasyOrders.");
      valid(!uuid||!data.orders.some(x=>x.id!==o.id&&x.uuid?.toLowerCase()===uuid),"المعرّف مرتبط بأوردر تاني.");
      o.uuid=uuid;o.easyNumber=normalizeOrderNumber(v.shortId)||o.easyNumber;o.margin=cash(v.margin);
      if(o.allocation){for(const row of o.allocation)moveStock(data,lines[row.index],row.location,row.quantity,row.value);}
      const previousStock=o.method==="stock"&&!o.allocation;
      if(previousStock){for(const line of lines)moveStock(data,line,originalVendor,line.quantity);}
      o.allocation=[];let cost=0;
      lines.forEach((line,i)=>{
        const available=availableStock(data,line)[o.vendor]||0;
        const selected=Object.hasOwn(v,"location"+i);
        const location=selected?name(v["location"+i]):available>0?o.vendor:"";
        const qty=location?Number(v["qty"+i]??(selected?line.quantity:Math.min(line.quantity,available))):0;
        valid(Number.isInteger(qty)&&qty>=0&&qty<=line.quantity,"راجع كمية السحب.");
        if(qty){const value=moveStock(data,line,location,-qty);o.allocation.push({index:i,location,quantity:qty,value});}
        cost+=(line.cost||0)*(line.quantity-qty);
      });
      if(v.supplierShipping!==undefined)o.supplierShipping=cash(v.supplierShipping);
      o.cost=cost;o.method=o.allocation.length?"stock":"production";
    }
    if(to==="canceled"&&o.allocation?.length){for(const row of o.allocation)moveStock(data,lines[row.index],row.location,row.quantity,row.value);o.allocation=[];o.method=null;}
    if(to==="paymentPaid"&&sourceOf(o)&&sourceOf(o)!==o.vendor&&!o.gatewayReceived){o.gatewayReceived=remaining(o);post(data,o,"دفعة عميل",sourceOf(o),o.gatewayReceived,date,"دفعة عميل");}
    if(to==="paid"){
      if(!sourceOf(o)&&v.collector){
        const selected=walletList(data).find(w=>w.name===v.collector);
        valid(selected,"اختار حساب تحصيل مسجّل.");o.collector=selected.name;
      }
      valid(sourceOf(o),"حدّد مورد التحصيل عند التجهيز.");o.paidAt=date;
      o.collectionPosted=Math.max(0,remaining(o)-(o.gatewayReceived||0));
      o.collectionSource=sourceOf(o);post(data,o,"تحصيل الأوردر",o.collectionSource,o.collectionPosted,date,"تحصيل");
    }
    if(to==="delivered"||to==="paid")o.delivered??=date;
    if(to==="returned"){
      o.returnedAt=date;o.returnStock=[];o.dispositions=[];
      const manufacturing=v.manufacturing===undefined?(o.cost||0):cash(v.manufacturing);
      valid(!o.allocation?.length||o.allocation.reduce((n,r)=>n+r.quantity,0)<o.quantity||manufacturing===0,"تم سحب كل القطع من المخزون، تكلفة التصنيع الجديدة صفر.");
      o.returnManufacturing=manufacturing;
      o.returnLoss=manufacturing+cash(v.outbound)+(data.returnFees?cash(v.returnFee||0):0);
      if(o.returnLoss)data.entries.unshift({id:"TX-"+data.seq++,kind:"return-cost",amount:o.returnLoss,account:o.vendor||"المورد",category:"تكلفة مرتجع",label:"تكلفة تصنيع وشحن مرتجع · "+o.id,date,orderId:o.id});
      lines.forEach((line,i)=>{
        const counts=["supplier","own","damaged","lost"].map(key=>Number(v[key+i]||0));
        valid(counts.every(q=>Number.isInteger(q)&&q>=0)&&counts.reduce((a,b)=>a+b,0)===line.quantity,"وزّع كل قطع "+line.name+" على أماكن التخزين أو التالف والفاقد.");
        o.dispositions.push(counts);
        for(const [idx,location] of [[0,o.vendor],[1,"مخزن جواك"]])if(counts[idx]){valid(location,"حدّد المورد قبل استلام المرتجع.");o.returnStock.push({index:i,location,quantity:counts[idx]});}
      });
      const values=returnBasis(o).values;
      o.returnStock.forEach((row,i)=>{row.value=values[i];moveStock(data,lines[row.index],row.location,row.quantity,row.value);});
    }
    if(to==="canceled"){
      if(o.supplierBill?.charged && v.keepSupplierCost!==undefined)valid(["yes","no"].includes(v.keepSupplierCost),"حدّد إذا رجع المورد تكلفة التنفيذ للأوردر "+o.id);
      o.canceledAt=date;
      // Keep the last real debit until there is an explicit supplier refund.
      o.canceledSupplierCost=v.keepSupplierCost==="no"?0:(o.supplierBill?.charged||0);
    }
    if(to==="returned"||to==="canceled"){
      const refund=cash(v.refund??((o.depositRefund||0)/100));valid(refund<=(o.deposit||0),"رد العربون أكبر من العربون المسجّل.");
      post(data,o,"رد عربون","البنك",(o.depositRefund||0)-refund,date,"رد عربون");o.depositRefund=refund;
    }
    o.status=to;
    reconcileSupplier(data,o,date,to==="production");
    if(o.uuid)o.syncState="pending";
    log(o,who,statuses[prior][0]+" ← "+statuses[to][0]+(reason?" · "+reason:""),date);
  }
}
