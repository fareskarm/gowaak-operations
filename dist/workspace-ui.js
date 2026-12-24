import {returnBasis} from "./round-accounts.js";
import {photoUrl,whatsappDraft,easyOrderNumber,inventoryProcessed,productSubtotal} from "./order-detail-tools.js";
import {easyStatus,finalStates,sourceOf} from "./order-flow.js";
import {orderLines,pendingOrderAmount} from "./model.js";

export const orderColumns=[
  ["id","رقم الأوردر"],["customer","العميل"],["address","العنوان"],["product","المنتج"],
  ["amount","الإجمالي"],["status","الحالة"],["created","تاريخ الإنشاء"],
  ["vendor","المورد",false],["follow","متابعة التنفيذ",false],["due","موعد التنفيذ",false],["payment","طريقة الدفع",false],["campaign","حملة UTM",false],
  ["easy-number","رقم أوردر EasyOrders",false],["phone","الموبايل",false],["alt-phone","موبايل بديل",false],["city","المدينة",false],
  ["quantity","الكمية",false],["product-value","قيمة المنتجات",false],["shipping","تكلفة الشحن",false],["variant","متغيرات المنتج",false],
  ["taager","Taager ID",false],["sku","SKU",false],["extra","بيانات إضافية",false],["extra-2","بيانات إضافية ٢",false],
  ["utm","مصدر UTM",false],["coupon","الكوبون",false],["discount","الخصم",false],["customer-note","ملاحظة العميل",false],
  ["cost","تكلفة التنفيذ",false],["margin","الهامش",false],["note","ملاحظة التشغيل",false],["uuid","Order UUID",false],
  ["inventory-notification","إشعار المخزون",false],["inventory-processed","تم تحديث المخزون",false],["month","الشهر",false]
];
export const paymentLabels={cod:"الدفع عند الاستلام",paymob:"Paymob",Instapay:"InstaPay","deposit & Cod":"عربون + عند الاستلام","Vodafone Cash":"فودافون كاش"};

export const orderMoneyColumns=new Set(["amount","product-value","shipping","discount","cost","margin"]);

export function orderColumnValues(order,stockNotice=""){
  const lines=orderLines(order);
  return {
    ...order,
    "easy-number":easyOrderNumber(order),
    "alt-phone":order.altPhone,
    "product-value":productSubtotal(order),
    variant:lines.map(line=>line.variant).filter(Boolean).join(" · "),
    sku:lines.map(line=>line.sku).filter(Boolean).join(" · "),
    "extra-2":order.extra2,
    "customer-note":order.customerNote,
    "inventory-notification":stockNotice||order.inventoryNotification,
    "inventory-processed":inventoryProcessed(order),
    month:order.orderMonth||order.created?.slice(0,7),
    payment:paymentLabels[order.payment]||order.payment||paymentLabels.cod
  };
}

export function workspaceHeader(title,description,actions) {
  return `<div class="intro workspace-intro"><div><h1>${title}</h1>${description?`<p>${description}</p>`:""}</div>${actions?`<div class="actions">${actions}</div>`:""}</div>`;
}
export function orderMoneySummary(order,money){
  const facts=[];
  const refund=order.depositRefund||0;
  const deposit=(order.deposit||0)-refund;
  if(deposit>0)facts.push(money(deposit)+" من العربون في البنك");
  if(refund)facts.push("اتردّ للعميل "+money(refund)+" من العربون");
  if(order.gatewayReceived)facts.push("اتسجّلت دفعة إلكترونية بـ "+money(order.gatewayReceived));
  const collector=order.status==="paid"&&order.collectionSource?order.collectionSource:sourceOf(order);
  const outstanding=pendingOrderAmount(order);
  if(order.status==="paid"){
    facts.push(order.collectionPosted>0&&collector?"اتسجّل تحصيل "+money(order.collectionPosted)+" في "+collector:"اكتمل تحصيل الأوردر");
    const bill=order.supplierBill;
    if(bill?.mode==="net"&&bill.charged>0)facts.push("واتخصم "+money(bill.charged)+" تكلفة تنفيذ وشحن من محفظة "+bill.account);
  }else if(["returned","canceled","inspection","resell","damaged","refunded"].includes(order.status)){
    facts.push(order.status==="canceled"?"الأوردر اتلغى":"الأوردر مسجّل كمرتجع");
  }else if(["returnRequested","returnTransit"].includes(order.status)){
    facts.push("طلب الإرجاع تحت المتابعة");
  }else if(outstanding){
    const label=order.status==="delivered"?"مستني تحصيل ":"باقي للتحصيل ";
    facts.push(label+money(outstanding)+(collector?" عن طريق "+collector:""));
  }else{
    facts.push("المتبقي على العميل صفر");
  }
  return facts.join("، ")+".";
}

