import {liquidNames,walletList,feeQuote} from "./finance-wallets.js";
import {inventoryUsed,returnBasis} from "./round-accounts.js";
export const statuses = {
  pending:["تحت المراجعة","neutral"], ready:["تم التأكيد","neutral"],
  pendingPayment:["في انتظار الدفع","warn"], paymentPaid:["تم الدفع","good"], paymentFailed:["فشل الدفع","danger"],
  awaitingShipment:["بانتظار الشحن","info"], returnRequested:["العميل طلب الارجاع","warn"], refunded:["تم الارجاع","warn"],
  vendor:["بانتظار تأكيد المورد","warn"], production:["قيد التجهيز للشحن","neutral"],
  shipped:["قيد التوصيل","neutral"], delivered:["تم التوصيل","good"],
  returnTransit:["جاري الارجاع","warn"], inspection:["جاهز للفحص","warn"],
  resell:["مرتجع صالح للبيع","good"], damaged:["مرتجع تالف","danger"], canceled:["تم الغاء الطلب","danger"],
  paid:["تم التحصيل","good"], returned:["مرتجع من الشحن","warn"]
};
export const nextStatus = {
  pending:["ready","canceled"], ready:["vendor","canceled"], vendor:["production","canceled"],
  pendingPayment:["paymentPaid","paymentFailed","canceled"],paymentPaid:["ready","production","canceled"],paymentFailed:["pendingPayment","canceled"],
  production:["awaitingShipment","shipped","canceled"],awaitingShipment:["shipped","canceled"], shipped:["delivered","returned","returnTransit"], delivered:["returnRequested","returnTransit"],
  paid:["returnRequested","returnTransit"],returnRequested:["returnTransit","refunded"],returnTransit:["inspection","returned","refunded"], returned:["inspection","refunded"], inspection:["resell","damaged"],
  refunded:["inspection"]
};
export const sheetStatus = status => ({vendor:"تم التأكيد",inspection:"مرتجع من الشحن",resell:"مرتجع من الشحن",damaged:"مرتجع من الشحن"})[status] || statuses[status]?.[0] || "تحت المراجعة";
export const offers = {"حزمة":6000,"أسبوع":5000,"شهر":20000,"سنة":80000};
export const cardKeys = ["cash","profit","late","pending"];
export const accountNames = ["الخزنة","البنك","المحفظة","Paymob"];
export const categories = ["تصنيع","شحن","إعلانات","تشغيل عام","اللعبة"];
export const prefs = {mode:"dark",style:"soft",accent:null,period:"today",cards:cardKeys,hidden:[],first:"numbers",quick:["expense"]};

const cairo = new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Cairo",year:"numeric",month:"2-digit",day:"2-digit"});
export function today() { return cairo.format(new Date()); }
export function hour() { return Number(new Intl.DateTimeFormat("en-GB",{timeZone:"Africa/Cairo",hour:"numeric",hourCycle:"h23"}).format(new Date())); }
export function offset(date,n) {
  const utc = new Date(date + "T12:00:00Z");
  utc.setUTCDate(utc.getUTCDate()+n);
  return utc.toISOString().slice(0,10);
}
export function bounds(period,date=today()) {
  return [period==="month"?date.slice(0,7)+"-01":period==="week"?offset(date,-6):date,date];
}
export const inside = (date,from,to) => Boolean(date) && (!from || date>=from) && (!to || date<=to);
export const total = (items,field="amount") => items.reduce((sum,item)=>sum+item[field],0);
export const isLate = (order,date=today()) => ["vendor","production"].includes(order.status) && order.due && order.due<date;

