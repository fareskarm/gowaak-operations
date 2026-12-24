import {demo,withdrawal,today,statuses,parseAmount,finance} from "../dist/model.js";
import {changeFlow,migrateFlow,easyStatus,uuidPattern,reconcileSupplier} from "../dist/order-flow.js";
import {photoUrl,normalizeOrderNumber} from "../dist/order-detail-tools.js";
import {orderCatalog} from "./order-catalog.js";
import {workbook} from "../dist/workbook.js";
import {newOrder,bulkLocal} from "../dist/order-controls.js";

import {walletList,saveWallet,manualMovement,stockValuation} from "../dist/finance-wallets.js";
import {financialAction,retainRound,defaultTerms} from "../dist/profit-agreements.js";
import {inventoryUsed,returnBasis} from "../dist/round-accounts.js";

const keys={financeRounds:"id",orders:"id",products:"sku",entries:"id",suppliers:"id",withdrawals:"id"};
const metaKeys=["seq","round","rounds","returnFees","opening","agreements","walletRules"];
const json=(body,status=200)=>Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
const fail=(error,status=400)=>json({error},status);
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const can=(user,key)=>user.owner||user.permissions.includes(key);
const settingFields="SELECT api_key,webhook_secret FROM integration_settings WHERE id=1";
const apiRoot="https://api.easy-orders.net/api/v1/external-apps/orders/";
function mapState(data){
  const map=new Map();
  for(const [kind,key] of Object.entries(keys))for(const o of data[kind]||[])map.set(kind+"/"+o[key],[kind,String(o[key]),JSON.stringify(o)]);
  for(const key of metaKeys)if(data[key]!==undefined)map.set("meta/"+key,["meta",key,JSON.stringify(data[key])]);
  return map;
}
async function load(db){
  const [rev,rows]=await db.batch([db.prepare("SELECT revision FROM operations_revision WHERE id=1"),db.prepare("SELECT kind,id,value FROM operations ORDER BY rowid DESC")]);
  if(!rev.results.length)return null;
  const data=Object.fromEntries(Object.keys(keys).map(k=>[k,[]]));
  for(const r of rows.results){const value=JSON.parse(r.value);if(r.kind==="meta")data[r.id]=value;else data[r.kind].push(value);}
  return {revision:rev.results[0].revision,data};
}
async function commit(db,state,before,sync=[]){
  const after=mapState(state.data);
  const statements=[state.revision===0?db.prepare("INSERT INTO operations_revision VALUES (1,1)"):db.prepare("UPDATE operations_revision SET revision=CASE WHEN revision=? THEN revision+1 ELSE -1 END WHERE id=1").bind(state.revision)];
  for(const [id,record] of after)if(before.get(id)?.[2]!==record[2])statements.push(db.prepare("INSERT INTO operations VALUES (?,?,?) ON CONFLICT(kind,id) DO UPDATE SET value=excluded.value").bind(...record));
  for(const o of sync)statements.push(db.prepare("INSERT INTO order_sync_queue(uuid,status,token,lease) VALUES (?,?,?,0) ON CONFLICT(uuid) DO UPDATE SET status=excluded.status,token=excluded.token").bind(o.uuid,easyStatus[o.status],crypto.randomUUID()));
  await db.batch(statements);state.revision++;
}
function view(state,user){
  const d=state.data,see=s=>can(user,s+":view")||can(user,s+":edit");
  const orders=see("orders"),finance=see("finance");
  const summaryOrders=finance&&!orders?d.orders.map(o=>{
    const {id,status,created,round,canceledAt,canceledSupplierCost,trashedAt,delivered,paidAt,returnedAt,amount,cost,returnLoss,shipping,supplierShipping,deposit,depositRefund,gatewayReceived,vendor,payment}=o;
    const basis=status==="returned"?returnBasis(o):null;
    return {id,status,created,round,canceledAt,canceledSupplierCost,trashedAt,delivered,paidAt,returnedAt,amount,cost,returnLoss,shipping,supplierShipping,deposit,depositRefund,gatewayReceived,vendor,payment,
      bookedStockCost:inventoryUsed(o),bookedReturn:basis?{loss:basis.loss,recovered:basis.recovered}:null};
  }):[];
  return {revision:state.revision,data:{walletRules:finance||orders?(d.walletRules||[]).map(w=>finance?w:{name:w.name,type:w.type,mode:w.mode}):[],stockSummary:finance?stockValuation(d.products):[],agreements:finance?(d.agreements||defaultTerms()):null,financeRounds:finance?d.financeRounds||[]:[],round:d.round,rounds:d.rounds,seq:d.seq,returnFees:d.returnFees,orders:orders?d.orders:summaryOrders,products:orders||see("inventory")?d.products:[],suppliers:orders||see("vendors")?d.suppliers:[],entries:finance?d.entries:[],opening:finance?d.opening:{pending:0},withdrawals:see("finance")?d.withdrawals:[]}};
}
async function flush(db,key,uuid){
  if(!key)return;
  const now=Date.now();
  const {results}=await (uuid?db.prepare("SELECT * FROM order_sync_queue WHERE lease<? AND uuid=?").bind(now,uuid):db.prepare("SELECT * FROM order_sync_queue WHERE lease<? LIMIT 10").bind(now)).all();
  for(const r of results){
    const until=now+60000;
    const lock=await db.prepare("UPDATE order_sync_queue SET lease=? WHERE uuid=? AND token=? AND lease<?").bind(until,r.uuid,r.token,now).run();
    if(!lock.meta?.changes)continue;
    let ok=false;
    try{const res=await fetch(apiRoot+r.uuid+"/status",{method:"PATCH",redirect:"error",headers:{"Content-Type":"application/json","Api-Key":key},body:JSON.stringify({status:r.status}),signal:AbortSignal.timeout(7000)});ok=res.ok;}catch{}
    if(ok)await db.prepare("DELETE FROM order_sync_queue WHERE uuid=? AND token=?").bind(r.uuid,r.token).run();
    await db.prepare("UPDATE order_sync_queue SET lease=0 WHERE uuid=? AND lease=?").bind(r.uuid,until).run();
  }
}
async function snapshot(state,user,db){
  const result=view(state,user);
  const queue=new Set((await db.prepare("SELECT uuid FROM order_sync_queue").all()).results.map(x=>x.uuid));
  result.data.orders=result.data.orders.map(o=>o.syncState?{...o,syncState:queue.has(o.uuid)?"pending":"synced"}:o);
  return json(result);
}
const needed={walletPendingOpening:"finance",walletRule:"finance",walletMovement:"finance",profitTerms:"finance",roundFunding:"finance",fundingMovement:"finance",closeDistribution:"finance",profitPayment:"finance",trash:"orders",untrash:"orders",edit:"orders",syncOrder:"orders",restoreLegacy:"orders",round:"orders",archive:"orders",restore:"orders",status:"orders",deposit:"orders",create:"orders",note:"orders",risk:"orders",fulfill:"orders",entry:"finance",request:"finance",receive:"finance",cancelWithdrawal:"finance","stock-view":"inventory","ledger-view":"finance","vendor-view":"vendors",vendor:"vendors"};
export async function operationsApi(request,env,url,user){
  const db=env.DB,path=url.pathname;
  if(path==="/api/eo-incoming")return incoming(request,db);
  if(!user)return fail("سجّل الدخول.",403);
  const get=request.method==="GET";
  if(!get&&(request.method!=="POST"||request.headers.get("Origin")!==url.origin||!request.headers.get("Content-Type")?.startsWith("application/json")))return fail("الطلب غير مسموح.",403);
  if(path==="/api/order-catalog"){
    if(!get||!can(user,"orders:edit"))return fail("اختيار المنتجات غير متاح لدورك.",403);
    const config=await db.prepare(settingFields).first();
    return json(await orderCatalog(config?.api_key));
  }
  if(path==="/api/eo-config"){
    if(!user.owner)return fail("للأدمن فقط.",403);
    if(!get){
      const v=await request.json();const saved=await db.prepare(settingFields).first();
      const key=String(v.key||saved?.api_key||"").trim(),secret=String(v.secret||saved?.webhook_secret||"").trim();
      if(!key||key.length>500||secret.length>500)return fail("راجع بيانات الربط.");
      await db.prepare("INSERT INTO integration_settings VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET api_key=excluded.api_key,webhook_secret=excluded.webhook_secret").bind(key,secret).run();
    }
    const settings=await db.prepare(settingFields).first();return json({configured:!!settings?.api_key,webhook:!!settings?.webhook_secret});
  }
  if(path==="/api/eo-lookup"){
    if(get||!can(user,"orders:edit"))return fail("غير متاح.",403);
    const shortId=normalizeOrderNumber((await request.json()).shortId);if(!shortId)return fail("اكتب رقم الأوردر الظاهر في EasyOrders.");
    const config=await db.prepare(settingFields).first();if(!config?.api_key)return fail("مفتاح EasyOrders لسه مش مربوط من الإعدادات.");
    try{
      const response=await fetch(apiRoot+"short/"+shortId,{redirect:"error",headers:{"Api-Key":config.api_key},signal:AbortSignal.timeout(7000)});
      if(response.status===404)return fail("رقم الأوردر مش موجود في EasyOrders.",404);
      if(response.status===401||response.status===403)return fail("مفتاح الربط محتاج صلاحية قراءة الأوردرات.",403);
      if(!response.ok)return fail("EasyOrders تعذّر عليه جلب الأوردر دلوقتي.",502);
      const item=await response.json();
      if(!uuidPattern.test(item.id))return fail("EasyOrders ما رجّعش معرّف ربط صالح.",502);
      return json({uuid:item.id,customer:item.full_name||"",number:shortId});
    }catch{return fail("تعذّر الاتصال بـ EasyOrders دلوقتي.",502);}
  }
  const state=await load(db);
  if(get)return state?snapshot(state,user,db):json({revision:0});
  const v=await request.json();
  if(v.action==="init"){
    if(state)return snapshot(state,user,db);
    if(!user.owner)return fail("الأدمن يفتح صفحة الأوردرات مرة لتهيئة الراوند.",409);
    const data=migrateFlow({...demo(),...v.seed});const initial={revision:0,data};
    await commit(db,initial,new Map());return snapshot(initial,user,db);
  }
  if(!state)return fail("افتح الراوند الأول.",409);
  if(v.action==="sync"){
    if(!can(user,"orders:edit"))return fail("صلاحية تعديل الأوردرات مطلوبة.",403);
    const config=await db.prepare(settingFields).first();if(!config?.api_key)return fail("اربط EasyOrders من الإعدادات الأول.");
    await flush(db,config.api_key);return snapshot(state,user,db);
  }
  if(v.action==="returnFees"?!user.owner:!Object.hasOwn(needed,v.action)||!can(user,needed[v.action]+":edit"))return fail("الإجراء غير متاح لدورك.",403);
  if(["profitTerms","walletRule","walletPendingOpening"].includes(v.action)&&!can(user,"settings:edit"))return fail("تعديل اتفاقات الحسابات محتاج صلاحية الإعدادات.",403);
  if(v.revision!==state.revision)return fail("في تعديل أحدث. حدّث الصفحة وراجع البيانات قبل الحفظ.",409);
  const d=state.data,before=mapState(d),x=v.fields||{},action=v.action,date=today();
  let sync=[];
  try{
    if(action==="walletRule")saveWallet(d,x);
    else if(action==="walletPendingOpening"){
      check(Number.isSafeInteger(x.amount)&&x.amount>=0&&x.amount<=999999999&&typeof x.note==="string"&&x.note.trim()&&x.note.trim().length<=180,"اكتب الرصيد الفعلي وسبب التعديل.");
      const before=d.opening.pending||0;
      check(before!==x.amount,"الرصيد المسجّل مطابق للقيمة دي بالفعل.");
      d.opening.pending=x.amount;
      d.entries.unshift({id:"TX-"+d.seq++,kind:"opening-pending",financeType:"pending-opening",round:d.round,date,author:user.name,label:x.note.trim(),category:"تحصيل أول المدة",amount:x.amount,balanceBefore:before});
    }else if(action==="walletMovement")manualMovement(d,x,finance(d).accounts,date,user.name);
    else if(["profitTerms","roundFunding","fundingMovement","closeDistribution","profitPayment"].includes(action)){
      if(action!=="profitTerms")check(typeof x.round==="string"&&(d.rounds||[]).includes(x.round),"حدّد الراوند.");
      financialAction(d,action,x,user.name,date);
    }else if(action==="round"){
      retainRound(d);
      changeFlow(d,action,x,user.name,date);
      retainRound(d).openedOn=date;
    }else if(action==="syncOrder"){
      const o=d.orders.find(row=>row.id===x.id);
      check(o&&!o.trashedAt&&uuidPattern.test(o.uuid),"اربط الأوردر بـ UUID صحيح الأول.");
      check(easyStatus[o.status],"الحالة دي ملهاش مقابل في EasyOrders.");
      const config=await db.prepare(settingFields).first();check(config?.api_key,"اربط EasyOrders من الإعدادات الأول.");
      sync=[o];o.syncState="pending";
    }else if(["request","receive","cancelWithdrawal"].includes(action))withdrawal(d,action,x,date);
    else if(action==="create"){
      check(Array.isArray(x.lines)&&x.lines.length>0&&x.lines.length<=200&&x.lines.every(l=>typeof l.sku==="string"&&l.sku.trim()&&typeof l.name==="string"&&Number.isSafeInteger(l.price)&&l.price>=0&&Number.isSafeInteger(l.cost)&&l.cost>=0),"راجع بنود الأوردر وتكلفتها.");
      check(["pending","ready","pendingPayment"].includes(x.settings.start),"راجع حالة الإنشاء.");
      const o=newOrder(d,x.fields,x.lines,x.settings,date);o.walletVersion=1;o.round=d.round;d.seq++;d.orders.unshift(o);
      for(const l of x.lines)if(!d.products.some(p=>p.sku===l.sku))d.products.push({sku:l.sku,name:l.name,price:l.price,cost:l.cost,vendor:l.vendor,variants:l.variants,stock:{}});
    }else if(action==="restoreLegacy"){
      const row=Number.isInteger(x.index)&&workbook["orders-history"].rows[x.index];
      check(row,"السجل التاريخي غير موجود.");
      const terminal={"تم التحصيل":"paid","تم الغاء الطلب":"canceled","مرتجع من الشحن":"returned"},status=terminal[row[23]];
      check(status,"السجل التاريخي مش في حالة مقفولة.");
      const id=String(row[10]),existing=d.orders.find(o=>o.id===id);
      if(existing){check(existing.archived,"الأوردر موجود بالفعل في الراوند الحالي.");changeFlow(d,"restore",{ids:[id]},user.name,date);}
      else {
        const created=String(row[12]),amount=i=>Math.round((Number(row[i])||0)*100);
        d.orders.unshift({id,status,legacy:true,round:created.slice(0,7),orderMonth:row[31],created,customer:row[0],phone:row[1],altPhone:row[21],city:row[2],address:row[3],quantity:Number(row[4])||1,productValue:amount(5),amount:amount(6),shipping:amount(7),product:row[8],variant:row[9],sku:row[13],easyNumber:normalizeOrderNumber(id),taager:row[11],extra:row[14],extra2:row[15],coupon:row[19],discount:amount(20),inventoryNotification:row[29],inventoryProcessed:row[30],source:"أرشيف الشيت",utm:row[16],campaign:row[17],payment:row[18],note:row[26],customerNote:row[22],vendor:row[27],uuid:uuidPattern.test(row[28])?row[28]:"",cost:amount(24),margin:amount(25),paidAt:status==="paid"?created:null,returnedAt:status==="returned"?created:null,notes:[{created:date,author:user.name,text:"استرجاع من أرشيف الشيت"}]});
      }
    }else if(action==="note"||action==="risk"){
      for(const id of x.ids){const o=d.orders.find(r=>r.id===id);check(o&&!o.trashedAt,"استرجع الأوردر من المحذوفات الأول.");if(action==="note"){check(x.text?.trim(),"اكتب الملاحظة.");(o.notes??=[]).push({text:x.text.trim().slice(0,600),created:date,author:user.name});}else{check(["none","high","moderate"].includes(x.risk),"راجع التصنيف.");o.risk=x.risk;}}
    }else if(action==="entry"){
      const amount=parseAmount(x.amount);check(amount>0&&walletList(d).some(w=>w.name===x.account)&&["sale","expense"].includes(x.kind)&&x.label&&x.date&&x.date<=date,"راجع المعاملة.");
      d.entries.unshift({id:"TX-"+d.seq++,kind:x.kind,round:d.round,activity:x.kind==="sale"||x.activity==="game"?"game":"brand",amount,account:x.account,category:x.category||"اللعبة",label:x.label,date:x.date});
    }else if(action==="vendor"){
      check(x.name?.trim()&&!d.suppliers.some(v=>v.name===x.name.trim()),"راجع اسم المورد.");d.suppliers.push({id:"V-"+d.seq++,name:x.name.trim(),role:x.role,note:x.note||""});
    }else if(["stock-view","vendor-view","ledger-view"].includes(action)){
      if(action==="stock-view"&&d.products.some(p=>x.ids.includes(p.sku)&&p.stockVariants))throw Error("المنتج فيه أرصدة حسب المتغير. عدّل الحركة من الأوردر المرتبط.");
      Object.assign(d,bulkLocal(d,action,x.ids,x,date));
    }else{
      changeFlow(d,action,x,user.name,date);
      if(action==="status")sync=d.orders.filter(o=>x.ids.includes(o.id)&&uuidPattern.test(o.uuid)&&JSON.parse(before.get("orders/"+o.id)[2]).status!==o.status);
    }
  }catch(err){return fail(err.message);}
  try{await commit(db,state,before,sync);}catch(err){if(/constraint/i.test(err.message))return fail("حصل تعديل في نفس الوقت. حدّث الصفحة.",409);throw err;}
  if(sync.length){const c=await db.prepare(settingFields).first();for(const o of sync)await flush(db,c?.api_key,o.uuid);}
  return snapshot(state,user,db);
}
async function incoming(request,db){
  if(request.method!=="POST")return fail("POST required",405);
  const config=await db.prepare(settingFields).first();
  if(!config?.webhook_secret||request.headers.get("secret")!==config.webhook_secret)return fail("Unauthorized",403);
  const v=await request.json();
  if(v.event_type==="order-status-update"){
    if(v.new_status!=="paid"||!uuidPattern.test(v.order_id))return json({received:true});
    const state=await load(db);const o=state?.data.orders.find(x=>x.uuid===v.order_id);
    if(!o)return fail("Order not received yet",409);
    if(String(o.payment).toLowerCase()!=="paymob"||o.gatewayReceived||o.collectionPosted)return json({received:true});
    const before=mapState(state.data);o.gatewayReceived=Math.max(0,o.amount-(o.deposit||0)+(o.depositRefund||0));
    if(["pending","pendingPayment","paymentFailed"].includes(o.status))o.status="paymentPaid";
    reconcileSupplier(state.data,o,today());
    state.data.entries.unshift({id:"TX-"+state.data.seq++,kind:"movement",round:state.data.round,label:"دفع أونلاين · "+o.id,account:"Paymob",delta:o.gatewayReceived,amount:o.gatewayReceived,date:today(),orderId:o.id,category:"دفعة عميل"});
    await commit(db,state,before);return json({received:true});
  }
  if(!uuidPattern.test(v.id)||!Array.isArray(v.cart_items)||!v.cart_items.length)return fail("Invalid order");
  const state=await load(db);if(!state)return fail("Workspace not initialized",503);
  const d=state.data;if(d.orders.some(o=>o.uuid===v.id))return json({received:true});
  const before=mapState(d),items=v.cart_items.map(l=>({sku:String(l.variant?.taager_code||l.product?.sku||l.product_id||l.id),image:photoUrl(l.variant?.image,l.variant?.thumb,l.image,l.product?.thumb,l.product?.image,l.product?.image_url,l.product?.images),name:String(l.product?.name||"منتج"),variant:(l.variant?.variation_props||[]).map(p=>p.variation+"="+p.variation_prop).sort().join(" / "),quantity:Number(l.quantity),price:parseAmount(l.price),cost:d.products.find(p=>p.sku===(l.variant?.taager_code||l.product?.sku))?.cost||0}));
  const amount=parseAmount(v.total_cost);if(!Number.isSafeInteger(amount)||items.some(l=>!Number.isSafeInteger(l.quantity)||l.quantity<1||!Number.isSafeInteger(l.price)))return fail("Invalid amounts");
  const o={walletVersion:1,id:"GW-"+d.seq++,uuid:v.id,easyNumber:v.short_id,round:d.round,created:String(v.created_at||today()).slice(0,10),source:"EasyOrders",status:Object.keys(easyStatus).find(k=>easyStatus[k]===v.status)||"pending",amount,items,sku:items[0].sku,product:items[0].name,variant:items[0].variant,quantity:items.reduce((n,l)=>n+l.quantity,0),cost:items.reduce((n,l)=>n+l.cost*l.quantity,0),shipping:parseAmount(v.shipping_cost||0),payment:v.payment_method,customer:v.full_name,phone:v.phone,city:v.government,address:v.address,vendor:""};
  if(o.status==="returned"){o.status="returnTransit";o.note="راجع القطع الراجعة وحدد مكانها.";}
  if(o.status==="delivered")o.delivered=today();
  if(o.status==="paymentPaid"&&String(o.payment).toLowerCase()==="paymob"){o.gatewayReceived=o.amount;d.entries.unshift({id:"TX-"+d.seq++,kind:"movement",label:"دفع أونلاين · "+o.id,account:"Paymob",delta:o.amount,amount:o.amount,date:today(),orderId:o.id,category:"دفعة عميل"});}
  d.orders.unshift(o);await commit(db,state,before);return json({received:true});
}
