import {workbook} from "./workbook.js";
import {inside} from "./model.js";
import {readLayout} from "./view-layout.js";
const dates={"orders-active":12,"orders-history":12,ledger:1,funds:1};
const prominent={
  "orders-active":[10,0,8,6,23,12],
  "orders-history":[10,0,8,6,23,12],
  "ar-products":[3,1,5,6,7,8,16,17],
  "en-products":[3,1,5,7,8,9],
  categories:[1,0,2,3,5],
  ledger:[1,2,3,4,5,6],
  "brand-month":[0,4,6,7,8,9,13],
  "game-month":[0,4,6,7,8,12],
  funds:[1,2,3,4,5,6,8],
  sales:[1,2,0,3,4,5],
  costs:[1,2,3,4,5,6,7],
  "finance-products":[1,2,3],
  suppliers:[1,2,3,4,5],
  competitors:[1,3,5,6,9,10],
  marketplaces:[1,2,4,5,6,8]
};
export const aliases={
  "Full Name":"اسم العميل",Phone:"رقم الموبايل",City:"المدينة",Address:"العنوان",
  "Product Quantity":"الكمية","Product Total Cost":"قيمة المنتجات","Order Total Cost":"إجمالي الأوردر","Shipping Cost":"الشحن",
  "Product Name":"المنتج","Product Variant":"الاختيار","Order ID":"رقم الأوردر","Taager ID":"Taager ID",Date:"التاريخ",
  "Extra Data":"بيانات إضافية","Extra Data 2":"بيانات إضافية ٢","UTM Source":"مصدر UTM","UTM Campaign":"حملة UTM",
  "Payment Method":"طريقة الدفع",Coupon:"الكوبون",Discount:"الخصم","Alt Phone":"رقم بديل","Customer note":"ملاحظة العميل",
  Status:"الحالة","Order Cost":"تكلفة التنفيذ",Margien:"الهامش",Note:"ملاحظة",Supplier:"المورد","Order UUID":"معرّف المزامنة",
  "Inventory Notification":"إشعار المخزون","Inventory Processed":"تم تحديث المخزون",Month:"الشهر",
  "Product name":"المنتج","product Link":"رابط المنتج","product ID":"معرّف المنتج","Meta discription":"وصف الميتا",
  "product catogery":"القسم",Price:"السعر","Disscount Price":"سعر الخصم",Cost:"التكلفة",
  "product discription":"الوصف","produt size variations":"المقاسات","product color variations":"الألوان",
  "product Other variations":"اختيارات أخرى","Image Link":"رابط الصورة","image preview":"معاينة الصورة"
};