export function move(items,key,direction) {
  const i=items.indexOf(key), next=i+direction;
  if(i<0 || next<0 || next>=items.length) return items;
  const result=items.slice();
  [result[i],result[next]]=[result[next],result[i]];
  return result;
}
export function parseAmount(value) {
  if(!/^\d+(\.\d{1,2})?$/.test(String(value))) return NaN;
  const cents=Math.round(Number(value)*100);
  return Number.isSafeInteger(cents)&&cents<=999999999?cents:NaN;
}
export function pendingOrderAmount(order) {
  return Math.max(0,order.amount-(order.deposit||0)+(order.depositRefund||0)-(order.gatewayReceived||0));
}
export function finance(data,from,to) {
  const sold=data.orders.filter(o=>o.status==="paid"&&inside(o.paidAt||o.delivered,from,to));
  const returns=data.orders.filter(o=>o.status==="returned"&&inside(o.returnedAt||o.created,from,to));
  const period=data.entries.filter(e=>inside(e.date,from,to));
  const revenue=total(sold,"amount")+total(period.filter(e=>e.kind==="sale"));
  const fees=period.reduce((n,e)=>n+(e.fee||0),0);
  const losses=returns.reduce((n,o)=>n+returnBasis(o).loss,0);
  const retained=data.orders.filter(o=>["returned","canceled"].includes(o.status)&&inside(o.returnedAt||o.canceledAt||o.created,from,to)).reduce((n,o)=>n+Math.max(0,(o.deposit||0)-(o.depositRefund||0)),0);
  const expenses=total(period.filter(e=>e.kind==="expense"))+fees+losses+data.orders.filter(o=>o.status==="canceled"&&inside(o.canceledAt||o.created,from,to)).reduce((n,o)=>n+(o.canceledSupplierCost||0),0);
  const accounts=Object.assign(Object.create(null),Object.fromEntries(walletList(data).map(w=>[w.name,data.opening[w.name]||0])));
  for(const e of data.entries){
    if(e.financeType==="capital-opening"||e.kind==="opening-pending")continue;
    accounts[e.account]??=0;
    if(e.kind==="movement")accounts[e.account]+=e.delta;
    if(e.kind==="sale")accounts[e.account]+=e.amount;
    if(e.kind==="expense")accounts[e.account]-=e.amount;
    if(e.kind==="settlement"){
      accounts[e.account]+=e.amount;
      if(e.workflow||e.source==="Paymob")accounts[e.source]=(accounts[e.source]||0)-e.gross;
    }
  }
  const pending=(data.opening.pending||0)+data.orders.filter(o=>o.status==="delivered").reduce((n,o)=>n+pendingOrderAmount(o),0);
  const cash=liquidNames(data).reduce((n,key)=>n+(accounts[key]||0),0);
  return {revenue,refunded:0,contribution:revenue+retained-sold.reduce((n,o)=>n+(o.cost||0)+inventoryUsed(o)+(o.supplierShipping??o.shipping??0),0)-expenses,cash,pending,expenses,accounts};
}

export function settlementSources(data){
  const accounts=finance(data).accounts;
  return Object.entries(accounts).filter(([name,amount])=>!liquidNames(data).includes(name)&&amount>0);
}
export function withdrawal(data,action,v,date=today()){
  const requests=data.withdrawals??=[];
  if(action==="request"){
    if(v.arrival!==undefined && !["pending","received"].includes(v.arrival))throw Error("حدّد إذا كانت الفلوس وصلت.");
    if(requests.some(r=>r.source===v.source&&r.state==="pending"))throw Error("في طلب سحب معلّق من نفس المصدر.");
    const balance=finance(data).accounts[v.source]||0,amount=parseAmount(v.amount);
    const q=feeQuote(walletList(data).find(w=>w.name===v.source),"withdraw",amount,v.fee==null||v.fee===""?null:parseAmount(v.fee));
    if(!settlementSources(data).some(([src])=>src===v.source)||!Number.isSafeInteger(amount)||amount<=0||q.gross>balance||!liquidNames(data).includes(v.account))throw Error("راجع الرصيد المتاح والمبلغ والرسوم والحساب المستلم.");
    const request={id:"WD-"+data.seq++,source:v.source,account:v.account,gross:q.gross,fee:q.fee,state:"pending",date};
    requests.unshift(request);
    if(v.arrival==="received")receiveWithdrawal(data,request,v.account,date);
    return;
  }
  const r=requests.find(row=>row.id===v.id&&row.state==="pending");if(!r)throw Error("طلب السحب اتقفل بالفعل.");
  if(action==="cancelWithdrawal"){r.state="canceled";r.closed=date;return;}
  if(action!=="receive"||!liquidNames(data).includes(v.account))throw Error("اختار حساب الاستلام.");
  receiveWithdrawal(data,r,v.account,date);
}

function receiveWithdrawal(data,r,account,date){
  r.state="received";r.closed=date;r.account=account;
  data.entries.unshift({id:"TX-"+data.seq++,kind:"settlement",round:data.round,workflow:true,label:"تحويل من "+r.source+" إلى "+r.account,category:"تحويل",source:r.source,account:r.account,gross:r.gross,amount:r.gross-r.fee,fee:r.fee,date,references:[r.id]});
}

export function orderLines(order) {
  return order.items?.length?order.items:[{
    sku:order.sku,name:order.product,variant:order.variant,quantity:order.quantity,
    price:Math.round((order.productValue??order.amount)/Math.max(1,order.quantity)),cost:Math.round(order.cost/Math.max(1,order.quantity))
  }];
}

function quantities(order) {
  const counts=new Map();
  for(const line of orderLines(order)) counts.set(line.sku,(counts.get(line.sku)||0)+line.quantity);
  return counts;
}

