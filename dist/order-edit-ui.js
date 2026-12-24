import {orderLines,parseAmount} from "./model.js";
import {photoUrl,easyOrderNumber} from "./order-detail-tools.js";
import {paymentIds,channels} from "./order-controls.js";
import {paymentLabels} from "./workspace-ui.js";

export function editDraft(o,revision){
  const lines=orderLines(o).map((l,originalIndex)=>({...l,originalIndex,image:photoUrl(l.image)}));
  const goods=lines.reduce((s,l)=>s+l.quantity*l.price,0);
  const difference=o.amount-goods-(o.shipping||0)+(o.discount||0)-(o.adjustment||0);
  const fields={...Object.fromEntries(["customer","phone","altPhone","email","city","address","customerNote","note","payment","source","vendor","coupon","utm","campaign","due","uuid","extra","extra2","taager"].map(k=>[k,o[k]||""])),easyNumber:easyOrderNumber(o),shipping:(o.shipping||0)/100,discount:((o.discount||0)+Math.max(0,-difference))/100,adjustment:((o.adjustment||0)+Math.max(0,difference))/100,deposit:(o.deposit||0)/100,margin:o.margin==null?"":o.margin/100};
  return {id:o.id,revision,fields,lines,manualShipping:true,refund:o.depositRefund||0,gateway:o.gatewayReceived||0};
}
export function editLines(d,{esc,btn}){
  return d.lines.map((l,i)=>{
    const control=(k,label,type,value,props="")=>`<label>${label}<input data-edit-line="${i}" data-key="${k}" type="${type}" value="${esc(String(value??""))}" ${props}></label>`;
    return `<fieldset class="edit-line"><legend>${esc(l.name)}</legend><div class="edit-fields">
    ${control("name","المنتج","text",l.name,"required")}${control("sku","SKU","text",l.sku,"required")}
    ${control("variant","المتغيرات","text",l.variant)}${control("quantity","الكمية","number",l.quantity,'min="1" max="999" required')}
    ${control("price","سعر الوحدة","number",l.price/100,'min="0" step=".01" required')}${control("cost","تكلفة الوحدة","number",l.cost/100,'min="0" step=".01" required')}
    ${control("image","رابط صورة المنتج","url",l.image,'dir="ltr" placeholder="https://…"')}</div>${btn("إزالة البند","close","remove-line",String(i),"quiet")}</fieldset>`;
  }).join("")||"<p>اختار منتج عشان تكمل الأوردر.</p>";
}
export function editView(d,ui){
  const {esc,btn,head,panel,select,field}=ui,f=d.fields;
  const box=(k,label,type="text",props="")=>field(label,`<input name="${k}" value="${esc(String(f[k]??""))}" type="${type}" ${props}>`);
  const amt=(k,label,optional=false)=>box(k,label,"number",'min="0" step=".01" '+(optional?"":"required"));
  const note=(k,label)=>field(label,`<textarea name="${k}" maxlength="600">${esc(f[k])}</textarea>`);
  const options=(list,k)=>[...new Set([f[k],...list].filter(Boolean))];
  return `<a class="record-back" href="#orders?record=${encodeURIComponent(d.id)}">الرجوع للأوردر</a><div class="record-heading"><h1>تعديل الأوردر <bdi>${esc(d.id)}</bdi></h1></div>
  <form data-form="create-order" id="create-order" class="record-grid"><div class="record-stack">
  ${panel(head("المنتجات","",btn("اختيار منتجات","add","pick-products"))+'<div id="order-lines">'+editLines(d,ui)+'</div>')}
  ${panel(head("العميل والشحن","")+'<div class="edit-fields">'+box("customer","اسم العميل","text","required")+box("phone","الموبايل","tel")+box("altPhone","رقم بديل","tel")+box("email","البريد الإلكتروني","email")+box("city","المحافظة")+box("address","العنوان")+note("customerNote","ملاحظة العميل")+note("note","ملاحظة داخلية")+'</div>')}
  ${panel(head("التنفيذ والمصدر","")+'<div class="edit-fields">'+box("vendor","المورد")+box("due","موعد التنفيذ","date")+amt("margin","الهامش المسجل",true)+field("قناة البيع",select("source",options(channels,"source"),f.source))+box("easyNumber","رقم الأوردر","text",'inputmode="numeric" placeholder="رقم EasyOrders"')+box("taager","Taager ID")+box("uuid","UUID من EasyOrders","text",f.uuid?"readonly":"")+box("utm","مصدر UTM")+box("campaign","الحملة")+note("extra","بيانات إضافية")+note("extra2","بيانات إضافية ٢")+'</div>')}
  </div><div class="record-stack"><section class="panel"><h2>مراجعة الحساب</h2><div class="controls">
  ${field("طريقة الدفع",select("payment",options(paymentIds,"payment").map(k=>[k,paymentLabels[k]||k]),f.payment))}
  <div class="record-total"><span>قيمة المنتجات</span><strong id="draft-goods"></strong></div>
  ${amt("shipping","الشحن")}${amt("discount","الخصم")}${box("coupon","الكوبون")}${amt("adjustment","مبلغ إضافي")}${amt("deposit","العربون المدفوع في البنك")}
  <div class="record-total"><span>إجمالي الأوردر</span><strong id="draft-total"></strong></div>
  <div class="record-total"><span>الباقي بعد العربون والدفع الإلكتروني</span><strong id="edit-remaining"></strong></div>
  <p class="hint">التعديلات بتتحفظ في لوحة جواك. مزامنة EasyOrders بتحدّث حالة الأوردر فقط.</p>
  <p class="error" role="alert" hidden></p><button type="submit" class="primary">حفظ التعديلات</button></div></section></div></form>`;
}
export function editTotals(d){
  const goods=d.lines.reduce((sum,l)=>sum+l.quantity*l.price,0),f=d.fields;
  const total=goods+parseAmount(f.shipping)+parseAmount(f.adjustment)-parseAmount(f.discount);
  return {goods,total,remaining:total-parseAmount(f.deposit)+d.refund-d.gateway};
}