export function orderRecord(o,product,ui) {
  const {esc,money,number,shortDate,btn,badge,icon,panel,head,detail,statuses,sheetStatus,isLate,can,previous,next,orderBack}=ui;
  const safe=value=>esc(value===false?"لا":value===true?"نعم":value??"—")||"—";
  const id=esc(o.id);
  const currentStatus=sheetStatus(o.status);
  const editable=can("orders","edit"),active=editable&&!o.archived&&!o.trashedAt;
  const subtotal=productSubtotal(o);
  const cost=o.cost??0;
  const contact=`<div class="record-person"><span class="person-avatar">${esc((o.customer||"ج").trim().slice(0,1)||"ج")}</span><div><strong>${safe(o.customer)}</strong><small><bdi>${safe(o.phone)}</bdi></small></div></div>`;
  const shipping=panel(head("العميل والشحن","")+contact+detail([
    ["المدينة",safe(o.city)],["عنوان الشحن",safe(o.address)],["رقم بديل",safe(o.altPhone)],["البريد الإلكتروني",safe(o.email)]
  ]));
  const items=panel(head("المنتجات",number(o.quantity)+" قطعة")+
    orderLines(o).map(line=>{
      const product=ui.productFor?.(line.sku),url=photoUrl(line.image,product?.image)||ui.samplePhoto?.(line.sku)||"";
      const image=url?`<img class="order-photo" src="${esc(url)}" alt="${esc(line.name)}" referrerpolicy="no-referrer">`:'<span class="order-photo empty-photo" aria-label="صورة غير متاحة">بدون صورة</span>';
      const variants=String(line.variant||"").split(/\s+\/\s+/).filter(Boolean).map(v=>`<span class="variant-pill">${esc(v)}</span>`).join(" ");
      return `<div class="record-line"><div class="entity-cell">${image}<div><strong>${safe(line.name)}</strong><small><bdi>${safe(line.sku)}</bdi></small>${variants}</div></div><span class="muted">${money(line.price)} × ${number(line.quantity)}</span><strong class="number-value">${money(line.price*line.quantity)}</strong></div>`;
    }).join(""));
  const depositButton=active&&!finalStates.includes(o.status)&&(o.deposit||pendingOrderAmount(o)>0)?
    btn(o.deposit?"تعديل العربون":"استلمت عربون","wallet","deposit",o.id):"";
  let statusButton="";
  if(active&&o.status==="shipped")statusButton=btn("تم التوصيل","truck","order-receipt","delivered","primary");
  if(active&&o.status==="delivered")statusButton=btn("تم التحصيل","check","order-receipt","paid","primary");
  const payment=panel(head("فلوس الأوردر","",badge(paymentLabels[o.payment]||paymentLabels.cod))+
    `<p class="order-money-summary">${esc(orderMoneySummary(o,money))}</p>
    ${depositButton||statusButton?`<div class="actions order-money-actions">${statusButton}${depositButton}</div>`:""}
    <details class="order-bill"><summary>تفاصيل المبلغ <strong>${money(o.amount)}</strong></summary><div class="record-amounts">${detail([
      ["قيمة المنتجات",money(subtotal)],["الشحن",money(o.shipping??0)],["الخصم",money(o.discount??0)],...((o.adjustment||0)>0?[["تعديل الإجمالي",money(o.adjustment)]]:[]),["الكوبون",safe(o.coupon)],
      ["إجمالي العربون المستلم",money(o.deposit||0)],["المردود للعميل",money(o.depositRefund||0)],["الدفع الإلكتروني المستلم",money(o.gatewayReceived||0)]
    ])}</div></details>`);
  const returned=o.status==="returned"?returnBasis(o):null;
  const operation=panel(head("تنفيذ الأوردر","",isLate(o)?badge("متأخر","warn"):"")+detail([
    ["المورد",safe(o.vendor)],["تصنيف المخاطر",o.risk==="high"?badge("High Risk","danger"):o.risk==="moderate"?badge("Moderate Risk","warn"):"—"],["خطوة التنفيذ",safe(statuses[o.status][0])],["الموعد",shortDate(o.due)],["طريقة التنفيذ",o.method==="stock"?"سحب من المخزون":o.method==="production"?"تصنيع جديد":"—"],
    ["تكلفة التنفيذ",money(cost)],["الهامش المسجل",o.margin===undefined?"—":money(o.margin)],
    ...(o.supplierBill?.charged?[["مخصوم من محفظة المورد",money(o.supplierBill.charged)]]:[]),
    ...(returned?[["إجمالي المصروف على المرتجع",money(o.returnLoss??((o.cost||0)+(o.shipping||0)))],["قيمة القطع الراجعة للمخزون",money(returned.recovered)],["خسارة المرتجع في الراوند",money(returned.loss)]]:[]),
    ["إشعار المخزون",safe(ui.stockNotice||o.inventoryNotification)],["تم تحديث المخزون",safe(inventoryProcessed(o))],["مخزون الموردين",product?Object.entries(product.stock||{}).map(([vendor,n])=>esc(vendor)+": "+number(n)).join(" · "):"—"]
  ]));
  const source=panel(head("مصدر الأوردر","")+detail([
    ["رقم أوردر EasyOrders",safe(easyOrderNumber(o))],["الشهر",safe(o.orderMonth||o.created?.slice(0,7))],["الراوند الأصلي",safe(o.round)],["مزامنة الحالة",o.syncState==="pending"?"بانتظار المزامنة":o.syncState==="synced"?"تمت المزامنة":"—"],["القناة",safe(o.source)],["مصدر UTM",safe(o.utm)],["الحملة",safe(o.campaign)],
    ["Taager ID",safe(o.taager)],["Order UUID",safe(o.uuid)]
  ]));
  const notes=panel(head("الملاحظات","")+
    (o.customerNote?`<div class="note-entry"><strong>ملاحظة العميل</strong><p>${esc(o.customerNote)}</p></div>`:"")+
    (o.note?`<div class="note-entry"><strong>ملاحظة التشغيل</strong><p>${esc(o.note)}</p></div>`:"")+
    (o.notes||[]).map(n=>`<div class="note-entry"><strong>${safe(n.author)}</strong><small>${shortDate(n.created)}</small><p>${esc(n.text)}</p></div>`).join("")+
    (can("orders","edit")?`<form data-form="record-note" class="record-note"><input type="hidden" name="id" value="${id}"><label class="sr-only" for="record-note">ملاحظة داخلية</label><textarea id="record-note" name="note" rows="2" maxlength="600" required placeholder="اكتب ملاحظة داخلية…"></textarea><p class="error" role="alert" hidden></p><button type="submit">إضافة الملاحظة</button></form>`:
    !o.customerNote&&!o.note&&!o.notes?.length?'<p class="empty">مفيش ملاحظات.</p>':""));
  const extra=(o.extra||o.extra2)?panel(head("بيانات إضافية","")+detail([["بيانات إضافية",safe(o.extra)],["بيانات إضافية ٢",safe(o.extra2)]])):"";
  const wa=whatsappDraft(o,money);
  const menu=(label,rows,cls="")=>`<details class="order-menu ${cls}"><summary>${label}${icon("down")}</summary><div class="order-menu-items">${rows}</div></details>`;
  const statusMenu=active?menu(badge(currentStatus,ui.statusTone(currentStatus)),Object.keys(easyStatus).filter(k=>k!=="vendor").map(k=>`<button type="button" data-act="choose-status" data-value="${k}" ${k===o.status?"disabled":""}>${badge(statuses[k][0],ui.statusTone(statuses[k][0]))}${k===o.status?" ✓":""}</button>`).join(""),"record-status"):badge(currentStatus,ui.statusTone(currentStatus));
  const actions=(editable?(wa?`<a class="order-whatsapp" href="${esc(wa)}" target="_blank" rel="noopener noreferrer">${icon("chat")} التأكيد عبر واتساب</a>`:btn("التأكيد عبر واتساب","chat","missing-phone")):"")+
    (active?btn("تعديل الطلب","tune","edit-order",o.id):"")+
    menu("إجراءات أخرى",btn("طباعة الطلب","order","record-print",o.id)+
      (editable?btn("مزامنة الحالة مع EasyOrders","send","record-sync",o.id)+
      (o.archived||finalStates.includes(o.status)?btn(o.archived?"استرجاع للراوند الحالي":"نقل للأرشيف","box",o.archived?"restore-orders":"archive-orders",o.id):"")+
      btn("نقل للمحذوفات","close","record-trash",o.id,"danger-action"):""))+
    (previous?btn("السابق","right","order",previous,"quiet"):"")+(next?btn("التالي","arrow","order",next,"quiet"):"");
  return `<a class="record-back" href="#${esc(orderBack)}">${icon("right")} الرجوع للأوردرات</a>
    <div class="record-heading"><div><div class="record-title"><h1><bdi>${id}</bdi></h1>${statusMenu}</div>
    <p class="muted">تاريخ الإنشاء · ${shortDate(o.created)}${o.delivered?" · اتسلّم "+shortDate(o.delivered):""}</p></div><div class="actions">${actions}</div></div>
    <div class="record-grid"><div class="record-stack">${payment}${items}${notes}${extra}</div><div class="record-stack">${shipping}${operation}${source}</div></div>`;
}