const state={};
let overrides={};
export function setSheetChanges(value) {overrides=value||{};}
export function sheetRecords(key) {
  return workbook[key].rows.map((row,index)=>{
    const changes=overrides[key]?.[index];
    return changes?row.map((value,i)=>Object.hasOwn(changes,i)?changes[i]:value):row;
  });
}
const get=key=>state[key]??={query:"",status:"",from:"",to:"",sort:null,direction:-1};
export const label=field=>aliases[field]||field;
export function sheetSpec(key) {
  const headers=workbook[key].headers;
  const top=prominent[key]||headers.map((_,i)=>i);
  const order=[...top,...headers.map((_,i)=>i).filter(i=>!top.includes(i))];
  return order.map(i=>[String(i),label(headers[i]),top.includes(i)]);
}
export function sheetRows(key) {
  const book=workbook[key],s=get(key),q=s.query.trim().toLowerCase(),dateIndex=dates[key],statusIndex=book.headers.indexOf("Status");
  const found=sheetRecords(key).map((row,index)=>({index,row})).filter(({row})=>
    (!q||row.some(v=>String(v??"").toLowerCase().includes(q))) &&
    (!s.status||row[statusIndex]===s.status) &&
    (dateIndex===undefined||!s.from&&!s.to||inside(row[dateIndex],s.from,s.to)));
  if(s.sort===null) return found;
  const compare=new Intl.Collator("ar",{numeric:true,sensitivity:"base"});
  return found.sort((a,b)=>s.direction*compare.compare(String(a.row[s.sort]??""),String(b.row[s.sort]??"")));
}
export function exportRows(key,raw) {
  const book=workbook[key],columns=readLayout(raw,sheetSpec(key)).columns.map(Number);
  return [columns.map(i=>label(book.headers[i])),...sheetRows(key).map(({row})=>columns.map(i=>row[i]))];
}
export function changeSheet(key,field,value) {
  const s=get(key);
  if(field==="sort") {
    const sort=Number(value);
    s.direction=s.sort===sort&&s.direction===-1?1:-1;
    s.sort=sort;
  } else s[field]=value;
}
function sheetCell(key,row,column,ui) {
  const {esc,badge,statusTone,money,shortDate,icon}=ui;
  const field=workbook[key].headers[column], val=row[column];
  if(val===""||val===null||val===undefined) return '<span class="muted">—</span>';
  if(field==="Status") return badge(val,statusTone(val));
  if(field==="حالة المنتج علي الويبسايت"||field==="حالة المنتج علي زينك") return badge(val,/منشور|نشط|متاح/.test(val)?"good":"neutral");
  if(["Order Total Cost","Product Total Cost","Shipping Cost","Order Cost","Price","Disscount Price","Cost","المبلغ"].includes(field)&&typeof val==="number") return `<strong class="number-value">${money(val*100)}</strong>`;
  if(field==="Date"&&/^\d{4}-\d{2}-\d{2}$/.test(val)) return shortDate(val);
  if(field==="Product name"&&(key==="ar-products"||key==="en-products")) return `<span class="entity-cell"><span class="item-icon">${icon("box")}</span><span><strong>${esc(val)}</strong><small><bdi>${esc(row[3])}</bdi></small></span></span>`;
  if(field==="Full Name") return `<span class="entity-cell"><span class="person-avatar">${esc(String(val).slice(0,1))}</span><span><strong>${esc(val)}</strong><small><bdi>${esc(row[1])}</bdi></small></span></span>`;
  return `<span class="cell-value" title="${esc(val)}">${esc(val)}</span>`;
}
export function sheetBody(key,ui,raw) {
  const {esc,btn,table,number}=ui, book=workbook[key],s=get(key),layout=readLayout(raw,sheetSpec(key));
  const columns=layout.columns.map(Number),items=sheetRows(key);
  const heads=columns.map(i=>btn(esc(label(book.headers[i]))+(s.sort===i?(s.direction===1?" ↑":" ↓"):""),"","sheet-sort",key+":"+i,"column-sort"));
  const primary=columns[0];
  const bulk=ui.sheetBulk?.(key);
  const rows=items.map(({row,index})=>[
    ...(bulk?[ui.bulkCheck(key,String(index))]:[]),
    ...columns.map(i=>i===primary?`<a class="record-link" href="#${ui.recordRoute(key,index)}">${sheetCell(key,row,i,ui)}</a>`:sheetCell(key,row,i,ui)),
    `<a class="row-open" href="#${ui.recordRoute(key,index)}" aria-label="فتح التفاصيل">${ui.icon("arrow")}</a>`
  ]);
  const attributes=key.startsWith("orders-")?items.map(({index})=>`data-order-sheet-row="${esc(ui.recordRoute(key,index))}" tabindex="0" aria-label="فتح تفاصيل الأوردر"`):undefined;
  return `${bulk?ui.bulkBar(key):""}<div class="worktable" data-density-local="${layout.density}">${table([...(bulk?[ui.bulkPageCheck(key,items.map(({index})=>String(index)))]:[]),...heads,""],rows,attributes)}</div>
    <p class="muted">${number(items.length)} نتيجة</p>`;
}
export function sheetGrid(key,ui,exportAllowed,raw) {
  const {esc,btn,options,icon,number}=ui, book=workbook[key], s=get(key),status=book.headers.indexOf("Status");
  const records=sheetRecords(key);
  const filters=status>=0?[["","كل الحالات"],...new Set(records.map(row=>row[status]).filter(Boolean)).values()].map(item=>Array.isArray(item)?item:[item,item]):[];
  return `<section class="panel sheet-panel data-panel">
    ${status>=0?`<div class="status-strip" aria-label="حالات الشيت">${filters.map(([value,title])=>`<button class="status-tab" type="button" data-act="sheet-status" data-value="${key}:${esc(value)}" aria-pressed="${s.status===value}">${esc(title)}<span>${number(value?records.filter(row=>row[status]===value).length:records.length)}</span></button>`).join("")}</div>`:""}
    <div class="table-toolbar"><label class="table-search">${icon("search")}<input aria-label="بحث في السجل" placeholder="ابحث في السجل…" data-sheet="${key}" data-sheet-field="query" value="${esc(s.query)}"></label>
      <div class="actions toolbar-actions">${dates[key]!==undefined?`<label class="filter-date">من <input type="date" aria-label="من تاريخ" data-sheet="${key}" data-sheet-field="from" value="${s.from}"></label><label class="filter-date">إلى <input type="date" aria-label="إلى تاريخ" data-sheet="${key}" data-sheet-field="to" value="${s.to}"></label>`:""}
      ${btn("تخصيص العرض","tune","view-layout",key)}${exportAllowed?btn("تصدير","download","sheet-export",key):""}</div>
    </div><div data-sheet-body="${key}">${sheetBody(key,ui,raw)}</div></section>`;
}
export function sheetDetail(key,index) {
  const book=workbook[key],row=book?sheetRecords(key)[index]:null;
  return row?book.headers.map((name,i)=>[label(name),row[i]===0?0:row[i]||"—"]):null;
}
