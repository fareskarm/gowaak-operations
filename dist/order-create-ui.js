import {statuses,parseAmount} from "./model.js";
import {totals,regions,channels,paymentIds} from "./order-controls.js";
import {photoUrl} from "./order-detail-tools.js";
import {paymentLabels} from "./workspace-ui.js";

export function draftOrder(settings) {
  return {fields:{customer:"",phone:"",altPhone:"",email:"",city:"",address:"",customerNote:"",note:"",
    source:settings.source,payment:settings.payment,shipping:String(settings.ship/100),override:""},lines:[],manualShipping:false};
}
export function createOrderView(draft,settings,ui) {
  const {esc,icon,btn,panel,head,field,input,select,money}=ui;
  const f=draft.fields;
  const text=(name,placeholder="",attrs="")=>input(name,`value="${esc(f[name])}" placeholder="${esc(placeholder)}" ${attrs}`);
  const notes=name=>`<textarea name="${name}" rows="3" maxlength="600">${esc(f[name])}</textarea>`;
  return `<a class="record-back" href="#orders">${icon("right")} الرجوع للأوردرات</a>
  <div class="record-heading"><div><h1>إنشاء أوردر</h1><p class="muted">أضف المنتجات وراجع بيانات الشحن قبل الحفظ.</p></div></div>
  <form data-form="create-order" class="record-grid create-order" id="create-order">
    <div class="record-stack">
      ${panel(head("المنتجات","",btn("اختر المنتجات","add","pick-products"))+`<div id="order-lines">${lineItems(draft,ui)}</div>`)}
      ${panel(head("بيانات العميل والشحن","")+`<div class="controls">
        ${field("الاسم بالكامل",text("customer","اسم العميل",'required maxlength="80"'))}
        <div class="two">${field("رقم الموبايل",text("phone","01XXXXXXXXX",'type="tel" dir="ltr" required maxlength="24"'))}
          ${field("رقم موبايل بديل",text("altPhone","",'type="tel" dir="ltr" maxlength="24" '+(settings.requireAlt?"required":"")))}</div>
        <div class="two">${field("البريد الإلكتروني",text("email","name@example.com",'type="email" dir="ltr" maxlength="120" '+(settings.requireEmail?"required":"")))}
          ${field("المحافظة",select("city",[["","اختر المحافظة"],...regions],f.city,"required"))}</div>
        ${field("العنوان بالتفصيل",`<textarea name="address" rows="3" maxlength="350" required placeholder="الشارع، المنطقة، علامة مميزة">${esc(f.address)}</textarea>`)}
        ${field("ملاحظات العميل",notes("customerNote"))}
        </div>`)}
    </div>
    <div class="record-stack create-summary">
      ${panel(head("ملخص الطلب",statuses[settings.start][0])+`<div class="controls">
        ${field("طريقة الدفع",select("payment",paymentIds.map(id=>[id,paymentLabels[id]||id]),f.payment))}
        ${field("قناة البيع",select("source",channels,f.source))}
        <div class="record-total"><span>إجمالي المنتجات</span><strong id="draft-goods"></strong></div>
        ${field("رسوم التوصيل بالجنيه",text("shipping","","type=number min=0 step=.01 max=9999999.99 required"))}
        ${field("تعديل الإجمالي بالجنيه",text("override","","type=number min=.01 step=.01 max=9999999.99"),"سيبه فاضي عشان يتحسب تلقائيًا.")}
        <div class="record-total"><span>الإجمالي</span><strong id="draft-total"></strong></div>
        </div>`)}
      ${panel(head("ملاحظة داخلية","")+field("ملاحظة لفريق التشغيل",notes("note")))}
      <p class="error" role="alert" hidden></p>
      <button type="submit" class="primary save-order">${icon("check")} حفظ الأوردر</button>
      <p class="hint">بيتحفظ في مساحة التجربة.</p>
    </div>
  </form>`;
}
export function lineItems(draft,ui) {
  const {esc,icon,money,btn}=ui;
  return draft.lines.length?`<div class="order-draft-lines">${draft.lines.map((line,index)=>`<div class="draft-line">
    ${pickerPhoto(line.image,ui)}<div><strong>${esc(line.name)}</strong>
    <small>${/^[a-f0-9-]{36}$/i.test(line.sku)?"":`<bdi>${esc(line.sku)}</bdi>${line.variant?" · ":""}`}${esc(line.variant)}</small></div>
    <label class="qty-field"><span class="sr-only">كمية ${esc(line.name)} ${index+1}</span><input type="number" min="1" max="999" value="${line.quantity}" required data-line-qty="${index}"></label>
    <strong class="number-value">${money(line.price)}</strong>${btn("إزالة","close","remove-line",String(index),"quiet")}
    ${line.costMissing?`<label class="draft-cost">تكلفة الوحدة بالجنيه<input type="number" min="0" max="9999999.99" step=".01" inputmode="decimal" value="${line.cost?line.cost/100:""}" data-line-cost="${index}" placeholder="التكلفة غير مسجّلة"></label>`:""}</div>`).join("")}</div>`:
    '<div class="draft-empty">اختار منتج أو أكتر بالاسم أو SKU.</div>';
}
export function previewTotals(draft) {
  return totals(draft.lines,parseAmount(draft.fields.shipping),draft.fields.override);
}
export function pickerPhoto(image,{esc,icon}){
  const url=photoUrl(image)||(/^\/order-samples\/[A-Z0-9-]+\.png$/.test(image||"")?image:"");
  return `<span class="picker-photo"><span class="picker-photo-placeholder" aria-hidden="true">${icon("box")}</span>${url?
    `<img src="${esc(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-picker-image>`:""}</span>`;
}
export const pickerChoiceKey=(product,index)=>JSON.stringify([product.pickerId||product.sku,index]);
export function pickerChoices(product){
  return product.options?.length?product.options:product.variants?.length?
    product.variants.map(title=>({title,sku:product.sku,price:product.price,image:product.image})):
    [{title:"",sku:product.sku,price:product.price,image:product.image}];
}
export function matchingProducts(products,query){
  const terms=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return products.filter(product=>{
    const text=[product.name,product.sku,...pickerChoices(product).map(option=>option.title+" "+option.sku)].join(" ").toLocaleLowerCase();
    return terms.every(term=>text.includes(term));
  });
}
export function productOptions(products,selected,{esc,icon,money}){
  return products.map(p=>{
    const choices=pickerChoices(p);
    const selectedCount=choices.filter((_,i)=>selected.has(pickerChoiceKey(p,i))).length;
    const code=/^[a-f0-9-]{36}$/i.test(p.sku)?"":`<small><bdi>${esc(p.sku)}</bdi></small>`;
    const main=`${pickerPhoto(p.image,{esc,icon})}<span class="picker-name"><strong>${esc(p.name)}</strong>${code}</span>`;
    const checkbox=(choice,index)=>`<input type="checkbox" data-pick-id="${esc(p.pickerId||p.sku)}" data-pick-variant="${index}" aria-label="${esc(p.name+(choice.title?" · "+choice.title:""))}" ${selected.has(pickerChoiceKey(p,index))?"checked":""}>`;
    if(!choices[0].title){
      return `<label class="picker-item picker-main picker-direct">${main}<strong class="number-value">${money(choices[0].price)}</strong>${checkbox(choices[0],0)}</label>`;
    }
    const prices=choices.map(choice=>choice.price);
    const lowest=Math.min(...prices);
    return `<details class="picker-item" ${selectedCount?"open":""}>
      <summary class="picker-main">${main}<span class="picker-price"><strong class="number-value">${new Set(prices).size>1?"من ":""}${money(lowest)}</strong><small data-picker-selection>${choices.length} اختيار${selectedCount?" · "+selectedCount+" محدد":""}</small></span>${icon("down")}</summary>
      <div class="picker-variants">${choices.map((choice,i)=>`<label class="picker-choice">${checkbox(choice,i)}<span><strong>${esc(choice.title)}</strong><small>${money(choice.price)}</small></span></label>`).join("")}</div>
    </details>`;
  }).join("")||'<p class="empty">مفيش منتجات مطابقة.</p>';
}
