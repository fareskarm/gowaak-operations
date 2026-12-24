import {walletSnapshot} from "./finance-display.js";
import {walletViews} from "./wallet-ui.js";
import {walletList,liquidNames,feeQuote} from "./finance-wallets.js";
import {profitViews} from "./profit-ui.js";
import {editDraft,editView,editLines,editTotals} from "./order-edit-ui.js";
import {photoUrl,easyOrderNumber,normalizeOrderNumber} from "./order-detail-tools.js";
import {finalStates,availableStock,easyStatus,sourceOf,migrateFlow} from "./order-flow.js";
import {avatarContent,mountProfile} from "./personal-profile.js";
import {enableReordering,grip} from './reorder.js';
enableReordering(document);
import {mountStudio} from "./studio.js";
import {statuses,sheetStatus,nextStatus,orderLines,offers,cardKeys,accountNames,categories,prefs,today,hour,offset,bounds,inside,total,isLate,parseAmount,pendingOrderAmount,finance,settlementSources,csv,demo,alerts} from "./model.js";

import {workbook} from "./workbook.js";
import {sheetGrid,sheetBody,sheetSpec,sheetDetail,changeSheet,exportRows,setSheetChanges,sheetRecords,label as sheetLabel} from "./sheet-grid.js";
import {assistants as assistantProfiles,answer as assistantAnswer} from "./assistant.js";
import {api,dateInCairo} from "./team-api.js";
import {permissionSections,permissionsReported,teamView,meetingView} from "./team-ui.js";

import {cleanLayouts,readLayout,columnEditor} from "./view-layout.js";
import {orderColumns,orderColumnValues,orderMoneyColumns,paymentLabels,workspaceHeader,orderRecord,sheetRecord} from "./workspace-ui.js";

import {orderStages,risks,regions,paymentIds,channels,orderSettings,catalog,newOrder} from "./order-controls.js";
import {draftOrder,createOrderView,lineItems,previewTotals,productOptions,pickerChoices,pickerChoiceKey,matchingProducts} from "./order-create-ui.js";