function changeStock(products,order,direction) {
  const counts=quantities(order);
  return products.map(product=>{
    if(!order.vendor||!counts.has(product.sku)) return product;
    const stock={...product.stock,[order.vendor]:(product.stock[order.vendor]||0)+direction*counts.get(product.sku)};
    return {...product,stock};
  });
}

const unfinished=new Set(["pending","ready","pendingPayment","paymentPaid","paymentFailed","vendor","production","awaitingShipment","shipped"]);
const returnedStates=new Set(["returned","returnRequested","returnTransit","inspection","resell","damaged","refunded"]);

function transitionAllowed(order,status) {
  if(!order||!Object.hasOwn(statuses,status)||status==="paid"||status==="vendor"||status===order.status) return false;
  if(nextStatus[order.status]?.includes(status)&&!(status==="refunded"&&order.refunded)) return true;
  if(unfinished.has(order.status)&&unfinished.has(status)) {
    return !order.delivered&&(!order.method||["vendor","production","awaitingShipment","shipped"].includes(status));
  }
  if(unfinished.has(order.status)) return ["delivered","canceled","returned","returnTransit"].includes(status);
  if(order.status==="delivered"||order.status==="paid") return ["returnRequested","returnTransit","returned","refunded"].includes(status);
  if(returnedStates.has(order.status)) {
    if(["resell","damaged"].includes(order.status)) return status==="refunded"&&!order.refunded;
    if(order.status==="refunded") return status==="inspection";
    return ["returned","returnTransit","inspection","refunded"].includes(status)&&!(status==="refunded"&&order.refunded);
  }
  return false;
}

export function updateStatuses(data,ids,status,note="",date=today()) {
  const keys=new Set(ids);
  if(!keys.size||!Object.hasOwn(statuses,status)||status==="paid") throw Error("اختار الأوردرات والحالة.");
  if(status==="canceled"&&!note.trim()) throw Error("اكتب سبب الإلغاء.");
  const chosen=data.orders.filter(order=>keys.has(order.id));
  const report={updated:0,skipped:[]};
  let products=data.products;
  const orders=data.orders.map(order=>{
    if(!keys.has(order.id)) return order;
    if(!transitionAllowed(order,status)) {report.skipped.push(order.id);return order;}
    const changed={...order,status,note:note.trim()||order.note};
    if(order.status==="resell") changed.restocked=true;
    if(status==="delivered"&&!order.delivered) {changed.delivered=date;changed.deliveredHour=hour();}
    if(status==="refunded"&&order.delivered&&!order.refunded) changed.refunded=date;
    if(status==="canceled"&&order.method==="stock") {
      products=changeStock(products,order,1);
      changed.method=null;
    }
    if(status==="resell"&&!order.restocked) {
      products=changeStock(products,order,1);
      changed.restocked=true;
    }
    report.updated++;
    return changed;
  });
  if(chosen.length!==keys.size) throw Error("في أوردرات في التحديد مبقتش موجودة.");
  return {data:{...data,orders,products},...report};
}

export function advance(data,id,status,note="",date=today()) {
  const order=data.orders.find(row=>row.id===id);
  if(!nextStatus[order?.status]?.includes(status)) throw Error("الحالة دي مش متاحة للأوردر دلوقتي.");
  const result=updateStatuses(data,[id],status,note,date);
  if(!result.updated) throw Error("الحالة دي مش متاحة للأوردر دلوقتي.");
  return result.data;
}

export function planFulfillment(data,id,vendor,method,due,cost) {
  const order=data.orders.find(o=>o.id===id);
  if(order?.status!=="ready"||!vendor||!due||!Number.isSafeInteger(cost)||cost<0) throw Error("راجع بيانات طلب التنفيذ.");
  if(method==="stock") {
    const earlier=data.orders.filter(o=>o.id!==id&&o.status==="ready"&&o.vendor===vendor&&(o.created<order.created||(o.created===order.created&&o.id<id)));
    for(const [sku,quantity] of quantities(order)) {
      const product=data.products.find(p=>p.sku===sku);
      const available=product?.stock[vendor]||0;
      if(available<quantity) throw Error("المخزون عند المورد أقل من المطلوب للمنتج "+sku+".");
      const reserved=earlier.reduce((sum,row)=>sum+(quantities(row).get(sku)||0),0);
      if(available<quantity+reserved) throw Error("في أوردر أقدم على نفس القطعة. راجع الأولوية أو اختار تصنيع جديد.");
    }
  }
  const planned={...order,status:"vendor",vendor,due,cost,method};
  return {...data,orders:data.orders.map(o=>o.id===id?planned:o),products:method==="stock"?changeStock(data.products,planned,-1):data.products};
}