const productSections=[
  ["بيانات المنتج",["المنتج","معرّف المنتج","SKU","القسم","الوصف","الملاحظات","Notes","حالة المنتج علي زينك","حالة المنتج علي الويبسايت"]],
  ["التسعير والمخزون",["السعر","سعر الخصم","التكلفة","Quantity","الكمية","Note"]],
  ["الاختيارات",["المقاسات","الألوان","اختيارات أخرى"]],
  ["الروابط والبحث",["رابط المنتج","وصف الميتا","رابط الصورة","معاينة الصورة"]]
];
const archiveSections=[
  ["المنتجات والدفع",["المنتج","SKU","الاختيار","الكمية","قيمة المنتجات","الشحن","الخصم","الكوبون","طريقة الدفع","إجمالي الأوردر","تكلفة التنفيذ","الهامش"]],
  ["العميل والشحن",["اسم العميل","رقم الموبايل","رقم بديل","المدينة","العنوان","ملاحظة العميل"]],
  ["التنفيذ والمصدر",["رقم الأوردر","الحالة","المورد","التاريخ","الشهر","مصدر UTM","حملة UTM","معرّف المزامنة","Taager ID","إشعار المخزون","تم تحديث المخزون","ملاحظة","بيانات إضافية","بيانات إضافية ٢"]]
];
export function sheetRecord(key,items,returnTo,ui) {
  const {esc,icon,panel,head,detail,badge,statusTone,shortDate}=ui;
  const fields=new Map(items);
  const name=fields.get("رقم الأوردر")||fields.get("المنتج")||fields.get("الاسم")||fields.get("الأقسام-ar")||ui.title;
  const isOrder=key.startsWith("orders-");
  const groups=isOrder?archiveSections:key.endsWith("-products")||key==="inventory"?productSections:[["تفاصيل السجل",items.map(([k])=>k)]];
  const sections=groups.map(([title,keys])=>{
    const rows=keys.filter(k=>fields.has(k)).map(k=>[k,fields.get(k)]);
    for(const [k] of rows) fields.delete(k);
    return [title,rows];
  }).filter(([,rows])=>rows.length);
  if(fields.size) sections.push(["حقول إضافية",[...fields]]);
  const render=([title,rows])=>panel(head(title,"")+detail(rows.map(([label,value])=>[esc(label),esc(value)])));
  const first=sections[0]&&sections.length>1?render(sections[0]):sections.map(render).join("");
  const rest=sections.length>1?sections.slice(1).map(render).join(""):"";
  return `<a class="record-back" href="#${esc(returnTo)}">${icon("right")} الرجوع إلى ${esc(ui.title)}</a><div class="record-heading"><h1><bdi>${esc(name)}</bdi></h1>
    ${isOrder?badge(items.find(([k])=>k==="الحالة")?.[1]||"—",statusTone(items.find(([k])=>k==="الحالة")?.[1])):""}</div>
    <div class="record-grid ${rest?"":"single"}"><div class="record-stack">${first}</div>${rest?`<div class="record-stack">${rest}</div>`:""}</div>`;
}