const paths = {
  transfer:"M3 8h16m-4-4 4 4-4 4M21 16H5m4 4-4-4 4-4",deposit:"M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4",withdraw:"M12 16V4m-4 4 4-4 4 4M4 16v4h16v-4",shop:"M4 9l2-5h12l2 5v3H4zm2 3v8h12v-8m-9 8v-5h4v5",
  up:"m6 15 6-6 6 6",down:"m6 9 6 6 6-6",right:"m9 6 6 6-6 6",filter:"M4 6h16M7 12h10m-7 6h4",chevrons:"m9 9 3-3 3 3m-6 6 3 3 3-3",
  chat:"M4 5h16v11H9l-5 4z",users:"M5 20v-2a4 4 0 0 1 4-4h2a4 4 0 0 1 4 4v2M10 4a4 4 0 1 0 .01 0m8 1a3 3 0 0 1 0 6m0 3a4 4 0 0 1 4 4v2",
  send:"M3 3l18 9-18 9 4-9zm4 9h14",shield:"M12 3l8 3v6c0 4-3 7-8 9-5-2-8-5-8-9V6zM8 12l3 3 5-5",
  home:"m3 10 9-7 9 7v10H3zM9 20v-6h6v6",order:"M8 4h8m-8 0H5v17h14V4h-3m-8 0V2h8v2M8 10h8m-8 4h8m-8 4h5",
  box:"m3 7 9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4m-9 4v10",truck:"M2 5h13v12H2zm13 4h4l3 4v4h-7M5 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zm13 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  wallet:"M20 8V5H5a2 2 0 0 0 0 4h16v11H5a2 2 0 0 1-2-2V7m18 6h-5v3h5",
  chart:"M4 4v16h16M7 15l4-5 4 2 5-6",clock:"M12 3a9 9 0 1 0 .01 0M12 7v5l4 2",
  bell:"M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0",
  tune:"M4 6h16M4 12h16M4 18h16M8 3v6m8 0v6m-6 0v6",
  sun:"M12 8a4 4 0 1 0 .01 0M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2",
  moon:"M21 13a9 9 0 1 1-10-10 7 7 0 0 0 10 10z",add:"M12 5v14M5 12h14",
  close:"m6 6 12 12M18 6 6 18",menu:"M4 6h16M4 12h16M4 18h16",search:"M10 3a7 7 0 1 0 .01 0M15 15l6 6",
  check:"m5 12 4 4 10-10",arrow:"m14 6-6 6 6 6",calendar:"M4 5h16v16H4zM4 10h16M8 3v4m8-4v4",
  download:"M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4",connect:"M10 7l2-2a4 4 0 0 1 6 6l-2 2m-2 4-2 2a4 4 0 0 1-6-6l2-2m1 4 6-6",
  sidebar:"M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm9 0v16m3.5-11v6",
  spark:"m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"
};
function icon(name) { return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>'; }
const $=selector=>document.querySelector(selector);
const main=$("#main"), dialog=$("#dialog"), body=$("#dialog-body");
const moneyFormat=new Intl.NumberFormat("ar-EG",{maximumFractionDigits:2});
const numberFormat=new Intl.NumberFormat("ar-EG");
const dateFormat=new Intl.DateTimeFormat("ar-EG",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
const money=cents=>moneyFormat.format((cents||0)/100)+" ج.م";
const number=n=>numberFormat.format(n);
const shortDate=date=>date ? new Intl.DateTimeFormat("ar-EG",{day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z")):"—";
const esc=value=>String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const attr=esc;
const options=(items,current)=>items.map(item=>{const [value,title]=Array.isArray(item)?item:[item,item];return `<option value="${attr(value)}" ${value===current?"selected":""}>${esc(title)}</option>`;}).join("");
const link=(title,href)=>`<a class="sub-link" href="#${href}">${title}${icon("arrow")}</a>`;
const btn=(title,glyph,act,value="",cls="")=>`<button type="button" class="${cls}" data-act="${act}" data-value="${attr(value)}">${glyph?icon(glyph):""}${title}</button>`;
const badge=(title,kind="neutral")=>`<span class="badge ${kind}">${esc(title)}</span>`;
const empty=message=>`<p class="empty">${message}</p>`;
const help=(title,description)=>`<h2>${title}</h2><small>${description}</small>`;
const head=(title,description,action="")=>`<div class="section-head"><div>${help(title,description)}</div>${action}</div>`;
const intro=workspaceHeader;
const panel=body=>`<section class="panel">${body}</section>`;
const table=(heads,rows,attributes=[])=>rows.length?`<div class="scroll"><table><thead><tr>${heads.map(h=>`<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r,i)=>`<tr ${attributes[i]||""}>${r.map(c=>`<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`:empty("مفيش نتائج مطابقة.");
const pages={
  home:["الرئيسية","home"],orders:["الأوردرات","order"],inventory:["المنتجات والمخزون","box"],studio:["استوديو المنتجات","spark"],vendors:["الموردين","truck"],
  finance:["الحسابات","wallet"],reports:["التقارير","chart"],marketing:["الإعلانات","chart"],team:["محادثات الفريق","chat"],meetings:["الاجتماعات","calendar"],
  profile:["الملف الشخصي","users"],notices:["الإشعارات","bell"],settings:["الإعدادات","tune"]
};
const groups=[["التشغيل",["orders","inventory","vendors"]],["الإدارة",["finance","reports","marketing"]],["الفريق",["team","meetings"]],["مساحة العمل",["notices","settings"]]];
const periods={today:"النهارده",week:"آخر ٧ أيام",month:"الشهر الحالي"};
const cards={
  cash:["كاش جواك المتاح","wallet","الخزنة والبنك والمحفظة","finance"],
  profit:["نتيجة الفترة","chart","المبيعات بعد التكاليف المسجلة","finance"],
  late:["طلبات التنفيذ المتأخرة","clock","حسب مواعيد الموردين","orders"],
  pending:["تحصيل معلّق","wallet","تسويات الأوردرات والمدفوعات","finance"]
};
const actions={expense:["تسجيل مصروف","add"],sale:["إيداع من اللعبة","wallet"],"new-order":["أوردر يدوي","order"]};
const STORAGE="gowaak-public-case-2026-v1";
let data=demo();
try {
  const parsed=JSON.parse(localStorage.getItem(STORAGE)||"null");
  if(parsed && Array.isArray(parsed.orders) && Array.isArray(parsed.products) && Array.isArray(parsed.entries) && Array.isArray(parsed.suppliers)) data={...parsed,prefs:{...prefs,...parsed.prefs}};
} catch {}
let viewer=null;
let personalProfile={};
let profileDraft=null;
let operationsRevision=0;
let eoConfig={};
function applyOperations(result){
  if(result.revision<operationsRevision)return;
  operationsRevision=result.revision;
  if(result.data)Object.assign(data,result.data);
}
async function refreshOperations(){
  const result=await api("operations");applyOperations(result);
  if(!result.revision)migrateFlow(data);
}
async function initializeOperations(){
  if(operationsRevision)return;
  if(!viewer.owner)throw Error("الأدمن يفتح الراوند على حسابه الأول.");
  const {orders,entries,products,suppliers,seq,opening,round,rounds}=data;
  const result=await api("operations",{action:"init",seed:{orders,entries,products,suppliers,seq,opening,round,rounds}});
  applyOperations(result);
}
async function operate(action,fields){
  await initializeOperations();
  try{applyOperations(await api("operations",{action,revision:operationsRevision,fields}));}
  catch(error){await refreshOperations();throw error;}
}
let authError="";
let adminData=null;
let teamData=null;
let teamError="";
let teamRequest=0;
let settingsTab="appearance";
let prefTimer;
let prefQueue=Promise.resolve();
let localKey=STORAGE;
const can=(section,action="view")=>Boolean(viewer&&(viewer.owner||viewer.permissions.includes(section+":"+action)));
const viewTabs={
  orders:[["working","كل الأوردرات"],["orders-history","أرشيف الأوردرات"]],
  inventory:[["working","المخزون عند المورد"],["inventory","شيت المخزون"],["ar-products","الكتالوج العربي"],["en-products","الكتالوج الإنجليزي"],["categories","الأقسام"],["studio","استوديو المنتجات"]],
  vendors:[["working","دليل التشغيل"],["suppliers","الموردين"],["competitors","المنافسين"],["marketplaces","الماركت بليس"]],
  finance:[["working","ملخص الحسابات"],["wallets","الأرصدة والمخزون"],["ledger","سجل الحركات"],["distribution","تقفيل الراوند"],["brand-month","حساب البراند بالشهر"],["game-month","حساب اللعبة بالشهر"],["funds","سجل التمويل"]],
  reports:[["working","التقارير المخصصة"],["sales","المبيعات العامة"],["costs","تكلفة الأقسام"],["finance-products","منتجات الحسابات"]]
};
const activeTabs=Object.fromEntries(Object.keys(viewTabs).map(key=>[key,"working"]));
const sheetPermission=Object.fromEntries(Object.entries(viewTabs).flatMap(([section,tabs])=>tabs.filter(([key])=>Object.hasOwn(workbook,key)).map(([key])=>[key,section])));
const clearOrderFilters=()=>({status:"all",query:"",vendor:"",payment:"",risk:"",from:"",to:""});
let orderFilters=clearOrderFilters();

let orderSort={key:"created",direction:-1};
let orderSelection=new Set();
const selections=new Map();
const selected=key=>{if(!selections.has(key)) selections.set(key,new Set());return selections.get(key);};
let orderDraft=null;
let picker=null;
const groupOpen={};
const sidebarLayout=$(".layout");
const sidebarToggle=$(".sidebar-toggle");
const sidebarStorageKey="gowaak-sidebar-collapsed";
const desktopSidebar=matchMedia("(min-width: 761px)");

function setSidebarCollapsed(collapsed) {
  sidebarLayout.toggleAttribute("data-sidebar-collapsed",collapsed);
  const label=collapsed?"توسيع الشريط الجانبي":"طيّ الشريط الجانبي";
  sidebarToggle.setAttribute("aria-expanded",String(!collapsed));
  sidebarToggle.setAttribute("aria-label",label);
  sidebarToggle.title=label;
}
function saveSidebarCollapsed(collapsed) {
  setSidebarCollapsed(collapsed);
  try {localStorage.setItem(sidebarStorageKey,String(collapsed));} catch {}
}
let savedSidebarCollapsed=false;
try {savedSidebarCollapsed=localStorage.getItem(sidebarStorageKey)==="true";} catch {}
setSidebarCollapsed(savedSidebarCollapsed);
sidebarToggle.innerHTML=icon("sidebar");

const workViews={
  "stock-view":{section:"inventory",columns:[["sku","SKU"],["product","المنتج"],["vendor","المورد الأساسي"],["quantity","المتاح عند الموردين"],["price","سعر البيع"],["cost","تكلفة الوحدة"]]},
  "vendor-view":{section:"vendors",columns:[["name","الاسم"],["type","النوع"],["note","الملاحظات"]]},
  "ledger-view":{section:"finance",columns:[["date","التاريخ"],["entry","البيان"],["category","التصنيف"],["account","الحساب"],["amount","المبلغ"]]},
  "report-orders":{section:"reports",columns:[["id","رقم الأوردر"],["product","المنتج"],["vendor","المورد"],["status","الحالة"],["total","الإجمالي"],["due","الموعد"]]},
  "report-finance":{section:"reports",columns:[["date","التاريخ"],["entry","البيان"],["account","الحساب"],["amount","المبلغ"]]},
  "marketing-view":{section:"marketing",columns:[["source","المصدر / الحملة"],["orders","الأوردرات"],["paid","تم التحصيل"],["total","القيمة المحصّلة"]]}
};
const layoutOf=key=>data.prefs.layouts?.[key];
let report={kind:"orders",from:bounds("month")[0],to:today(),basis:"created"};
if(!Array.isArray(data.templates)) data.templates=[];
let toastTimer;
function store(next=data) {
  try {
    localStorage.setItem(localKey,JSON.stringify(next));
  } catch {
    toast("الحفظ على الجهاز غير متاح. التغييرات هتفضل في الجلسة دي.");
  }
  data=next;
  setSheetChanges(data.sheetChanges);
}
function toast(message,tone="info") {
  const node=$("#toast");
  node.textContent=message;node.dataset.tone=tone;
  node.setAttribute("role",tone==="error"?"alert":"status");
  node.hidden=false;
  if(node.showPopover) {if(!node.matches(":popover-open"))node.showPopover();}
  else if(dialog.open)dialog.append(node);else document.body.append(node);
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>{if(node.hidePopover&&node.matches(":popover-open"))node.hidePopover();node.hidden=true;},tone==="error"?7500:5500);
}
function current() {
  const hash=location.hash.slice(1).split("?")[0];
  return Object.hasOwn(pages,hash)?hash:"home";
}
function go(route) {
  hideMenu();
  if(location.hash==="#"+route) render();
  else location.hash=route;
}
function hideMenu() {
  $("#sidebar").removeAttribute("data-open");
  $(".mobile-menu").setAttribute("aria-expanded","false");
}
function applyTheme() {
  const root=document.documentElement;
  root.dataset.density=data.prefs.density==="compact"?"compact":"comfortable";
  root.dataset.size=data.prefs.size==="large"?"large":"normal";
  root.dataset.mode=data.prefs.mode;
  const branding=$("#brand-mark");
  branding.innerHTML='<img src="/brand-mark.png" width="40" height="40" alt="">';
  root.dataset.style=data.prefs.style;
  if(data.prefs.accent) root.style.setProperty("--accent",data.prefs.accent);
  else root.style.removeProperty("--accent");
  if(data.prefs.accent) {
    const [r,g,b]=[1,3,5].map(index=>parseInt(data.prefs.accent.slice(index,index+2),16));
    const channels=[r,g,b].map(value=>{const c=value/255;return c<=.04045?c/12.92:((c+.055)/1.055)**2.4;});
    const luminous=.2126*channels[0]+.7152*channels[1]+.0722*channels[2];
    root.style.setProperty("--on-accent",luminous>.18?"#131313":"#fff");
  } else root.style.removeProperty("--on-accent");
}
function availableAlerts(){
  return can("orders")?alerts(data).filter(n=>!data.orders.some(o=>o.id===n.order&&o.trashedAt)&&(data.prefs.noticeTypes===undefined||data.prefs.noticeTypes.includes(n.type))):[];
}
function params() {
  return new URLSearchParams(location.hash.split("?")[1]||"");
}
const subRoute=(section,key)=>key==="studio"?"studio":key==="working"?section:section+"?view="+key;
const recordRoute=(key,index)=>subRoute(sheetPermission[key],key)+"&row="+index;
const statusTone=status=>({
  "تم التوصيل":"good","تم التحصيل":"good","تم الدفع":"good","تم التأكيد":"info",
  "قيد التجهيز للشحن":"info","قيد التوصيل":"info","مرتجع من الشحن":"warn",
  "جارى الارجاع":"warn","جاري الارجاع":"warn","العميل طلب الارجاع":"warn","في انتظار الدفع":"warn","بانتظار الشحن":"info","تم الغاء الطلب":"danger","فشل الدفع":"danger","تم الارجاع":"warn"
})[status]||"neutral";
const sheetUI={esc,btn,table,number,options,icon,money,shortDate,badge,statusTone,recordRoute,sheetBulk,bulkCheck,bulkPageCheck,bulkBar};
function sectionTop(section,title,sub,links="") {
  const profile=assistantProfiles[section];
  const aid=profile?btn(profile.name,"spark","assistant",section,"assistant-trigger"):"";
  return intro(title,sub,aid+links);
}
function selectedSheet(section) {
  const key=activeTabs[section];
  return key!=="working"?sheetGrid(key,sheetUI,can(section,"export"),layoutOf(key)):null;
}
function dataTable(key,rows,ids=[]) {
  const view=workViews[key];
  const layout=readLayout(layoutOf(key),view.columns);
  const indices=layout.columns.map(id=>view.columns.findIndex(([column])=>column===id));
  const selectable=ids.some(Boolean)&&can(view.section,"edit");
  const shownIds=ids;
  const picks=selectable?bulkPageCheck(key,shownIds):"";
  return `<div class="subtable" data-density-local="${layout.density}"><div class="table-toolbar subtable-tools">
    <span class="muted">${number(rows.length)} نتيجة</span>${btn("تخصيص العرض","tune","view-layout",key)}</div>
    ${selectable?bulkBar(key):""}
    ${table([...(picks?[picks]:[]),...indices.map(i=>view.columns[i][1])],rows.map((row,i)=>[
      ...(selectable?[bulkCheck(key,shownIds[i])]:[]),...indices.map(index=>row[index])
    ]))}
    </div>`;
}
function ensure(section,action="view") {
  if(!can(section,action)) throw Error("الدور الحالي معندوش الصلاحية دي.");
}
function noticeRows(list) {
  return list.length?list.map(n=>`<div class="row"><button class="notice-row" data-act="notice" data-value="${n.id}"><span class="notice-icon ${n.type==="late"?"warn":""}">${icon(n.type==="late"?"clock":"check")}</span><span><strong>${esc(n.title)}</strong><small><bdi>${n.order}</bdi> · ${esc(n.description)}</small></span>${data.read.includes(n.id)?"":'<span class="dot" aria-label="جديد"></span>'}</button></div>`).join(""):empty("المتابعات كلها خلصت.");
}
function orderTable(rows) {
  return table(["رقم الأوردر","المنتج","المورد","حالة الشيت","متابعة التنفيذ","الإجمالي","الموعد"],rows.map(o=>[
    btn(`<bdi>${esc(o.id)}</bdi>`,"","order",o.id,"link"),esc(o.product),esc(o.vendor||"—"),
    badge(sheetStatus(o.status),statusTone(sheetStatus(o.status))),isLate(o)?badge("متأخر","warn"):o.status==="vendor"?badge("بانتظار المورد","warn"):["inspection","resell","damaged"].includes(o.status)?badge(statuses[o.status][0]):"—",money(o.amount),shortDate(o.due)
  ]),rows.map(o=>`data-order-row="${esc(o.id)}" tabindex="0" aria-label="فتح أوردر ${esc(o.id)}"`));
}
function chart(from,to) {
  const days=[];
  if(from===to) {
    const labels=["١٢ ص","٣ ص","٦ ص","٩ ص","١٢ م","٣ م","٦ م","٩ م"];
    for(let i=0;i<labels.length;i++) {
      const orders=data.orders.filter(o=>o.status==="paid"&&(o.paidAt||o.delivered)===from&&Math.floor((o.deliveredHour??12)/3)===i);
      const sales=data.entries.filter(e=>e.kind==="sale"&&e.date===from&&Math.floor((e.hour??12)/3)===i);
      days.push({date:from,label:labels[i],orders:total(orders,"amount"),sales:total(sales)});
    }
  }
  for(let d=from;from!==to&&d<=to;d=offset(d,1)) {
    const orders=data.orders.filter(o=>o.status==="paid"&&(o.paidAt||o.delivered)===d);
    const sales=data.entries.filter(e=>e.kind==="sale"&&e.date===d);
    days.push({date:d,label:shortDate(d),orders:total(orders,"amount"),sales:total(sales)});
  }
  const peak=Math.max(...days.map(d=>d.orders+d.sales),100);
  const step=520/days.length, width=Math.min(37,step*.58);
  const bars=days.map((d,i)=>{
    const x=10+step*i+(step-width)/2, a=116*d.orders/peak, b=116*d.sales/peak;
    return `<rect x="${x}" y="${131-a}" width="${width}" height="${a}" rx="2" fill="var(--accent)"><title>${d.label}: ${money(d.orders)}</title></rect><rect x="${x}" y="${131-a-b}" width="${width}" height="${b}" rx="2" fill="var(--lavender)"><title>${d.label}: ${money(d.sales)}</title></rect>`;
  }).join("");
  const ticks=from===to?days:days.filter((_,i)=>i===0||i===days.length-1||i%Math.ceil(days.length/6)===0);
  return panel(head("المبيعات خلال الفترة","أوردرات تم تحصيلها ومدفوعات اللعبة",`<strong class="chart-total">${money(total(days,"orders")+total(days,"sales"))}</strong>`)+
    `<figure><svg class="chart" viewBox="0 0 540 136" preserveAspectRatio="none" role="img" aria-label="رسم بياني للمبيعات خلال الفترة"><path d="M10 15H530 M10 54H530 M10 93H530 M10 132H530" stroke="var(--line)" fill="none"/>${bars}</svg><div class="axis">${ticks.map(d=>`<span>${d.label}</span>`).join("")}</div></figure>`+
    '<div class="legend"><span>أوردرات المتجر</span><span>مدفوعات اللعبة</span></div>');
}
function home() {
  const [from,to]=bounds(data.prefs.period);
  const result=finance(data,from,to);
  const allAlerts=availableAlerts();
  const values={cash:money(result.cash),profit:money(result.contribution),late:number(data.orders.filter(o=>!o.archived&&!o.trashedAt&&isLate(o)).length),pending:money(result.pending)};
  const visible=data.prefs.cards.filter(k=>!data.prefs.hidden.includes(k)&&can(cards[k][3]));
  const topCards=`<div class="metrics">${visible.map(k=>{
    const [label,glyph,detail,target]=cards[k];
    return `<button class="metric" data-act="go" data-value="${k==="late"?"orders?late":target}"><span class="metric-title"><span class="metric-icon ${k==="late"?"warm":""}">${icon(glyph)}</span>${label}</span><strong>${values[k]}</strong><small>${detail}</small></button>`;
  }).join("")||empty("اختار البطاقات اللي عايز تشوفها من تخصيص اللوحة.")}</div>`;
  const control=`<div class="periods" aria-label="الفترة">${Object.entries(periods).map(([key,label])=>`<button data-act="period" data-value="${key}" aria-pressed="${key===data.prefs.period}">${label}</button>`).join("")}</div>`;
  const quick=data.prefs.quick.filter(key=>can(key==="new-order"?"orders":"finance","edit")).map(key=>btn(...actions[key],key,"",key==="expense"?"primary":"")).join("");
  const follow=panel(head("محتاج منك متابعة","آخر تحديثات التنفيذ عند الموردين",link("الإشعارات","notices"))+noticeRows(allAlerts.slice(0,3)));
  const activity=panel(head("ملخص إنجازات اليوم","فريق العرض · مساحة جواك")+
    [["أوردرات اتسلّمت",data.orders.filter(o=>o.delivered===today()).length],["عمليات مالية",data.entries.filter(e=>e.date===today()).length],["إشعارات جديدة",allAlerts.filter(n=>!data.read.includes(n.id)).length]].map(([label,count])=>`<div class="row"><span>${label}</span><b>${number(count)}</b></div>`).join(""));
  const content=`<div class="grid">${can("finance")?chart(from,to):""}${can("orders")?follow:""}</div>`;
  if(!viewer.owner) return intro("أهلاً "+esc(viewer.name),"اختار القسم اللي محتاجه من القائمة.")+topCards+`<div class="grid">${can("orders")?follow:""}${can("finance")?chart(from,to):""}</div>`;
  return `<div class="demo-line">${badge("نسخة تجريبية")}<span>مساحة خاصة للتجربة قبل توصيل بيانات جواك.</span></div>`+
    intro("أهلاً يا "+esc(viewer.name.split(" ")[0]),dateFormat.format(new Date(today()+"T12:00:00Z")),control+btn("تخصيص اللوحة","tune","custom")+quick)+
    (data.prefs.first==="activity"?`<div class="grid">${follow}${activity}</div>${topCards}<div class="grid">${chart(from,to)}${panel(head("طلبات الموردين","أحدث أوردرات التنفيذ",link("كل الأوردرات","orders"))+orderTable(data.orders.filter(o=>!o.trashedAt&&!o.archived).slice(0,3)))}</div>`:
    `${topCards}${content}<div class="grid">${panel(head("طلبات الموردين","أحدث أوردرات التنفيذ",link("كل الأوردرات","orders"))+orderTable(data.orders.filter(o=>!o.trashedAt&&!o.archived).slice(0,3)))}${activity}</div>`);
}
function roundOrders(){return data.orders.filter(o=>!o.trashedAt&&Boolean(o.archived)===(activeTabs.orders==="orders-history"));}
function filteredOrders() {
  const q=orderFilters.query.trim().toLowerCase();
  const found=roundOrders().filter(o=>
    (orderFilters.status==="all" || (orderFilters.status==="late"?isLate(o):sheetStatus(o.status)===orderFilters.status)) &&
    (!orderFilters.vendor||o.vendor===orderFilters.vendor) &&
    (!orderFilters.payment||(o.payment||"cod")===orderFilters.payment) && (!orderFilters.risk||(o.risk||"none")===orderFilters.risk) &&
    inside(o.created,orderFilters.from,orderFilters.to) &&
    ([o.id,easyOrderNumber(o),o.taager,o.product,o.sku,o.vendor,o.customer,o.city,o.phone,o.campaign].some(value=>String(value??"").toLowerCase().includes(q))||Boolean(easyOrderNumber(o)&&easyOrderNumber(o)===normalizeOrderNumber(q))));
  const sortValue=o=>{
    if(orderSort.key==="status") return sheetStatus(o.status);
    if(orderSort.key==="address") return o.city;
    if(orderSort.key==="follow") return isLate(o)?2:o.status==="vendor"?1:0;
    if(orderSort.key==="payment") return paymentLabels[o.payment]||paymentLabels.cod;
    return orderColumnValues(o,orderSort.key==="inventory-notification"?stockNotice(o):"")[orderSort.key];
  };
  const collator=new Intl.Collator("ar",{numeric:true,sensitivity:"base"});
  return found.sort((a,b)=>orderSort.direction*(collator.compare(String(sortValue(a)??""),String(sortValue(b)??""))||collator.compare(a.id,b.id)));
}
function orderViewRows() {
  const rows=filteredOrders(),layout=readLayout(layoutOf("orders"),orderColumns);
  const allChecked=rows.length>0&&rows.every(order=>orderSelection.has(order.id));
  const heads=layout.columns.map(key=>{
    const title=orderColumns.find(([id])=>key===id)[1];
    return btn(title,orderSort.key===key?(orderSort.direction===1?"up":"down"):"chevrons","order-sort",key,"column-sort");
  });
  function cells(o) {
    const status=sheetStatus(o.status);
    const follow=isLate(o)?badge("متأخر عند المورد","warn"):["vendor","inspection","resell","damaged"].includes(o.status)?badge(statuses[o.status][0],"info"):"—";
    const values=orderColumnValues(o,stockNotice(o));
    const optional=Object.fromEntries(layout.columns.map(key=>{
      const value=values[key];
      return [key,orderMoneyColumns.has(key)&&typeof value==="number"?money(value):esc(value===true?"نعم":value===false?"لا":value??"")||"—"];
    }));
    return {
      ...optional,
      id:`${o.round&&o.round!==data.round?badge("راوند "+esc(o.round),"info"):""}<a class="record-link" href="#orders?record=${encodeURIComponent(o.id)}"><strong><bdi>${esc(o.id)}</bdi></strong></a>`,
      customer:`<span class="entity-cell"><span class="person-avatar">${esc((o.customer||"ج").trim().slice(0,1))}</span><span><strong>${esc(o.customer||"—")}</strong><small><bdi>${esc(o.phone||"")}</bdi></small></span></span>`,
      address:`<span class="entity-cell textual"><span><strong>${esc(o.city||"—")}</strong>${o.address?`<small class="cell-address" title="${esc(o.address)}">${esc(o.address)}</small>`:""}</span></span>`,
      product:`<span class="entity-cell textual"><span><strong>${esc(o.product)}</strong><small><bdi>${esc(o.sku)}</bdi> · ${number(o.quantity)} قطعة</small>${stockFlag(o)}</span></span>`,
      amount:`<span class="entity-cell textual"><span><strong class="number-value">${money(o.amount)}</strong><small>${esc(paymentLabels[o.payment]||paymentLabels.cod)}</small></span></span>`,
      status:badge(status,statusTone(status))+(o.risk&&o.risk!=="none"?" "+badge(o.risk==="high"?"High Risk":"Moderate Risk",o.risk==="high"?"danger":"warn"):""),created:shortDate(o.created),vendor:esc(o.vendor||"—"),
      follow,due:shortDate(o.due),payment:esc(values.payment),campaign:esc(o.campaign||"—")
    };
  }
  const body=rows.map(o=>{
    const row=cells(o);
    const actions=can("orders","edit")?(o.archived?btn("استرجاع","box","restore-orders",o.id):
      btn("تعديل الأوردر","tune","edit-order",o.id)+btn("تغيير الحالة","tune","advance",o.id))+
      btn("نقل للمحذوفات","close","record-trash",o.id):"";
    const menu=`<details class="order-menu order-row-menu"><summary aria-label="إجراءات ${esc(o.id)}">⋯</summary><div class="order-menu-items">${actions}${btn("طباعة الطلب","order","record-print",o.id)}</div></details>`;
    return [`<input type="checkbox" data-select-order="${esc(o.id)}" aria-label="تحديد ${esc(o.id)}" ${orderSelection.has(o.id)?"checked":""}>`,
      ...layout.columns.map(key=>row[key]),menu];
  });
  return `<div class="worktable order-worktable" data-density-local="${layout.density}">
    ${body.length?table([`<input type="checkbox" data-select-page aria-label="تحديد كل الأوردرات المطابقة" ${allChecked?"checked":""}>`,...heads,""],body,rows.map(o=>`data-order-row="${esc(o.id)}" tabindex="0" aria-label="فتح أوردر ${esc(o.id)}"`)):`<div class="table-empty"><span class="item-icon">${icon("search")}</span><h2>مفيش أوردرات مطابقة</h2><p>جرّب كلمة بحث أو فلتر مختلف.</p>${btn("مسح الفلاتر","","clear-order-filters")}</div>`}
    </div>`;
}
function stockNotice(o){
  if(o.archived||["paid","returned","canceled"].includes(o.status))return "";
  const hits=orderLines(o).flatMap(line=>Object.entries(availableStock(data,line)).filter(([,q])=>q>0).map(([place,q])=>line.name+" · "+(line.variant||"ستاندرد")+" · "+place+" ("+Math.min(q,line.quantity)+")"));
  return hits.length?"متاح في المخزن · "+hits.join("، "):"";
}
function stockFlag(o){
  const notice=stockNotice(o);
  return notice?`<small class="badge good" title="${attr(notice)}">${esc(notice.split("، ")[0])}</small>`:"";
}
function selectionBar() {
  return orderSelection.size?`<div class="selection-bar"><strong>${number(orderSelection.size)} محدد</strong>
    ${can("orders","edit")?(activeTabs.orders==="orders-history"?btn("استرجاع للراوند الحالي","box","restore-orders"):btn("نقل للأرشيف","box","archive-orders")+btn("تحديث الحالة","tune","bulk-edit","orders")+btn("تصنيف المخاطر","shield","bulk-edit","order-risk")):""}
    ${btn("طباعة المحدد","order","print-selected")}
    ${can("orders","export")?btn("تصدير المحدد","download","orders-export","selected"):""}
    ${btn("إلغاء التحديد","","clear-selection","","quiet")}</div>`:"";
}
function updateOrderList(keepScroll=false) {
  const region=$("#order-results");
  if(region){const top=keepScroll?region.querySelector('.scroll')?.scrollTop||0:0;
    region.innerHTML=selectionBar()+orderViewRows();const scroll=region.querySelector('.scroll');if(scroll)scroll.scrollTop=top;}
}
function ordersPage() {
  const heading=sectionTop("orders",activeTabs.orders==="working"?"الأوردرات":"أرشيف الأوردرات",
    activeTabs.orders==="working"?"تابع الطلبات والتحصيل والتنفيذ عند المورد.":"",
    can("orders","edit")?btn("فتح راوند","calendar","new-round")+btn("إنشاء أوردر","add","new-order","","primary"):"");
  const statusesInView=activeTabs.orders==="orders-history"?[["all","كل المؤرشف"],...finalStates.map(k=>[sheetStatus(k),sheetStatus(k)])]:[["all","كل الأوردرات"],...orderStages.map(key=>[statuses[key][0],statuses[key][0]]),["تم التحصيل","تم التحصيل"],["late","متأخر عند المورد"]];
  const active=Object.entries(orderFilters).filter(([key,val])=>!["status","query"].includes(key)&&val).length;
  return heading+`<div class="filters"><strong>${activeTabs.orders==="working"?"الراوند الحالي · "+esc(data.round||today().slice(0,7)):"الأوردرات المؤرشفة"}</strong>${activeTabs.orders==="orders-history"?link("عرض أرشيف الشيت القديم","orders?legacy=1")+link("المحذوفات","orders?trash=1"):""}</div><section class="panel data-panel">
    <div class="status-strip" aria-label="حالات الأوردرات">${statusesInView.map(([key,label])=>{
      const count=roundOrders().filter(o=>key==="all"||(key==="late"?isLate(o):sheetStatus(o.status)===key)).length;
      return `<button class="status-tab" type="button" data-act="order-kpi" data-value="${key}" aria-pressed="${orderFilters.status===key}">${label}<span>${number(count)}</span></button>`;
    }).join("")}${(activeTabs.orders==="orders-history"?[]:risks.slice(0,2)).map(([risk,label])=>`<button class="status-tab" data-act="risk-tab" data-value="${risk}" aria-pressed="${orderFilters.risk===risk}">${label}<span>${number(roundOrders().filter(o=>o.risk===risk).length)}</span></button>`).join("")}</div>
    <div class="table-toolbar"><label class="table-search">${icon("search")}<input id="order-search" data-input="order-search" aria-label="بحث في الأوردرات" placeholder="رقم الأوردر، العميل أو SKU…" value="${attr(orderFilters.query)}"></label>
    <div class="actions toolbar-actions">
      ${btn("الفلاتر"+(active?" ("+number(active)+")":""),"filter","order-filters")}
      ${btn("تخصيص العرض","tune","view-layout","orders")}
      ${can("orders","export")?btn("تصدير","download","orders-export"):""}
    </div></div>
    ${active?`<div class="active-filters">${orderFilters.vendor?badge(orderFilters.vendor,"info"):""}${orderFilters.payment?badge(paymentLabels[orderFilters.payment]||orderFilters.payment,"info"):""}
    ${orderFilters.from?badge("من "+shortDate(orderFilters.from),"info"):""}${orderFilters.to?badge("إلى "+shortDate(orderFilters.to),"info"):""}${orderFilters.risk?badge(risks.find(([k])=>k===orderFilters.risk)[1],"info"):""}${btn("مسح الفلاتر","close","clear-order-filters","","link")}</div>`:""}
    <div id="order-results">${selectionBar()}${orderViewRows()}</div></section>`;
}
function inventory() {
  return sectionTop("inventory","المنتجات والمخزون","راجع الكتالوج والمتغيرات والأقسام والمخزون حسب المورد.")+
    (selectedSheet("inventory")||panel(dataTable("stock-view",data.products.map(p=>[
      btn(`<bdi>${esc(p.sku)}</bdi>`,"","product",p.sku,"link"),esc(p.name),esc(p.vendor),
      Object.entries(p.stock).map(([v,n])=>`${esc(v)}: ${number(n)}`).join(" · "),money(p.price),money(p.cost)
    ]),data.products.map(p=>p.sku))));
}
function vendors() {
  return sectionTop("vendors","الموردين","دليل الموردين والمنافسين والماركت بليس من الشيت.",can("vendors","edit")?btn("إضافة سجل","add","vendor","","primary"):"")+
    (selectedSheet("vendors")||panel(dataTable("vendor-view",data.suppliers.map(v=>[esc(v.name),badge(v.role),esc(v.note||"—")]),data.suppliers.map(v=>v.id))));
}
function financePage(){
  const view=activeTabs.finance,legacy=params().has("legacy");
  if(legacy&&["ledger","brand-month","game-month","funds"].includes(view))
    return intro(workbook[view]?.title||"أرشيف الشيت","",`<a class="fin-text-link" href="#finance?view=${view}">الرجوع للحسابات</a>`)+selectedSheet("finance");
  const titles=Object.fromEntries(viewTabs.finance),edit=can("finance","edit");
  const mainViews=["working","wallets","ledger","distribution"];
  const subpage=!mainViews.includes(view);
  const nav=`<nav class="fin-mobile-nav" aria-label="صفحات الحسابات">${mainViews.map(id=>`<a href="#${subRoute("finance",id)}" ${id===view?'aria-current="page"':""}>${titles[id]}</a>`).join("")}</nav>`;
  const mainAction=edit&&["working","ledger"].includes(view)?btn("سجّل حركة","add","wallet-move","","primary fin-primary"):"";
  const back=subpage?'<a class="fin-text-link" href="#finance">الرجوع للملخص</a>':"";
  const archive=`<a class="fin-text-link fin-archive" href="#finance?view=${encodeURIComponent(view)}&legacy=1">أرشيف الشيت القديم</a>`;
  let content;
  switch(view){
    case "wallets": content=walletScreens.accounts(walletSnapshot(data));break;
    case "ledger": content=walletScreens.ledger()+archive;break;
    case "distribution": content=profitScreens.rounds();break;
    case "funds": content=walletScreens.fundingHistory()+archive;break;
    case "brand-month": case "game-month": content=walletScreens.monthly(view==="brand-month"?"brand":"game")+archive;break;
    default: content=walletScreens.home(walletSnapshot(data),profitScreens.highlight());
  }
  const hasExamples=view==="working"&&data.orders.some(o=>o.customer==="عميل تجريبي");
  const context=hasExamples?"الملخص بيشمل أوردرات تجريبية موجودة في اللوحة.":"";
  return `<div class="fin fin-page">${intro(titles[view]||titles.working,context,mainAction||back)}${view==="working"?"":nav}${content}</div>`;
}
function reportRows() {
  return report.kind==="orders"?data.orders.filter(o=>inside(o[report.basis],report.from,report.to)):data.entries.filter(e=>inside(e.date,report.from,report.to));
}
function marketingPage() {
  const campaigns={};
  for(const row of workbook["orders-history"].rows) {
    const source=row[16]||"مباشر";
    const campaign=row[17]||"بدون حملة";
    const key=source+" / "+campaign;
    const totals=campaigns[key]??={all:0,paid:0,value:0};
    totals.all++;
    if(row[23]==="تم التحصيل") {totals.paid++;totals.value+=row[6];}
  }
  const rows=Object.entries(campaigns).map(([key,totals])=>[esc(key),number(totals.all),number(totals.paid),money(totals.value*100)]);
  return sectionTop("marketing","الإعلانات","متابعة مصدر وحملة UTM حسب السجلات التجريبية في الأرشيف.")+
    panel(head("أداء الحملات","الإنفاق وROAS هيتحسبوا بعد استيراد بيانات Meta لنفس الفترة.")+dataTable("marketing-view",rows));
}
function piecesReport(){
  const rows=new Map();
  for(const o of data.orders){
    if(!["paid","returned"].includes(o.status)||!inside(o.paidAt||o.returnedAt||o.delivered||o.created,report.from,report.to))continue;
    for(const l of orderLines(o)){
      const key=JSON.stringify([l.sku,l.variant||""]);const r=rows.get(key)||[l.name,l.variant||"ستاندرد",0,0];r[o.status==="paid"?2:3]+=l.quantity;rows.set(key,r);
    }
  }
  return panel(head("القطع المباعة والمرتجعة","حسب تاريخ التحصيل أو المرتجع خلال الفترة المختارة.")+table(["المنتج","المتغير","قطع ناجحة","قطع مرتجعة"],[...rows.values()].map(([n,v,p,r])=>[esc(n),esc(v),number(p),number(r)])));
}
function reports() {
  const rows=can(report.kind==="orders"?"orders":"finance")?reportRows():[];
  const heading=sectionTop("reports","التقارير","المبيعات العامة، تكلفة الأقسام وتصدير الفترة المختارة.",can("reports","export")?btn("حفظ الفلتر كقالب","tune","template-save")+btn("تصدير CSV","download","export","","primary"):"");
  const reportSheet=selectedSheet("reports");
  const pieces=can("orders")?piecesReport():"";
  if(reportSheet) return heading+(activeTabs.reports==="sales"?pieces:"")+reportSheet;
  return heading+pieces+
    panel(`<div class="filters"><label>التقرير <select data-report="kind">${options([["orders","الأوردرات"],["entries","المعاملات"]],report.kind)}</select></label>
      <label>من <input type="date" data-report="from" value="${report.from}"></label><label>إلى <input type="date" data-report="to" value="${report.to}"></label>
      ${report.kind==="orders"?`<label>حسب <select data-report="basis">${options([["created","الإنشاء"],["delivered","التسليم"]],report.basis)}</select></label>`:""}</div>
      ${data.templates.length?`<div class="filters"><span class="hint">قوالبك</span>${data.templates.map((item,i)=>btn(esc(item.name),"","template-load",String(i),"quiet")).join("")}</div>`:""}
      <p class="meta">${number(rows.length)} نتيجة</p>`+(report.kind==="orders"?dataTable("report-orders",rows.map(o=>[btn(`<bdi>${esc(o.id)}</bdi>`,"","order",o.id,"link"),esc(o.product),esc(o.vendor||"—"),badge(sheetStatus(o.status),statusTone(sheetStatus(o.status))),money(o.amount),shortDate(o.due)])):dataTable("report-finance",rows.map(e=>[shortDate(e.date),esc(e.label),esc(e.account),money(e.delta??(["expense","return-cost"].includes(e.kind)?-e.amount:e.amount))]))));
}
const settingsTabs=[["appearance","الواجهة والهوية"],["dashboard","الرئيسية"],["table-rules","العروض والجداول"],["notifications","الإشعارات"],["order-rules","إعدادات الأوردرات"],["wallet-rules","الحسابات والرسوم"],["agreements","الشركاء والمموّلون"],["account","الحساب"],["integrations","التكاملات"]];
function settings() {
  const tabs=(viewer.owner?[...settingsTabs,["roles","الأعضاء والأدوار"]]:settingsTabs).filter(([key])=>!["agreements","wallet-rules"].includes(key)||can("finance"));
  const tab=tabs.some(([id])=>id===settingsTab)?settingsTab:"account";

  const choice=(name,key,list,description)=>field(name,`<select data-pref="${key}">${options(list,data.prefs[key]??list[0][0])}</select>`,description);
  const pages={
    appearance:()=>`<div class="settings-layout">${panel(head("الواجهة والهوية","اختيارات الشكل مرتبطة بحسابك.")+
      `<div class="controls">
      <div class="theme-selector" aria-label="ستايل اللوحة">
      ${[["soft","Neumorphism","أسطح مطفية وظلال ناعمة"],["glass","Glassmorphism","زجاج ملوّن وطبقات شفافة"]].map(([key,label,description])=>`<button type="button" class="theme-option" data-theme-preview="${key}" data-act="theme" data-value="${key}" aria-pressed="${data.prefs.style===key}">
        <span class="theme-mini" aria-hidden="true"><i></i><i></i><i></i></span><span><strong>${label}</strong><small>${description}</small></span>
        <span class="theme-check">${data.prefs.style===key?icon("check"):""}</span></button>`).join("")}</div>
      ${choice("وضع الألوان","mode",[["dark","Dark"],["light","Light"]],"مستقل عن الستايل. تقدر تبدّله من الهيدر أو قائمة الموبايل.")}
      <label>اللون الأساسي <span class="hint">يظهر في الإجراءات والمؤشرات والروابط.</span><input type="color" data-pref="accent" value="${data.prefs.accent||"#f9ed37"}"></label>
      ${choice("كثافة العرض","density",[["comfortable","مريحة"],["compact","مضغوطة"]],"يحدد ارتفاع صفوف الجداول والمسافة بين العناصر.")}
      ${choice("حجم الخط","size",[["normal","عادي"],["large","كبير"]],"يغيّر حجم النص الأساسي بخط Rubik.")}
      <div class="actions">${btn("استعادة هوية جواك","","reset-theme")}</div></div>`)}
      ${panel(head("معاينة التغييرات","الشكل الحالي بيظهر فورًا.")+
        `<div class="theme-preview"><img src="/brand-mark.png" alt="" width="64" height="64"><div><strong>جواك</strong><small>خط Rubik · هوية جواك</small></div></div><div class="preview-metric"><span class="metric-title">ملخص اليوم</span><strong>٢٤</strong><span class="badge good">تم التأكيد</span></div>`)}
      </div>`,
    dashboard:()=>panel(head("تخصيص الرئيسية","اختار البطاقات وترتيبها والفترة الافتراضية والإجراءات السريعة.")+
      btn("تخصيص اللوحة","tune","custom","","primary")),
    notifications:()=>panel(head("أنواع الإشعارات","الاختيارات دي بتتحكم في الجرس ومتابعات الرئيسية.")+
      ["late","order"].map(key=>`<label class="row"><span><strong>${key==="late"?"تأخير المورد":"تأكيدات التنفيذ والمرتجعات"}</strong><small>${key==="late"?"أوردر عدى موعد تأكيده أو تنفيذه.":"تأكيدات الأوردر وتحديثات الفحص."}</small></span><input type="checkbox" data-notice-pref="${key}" ${(data.prefs.noticeTypes??["late","order"]).includes(key)?"checked":""}></label>`).join("")),
    "order-rules":orderRulesSettings,
    agreements:profitScreens.settings,
    "wallet-rules":walletScreens.settings,
    "table-rules":()=>panel(head("العروض والجداول","الأعمدة وكثافة العرض وعدد الصفوف بيتحفظوا لكل جدول على حسابك.")+
      [["orders","الأوردرات"],...Object.keys(workViews).map(key=>[key,({ "stock-view":"المخزون عند المورد", "vendor-view":"دليل الموردين", "ledger-view":"حركات الحسابات", "report-orders":"تقارير الأوردرات", "report-finance":"تقارير المعاملات", "marketing-view":"الإعلانات" })[key]]),
        ...Object.entries(workbook).map(([key,value])=>[key,value.title])].filter(([key])=>can(viewSpec(key)?.section)).map(([key,label])=>
        `<div class="row"><strong>${esc(label)}</strong>${btn("تخصيص العرض","tune","view-layout",key)}</div>`).join("")),
    account:()=>panel(head("حسابك","الدخول للموقع عن طريق حساب ChatGPT اللي عنده وصول.")+
      detail([["الاسم",esc(viewer.name)],["البريد",esc(viewer.email)],["الدور",badge(viewer.role)]])+
      '<div class="actions section-actions"><a class="join-button" href="/signout-with-chatgpt?return_to=%2F" target="_top">تسجيل الخروج</a></div>'),
    integrations:()=>integrationPanel()+panel(head("خدمات الربط","ضبط كل خدمة بيتعمل وقت الـSetup.")+
      ["ZinkPrint والموردين","Google Sheets","Paymob","Meta وواتساب"].map(label=>`<div class="row"><span>${label}</span>${badge("بانتظار الإعداد")}</div>`).join("")),
    roles:adminPage
  };
  const links=tabs.map(([key,label])=>{
    const glyph={"wallet-rules":"wallet",agreements:"wallet",appearance:"tune",dashboard:"home","table-rules":"tune",notifications:"bell","order-rules":"order",account:"users",integrations:"connect",roles:"shield"}[key];
    return `<a href="#settings?area=${key}" class="settings-link" ${key===tab?'aria-current="page"':""}>${icon(glyph)}<span>${label}</span></a>`;
  }).join("");
  return intro("الإعدادات","إدارة الحساب وتخصيص مساحة جواك.")+
    `<div class="settings-shell"><nav class="settings-menu panel" aria-label="أقسام الإعدادات">${links}</nav><section class="settings-content">${pages[tab]()}</section></div>`;
}
function adminPage() {
  if(!adminData) return panel(empty("تحميل الأعضاء والأدوار..."));
  const roles=adminData.roles;
  const memberRows=adminData.members.map(m=>[
    bulkCheck("members",m.email),esc(m.name),`<bdi>${esc(m.email)}</bdi>`,esc(roles.find(r=>r.id===m.role_id)?.name||"—"),
    badge(m.active?"مفعّل":"موقوف",m.active?"good":"warn"),btn("تعديل","","edit-member",m.email,"link")
  ]);
  return `<div class="stack">${panel(head("الأعضاء","ربط بريد العضو بدور داخل اللوحة. لازم كمان يكون له وصول للموقع من إعدادات المشاركة في Sites.",btn("إضافة عضو","users","new-member","","primary"))+
    bulkBar("members")+table([bulkPageCheck("members",adminData.members.map(m=>m.email)),"الاسم","البريد","الدور","الحالة",""],[["",esc(viewer.name),`<bdi>${esc(viewer.email)}</bdi>`,"الأدمن",badge("مالك","good"),"—"],...memberRows]))}
    ${panel(head("الأدوار المخصصة","اختر لكل دور الأقسام اللي يقدر يعرضها أو يعدّلها أو يصدّرها.",btn("إضافة دور","shield","new-role","","primary"))+
    table(["الدور","الصلاحيات",""],roles.map(r=>[esc(r.name),number(r.permissions.length),btn("تعديل الصلاحيات","","edit-role",r.id,"link")])))} 
  </div>`;
}
function teamPage() {
  return intro("محادثات الفريق","محادثات فردية وجروبات داخل مساحة جواك.")+
    (teamError?panel(empty(esc(teamError))):teamData?teamView(teamData,viewer,{esc,icon,btn,can}):panel(empty("بنحمّل المحادثات...")));
}
function meetingsPage() {
  return intro("الاجتماعات","جدول اجتماع، اختار فريقك، واحفظ رابط الانضمام.")+
    (teamError?panel(empty(esc(teamError))):teamData?meetingView(teamData,{esc,icon,btn,can}):panel(empty("بنحمّل الاجتماعات...")));
}
function render() {
  applyTheme();
  document.documentElement.dataset.studioOpen=current()==="studio"&&Boolean(viewer)?"true":"false";
  const page=current(), [label]=pages[page], unseen=availableAlerts().filter(n=>!data.read.includes(n.id)).length;
  const navItem=key=>{
    const children=viewTabs[key]?.filter(([id])=>(key!=="finance"||!["brand-month","game-month","funds"].includes(id))&&(id==="studio"?can("studio"):can(key))),active=key===page||key==="inventory"&&page==="studio",open=groupOpen[key]??active;
    const content=icon(pages[key][1])+"<span>"+pages[key][0]+"</span>";
    if(!children) return `<a class="nav-item" title="${esc(pages[key][0])}" href="#${key}" ${active?'aria-current="page"':""}>${content}</a>`;
    return `<div class="nav-section ${active?"active":""}"><button class="nav-item nav-section-toggle" title="${esc(pages[key][0])}" type="button" data-act="nav-expand" data-value="${key}" aria-expanded="${open}" aria-controls="submenu-${key}" ${active?'data-active="true"':""}>${content}${icon("down")}</button>
      <div class="nav-children" id="submenu-${key}" ${open?"":"hidden"}>${children.map(([id,title])=>`<a class="nav-child" href="#${subRoute(key,id)}" ${(id==="studio"?page==="studio":page===key&&activeTabs[key]===id)?'aria-current="page"':""}>${title}</a>`).join("")}</div></div>`;
  };
  const leaf=viewTabs[page]?.find(([key])=>activeTabs[page]===key)?.[1];
  $("#location").innerHTML=`<span class="crumb-base">مساحة جواك</span>${icon("arrow")}<strong>${label}</strong>${leaf&&activeTabs[page]!=="working"?icon("arrow")+"<span>"+esc(leaf)+"</span>":""}`;
  document.title=label+" | لوحة جواك";
  $("#nav").innerHTML=(can("home")?navItem("home"):"")+groups.map(([name,keys])=>{const available=keys.filter(key=>can(key)||key==="inventory"&&can("studio"));return available.length?`<div class="nav-label">${name}</div>${available.map(navItem).join("")}`:"";}).join("")+
    `<div class="nav-mobile-tools">${btn(data.prefs.mode==="dark"?"الوضع الفاتح":"الوضع الداكن",data.prefs.mode==="dark"?"sun":"moon","mode")}${btn("إغلاق القائمة","close","menu")}</div>`;
  $(".mobile-menu").innerHTML=icon("menu");
  searchInput.disabled=!viewer;
  $(".top [data-act=mode]").innerHTML=icon(data.prefs.mode==="dark"?"sun":"moon");
  $(".notification").innerHTML=icon("bell")+(unseen?`<span class="count" aria-hidden="true">${number(unseen)}</span>`:"");
  $(".notification").setAttribute("aria-label",unseen?"الإشعارات، "+number(unseen)+" جديدة":"الإشعارات");
  $(".header-profile").hidden=!viewer;
  if(viewer) {
    const avatar=avatarContent(viewer.name,personalProfile.avatar,esc);
    $(".header-profile").innerHTML=avatar;
    $(".workspace-icon").innerHTML=avatar;
    $("#profile-name").textContent=viewer.name;
    $("#profile-role").textContent=viewer.role;
  }
  $(".notification").hidden=!can("notices");
  if(!viewer) {
    main.innerHTML=panel(intro(authError?"مساحة جواك الخاصة":"بنحمّل مساحة جواك",esc(authError||"لحظة وهنجهّز حسابك."),authError?'<a class="join-button" href="/signin-with-chatgpt?return_to=%2F" target="_top">الدخول بحساب ChatGPT</a>':""));
    return;
  }
  if(page==="profile"){
    main.dataset.page=page;
    profileDraft??={birthday:"",gender:"",job:"",phone:"",bio:"",avatar:"",...personalProfile,name:viewer.name};
    mountProfile(main,viewer,profileDraft,{esc,today,api,toast,saved(result){
      personalProfile=result.profile;viewer.name=result.name;profileDraft=null;render();
    }});
    return;
  }
  profileDraft=null;
  if(!can(page)) {
    main.innerHTML=panel(intro("القسم مش متاح لدورك","اطلب من الأدمن تعديل صلاحيات الحساب لو القسم ده ضمن مسؤولياتك."));
    return;
  }
  main.dataset.page=page;
  if(page==="studio") {mountStudio(main,{owner:viewer.email,can,icon,toast});return;}
  const query=params();
  if(page==="orders"&&query.has("legacy")){main.innerHTML=sheetGrid("orders-history",sheetUI,can("orders","export"),layoutOf("orders-history"));return;}
  if(page==="orders"&&query.has("trash")){
    const deleted=data.orders.filter(o=>o.trashedAt);
    main.innerHTML=link("الرجوع للأرشيف","orders?view=orders-history")+intro("محذوفات الأوردرات","")+
      panel(deleted.length?table(["الأوردر","العميل","الحالة","تاريخ الحذف",""],deleted.map(o=>[esc(o.id),esc(o.customer),badge(sheetStatus(o.status)),shortDate(o.trashedAt),can("orders","edit")?btn("استرجاع","","record-untrash",o.id):""])):"<p>مفيش أوردرات في المحذوفات.</p>");return;
  }
  if(page==="orders"&&query.has("edit")){
    const o=data.orders.find(row=>row.id===query.get("edit"));
    if(!can("orders","edit")||!o||o.archived||o.trashedAt){main.innerHTML=panel(intro("الأوردر غير متاح للتعديل","",link("رجوع","orders")));return;}
    if(orderDraft?.id!==o.id)orderDraft=editDraft(o,operationsRevision);
    main.innerHTML=editView(orderDraft,createUI());updateDraftTotals();return;
  }
  if(page==="orders"&&query.has("new")) {
    if(!can("orders","edit")) {main.innerHTML=panel(intro("إنشاء الأوردر مش متاح للدور ده",""));return;}
    orderDraft??=draftOrder(orderSettings(data.prefs.orders));
    main.innerHTML=createOrderView(orderDraft,orderSettings(data.prefs.orders),createUI());
    updateDraftTotals();
    return;
  }
  if(page==="orders"&&query.has("record")) {
    const id=query.get("record"),index=data.orders.findIndex(o=>o.id===id),order=data.orders[index];
    if(order?.trashedAt){main.innerHTML=panel(intro("الأوردر في المحذوفات","",link("فتح المحذوفات","orders?trash=1")));return;}
    if(!order) {main.innerHTML=panel(intro("الأوردر غير موجود","",link("الأوردرات","orders")));return;}
    const rows=filteredOrders();
    const position=rows.findIndex(o=>o.id===id);
    const neighbors=position<0?data.orders.filter(o=>!o.trashedAt&&!!o.archived===!!order.archived):rows,at=neighbors.findIndex(o=>o.id===id);
    const records=sheetRecords("ar-products"),products=catalog(data.products,records),sheetImages=new Map(records.map(row=>[row[3],photoUrl(row[13],row[14])]));
    main.innerHTML=orderRecord(order,data.products.find(p=>p.sku===order.sku),{
      esc,money,number,shortDate,btn,badge,icon,panel,head,detail,statuses,sheetStatus,isLate,can,statusTone,
      previous:neighbors[at-1]?.id,next:neighbors[at+1]?.id,orderBack:order.archived?"orders?view=orders-history":"orders",
      productFor(sku){const p=products.find(p=>p.sku===sku);return {...p,image:photoUrl(p?.image,sheetImages.get(sku))};},
      samplePhoto(sku){return order.customer==="عميل تجريبي"&&["MP-175-01","LS-156-02","ST-07-03","TB-40-04"].includes(sku)?"/order-samples/"+sku+".png":"";},
      stockNotice:stockNotice(order)
    });
    return;
  }
  if(page==="inventory"&&query.has("product")) {
    const product=data.products.find(p=>p.sku===query.get("product"));
    if(!product) {main.innerHTML=panel(intro("المنتج غير موجود","",link("المخزون","inventory")));return;}
    main.innerHTML=productPage(product);
    return;
  }
  if(query.has("row")) {
    const key=query.get("view"),index=query.get("row");
    if(sheetPermission[key]===page&&/^\d+$/.test(index)) {
      const record=sheetDetail(key,Number(index));
      if(record) {
        main.innerHTML=sheetRecord(key,record,subRoute(page,key),{esc,icon,panel,head,detail,badge,statusTone,shortDate,title:workbook[key].title})+(key==="orders-history"&&can("orders","edit")?btn("استرجاع للراوند الحالي","box","restore-legacy",index):"");
        return;
      }
    }
  }
  main.innerHTML=({home,orders:ordersPage,inventory,vendors,finance:financePage,reports,marketing:marketingPage,team:teamPage,meetings:meetingsPage,settings,notices:()=>intro("الإشعارات","تنبيهات التأكيد والتنفيذ والفحص.",can("notices","edit")?btn("علّم الكل كمقروء","check","mark-read"):"")+panel(noticeRows(availableAlerts()))})[page]();
}

let previousFocus;
function show(title,html) {
  if(!dialog.open) previousFocus=document.activeElement;
  $("#dialog-title").textContent=title;
  body.innerHTML=html;
  if(!dialog.open) dialog.showModal();
}
dialog.addEventListener("close",()=>{
  if(!$("#toast").showPopover)document.body.append($("#toast"));
  if(previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
  else main.focus({preventScroll:true});
});
function controls(form,fields,caption="حفظ") {
  return `<form class="controls" data-form="${form}">${fields}<p class="error" role="alert" hidden></p><div class="actions"><button class="primary" type="submit">${caption}</button>${btn("رجوع","","close")}</div></form>`;
}
function field(label,element,hint="") {
  return `<label>${label}${hint?`<span class="hint">${hint}</span>`:""}${element}</label>`;
}
const input=(name,props="")=>`<input name="${name}" ${props}>`;
const select=(name,items,value="",props="")=>`<select name="${name}" ${props}>${options(items,value)}</select>`;
const hidden=(name,value)=>input(name,`type="hidden" value="${attr(value)}"`);
const amountField=(name,amount,required=true)=>input(name,`type="number" inputmode="decimal" min="${required?".01":"0"}" max="9999999.99" step=".01" value="${attr(amount??"")}" required`);
function detail(rows) {
  return `<dl>${rows.map(([label,value])=>`<dt>${label}</dt><dd>${value}</dd>`).join("")}</dl>`;
}
function productPage(p) {
  const stock=Object.entries(p.stock);
  const available=stock.reduce((n,[,quantity])=>n+quantity,0);
  const action=can("inventory","edit")?btn("تعديل رصيد المخزون","box","stock-adjust",p.sku,"primary"):"";
  return `<a class="record-back" href="#inventory">${icon("right")} الرجوع إلى المنتجات والمخزون</a>
    <div class="record-heading"><div><div class="record-title"><h1>${esc(p.name)}</h1>${badge(available?"متاح في المخزون":"بدون رصيد",available?"good":"neutral")}</div><p class="muted"><bdi>${esc(p.sku)}</bdi></p></div><div class="actions">${action}</div></div>
    <div class="record-grid"><div class="record-stack">
    ${panel(head("بيانات المنتج","")+detail([["SKU",`<bdi>${esc(p.sku)}</bdi>`],["المنتج",esc(p.name)],["المورد الأساسي",esc(p.vendor||"—")]]))}
    ${panel(head("التسعير","")+detail([["سعر البيع",money(p.price)],["تكلفة الوحدة",money(p.cost)],["الفرق قبل المصاريف",money(p.price-p.cost)]]))}
    ${panel(head("حركة المخزون","")+table(["التاريخ","المورد","قبل","بعد","السبب"],(p.stockHistory||[]).map(m=>[shortDate(m.date),esc(m.vendor),number(m.before),number(m.quantity),esc(m.note)])))}
    </div><div class="record-stack">${panel(head("المخزون عند المورد","")+detail(stock.map(([vendor,n])=>[esc(vendor),number(n)+" قطعة"]))+`<div class="record-total"><span>إجمالي المتاح</span><strong>${number(available)}</strong></div>`)}</div></div>`;
}
function showOrder(id) {
  ensure("orders");
  if(!data.orders.some(order=>order.id===id)) return;
  if(dialog.open) dialog.close();
  go("orders?record="+encodeURIComponent(id));
}
function orderForm() {
  ensure("orders","edit");
  go("orders?new=1");
}
function entryForm(kind) {
  ensure("finance","edit");
  const sale=kind==="sale",accounts=walletList(data).map(w=>w.name);
  show(sale?"تسجيل بيع من اللعبة":"تسجيل مصروف",controls("entry",
    hidden("kind",kind)+
    (sale?field("نوع البيع",select("label",Object.keys(offers),"حزمة",'data-field="offer"')):field("بند المصروف",input("label",'required maxlength="80" placeholder="مثلاً طباعة عيّنة"')))+
    `<div class="two">${field("المبلغ بالجنيه",amountField("amount",sale?offers["حزمة"]/100:null))}${field("التاريخ",input("date",`type="date" max="${today()}" value="${today()}" required`))}</div>`+
    field(sale?"طريقة التحصيل":"اتدفع منين؟",select("account",sale?["Paymob",...accounts.filter(n=>n!=="Paymob")]:accounts),sale?"المبلغ هيتسجّل كإيراد للعبة في الحساب اللي اختارته.":"")+
    (sale?"":field("النشاط",select("activity",[["brand","البراند"],["game","اللعبة"]],"brand"))+field("التصنيف",select("category",[...categories.filter(k=>k!=="اللعبة"),"عمولة منصة"],"تشغيل عام"))),"حفظ المعاملة"));
}
function updateWithdrawalQuote(form){
  const box=form.querySelector("[data-withdraw-quote]"),source=form.elements.source.value;
  const wallet=walletList(data).find(w=>w.name===source),balance=finance(data).accounts[source]||0;
  const arrived=form.elements.arrival.value==="received";
  form.querySelector('[type="submit"]').textContent=arrived?"تسجيل وصول الفلوس":form.elements.arrival.value==="pending"?"حفظ السحب المعلّق":"حفظ السحب";
  if(!form.elements.amount.value){box.textContent="رصيد "+source+" المتاح "+money(balance);return;}
  try{
    const quote=feeQuote(wallet,"withdraw",parseAmount(form.elements.amount.value),form.elements.fee.value===""?null:parseAmount(form.elements.fee.value));
    const amounts=`من ${source} ${money(quote.gross)} · صافي ${form.elements.account.value} ${money(quote.net)} · الرسوم ${money(quote.fee)}`;
    box.textContent=quote.gross>balance?"المبلغ والرسوم أكبر من الرصيد المتاح ("+money(balance)+").":amounts+(form.elements.arrival.value==="pending"?" · الحركة هتتسجّل في الأرصدة يوم ما تأكّد الوصول.":"");
  }catch{box.textContent="راجع قيمة السحب والرسوم.";}
}
function settlementForm(picked) {
  ensure("finance","edit");
  const sources=settlementSources(data).filter(([source])=>!data.withdrawals?.some(r=>r.source===source&&r.state==="pending"));
  if(!sources.length)return show("طلب سحب",'<div class="controls"><p>طلب السحب محتاج رصيد موجب عند مورد أو منصة، وكل حساب يقدر يبقى عليه طلب واحد معلّق.</p><a class="fin-text-link" data-fin-nav href="#finance?view=wallets&section=external">راجع أرصدة الموردين والمنصات</a><a class="fin-text-link" data-fin-nav href="#finance?view=wallets&section=pending">تابع طلبات السحب</a></div>');
  const source=sources.some(([name])=>name===picked)?picked:sources[0][0];
  show("سحب من مورد أو منصة",controls("flow-request",
    field("سحبت منين؟",select("source",sources.map(([name,n])=>[name,name+" · "+money(n)]),source))+
    '<div class="two">'+field("مبلغ السحب بالجنيه",amountField("amount",null))+field("حساب الاستلام",select("account",liquidNames(data),"البنك"))+'</div>'+
    '<fieldset class="fin-arrival"><legend>الفلوس وصلت؟</legend><div><label><input type="radio" name="arrival" value="pending" required> لسه مستني</label><label><input type="radio" name="arrival" value="received" required> وصلت</label></div></fieldset>'+
    '<details class="fin-fold"><summary>تعديل رسوم السحب</summary>'+field("الرسوم الفعلية بالجنيه",input("fee",'type="number" min="0" step=".01" placeholder="حسب إعدادات الحساب"'))+'</details>'+
    '<p class="wallet-quote" data-withdraw-quote aria-live="polite"></p>',"حفظ السحب"));
  const form=body.querySelector("form");
  form.dataset.revision=operationsRevision;
  updateWithdrawalQuote(form);
}
function integrationPanel(){
  if(!viewer.owner)return "";
  return panel(head("EasyOrders",eoConfig.configured?"المفتاح محفوظ":"جاهز للربط")+controls("flow-config",
    field("مفتاح API",input("key",'type="password" autocomplete="new-password" placeholder="مفتاح بصلاحيات قراءة وتعديل الأوردرات"'))+
    field("رابط Webhook للأوردر الجديد",input("url",'readonly dir="ltr" value="'+attr(location.origin+'/api/eo-incoming')+'"'))+
    field("سرّ الـWebhook من EasyOrders",input("secret",'type="password" autocomplete="new-password"')),"حفظ الربط")+
    (eoConfig.configured?btn("إعادة محاولة مزامنة الحالات","refresh","retry-sync"):""));
}
let statusIds=[];
function flowStatus(ids,preferred) {
  ensure("orders","edit");
  const list=ids.map(id=>data.orders.find(o=>o.id===id));
  if(!list.length||list.some(o=>!o||o.archived))return toast("استرجع الأوردر من الأرشيف الأول.","error");
  statusIds=ids;
  const stages=Object.keys(easyStatus).filter(k=>k!=="vendor"&&(list.length>1||k!==list[0].status));
  const current=preferred||(list[0].status==="delivered"?"paid":nextStatus[list[0].status]?.find(k=>stages.includes(k)))||stages[0];
  show("تحديث حالة الأوردر",controls("flow-status",field("الحالة الجديدة",select("status",stages.map(k=>[k,statuses[k][0]]),current,'data-flow-status'))+'<div class="controls" id="flow-fields"></div>',"حفظ الحالة"));
  statusFields(current);
}
function statusFields(target){
  const o=data.orders.find(row=>row.id===statusIds[0]),lines=orderLines(o);
  let fields="";
  if(statusIds.length===1&&["delivered","paid"].includes(target)){
    const amount=pendingOrderAmount(o),collector=sourceOf(o);
    if(target==="delivered"){
      fields='<p class="hint">'+(amount?"بعد التوصيل، "+money(amount)+" هيظهروا في «مستني التحصيل».":"الدفع متغطّي بالكامل، والمتبقي على العميل صفر.")+'</p>';
    }else{
      fields='<p class="hint">'+(amount?"أكّد لما تحصيل "+money(amount)+(collector?" يكون ظهر في "+esc(collector):" يكون ظهر في حساب التحصيل")+".":"الدفع مسجّل بالكامل. تأكيد التحصيل هيحسب بيع الأوردر مرة واحدة.")+'</p>';
      if(!collector)fields+=field("حساب التحصيل",select("collector",[["","اختار الحساب"],...walletList(data).map(w=>[w.name,w.name])],"","required"));
    }
  }
  if(target==="production"){
    fields=field("المورد",input("vendor",'list="flow-vendors" required value="'+attr(o.vendor||"")+'"')+'<datalist id="flow-vendors">'+walletList(data).filter(w=>w.type==="supplier").map(w=>'<option value="'+attr(w.name)+'"></option>').join("")+'</datalist>')+
      (!o.uuid?field("رقم الأوردر",input("shortId",'inputmode="numeric" dir="ltr" placeholder="مثال: 554" value="'+attr(easyOrderNumber(o))+'"'),
        "رقم الأوردر الظاهر في EasyOrders.")+btn("جلب بيانات الربط","","lookup-uuid")+'<p class="hint" data-order-link-message role="status"></p>'+
        field("UUID من EasyOrders",input("uuid",'dir="ltr" placeholder="لو الجلب فشل، تقدر تكتبه يدويًا"')):'<p class="hint">الأوردر مربوط بـ EasyOrders.</p>')+
      (!o.uuid&&o.source!=="EasyOrders"?'<label><input type="checkbox" name="manual" value="yes"> أوردر يدوي غير مرتبط بـ EasyOrders</label>':"")+
      field("حساب تحصيل العميل",select("collector",[["","تلقائي حسب المورد وطريقة الدفع"],...walletList(data).map(w=>[w.name,w.name])],o.collector||""))+
      field("الشحن الفعلي للمورد بالجنيه",amountField("supplierShipping",(o.supplierShipping??o.shipping??0)/100,false))+
      field("الهامش بالجنيه",amountField("margin",o.margin===undefined?"":o.margin/100,false));
    lines.forEach((line,i)=>{
      const stock=Object.entries(availableStock(data,line)).filter(([,n])=>n>0);
      const suggested=stock.find(([where])=>where===o.vendor);

      if(stock.length)fields+=field(esc(line.name)+" · "+esc(line.variant||"ستاندرد"),select("location"+i,[["","تصنيع جديد"],...stock.map(([k,n])=>[k,k+" · "+number(n)+" متاح"])],suggested?.[0]||""))+
        field("الكمية من المخزون",input("qty"+i,'type="number" min="0" max="'+line.quantity+'" value="'+Math.min(line.quantity,suggested?.[1]??stock[0][1])+'"'));
    });
  }
  if(target==="returned"){
    fields+=field("تكلفة تصنيع هذه الشحنة بالجنيه",amountField("manufacturing",(o.cost||0)/100,false));
    fields+=field("تكلفة الشحن للعميل بالجنيه",amountField("outbound",(o.supplierShipping??o.shipping??0)/100,false));
    if(data.returnFees)fields+=field("تكلفة شحن الرجوع",amountField("returnFee",0,false));
    for(const [i,line] of lines.entries()){
      fields+='<fieldset><legend>'+esc(line.name)+" · "+esc(line.variant||"ستاندرد")+" × "+number(line.quantity)+'</legend><div class="two">';
      for(const [key,label] of [["supplier","عند المورد"],["own","مخزن جواك"],["damaged","تالف"],["lost","مفقود"]])
        fields+=field(label,input(key+i,'type="number" min="0" max="'+line.quantity+'" required value="0"'));
      fields+='</div></fieldset>';
    }
  }
  if(target==="returned"||target==="canceled"){
    if(target==="canceled"&&o.supplierBill?.charged)fields+=field("مصير تكلفة المورد",select("keepSupplierCost",[["","اختار حسب كشف المورد"],["no","المورد رجّع تكلفة التنفيذ والشحن"],["yes","التكلفة لسه مخصومة"]],"","required"));
    fields+=field("سبب الإلغاء أو المرتجع",'<textarea name="note" required maxlength="120"></textarea>');
    if(o.deposit)fields+=field("من إجمالي العربون، كام رجع للعميل؟",amountField("refund",(o.depositRefund||0)/100,false),"اكتب صفر للاحتفاظ بالعربون، أو مبلغ الرد الكامل أو الجزئي.");
  }
  $("#flow-fields").innerHTML=fields;
  const form=$("#flow-fields").closest("form");
  if(form.elements.shortId?.value)void lookupOrderLink(form);
}
const orderLookups=new WeakMap();
function lookupOrderLink(form){
  const input=form.elements.shortId,uuid=form.elements.uuid,message=form.querySelector("[data-order-link-message]");
  if(!input||!uuid||!message)return Promise.resolve(false);
  const number=normalizeOrderNumber(input.value);
  if(!number){message.textContent="اكتب رقم الأوردر الظاهر في EasyOrders.";return Promise.resolve(false);}
  const existing=orderLookups.get(input);
  if(existing?.number===number)return existing.promise;
  const pending={number};
  orderLookups.set(input,pending);
  message.textContent="بندور على الأوردر في EasyOrders…";
  const current=()=>input.isConnected&&orderLookups.get(input)===pending&&normalizeOrderNumber(input.value)===number;
  pending.promise=(async()=>{
    try{
      const result=await api("eo-lookup",{shortId:number});
      if(!current())return false;
      if(!uuid.value.trim())uuid.value=result.uuid;
      message.textContent="تم العثور على الأوردر "+number+(result.customer?" · "+result.customer:"")+".";
      return true;
    }catch(error){
      if(current())message.textContent=error.message+" راجع الرقم أو اكتب UUID يدويًا.";
      return false;
    }finally{
      if(orderLookups.get(input)===pending)orderLookups.delete(input);
    }
  })();
  return pending.promise;
}
function nextRound(){
  const [y,m]=(data.round||today().slice(0,7)).split("-").map(Number);
  return new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
}
document.addEventListener("change",e=>{
  if(e.target.hasAttribute("data-flow-status"))statusFields(e.target.value);
  const input=e.target, form=input.form;
  if(form?.dataset.form!=="flow-status"||form.elements.status.value!=="production")return;
  if(input.name!=="vendor"&&!/^location\d+$/.test(input.name))return;
  const o=data.orders.find(row=>row.id===statusIds[0]);if(!o)return;
  orderLines(o).forEach((line,i)=>{
    const select=form.elements["location"+i],qty=form.elements["qty"+i];if(!select||!qty)return;
    const stock=availableStock(data,line);
    if(input.name==="vendor")select.value=stock[input.value]>0?input.value:"";
    if(input===select||input.name==="vendor")qty.value=select.value?Math.min(line.quantity,stock[select.value]||0):0;
  });
});
document.addEventListener("input",e=>{
  if(e.target.name==="shortId"&&e.target.form?.dataset.form==="flow-status"){
    orderLookups.delete(e.target);
    e.target.form.elements.uuid.value="";
    e.target.form.querySelector("[data-order-link-message]").textContent="";
  }
  if(e.target.form?.dataset.form==="flow-request")updateWithdrawalQuote(e.target.form);
  if(e.target.form?.dataset.form==="flow-deposit"&&e.target.name==="amount"){
    const o=data.orders.find(x=>x.id===e.target.form.elements.id.value);
    const amount=parseAmount(e.target.value);
    $("#flow-remaining").textContent=Number.isFinite(amount)?money(pendingOrderAmount({...o,deposit:amount})):"—";
  }
});
document.addEventListener("click",async e=>{
  const button=e.target.closest("[data-act]");if(!button||!viewer)return;
  const {act,value}=button.dataset;
  try{
    if(act==="archive-orders"||act==="restore-orders"){
      ensure("orders","edit");
      await operate(act==="archive-orders"?"archive":"restore",{ids:value?[value]:[...orderSelection]});
      orderSelection.clear();render();toast(act==="archive-orders"?"اتنقل للأرشيف.":"رجع للراوند الحالي.");return;
    }
    if(act==="restore-legacy"){
      await operate("restoreLegacy",{index:Number(value)});showOrder(String(workbook["orders-history"].rows[Number(value)][10]));toast("رجع للراوند الحالي.");return;
    }
    if(act==="new-round"){
      const count=data.orders.filter(o=>!o.archived&&!o.trashedAt).length;
      show("فتح راوند جديد",controls("flow-round",field("شهر الراوند",input("round",'type="month" value="'+nextRound()+'" min="'+nextRound()+'" required'))+
        (count?'<label><input type="checkbox" name="carry" value="yes" required> ترحيل '+number(count)+' أوردر مفتوح مع الاحتفاظ باسم الراوند الأصلي.</label>':""),"إغلاق الراوند الحالي وفتح الجديد"));
    }
    if(act==="lookup-uuid"){
      await lookupOrderLink(button.form);
    }
    if(act==="deposit"){
      const o=data.orders.find(x=>x.id===value);
      const existing=o.deposit||0;
      show(existing?"تعديل العربون":"استلمت عربون",controls("flow-deposit",hidden("id",o.id)+
        (existing?'<p class="hint">العربون المسجّل في البنك '+money(existing)+'.</p>':"")+
        field(existing?"إجمالي العربون بعد التعديل بالجنيه":"العربون اللي وصل البنك بالجنيه",amountField("amount",existing?existing/100:null,false))+
        '<p>المتبقي للتحصيل <strong id="flow-remaining" aria-live="polite">'+money(pendingOrderAmount(o))+'</strong></p>',"حفظ العربون"));
      body.querySelector("form").dataset.revision=operationsRevision;
    }
    if(act==="order-receipt"){
      ensure("orders","edit");
      const o=data.orders.find(row=>row.id===params().get("record"));
      if(!o||o.archived||o.trashedAt||!(o.status==="shipped"&&value==="delivered"||o.status==="delivered"&&value==="paid"))return;
      statusIds=[o.id];
      show(value==="paid"?"تأكيد تحصيل الأوردر":"تأكيد توصيل الأوردر",controls("flow-status",hidden("status",value)+'<div class="controls" id="flow-fields"></div>',value==="paid"?"تأكيد التحصيل":"تأكيد التوصيل"));
      statusFields(value);
      body.querySelector("form").dataset.revision=operationsRevision;
    }
    if(act==="received"||act==="cancel-withdrawal"){
      const r=data.withdrawals.find(x=>x.id===value);
      if(!r||r.state!=="pending")return;
      show(act==="received"?"تأكيد وصول الفلوس":"إلغاء طلب السحب",controls(act==="received"?"flow-receive":"flow-cancelWithdrawal",hidden("id",value)+'<p>سحب من '+esc(r.source)+" · الصافي "+money(r.gross-r.fee)+'</p>'+
        (act==="received"?field("الحساب اللي استلم فعلاً",select("account",liquidNames(data),r.account)):""),act==="received"?"تأكيد الاستلام":"إلغاء السحب"));
    }
    if(act==="edit-order")go("orders?edit="+encodeURIComponent(value));
    if(act==="choose-status")flowStatus([params().get("record")],value);
    if(act==="missing-phone")toast("أضف رقم موبايل صحيح من تعديل الطلب عشان تفتح واتساب.","error");
    if(act==="record-sync"){
      button.disabled=true;
      try{await operate("syncOrder",{id:value});render();const ok=data.orders.find(o=>o.id===value)?.syncState==="synced";toast(ok?"اتزامنت حالة الأوردر مع EasyOrders.":"EasyOrders لسه مأكّدش التحديث. الحالة في انتظار المزامنة.",ok?"success":"error");}finally{button.disabled=false;}
    }
    if(act==="record-print"){
      const o=data.orders.find(row=>row.id===value),area=document.createElement("section");area.id="bulk-print";
      area.innerHTML="<h1>جواك · أوردر "+esc(o.id)+"</h1><p>"+[o.customer,o.phone,o.city,o.address].filter(Boolean).map(esc).join(" · ")+"</p>"+table(["المنتج والمتغير","الكمية","سعر الوحدة","الإجمالي"],orderLines(o).map(l=>[esc(l.name+" · "+(l.variant||"")),number(l.quantity),money(l.price),money(l.price*l.quantity)]))+detail([["الشحن",money(o.shipping||0)],["الخصم",money(o.discount||0)],["الإجمالي",money(o.amount)],["العربون",money(o.deposit||0)],["المردود",money(o.depositRefund||0)],["الباقي بعد العربون والدفع الإلكتروني",money(Math.max(0,remaining(o)-(o.gatewayReceived||0)))]]);
      document.body.append(area);try{window.print();}finally{area.remove();}
    }
    if(act==="record-trash")show("نقل الأوردر للمحذوفات",controls("flow-trash",hidden("id",value)+"<p>هتنقل "+esc(value)+" للمحذوفات. تقدر تسترجعه بنفس حالته، وحركات الحسابات والمخزون تفضل مسجّلة.</p>","نقل للمحذوفات"));
    if(act==="record-untrash"){await operate("untrash",{ids:[value]});render();toast("رجع الأوردر لمكانه قبل الحذف.");}
    if(act==="retry-sync"){await operate("sync",{});render();toast(data.orders.some(o=>o.syncState==="pending")?"فيه حالات لسه مستنية المزامنة.":"الحالات متزامنة.");}
  }catch(error){toast(error.message,"error");}
});
document.addEventListener("submit",async event=>{
  const form=event.target,kind=form.dataset.form||"";
  if(!kind.startsWith("flow-"))return;event.preventDefault();
  const action=kind.slice(5),fields=Object.fromEntries(new FormData(form)),submit=form.querySelector('[type="submit"]');
  if(submit.disabled)return;submit.disabled=true;
  try{
    if(form.dataset.revision!==undefined&&Number(form.dataset.revision)!==operationsRevision)throw Error("البيانات اتحدّثت. افتح النموذج تاني عشان تشوف آخر رصيد.");
    if(action==="config"){await initializeOperations();eoConfig=await api("eo-config",{key:fields.key,secret:fields.secret});}
    else{
      if(action==="status"){
        fields.ids=statusIds;
        if(fields.status==="production"&&form.elements.shortId&&!fields.uuid?.trim()&&fields.manual!=="yes"&&fields.shortId.trim()){
          const linked=await lookupOrderLink(form);
          if(!form.isConnected||!dialog.open||form.elements.status.value!==fields.status)return;
          if(!linked&&!form.elements.uuid.value.trim()){form.elements.shortId.focus();return;}
          fields.shortId=form.elements.shortId.value;
          fields.uuid=form.elements.uuid.value;
        }
      }
      if(action==="deposit"||action==="trash")fields.ids=[fields.id];
      if(action==="returnFees")fields.enabled=fields.enabled==="yes";
      await operate(action,fields);
    }
    if(dialog.open)dialog.close();orderSelection.clear();if(action==="trash")go("orders?trash=1");else render();
    const message=action==="deposit"?"اتحدّث العربون في البنك.":action==="receive"||action==="request"&&fields.arrival==="received"?"اتسجّل وصول الفلوس في "+fields.account+".":action==="request"?"السحب مستني الوصول.":"اتحفظ التغيير.";
    toast(message);
  }catch(error){toast(error.message,"error");}finally{submit.disabled=false;}
});

function custom() {
  const p=data.prefs;
  show("تخصيص اللوحة",`<div class="stack"><p class="hint">البطاقات والإجراءات السريعة بتتغيّر في الرئيسية فورًا.</p>
    <div data-card-list>${p.cards.map(key=>`<div class="row" data-sort-id="${key}"><label><input type="checkbox" data-card="${key}" ${p.hidden.includes(key)?"":"checked"}> ${cards[key][0]}</label><div class="actions">
      ${grip(cards[key][0])}
      </div></div>`).join("")}</div>
    <div class="controls">${field("أول حاجة في الرئيسية",`<select data-pref="first">${options([["numbers","الأرقام"],["activity","المتابعات"]],p.first)}</select>`)}
      ${field("الفترة الافتراضية",`<select data-pref="period">${options(Object.entries(periods),p.period)}</select>`)}
    </div>
    <div><h3>الإجراءات السريعة</h3>${Object.entries(actions).map(([key,[title]])=>`<label class="row"><span>${title}</span><input type="checkbox" data-quick="${key}" ${p.quick.includes(key)?"checked":""}></label>`).join("")}</div>
    <div class="actions">${btn("تم","","close","","primary")}</div></div>`);
}
const searchRoot=$(".header-search"), searchInput=$("#global-search"), searchList=$("#search-results");
const searchDropdown=$(".search-dropdown"), searchAnnouncement=$(".search-announcement");
$(".search-symbol").innerHTML=icon("search");
let searchMatches=[], activeMatch=-1;

function closeSearch(clear=false) {
  searchDropdown.hidden=true;
  searchInput.setAttribute("aria-expanded","false");
  searchInput.removeAttribute("aria-activedescendant");
  searchAnnouncement.textContent="";
  activeMatch=-1;
  if(clear) searchInput.value="";
}
function searchText(value) {
  return String(value??"").toLowerCase().replace(/[أإآٱ]/g,"ا").replace(/[ً-ْـ]/g,"").replace(/[٠-٩]/g,d=>String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).trim();
}
function updateSearch() {
  const query=searchText(searchInput.value);
  if(!viewer||!query){closeSearch();return;}
  searchMatches=[];
  for(const [key,[label,glyph]] of Object.entries(pages)){
    if((key==="profile"||can(key))&&searchText(label).includes(query)) searchMatches.push({label,glyph,section:"الصفحات",route:key});
  }
  if(can("orders")){
    const orders=data.orders.filter(order=>!order.trashedAt&&[order.id,easyOrderNumber(order),order.taager,order.product,order.sku].some(value=>searchText(value).includes(query))).slice(0,6);
    for(const order of orders) searchMatches.push({label:order.id,detail:order.product,glyph:"order",section:"الأوردرات",route:"orders?record="+encodeURIComponent(order.id)});
  }
  activeMatch=-1;
  searchInput.removeAttribute("aria-activedescendant");
  searchList.innerHTML=searchMatches.map((item,i)=>{
    const heading=searchMatches[i-1]?.section===item.section?"":'<div class="search-section" role="presentation">'+item.section+'</div>';
    return heading+`<div class="search-option" id="search-match-${i}" role="option" aria-selected="false" data-match="${i}">${icon(item.glyph)}<span><bdi>${esc(item.label)}</bdi>${item.detail?' <small>'+esc(item.detail)+'</small>':""}</span>${icon("arrow")}</div>`;
  }).join("");
  $(".search-empty").hidden=Boolean(searchMatches.length);
  searchList.scrollTop=0;
  searchDropdown.hidden=false;
  searchInput.setAttribute("aria-expanded","true");
  searchAnnouncement.textContent=searchMatches.length?number(searchMatches.length)+" نتائج":"مفيش نتائج مطابقة";
}
function chooseMatch(index) {
  const item=searchMatches[index];
  if(!item)return;
  closeSearch(true);go(item.route);main.focus({preventScroll:true});
}
searchInput.addEventListener("input",updateSearch);
searchInput.addEventListener("focus",updateSearch);
searchInput.addEventListener("click",()=>{if(searchDropdown.hidden)updateSearch();});
searchInput.addEventListener("keydown",event=>{
  if(event.isComposing)return;
  if(event.key==="Escape"&&!searchDropdown.hidden){event.preventDefault();event.stopPropagation();closeSearch();return;}
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){
    if(searchDropdown.hidden)updateSearch();
    if(searchDropdown.hidden||!searchMatches.length)return;
    event.preventDefault();
    const next=event.key==="ArrowDown"?1:-1;
    if(activeMatch>=0)$("#search-match-"+activeMatch).setAttribute("aria-selected","false");
    activeMatch=activeMatch<0?(next===1?0:searchMatches.length-1):(activeMatch+next+searchMatches.length)%searchMatches.length;
    const option=$("#search-match-"+activeMatch);
    option.setAttribute("aria-selected","true");
    searchInput.setAttribute("aria-activedescendant",option.id);
    option.scrollIntoView({block:"nearest"});
  }else if(event.key==="Enter"&&!searchDropdown.hidden&&searchMatches.length){
    event.preventDefault();chooseMatch(Math.max(0,activeMatch));
  }
});
searchList.addEventListener("mousedown",event=>event.preventDefault());
searchList.addEventListener("click",event=>{const row=event.target.closest("[data-match]");if(row)chooseMatch(Number(row.dataset.match));});
searchRoot.addEventListener("focusout",event=>{if(!searchRoot.contains(event.relatedTarget))closeSearch();});
document.addEventListener("pointerdown",event=>{if(!searchDropdown.hidden&&!searchRoot.contains(event.target))closeSearch();});

function exportCsv() {
  ensure("reports","export");
  ensure(report.kind==="orders"?"orders":"finance");
  if(report.from&&report.to&&report.from>report.to) return toast("تاريخ البداية بعد تاريخ النهاية.");
  const rows=reportRows();
  const fields=report.kind==="orders"?
    [["رقم الأوردر","SKU","المنتج","المورد","الحالة","الإنشاء","التسليم","الإجمالي"],...rows.map(o=>[o.id,o.sku,o.product,o.vendor,statuses[o.status][0],o.created,o.delivered,o.amount/100])]:
    [["التاريخ","البيان","الحساب","التصنيف","المبلغ"],...rows.map(e=>[e.date,e.label,e.account,e.category,(["expense","return-cost"].includes(e.kind)?-e.amount:e.amount)/100])];
  const url=URL.createObjectURL(new Blob([csv(fields)],{type:"text/csv;charset=utf-8;"}));
  const a=document.createElement("a"); a.href=url; a.download=`gowaak-${report.kind}-${today()}.csv`; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
  toast("اتصدّر "+number(rows.length)+" سجل.");
}
function onRoute() {
  closeSearch(true);
  const page=current(),query=params(),requested=query.get("view");
  if(orderDraft?.id&&orderDraft.id!==query.get("edit"))orderDraft=null;
  if(page==="inventory"&&requested==="studio"){go("studio");return;}
  if(page==="orders"&&location.hash==="#orders?late") {orderFilters={...clearOrderFilters(),status:"late"};}
  if(viewTabs[page]) {
    if(page==="orders"){orderSelection.clear();if(activeTabs.orders!==(requested||"working"))orderFilters=clearOrderFilters();}
    activeTabs[page]=viewTabs[page].some(([key])=>key===requested)?requested:"working";
    delete groupOpen[page];
  }
  if(page==="settings") {
    const area=query.get("area");
    settingsTab=area==="roles"&&viewer?.owner?"roles":settingsTabs.some(([key])=>key===area)?area:"appearance";
  }
  hideMenu();render();
  if(viewer && (query.has("new")||query.has("record")||query.has("row")||query.has("product"))) {
    window.scrollTo(0,0);
    main.focus({preventScroll:true});
  }
  if(viewer && ["team","meetings"].includes(page) && can(page)) loadTeam();
  if(page==="settings"&&settingsTab==="roles") loadAdmin();
}
window.addEventListener("hashchange",onRoute);
document.addEventListener("visibilitychange",async()=>{
  if(document.hidden||!viewer||!operationsRevision||dialog.open||!["orders","finance","reports","inventory"].includes(current())||document.activeElement?.closest("form"))return;
  const revision=operationsRevision;try{const response=await api("operations");if(response.revision>operationsRevision&&operationsRevision===revision&&!dialog.open){applyOperations(response);render();}}catch{}
});
document.addEventListener("keydown",e=>{
  if(viewer&&!document.querySelector("dialog[open]")&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k") { e.preventDefault(); searchInput.focus(); searchInput.select(); updateSearch(); }
  if(e.key==="Escape"&&!dialog.open&&$("#sidebar").hasAttribute("data-open")) { hideMenu(); $(".mobile-menu").focus(); }
});
document.addEventListener("click",e=>{
  const el=e.target.closest("[data-act]");
  if(!el) { if(e.target.closest(".nav-item,.nav-child")) hideMenu(); return; }
  const {act,value}=el.dataset;
  if(!viewer&&!(["close","menu"].includes(act))) return;
  switch(act) {
    case "go":go(value);break;
    case "notices":go("notices");break;
    case "menu":{const open=$("#sidebar").toggleAttribute("data-open");$(".mobile-menu").setAttribute("aria-expanded",String(open));if(open) $("#nav a").focus();else $(".mobile-menu").focus();break;}
    case "mode":data.prefs.mode=data.prefs.mode==="dark"?"light":"dark";store();savePreferences();render();break;
    case "reset-theme":Object.assign(data.prefs,{style:prefs.style,mode:prefs.mode,accent:prefs.accent, density:"comfortable",size:"normal"});store();savePreferences();render();toast("رجع شكل جواك الافتراضي.");break;
    case "period":data.prefs.period=value;store();savePreferences();render();document.querySelector(`[data-act="period"][data-value="${value}"]`)?.focus();break;
    case "custom":custom();break;
    case "close":dialog.close();break;
    case "mark-read":if(!can("notices","edit")) break;data.read=availableAlerts().map(n=>n.id);store();render();toast("الإشعارات كلها اتعلّمت كمقروءة.");break;
    case "notice":{const n=alerts(data).find(n=>n.id===value);if(n){data.read=[...new Set([...data.read,n.id])];store();render();showOrder(n.order);}break;}
    case "order":showOrder(value);break;
    case "new-order":orderForm();break;
    case "fulfill":flowStatus([value],"production");break;
    case "advance":flowStatus([value]);break;
    case "expense":entryForm("expense");break;
    case "sale":entryForm("sale");break;
    case "settlement":settlementForm(value);break;
    case "export":exportCsv();break;
    case "template-save":show("حفظ قالب تقرير",controls("template",field("اسم القالب",input("name",'required maxlength="40"'),"هيتسجّل نوع التقرير، الفترة، ونوع التاريخ اللي اخترته.")));break;
    case "template-load":report={...data.templates[Number(value)].filter};render();break;
    case "product":if(can("inventory")) go("inventory?product="+encodeURIComponent(value));break;
    case "vendor":if(!can("vendors","edit")) break;show("إضافة سجل للدليل",controls("vendor",field("الاسم",input("name",'required maxlength="70"'))+field("نوع السجل",select("role",["مورد","منافس","ماركت بليس"]))+field("ملاحظات التعامل",'<textarea name="note" rows="3" maxlength="300"></textarea>')));break;
  }
});
document.addEventListener("input",e=>{
  const el=e.target;
  if(el.dataset.input==="order-search") {orderFilters.query=el.value;updateOrderList();}
  if(el.dataset.pref==="accent") {data.prefs.accent=el.value;applyTheme();store();savePreferences();}

});
document.addEventListener("change",e=>{
  const el=e.target;
  if(el.dataset.card) {
    const key=el.dataset.card;
    data.prefs.hidden=el.checked?data.prefs.hidden.filter(k=>k!==key):[...data.prefs.hidden,key];store();savePreferences();render();return;
  }
  if(el.dataset.quick) {
    const key=el.dataset.quick;
    data.prefs.quick=el.checked?[...data.prefs.quick,key]:data.prefs.quick.filter(k=>k!==key);store();savePreferences();render();return;
  }
  if(el.dataset.pref && el.dataset.pref!=="accent") {data.prefs[el.dataset.pref]=el.value;store();savePreferences();render();}
  if(el.dataset.report) {report[el.dataset.report]=el.value;render();}

  if(el.dataset.field==="stock-vendor") {
    const product=data.products.find(p=>p.sku===el.form.elements.sku.value);
    el.form.elements.quantity.value=product.stock[el.value]||0;
  }
  if(el.form?.dataset.form==="flow-request")updateWithdrawalQuote(el.form);
  if(el.dataset.field==="offer") el.form.elements.amount.value=offers[el.value]/100;

});
document.addEventListener("submit",async e=>{
  const form=e.target, kind=form.dataset.form;
  if(!["entry","advance","fulfill","settlement","template","vendor","stock"].includes(kind)) return;
  e.preventDefault();
  const values=Object.fromEntries(new FormData(form));
  const error=form.querySelector(".error");
  const amount=parseAmount(values.amount);
  try {
    const permission={entry:"finance",advance:"orders",fulfill:"orders",settlement:"finance",template:"reports",vendor:"vendors",stock:"inventory"};
    ensure(permission[kind],kind==="template"?"export":"edit");
    if(kind==="entry") await operate("entry",values);
    if(kind==="template") {
      const name=values.name.trim();
      if(!name||data.templates.some(item=>item.name===name)) throw Error("اكتب اسم جديد للقالب.");
      if(report.from&&report.to&&report.from>report.to) throw Error("تاريخ البداية بعد تاريخ النهاية.");
      store({...data,templates:[...data.templates,{name,filter:{...report}}]});
    }
    if(kind==="stock") {
      const product=data.products.find(p=>p.sku===values.sku);
      const quantity=Number(values.quantity);
      const note=values.note.trim();
      if(!product||!values.vendor||!Number.isInteger(quantity)||quantity<0||quantity>99999||!note) throw Error("راجع الكمية والمورد وسبب التعديل.");
      await operate("stock-view",{...values,ids:[product.sku]});
    }
    if(kind==="vendor")await operate("vendor",values);
    dialog.close();render();toast(kind==="entry"?"الحركة اتسجّلت في الحساب.":"اتحفظ في مساحة التجربة.");
  } catch (err) {error.hidden=true;toast(err.message,"error");}
});


function normalizePreferences(value) {
  if(!value||typeof value!=="object") return {...prefs};
  const values=(input,possible,fallback)=>Array.isArray(input)?[...new Set(input.filter(key=>possible.includes(key)))]:fallback;
  const ordered=values(value.cards,cardKeys,cardKeys);
  return {
    style:value.style==="glass"?"glass":"soft",mode:value.mode==="light"?"light":"dark",
    accent:typeof value.accent==="string"&&/^#[\da-f]{6}$/i.test(value.accent)?value.accent:null,
    density:value.density==="compact"?"compact":"comfortable",size:value.size==="large"?"large":"normal",
    period:Object.hasOwn(periods,value.period)?value.period:prefs.period,
    first:value.first==="activity"?"activity":"numbers",cards:[...ordered,...cardKeys.filter(key=>!ordered.includes(key))],
    hidden:values(value.hidden,cardKeys,[]),quick:values(value.quick,Object.keys(actions),prefs.quick),
    noticeTypes:values(value.noticeTypes,["late","order"],["late","order"]),layouts:cleanLayouts(value.layouts),orders:orderSettings(value.orders)
  };
}
function savePreferences() {
  clearTimeout(prefTimer);
  const value=normalizePreferences(data.prefs);
  prefTimer=setTimeout(()=>{
    prefQueue=prefQueue.then(()=>api("session",{action:"preferences",value})).catch(()=>toast("تعذّر حفظ التفضيلات على الحساب. النسخة على الجهاز محفوظة.","error"));
  },400);
}
async function loadSession() {
  try {
    const result=await api("session");
    viewer=result.viewer;
    personalProfile=result.profile||{};
    localKey=viewer.owner?STORAGE:STORAGE+":"+viewer.email;
    if(!viewer.owner) {
      data=demo();
      try {
        const parsed=JSON.parse(localStorage.getItem(localKey)||"null");
        if(parsed&&Array.isArray(parsed.orders)&&Array.isArray(parsed.products)&&Array.isArray(parsed.entries)) data=parsed;
      } catch {}
    }
    data.prefs=normalizePreferences(result.preferences||data.prefs);
    if(!Array.isArray(data.templates)) data.templates=[];
    if(!Array.isArray(data.read)) data.read=[];
    setSheetChanges(data.sheetChanges);
    data.orders=data.orders.map(order=>order.status==="delivered"&&order.settled?{...order,status:"paid"}:order);
    await refreshOperations();
    if(viewer.owner)eoConfig=await api("eo-config");
    if(!location.hash&&!can("home")) {
      const first=Object.keys(pages).find(key=>can(key));
      if(first) history.replaceState(null,"","#"+first);
    }
  } catch(error) {authError=error.message;toast(error.message,"error");}
  onRoute();
}
async function loadAdmin() {
  if(!viewer?.owner) return;
  try {
    adminData=await api("admin");
    if(!dialog.open&&current()==="settings"&&settingsTab==="roles") render();
  } catch(error) {
    toast(error.message,"error");
  }
}
async function loadTeam(room=teamData?.room) {
  const count=++teamRequest;
  try {
    const result=await api("team"+(room?"?room="+encodeURIComponent(room):""));
    if(count!==teamRequest) return;
    teamData=result;
    teamError="";
    if(["team","meetings"].includes(current())&&!dialog.open&&!document.activeElement?.matches(".message-box textarea")) {
      render();
      scrollConversation();
    }
  } catch(error) {
    if(count===teamRequest&&["team","meetings"].includes(current())) {
      teamError=error.message;toast(error.message,"error");
      if(!dialog.open) render();
    }
  }
}
function scrollConversation() {
  const messages=$(".messages");
  if(messages) messages.scrollTop=messages.scrollHeight;
}
function roleForm(id="") {
  if(!viewer.owner||!adminData) return;
  const role=adminData.roles.find(item=>item.id===id);
  const matrix=[["القسم","عرض","تعديل","تصدير"],...Object.entries(permissionSections).map(([key,name])=>[
    name,...["view","edit","export"].map(action=>{
      if(action==="export"&&!permissionsReported.has(key)) return "—";
      if(action==="edit"&&["home","marketing","reports","settings"].includes(key)) return "—";
      const value=key+":"+action;
      return `<input type="checkbox" name="permission" value="${value}" aria-label="${({view:"عرض",edit:"تعديل",export:"تصدير"})[action]} ${name}" ${role?.permissions.includes(value)?"checked":""}>`;
    })
  ])];
  const [labels,...rows]=matrix;
  show(role?"تعديل صلاحيات الدور":"إضافة دور مخصص",controls("role",
    hidden("id",role?.id||"")+field("اسم الدور",input("name",`required maxlength="70" value="${attr(role?.name||"")}" placeholder="مثلاً مدير تشغيل"`))+
    '<p class="hint">التعديل أو التصدير بيحتاج عرض القسم. صلاحية إدارة الأدوار للمالك.</p>'+
    table(labels,rows),"حفظ الدور"));
}
function memberForm(email="") {
  if(!viewer?.owner||!adminData) return;
  if(!adminData.roles.length) {toast("اعمل دور مخصص قبل إضافة أعضاء.");roleForm();return;}
  const member=adminData.members.find(item=>item.email===email);
  show(member?"تعديل عضو":"إضافة عضو",controls("member",
    field("اسم العضو",input("name",`required maxlength="70" value="${attr(member?.name||"")}"`))+
    field("بريد ChatGPT",input("email",`type="email" required dir="ltr" value="${attr(member?.email||"")}" ${member?"readonly":""}`),"العضو لازم يسجّل الدخول بنفس البريد، ويكون له وصول من مشاركة Sites.")+
    field("الدور",select("role",adminData.roles.map(r=>[r.id,r.name]),member?.role_id))+
    field("حالة العضو",select("active",[["yes","مفعّل"],["no","موقوف"]],member?.active===0?"no":"yes")),"حفظ العضو"));
}
function peopleChooser() {
  const people=teamData.people.filter(p=>p.email!==viewer.email);
  return people.length?`<fieldset><legend>الأعضاء</legend>${people.map(p=>`<label class="settlement-row"><input type="checkbox" name="person" value="${attr(p.email)}"><span>${esc(p.name)}</span><small dir="ltr">${esc(p.email)}</small></label>`).join("")}</fieldset>`:
    '<p class="hint">مفيش أعضاء تانيين مفعّلين دلوقتي.</p>';
}
function roomForm() {
  ensure("team","edit");
  if(!teamData?.people.some(p=>p.email!==viewer.email)) {
    toast("ضيف عضو مفعّل عشان تبدأ محادثة.");
    return;
  }
  show("محادثة جديدة",controls("room",
    field("اسم المحادثة",input("title",'maxlength="80"'),"ممكن تسيبه فاضي لمحادثة فردية.")+
    peopleChooser(),"بدء المحادثة"));
}
function meetingForm() {
  ensure("meetings","edit");
  if(!teamData) return;
  show("جدولة اجتماع",controls("meeting",
    field("عنوان الاجتماع",input("title",'required maxlength="100"'))+
    `<div class="two">${field("الموعد بتوقيت القاهرة",input("starts",'type="datetime-local" required'))}${field("المدة بالدقائق",input("duration",'type="number" min="5" max="240" value="30" required'))}</div>`+
    field("رابط الاجتماع",input("href",'type="url" required dir="ltr" placeholder="https://…"'),"حط رابط Meet أو Zoom أو مزود المكالمات اللي بتستخدمه.")+
    peopleChooser()+field("جدول الأعمال","<textarea name='note' rows='2' maxlength='500'></textarea>"),"جدولة الاجتماع"));
}

const assistantChats={};
function assistantOpen(section) {
  ensure(section);
  const profile=assistantProfiles[section];
  if(!profile) return;
  const chat=assistantChats[section]??=[];
  show(profile.name,`<div class="assistant-chat">
    <div class="assistant-summary"><span class="assistant-emblem">${icon("spark")}</span><div><strong>${esc(profile.sub)}</strong><small>بيقرأ المؤشرات التجريبية في القسم.</small></div></div>
    <div class="messages" role="log" aria-label="الرسائل">${chat.map(m=>`<article class="message ${m.mine?"mine":""}"><div><strong>${m.mine?"أنت":esc(profile.name)}</strong></div><p>${esc(m.text)}</p></article>`).join("")}</div>
    <div class="assistant-questions">${profile.questions.map((question,i)=>btn(esc(question),"","assistant-prompt",section+":"+i,"quiet")).join("")}</div>
    <form class="message-box" data-form="assistant">${hidden("section",section)}<textarea name="text" aria-label="اسأل المساعد" placeholder="اسأل عن القسم..." rows="2" required maxlength="400"></textarea><button class="primary" type="submit">${icon("send")} إرسال</button></form>
    </div>`);
  scrollConversation();
}
function askAssistant(section,text) {
  if(!can(section)||!assistantProfiles[section]||!text.trim()) return;
  const filtered={...data,orders:can("orders")||section==="orders"?data.orders:[],entries:can("finance")?data.entries:[]};
  const response=section==="reports"&&!can("finance")?
    "راجع صلاحية الحسابات لو محتاج تحليل المبالغ. تقدر تفتح تقارير الأقسام المتاحة لدورك.":
    assistantAnswer(section,text,filtered);
  const chat=assistantChats[section]??=[];
  chat.push({mine:true,text},{mine:false,text:response});
  if(chat.length>32) chat.splice(0,2);
  assistantOpen(section);
  dialog.querySelector("[name=text]").focus({preventScroll:true});
}
function downloadRows(rows,name) {
  const src=URL.createObjectURL(new Blob([csv(rows)],{type:"text/csv;charset=utf-8;"}));
  const a=document.createElement("a");a.href=src;a.download=name+".csv";a.click();
  setTimeout(()=>URL.revokeObjectURL(src),4000);
  toast("اتصدّر "+number(rows.length-1)+" سجل.");
}
document.addEventListener("click",event=>{
  const el=event.target.closest("[data-act]");
  if(!el) return;
  const {act,value}=el.dataset;
  if(act==="sidebar-collapse") {
    saveSidebarCollapsed(!sidebarLayout.hasAttribute("data-sidebar-collapsed"));
    return;
  }
  if(!viewer) return;
  try {

    if(act==="order-kpi") {orderFilters.status=value;render();}
    if(act==="order-sort") {
      orderSort={key:value,direction:orderSort.key===value&&orderSort.direction===-1?1:-1};
      updateOrderList();
      document.querySelector(`[data-act="order-sort"][data-value="${value}"]`)?.focus();
    }
    if(act==="clear-order-filters") {orderFilters=clearOrderFilters();render();}
    if(act==="clear-selection") {orderSelection.clear();updateOrderList();}
    if(act==="nav-expand") {
      const collapsed=desktopSidebar.matches&&sidebarLayout.hasAttribute("data-sidebar-collapsed");
      if(collapsed)saveSidebarCollapsed(false);
      const open=collapsed||el.getAttribute("aria-expanded")!=="true";
      groupOpen[value]=open;
      el.setAttribute("aria-expanded",String(open));
      document.getElementById(el.getAttribute("aria-controls")).hidden=!open;
    }
    if(act==="theme") {data.prefs.style=value;store();savePreferences();render();document.querySelector(`[data-act="theme"][data-value="${value}"]`)?.focus();}
    if(act==="order-filters") showOrderFilters();
    if(act==="view-layout") openViewLayout(value);
    if(act==="view-reset") {
      const layouts={...data.prefs.layouts};
      delete layouts[value];
      setLayouts(layouts);render();openViewLayout(value);
    }
    if(act==="orders-export") {
      ensure("orders","export");
      const columns=readLayout(layoutOf("orders"),orderColumns).columns;
      const selected=value==="selected"?data.orders.filter(o=>orderSelection.has(o.id)):filteredOrders();
      const rows=selected.map(o=>{
        const cells=orderColumnValues(o,stockNotice(o));
        cells.address=[o.city,o.address].filter(Boolean).join(" · ");
        cells.status=sheetStatus(o.status);
        cells.follow=isLate(o)?"متأخر عند المورد":statuses[o.status][0];
        return columns.map(key=>{
          const value=cells[key];
          return orderMoneyColumns.has(key)&&typeof value==="number"?value/100:value===true?"نعم":value===false?"لا":value??"";
        });
      });
      downloadRows([columns.map(key=>orderColumns.find(([id])=>id===key)[1]),...rows],"gowaak-orders");
    }
    if(act==="sheet-sort"||act==="sheet-status") {
      const colon=value.indexOf(":"),key=value.slice(0,colon),input=value.slice(colon+1);
      ensure(sheetPermission[key]);
      changeSheet(key,({ "sheet-sort":"sort","sheet-status":"status" })[act],input);
      render();
    }
    if(act==="sheet-export") {ensure(sheetPermission[value],"export");downloadRows(exportRows(value,layoutOf(value)),"gowaak-"+value);}
    if(act==="new-role"||act==="edit-role") roleForm(value);
    if(act==="new-member"||act==="edit-member") memberForm(value);
    if(act==="new-room") roomForm();
    if(act==="room") loadTeam(value);
    if(act==="new-meeting") meetingForm();
    if(act==="stock-adjust") {
      ensure("inventory","edit");
      const p=data.products.find(p=>p.sku===value);
      const suppliers=[...new Set([p.vendor,...Object.keys(p.stock),...data.suppliers.filter(v=>v.role==="مورد").map(v=>v.name)])];
      show("تعديل رصيد المخزون",controls("stock",hidden("sku",p.sku)+
        field("المورد",select("vendor",suppliers,p.vendor,'data-field="stock-vendor"'))+
        field("الكمية الجديدة",input("quantity",`type="number" min="0" max="99999" required value="${p.stock[p.vendor]||0}"`))+
        field("سبب التعديل",input("note",'required maxlength="150" placeholder="مثلاً جرد المخزون"'))+
        (p.stockHistory?.length?table(["التاريخ","المورد","قبل","بعد","السبب"],p.stockHistory.map(m=>[shortDate(m.date),esc(m.vendor),number(m.before),number(m.quantity),esc(m.note)])):"")));
    }
    if(act==="assistant") assistantOpen(value);
    if(act==="assistant-prompt") {
      const [section,question]=value.split(":");
      askAssistant(section,assistantProfiles[section].questions[Number(question)]);
    }
  } catch(error) {toast(error.message,"error");}
});
function refreshSheet(el) {
  const {sheet:key,sheetField:property}=el.dataset;
  changeSheet(key,property,el.value);
  const region=main.querySelector("[data-sheet-body='"+key+"']");
  if (region) region.innerHTML=sheetBody(key,sheetUI,layoutOf(key));
}
document.addEventListener("input",event=>{
  const el=event.target;
  if(el.dataset.sheetField==="query") refreshSheet(el);
});
document.addEventListener("change",event=>{
  const el=event.target;
  if(el.dataset.sheetField&&el.dataset.sheetField!=="query") refreshSheet(el);
  if(el.dataset.selectOrder) {
    if(el.checked) orderSelection.add(el.dataset.selectOrder);
    else orderSelection.delete(el.dataset.selectOrder);
    updateOrderList(true);
    [...document.querySelectorAll("[data-select-order]")].find(node=>node.dataset.selectOrder===el.dataset.selectOrder)?.focus();
  }
  if(el.hasAttribute("data-select-page")) {
    for(const node of document.querySelectorAll("[data-select-order]")) {
      if(el.checked) orderSelection.add(node.dataset.selectOrder);
      else orderSelection.delete(node.dataset.selectOrder);
    }
    updateOrderList(true);
    document.querySelector("[data-select-page]")?.focus();
  }
  if(el.dataset.noticePref) {
    const list=data.prefs.noticeTypes??["late","order"];
    data.prefs.noticeTypes=el.checked?[...new Set([...list,el.dataset.noticePref])]:list.filter(key=>key!==el.dataset.noticePref);
    store();savePreferences();render();
  }
});
document.addEventListener("submit",async event=>{
  const form=event.target,kind=form.dataset.form;
  if(!["role","member","room","meeting","team-message","assistant"].includes(kind)) return;
  event.preventDefault();
  const fields=new FormData(form), values=Object.fromEntries(fields);
  if(kind==="assistant") {askAssistant(values.section,values.text);return;}
  const submit=form.querySelector("[type=submit]");
  const error=form.querySelector(".error");
  submit.disabled=true;
  try {
    if(kind==="role") adminData=await api("admin",{action:"role",id:values.id,name:values.name,permissions:fields.getAll("permission")});
    if(kind==="member") adminData=await api("admin",{action:"member",name:values.name,email:values.email,role:values.role,active:values.active==="yes"});
    if(["room","meeting","team-message"].includes(kind)) {
      ++teamRequest;
      const payload=kind==="room"?{action:"room",title:values.title,people:fields.getAll("person")}:
        kind==="meeting"?{...values,action:"meeting",starts:dateInCairo(values.starts),people:fields.getAll("person")}:
        {action:"message",room:teamData.room,text:values.text};
      teamData=await api("team",payload);
      teamError="";
    }
    if(dialog.open) dialog.close();
    render();scrollConversation();
    if(kind!=="team-message") toast("اتحفظ بنجاح.");
  } catch(err) {error.hidden=true;toast(err.message,"error");}
  finally {submit.disabled=false;}
});
setInterval(()=>{
  if(!document.hidden&&viewer&&["team","meetings"].includes(current())&&can(current())&&!dialog.open&&!document.activeElement?.matches(".message-box textarea")) loadTeam();
},10000);


function viewSpec(key) {
  if(key==="orders") return {section:"orders",columns:orderColumns};
  const section=sheetPermission[key];
  if(section&&Object.hasOwn(workbook,key)) return {section,columns:sheetSpec(key)};
  return workViews[key];
}
function setLayouts(layouts) {
  data.prefs.layouts=cleanLayouts(layouts);
  store();savePreferences();
}
function openViewLayout(key) {
  const view=viewSpec(key);
  if(!view) return;
  ensure(view.section);
  show("تخصيص العرض",columnEditor(key,view.columns,layoutOf(key),sheetUI));
}
document.addEventListener('list-reordered',event=>{
  if(!event.target.matches('[data-card-list]'))return;
  data.prefs.cards=event.detail.order;store();savePreferences();render();
});
function showOrderFilters() {
  ensure("orders");
  const vendors=[...new Set(data.orders.map(o=>o.vendor).filter(Boolean))];
  show("فلترة الأوردرات",controls("order-filters",
    field("المورد",select("vendor",[["","كل الموردين"],...vendors],orderFilters.vendor))+
    field("طريقة الدفع",select("payment",[["","كل طرق الدفع"],...Object.entries(paymentLabels)],orderFilters.payment))+
    field("تصنيف المخاطر",select("risk",[["","كل التصنيفات"],...risks],orderFilters.risk))+
    `<div class="two">${field("من تاريخ",input("from",`type="date" value="${esc(orderFilters.from)}"`))}${field("إلى تاريخ",input("to",`type="date" value="${esc(orderFilters.to)}"`))}</div>`,
    "تطبيق الفلاتر"));
}
document.addEventListener("submit",async event=>{
  const form=event.target,kind=form.dataset.form;
  if(!["view-layout","order-filters","record-note"].includes(kind)) return;
  event.preventDefault();
  const fields=new FormData(form),values=Object.fromEntries(fields);
  const error=form.querySelector(".error");
  try {
    if(kind==="view-layout") {
      const view=viewSpec(values.view);
      ensure(view.section);
      const columns=fields.getAll("column");
      if(!columns.length) throw Error("اختار عمود واحد على الأقل.");
      const next=readLayout({columns,density:values.density,pageSize:layoutOf(values.view)?.pageSize},view.columns);
      setLayouts({...data.prefs.layouts,[values.view]:next});
      dialog.close();render();toast("اتحفظ شكل العرض لحسابك.");
    }
    if(kind==="order-filters") {
      ensure("orders");
      if(values.from&&values.to&&values.from>values.to) throw Error("تاريخ البداية لازم يكون قبل تاريخ النهاية.");
      orderFilters={...orderFilters,...values};dialog.close();render();
    }
    if(kind==="record-note") {
      ensure("orders","edit");
      const o=data.orders.find(o=>o.id===values.id),note=values.note.trim();
      if(!o||!note) throw Error("اكتب الملاحظة قبل إضافتها.");
      await operate("note",{ids:[o.id],text:note});
      render();toast("اتضافت الملاحظة.");
    }
  } catch(err) {error.hidden=true;toast(err.message,"error");}
});

function bulkCheck(key,id) {
  return id?`<input type="checkbox" data-bulk-row="${esc(key)}" value="${esc(id)}" aria-label="تحديد ${esc(id)}" ${selected(key).has(id)?"checked":""}>`:'<span class="muted">—</span>';
}
function bulkPageCheck(key,ids) {
  const eligible=ids.filter(Boolean);
  return eligible.length?`<input type="checkbox" data-bulk-page="${esc(key)}" aria-label="تحديد كل الصفوف المطابقة" ${eligible.every(id=>selected(key).has(id))?"checked":""}>`:"";
}
function bulkBar(key) {
  const count=selected(key).size;
  return count?`<div class="selection-bar bulk-tools"><strong>${number(count)} محدد</strong>
    ${btn("تعديل المحدد","tune","bulk-edit",key)}
    ${btn("إلغاء التحديد","","clear-bulk",key,"quiet")}</div>`:"";
}
function createUI() {return {...sheetUI,panel,head,field,input,select};}
function updateDraftTotals() {
  const goods=$("#draft-goods"),total=$("#draft-total");
  if(!goods||!orderDraft) return;
  const amounts=orderDraft.id?editTotals(orderDraft):previewTotals(orderDraft);
  if($("#edit-remaining"))$("#edit-remaining").textContent=Number.isFinite(amounts.remaining)?money(amounts.remaining):"—";
  goods.textContent=money(amounts.goods);
  total.textContent=Number.isFinite(amounts.total)?money(amounts.total):"—";
}
function updateDraftLines() {
  const region=$("#order-lines");
  if(region) region.innerHTML=(orderDraft.id?editLines:lineItems)(orderDraft,createUI());
  updateDraftTotals();
}
const pickerPageSize=25;
function openPicker() {
  ensure("orders","edit");
  const images=new Map();
  for(const order of data.orders)for(const line of orderLines(order)){
    const image=photoUrl(line.image);
    if(image&&!images.has(line.sku))images.set(line.sku,image);
  }
  const local=catalog(data.products,sheetRecords("ar-products")).map(product=>({
    ...product,image:photoUrl(product.image)||images.get(product.sku)||""
  }));
  const current={local,store:[],source:"store",selected:new Map(),query:"",page:0,loading:true};
  picker=current;
  show("اختيار المنتجات",`<div class="product-picker">
    <div class="picker-tools">
      <div class="picker-sources" aria-label="مصدر المنتجات">
        ${btn("كتالوج المتجر","","picker-source","store")}${btn("منتجات اللوحة","","picker-source","local")}
      </div>
      <label class="table-search">${icon("search")}<input type="search" data-picker-query aria-label="بحث في المنتجات" placeholder="ابحث بالاسم أو الكود أو المتغير…" autofocus></label>
    </div>
    <div class="picker-results" id="picker-products" role="region" aria-label="نتائج المنتجات" tabindex="0"></div>
    <div class="picker-paging" id="picker-paging" aria-label="صفحات المنتجات"></div>
    <div class="dialog-actions picker-footer"><span id="picker-count" role="status"></span>${btn("إضافة المنتجات","add","apply-picker","","primary")}</div></div>`);
  refreshPicker();
  api("order-catalog").then(({products,live})=>{
    current.store=products;
    current.cached=!live;
  }).catch(()=>{current.error=true;}).finally(()=>{
    current.loading=false;
    if(dialog.open&&picker===current&&$("#picker-products"))refreshPicker();
  });
}
function refreshPicker(){
  const list=$("#picker-products"),paging=$("#picker-paging");
  for(const button of dialog.querySelectorAll('[data-act="picker-source"]'))button.setAttribute("aria-pressed",String(button.dataset.value===picker.source));
  const products=matchingProducts(picker[picker.source],picker.query);
  const first=picker.page*pickerPageSize;
  const store=picker.source==="store";
  const loading=store&&picker.loading;
  list.innerHTML=loading?'<p class="empty" role="status">بنحمّل كتالوج المتجر…</p>':
    store&&picker.error?'<p class="empty" role="status">تعذّر تحميل كتالوج المتجر. تقدر تختار من منتجات اللوحة.</p>':
    productOptions(products.slice(first,first+pickerPageSize),picker.selected,sheetUI);
  list.scrollTop=0;
  const last=Math.min(first+pickerPageSize,products.length);
  paging.innerHTML=products.length?`<span>${number(first+1)}–${number(last)} من ${number(products.length)}${store&&picker.cached?" · نسخة محفوظة":""}</span>
    <div class="actions">${btn("السابق","right","picker-page","-1")}${btn("التالي","arrow","picker-page","1")}</div>`:"";
  if(products.length){
    paging.querySelector('[data-value="-1"]').disabled=first===0;
    paging.querySelector('[data-value="1"]').disabled=last===products.length;
  }
  updatePickerCount();
}
function updatePickerCount(){
  const count=picker.selected.size;
  const total=[...picker.selected.values()].reduce((sum,line)=>sum+line.price,0);
  $("#picker-count").textContent=count?number(count)+" محدد · "+money(total):"اختار المنتجات اللي هتضيفها";
  dialog.querySelector('[data-act="apply-picker"]').disabled=count===0;
}
function orderRulesSettings() {
  const config=orderSettings(data.prefs.orders);
  const fields=`<div class="two">
    ${field("الحالة عند الإنشاء",select("start",["pending","ready","pendingPayment"].map(id=>[id,statuses[id][0]]),config.start))}
    ${field("طريقة الدفع الافتراضية",select("payment",paymentIds.map(id=>[id,paymentLabels[id]||id]),config.payment))}
    ${field("قناة البيع الافتراضية",select("source",channels,config.source))}
    ${field("الشحن الافتراضي بالجنيه",amountField("ship",config.ship/100,false))}
    </div><label class="row"><span>البريد الإلكتروني مطلوب</span><input type="checkbox" name="requireEmail" ${config.requireEmail?"checked":""}></label>
    <label class="row"><span>رقم الموبايل البديل مطلوب</span><input type="checkbox" name="requireAlt" ${config.requireAlt?"checked":""}></label>
    <details class="record-details"><summary>رسوم الشحن حسب المحافظة</summary><p class="hint">الخانة الفاضية تستخدم قيمة الشحن الافتراضية.</p>
    <div class="two">${regions.map((region,index)=>field(region,input("region-"+index,`type="number" min="0" max="9999999.99" step=".01" value="${config.rates[region]===undefined?"":config.rates[region]/100}"`))).join("")}</div></details>`;
  return (viewer.owner?panel(head("المرتجعات","")+controls("flow-returnFees",field("رسوم شحن الرجوع",select("enabled",[["no","غير مفعّلة"],["yes","تُحدّد عند تسجيل المرتجع"]],data.returnFees?"yes":"no")))):"")+panel(head("إعدادات إنشاء الأوردر","القيم الافتراضية وحقول العميل ورسوم التوصيل على حسابك.")+
    `<form class="controls" data-form="order-rules">${fields}<p class="error" role="alert" hidden></p><div class="actions"><button type="submit" class="primary">حفظ إعدادات الأوردرات</button></div></form>`);
}
function openBulk(key) {
  if(key==="orders"){flowStatus([...orderSelection]);return;}
  const orders=key==="orders"||key==="order-risk";
  const ids=orders?orderSelection:selected(key);
  if(!ids.size) return;
  let fields="";
  if(orders) {
    ensure("orders","edit");
    fields=key==="orders"?
      field("الحالة الجديدة",select("status",orderStages.map(id=>[id,statuses[id][0]]),orderStages[0]))+
      field("ملاحظة أو سبب الإلغاء",'<textarea name="note" rows="2" maxlength="250"></textarea>',"الأوردرات اللي الانتقال مش مناسب لها هتفضل على حالتها.")+
      '<p class="hint">تم التحصيل بيتسجّل من تسوية التحصيل في الحسابات.</p>':
      field("التصنيف",select("risk",risks,"high"),"المخاطر بتتسجّل جنب حالة الأوردر.");
  } else if(key==="members") {
    if(!viewer?.owner) return;
    fields=field("الدور",select("role",[["","من غير تغيير"],...adminData.roles.map(r=>[r.id,r.name])],""))+
      field("حالة العضو",select("active",[["","من غير تغيير"],["yes","مفعّل"],["no","موقوف"]],""));
  } else if(key==="stock-view") {
    ensure("inventory","edit");
    const vendors=[...new Set([...data.suppliers.filter(v=>v.role==="مورد").map(v=>v.name),...data.products.flatMap(p=>Object.keys(p.stock))])];
    fields=field("المورد",select("vendor",vendors))+field("الكمية لكل منتج",input("quantity",'type="number" min="0" max="99999" required'))+
      field("سبب التعديل",input("note",'maxlength="150" required'),"الكمية دي هتحل مكان الرصيد الحالي لكل منتج محدد عند المورد ده.");
  } else if(key==="vendor-view") {
    ensure("vendors","edit");
    fields=field("نوع السجل",select("role",["مورد","منافس","ماركت بليس"]))+
      field("ملاحظة جديدة",'<textarea name="note" rows="3" maxlength="300"></textarea>',"لو سيبتها فاضية، الملاحظات الأصلية هتفضل موجودة.");
  } else if(key==="ledger-view") {
    ensure("finance","edit");
    fields=field("تصنيف المصروفات",select("category",categories,"تشغيل عام"),"التغيير بيأثر على التصنيف مع الحفاظ على المبالغ.");
  } else {
    fields=sheetBulkFields(key);
  }
  show(key==="orders"?"تحديث حالة الأوردرات المحددة":"تعديل السجلات المحددة",controls("bulk",
    hidden("view",key)+`<p class="bulk-hint">${number(ids.size)} سجل محدد</p>`+fields,"تطبيق التعديل"));
}
function printOrders() {
  ensure("orders");
  const area=document.createElement("section");
  area.id="bulk-print";
  area.innerHTML='<h1>الأوردرات المحددة · جواك</h1>'+orderTable(data.orders.filter(o=>orderSelection.has(o.id)));
  document.body.append(area);
  try{window.print();}finally{area.remove();}
}
const orderRowSelector="[data-order-row],[data-order-sheet-row]";
function openOrderRow(row) {
  if(row.dataset.orderSheetRow) go(row.dataset.orderSheetRow);
  else showOrder(row.dataset.orderRow);
}
function orderRowTarget(target) {
  if(target.closest("a,button,input,select,textarea,label,summary,[contenteditable]")) return null;
  return target.closest(orderRowSelector);
}
document.addEventListener("click",event=>{
  const row=orderRowTarget(event.target);
  if(row&&!window.getSelection()?.toString()) openOrderRow(row);
  const el=event.target.closest("[data-act]");
  if(!viewer||!el) return;
  const {act,value}=el.dataset;
  try {
    if(act==="pick-products") openPicker();
    if(act==="picker-source"){
      picker.source=value;picker.page=0;refreshPicker();
    }
    if(act==="picker-page"){
      picker.page+=Number(value);refreshPicker();
      (el.isConnected?el:$("#picker-products")).focus({preventScroll:true});
    }
    if(act==="apply-picker") {
      for(const line of picker.selected.values()) {
        const old=orderDraft.lines.find(item=>item.sku===line.sku&&item.variant===line.variant);
        if(old) old.quantity=Math.min(old.quantity+1,999);else orderDraft.lines.push(line);
      }
      dialog.close();updateDraftLines();
    }
    if(act==="remove-line") {orderDraft.lines.splice(Number(value),1);updateDraftLines();}
    if(act==="bulk-edit") openBulk(value);
    if(act==="clear-bulk") {selected(value).clear();render();}
    if(act==="risk-tab") {orderFilters.risk=orderFilters.risk===value?"":value;render();}
    if(act==="print-selected") printOrders();
  }catch(error){toast(error.message,"error");}
});
document.addEventListener("keydown",event=>{
  const row=event.target.closest(orderRowSelector);
  if(row&&event.target===row&&(event.key==="Enter"||event.key===" ")) {
    event.preventDefault();openOrderRow(row);
  }
});
function outsideDialog(event) {
  if(event.target!==dialog) return false;
  const box=dialog.getBoundingClientRect();
  return event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom;
}
let backdropDown=false;
dialog.addEventListener("pointerdown",event=>{backdropDown=outsideDialog(event);});
dialog.addEventListener("click",event=>{
  if(backdropDown&&outsideDialog(event)) dialog.close();
  backdropDown=false;
});
document.addEventListener("input",event=>{
  const el=event.target;
  if(el.hasAttribute("data-picker-query")) {picker.query=el.value;picker.page=0;refreshPicker();}
  if(el.form?.id!=="create-order"||!orderDraft) return;
  if(el.hasAttribute("data-edit-line")){
    const key=el.dataset.key;
    orderDraft.lines[Number(el.dataset.editLine)][key]=["price","cost"].includes(key)?parseAmount(el.value):key==="quantity"?Number(el.value):el.value;
  } else if(el.hasAttribute("data-line-cost")) {
    orderDraft.lines[Number(el.dataset.lineCost)].cost=el.value===""?0:parseAmount(el.value);
  } else if(el.hasAttribute("data-line-qty")) {
    orderDraft.lines[Number(el.dataset.lineQty)].quantity=el.value===""?0:Number(el.value);
  } else if(Object.hasOwn(orderDraft.fields,el.name)) {
    orderDraft.fields[el.name]=el.value;
    if(el.name==="shipping") orderDraft.manualShipping=true;
    if(el.name==="city"&&!orderDraft.manualShipping) {
      const config=orderSettings(data.prefs.orders);
      orderDraft.fields.shipping=String((config.rates[el.value]??config.ship)/100);
      el.form.elements.shipping.value=orderDraft.fields.shipping;
    }
  }
  updateDraftTotals();
});
document.addEventListener("change",event=>{
  const el=event.target,key=el.dataset.bulkRow||el.dataset.bulkPage;
  if(key) {
    const set=selected(key);
    const rows=el.dataset.bulkRow?[el]:[...document.querySelectorAll("[data-bulk-row]")].filter(input=>input.dataset.bulkRow===key);
    for(const input of rows) el.checked?set.add(input.value):set.delete(input.value);
    render();
    const fresh=[...document.querySelectorAll(el.dataset.bulkRow?"[data-bulk-row]":"[data-bulk-page]")].find(input=>input.dataset[el.dataset.bulkRow?"bulkRow":"bulkPage"]===key&&(!el.dataset.bulkRow||input.value===el.value));
    fresh?.focus({preventScroll:true});
  }
  if(el.dataset.pickId){
    const product=picker[picker.source].find(item=>(item.pickerId||item.sku)===el.dataset.pickId);
    const index=Number(el.dataset.pickVariant),choices=pickerChoices(product),choice=choices[index];
    const id=pickerChoiceKey(product,index);
    if(el.checked){
      const local=picker.local.find(item=>item.sku===choice.sku)||picker.local.find(item=>item.sku===product.sku);
      picker.selected.set(id,{sku:choice.sku,name:product.name,variant:choice.title,price:choice.price,
        cost:local?.cost??0,costMissing:!Number.isSafeInteger(local?.cost),vendor:local?.vendor||"",image:choice.image,quantity:1});
    }else picker.selected.delete(id);
    const caption=el.closest("details")?.querySelector("[data-picker-selection]");
    if(caption){
      const selectedCount=choices.filter((_,i)=>picker.selected.has(pickerChoiceKey(product,i))).length;
      caption.textContent=choices.length+" اختيار"+(selectedCount?" · "+selectedCount+" محدد":"");
    }
    updatePickerCount();
  }
});
document.addEventListener("submit",async event=>{
  const form=event.target,kind=form.dataset.form;
  if(!["create-order","order-rules","bulk"].includes(kind)) return;
  event.preventDefault();
  const values=Object.fromEntries(new FormData(form)), error=form.querySelector(".error");
  const submit=form.querySelector('[type="submit"]');
  submit.disabled=true;
  try {
    if(kind==="create-order") {
      ensure("orders","edit");
      if(orderDraft.id){
        const id=orderDraft.id;
        if(orderDraft.revision!==operationsRevision)throw Error("الأوردرات اتعدلت أثناء فتح النموذج. ارجع للأوردر وافتح التعديل تاني لمراجعة أحدث بيانات.");
        await operate("edit",{ids:[id],fields:values,lines:orderDraft.lines});
        orderDraft=null;toast("اتحفظت تعديلات الأوردر.");showOrder(id);return;
      }
      newOrder(data,values,orderDraft.lines,orderSettings(data.prefs.orders),today());
      await operate("create",{fields:values,lines:orderDraft.lines,settings:orderSettings(data.prefs.orders)});
      orderDraft=null;toast("اتحفظ الأوردر.");showOrder("GW-"+(data.seq-1));
    }
    if(kind==="order-rules") {
      const raw={...values,ship:parseAmount(values.ship),requireAlt:values.requireAlt==="on",requireEmail:values.requireEmail==="on",
        rates:Object.fromEntries(regions.flatMap((region,index)=>values["region-"+index]===""?[]:[[region,parseAmount(values["region-"+index])]]))};
      data.prefs.orders=orderSettings(raw);store();savePreferences();
      render();toast("اتحفظت إعدادات الأوردرات.");
    }
    if(kind==="bulk") {
      const key=values.view;
      const ids=[...(key==="orders"||key==="order-risk"?orderSelection:selected(key))];
      let summary="اتعدل "+number(ids.length)+" سجل.";
      if(key==="members") {
        adminData=await api("admin",{action:"bulk-members",emails:ids,role:values.role,active:values.active});
      } else if(key==="order-risk") {
        ensure("orders","edit");
        if(!risks.some(([id])=>id===values.risk)) throw Error("اختار التصنيف.");
        await operate("risk",{ids,risk:values.risk});
      } else if(["orders","stock-view","ledger-view","vendor-view"].includes(key)) {
        ensure(key==="orders"?"orders":workViews[key].section,"edit");
        await operate(key,{...values,ids});
      } else saveSheetBulk(key,ids,values);
      dialog.close();
      if(key==="orders"||key==="order-risk") orderSelection.clear();else selected(key).clear();
      render();toast(summary);
    }
  } catch(err){error.hidden=true;toast(err.message,"error");}
  finally{submit.disabled=false;}
});

const sheetEditable={
  "orders-active":[["Note","text"]],"orders-history":[["Note","text"]],
  "inventory":[["Quantity","number"],["Note","text"]],
  "ar-products":[["Price","amount"],["Disscount Price","amount"],["Notes","text"]],
  "en-products":[["Price","amount"],["Disscount Price","amount"],["Notes","text"]],
  categories:[["ملاحظات","text"]],ledger:[["ملاحظات المعاملة","text"]],funds:[["ملاحظات المعاملة","text"]],
  suppliers:[["ملاحظات","text"]],competitors:[["ملاحظات","text"]],marketplaces:[["ملاحظات","text"]]
};
function sheetBulk(key) {
  return Boolean(sheetPermission[key]&&can(sheetPermission[key],"edit")&&sheetEditable[key]?.some(([col])=>workbook[key].headers.includes(col)));
}
function sheetFieldOptions(key) {
  return sheetEditable[key].flatMap(([col,type])=>{
    const index=workbook[key].headers.indexOf(col);
    return index<0?[]:[{index,label:sheetLabel(col),type}];
  });
}
function sheetBulkFields(key) {
  if(!sheetBulk(key)) throw Error("التعديل الجماعي مش متاح للسجل ده.");
  const fields=sheetFieldOptions(key);
  return field("الحقل",select("column",fields.map(f=>[String(f.index),f.label]),String(fields[0].index)))+
    field("القيمة الجديدة",input("value",'required maxlength="250"'),"التعديل بيتحفظ في نسخة الشيت المعروضة في اللوحة.");
}
function saveSheetBulk(key,ids,values) {
  if(!sheetBulk(key)) throw Error("الدور الحالي معندوش صلاحية التعديل.");
  const column=sheetFieldOptions(key).find(f=>String(f.index)===values.column);
  if(!column) throw Error("اختار حقل للتعديل.");
  const text=values.value.trim();
  const value=column.type==="amount"?parseAmount(text)/100:column.type==="number"?Number(text):text;
  if(!text||(column.type!=="text"&&(!Number.isFinite(value)||value<0||(column.type==="number"&&!Number.isInteger(value))))) throw Error("راجع قيمة الحقل.");
  const next={...(data.sheetChanges?.[key]||{})};
  for(const id of ids) {
    if(!/^\d+$/.test(id)||!workbook[key].rows[Number(id)]) throw Error("في سجل في التحديد مبقاش موجود.");
    next[id]={...next[id],[column.index]:value};
  }
  store({...data,sheetChanges:{...data.sheetChanges,[key]:next}});
}

$("#dialog [data-act=close]").innerHTML=icon("close");
const financeUI={getData:()=>data,getRevision:()=>operationsRevision,can,esc,number,money,icon,panel,head,badge,btn,options,field,amountField,show,dialog,toast,operate,render,go};
const profitScreens=profitViews(financeUI);
const walletScreens=walletViews(financeUI);
render();
loadSession();

let validationPending=false;
document.addEventListener("invalid",event=>{
  event.preventDefault();event.target.setAttribute("aria-invalid","true");
  if(!validationPending){toast("راجع الحقول المطلوبة أو القيم المدخلة.","error");event.target.focus();validationPending=true;setTimeout(()=>{validationPending=false;},0);}
},true);
document.addEventListener("input",event=>{event.target.removeAttribute("aria-invalid");});

document.addEventListener("click",event=>{
  for(const menu of document.querySelectorAll("details.order-menu[open]")){
    if(!menu.contains(event.target)||event.target.closest("button,a"))menu.open=false;
  }
});
document.addEventListener("keydown",event=>{
  if(event.key==="Escape")for(const menu of document.querySelectorAll("details.order-menu[open]")){
    menu.open=false;menu.querySelector("summary").focus();
  }
});


document.addEventListener("error",event=>{
  if(event.target.matches?.("img[data-picker-image]"))event.target.hidden=true;
},true);