export function csv(rows) {
  return "\uFEFF"+rows.map(row=>row.map(value=>{
    let field=String(value??"");
    if(typeof value!=="number" && /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(field)) field="'"+field;
    return '"'+field.replaceAll('"','""')+'"';
  }).join(",")).join("\r\n");
}

export function demo(date=today()) {
  const products=[
    {sku:"MP-175-01",name:"ماوس باد صغير",vendor:"ZinkPrint",stock:{"ZinkPrint":3},price:34000,cost:14500},
    {sku:"LS-156-02",name:"حافظة لابتوب ١٥٫٦ بوصة",vendor:"ZinkPrint",stock:{"ZinkPrint":0,"مورد بديل":1},price:62000,cost:26000},
    {sku:"ST-07-03",name:"ستيكر لابتوب",vendor:"مورد بديل",stock:{"مورد بديل":5},price:21000,cost:6500},
    {sku:"TB-40-04",name:"شنطة Tote Bag",vendor:"ZinkPrint",stock:{"ZinkPrint":2},price:42500,cost:19500}
  ];
  const raw=[
    ["1048",0,"production",-5,-2],
    ["1047",1,"ready",-1,2],
    ["1046",1,"vendor",-3,2],
    ["1043",2,"vendor",-4,-1],
    ["1041",3,"inspection",-7,0],
    ["1040",0,"delivered",-6,0],
    ["1039",3,"ready",-5,0],
    ["1038",1,"delivered",-4,-1],
    ["1037",2,"delivered",-4,-2],
    ["1036",3,"delivered",-5,-3],
    ["1035",1,"delivered",-6,-4],
    ["1034",0,"delivered",-8,-5],
    ["1033",2,"delivered",-9,-6],
    ["1032",1,"delivered",-10,-7]
  ];
  return {
    opening:{"الخزنة":200000,"البنك":600000,"المحفظة":100000,"Paymob":0,pending:0},
    seq:1100, read:[], prefs:{...prefs}, orders:raw.map(([id,index,status,created,due])=>{
      const p=products[index];
      return {id:"GW-"+id,sku:p.sku,product:p.name,status,created:offset(date,created),due:offset(date,due),
        delivered:status==="delivered"?offset(date,due):null,deliveredHour:id==="1040"?10:14,settled:status==="delivered"&&due<0,
        vendor:p.vendor,amount:p.price,cost:p.cost,quantity:1,customer:"عميل تجريبي",source:"EasyOrders",note:"",
        city:["القاهرة","الجيزة","الإسكندرية"][index%3], variant:index===1?"١٥٫٦ بوصة":"ستاندرد",
        shipping:7000,productValue:p.price-7000, payment:["cod","paymob","Instapay","deposit & Cod"][index],
        utm:index%2?"instagram":"facebook",campaign:index===0?"Mousepad Sales":"Catalog"};
    }), products,
    entries:[
      {id:"TX-100",kind:"expense",label:"إعلانات Meta",category:"إعلانات",account:"البنك",date,amount:12500},
      {id:"TX-101",kind:"sale",label:"مين في الشلة؟ · حزمة",category:"اللعبة",account:"Paymob",date,amount:6000,hour:12},
      {id:"TX-102",kind:"expense",label:"عينة تصنيع",category:"تصنيع",account:"الخزنة",date:offset(date,-3),amount:18500}
    ],
    suppliers:[
      {id:"v1",name:"ZinkPrint",role:"مورد",note:"طباعة حسب الطلب وتنفيذ وشحن."},
      {id:"v2",name:"مورد بديل",role:"مورد",note:"سجل تجريبي لتبديل المورد."}
    ]
  };
}
export function alerts(data,date=today()) {
  return data.orders.flatMap(o=>{
    if(isLate(o,date)) return [{id:o.id+"-late",order:o.id,type:"late",title:o.status==="vendor"?"تأكيد المورد اتأخر":"تنفيذ الأوردر اتأخر",description:o.vendor+" · الموعد "+o.due}];
    if(o.id==="GW-1046" && o.status==="vendor") return [{id:o.id+"-client",order:o.id,type:"order",title:"العميل أكّد الأوردر",description:"تأكيد تجريبي من EasyOrders عبر VORBO"}];
    if(o.status==="production") return [{id:o.id+"-vendor",order:o.id,type:"order",title:"المورد أكّد طلب التنفيذ",description:o.vendor}];
    if(o.status==="inspection") return [{id:o.id+"-inspection",order:o.id,type:"order",title:"مرتجع جاهز للفحص",description:o.vendor}];
    return [];
  });
}
