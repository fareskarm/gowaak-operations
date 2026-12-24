import {tradingReport} from "./round-accounts.js";
import {cashPosition,principal,defaultTerms} from "./profit-agreements.js";
import {walletList,walletTypes,feeKinds,feeQuote,freshFees} from "./finance-wallets.js";
import {entryDisplay,filterLedger,walletSnapshot,dayName} from "./finance-display.js";
import {finance,pendingOrderAmount,parseAmount,today} from "./model.js";

export function walletViews(ui){
  const {getData,getRevision,can,esc,number,money,panel,head,icon,btn,options,field,amountField,show,dialog,toast,operate,render}=ui;
  const action=(title,key,value="",primary=false)=>btn(title,"","wallet-"+key,value,primary?"primary":"");
  const accountNames=()=>walletList(getData()).map(w=>w.name);
  const mayEdit=()=>can("settings","edit")&&can("finance","edit");
  const modes=[["manual","التكلفة بتتسجّل يدويًا"],["prepaid","تنفيذ وشحن مقدمًا ثم تحصيل قيمة الطلب"],["net","خصم التكلفة عند التحصيل وإضافة الفرق"]];
  const form=(kind,title,html,label)=>show(title,`<form class="controls" data-wallet-form="${kind}" data-revision="${getRevision()}">${html}<p data-wallet-error class="error" role="alert" hidden></p><div class="actions"><button type="submit" class="primary">${label}</button>${btn("رجوع","","close")}</div></form>`);
  function settings(){
    const d=getData(),list=walletList(d);
    const accountGroup=(title,wallets)=>wallets.length?`<section class="fin-card">${head(title,"")}${wallets.map(w=>{
      const feeCount=Object.values(w.fees||{}).filter(f=>f.flat||f.rate).length;
      const method=w.type==="supplier"?modes.find(([key])=>key===w.mode)?.[1]:walletTypes[w.type];
      return `<div class="fin-row"><div><strong>${esc(w.name)}</strong><small>${esc(method)} · ${feeCount?"رسوم مخصّصة":"بدون رسوم مسجّلة"}</small></div>${mayEdit()?action("تعديل","rule",w.name):""}</div>`;
    }).join("")}</section>`:"";
    return `<div class="fin fin-settings"><div class="fin-section-head"><div><h2>الحسابات والرسوم</h2><p>اختار الحساب عشان تضبط رسومه وطريقة التعامل معاه.</p></div>${mayEdit()?action("إضافة حساب","rule","",true):""}</div><div class="fin-columns">
      ${accountGroup("حسابات جواك",list.filter(w=>["cash","bank"].includes(w.type)))}${accountGroup("الموردين والمنصات",list.filter(w=>!["cash","bank"].includes(w.type)))}</div>
      <details class="fin-fold"><summary>تحصيل قديم من قبل تسجيل الأوردرات</summary><div class="fin-row"><div><strong>${money(d.opening.pending||0)}</strong><small>المتبقي من أوردرات سابقة خارج السيستم.</small></div>${mayEdit()?action("تعديل الرصيد","opening"):""}</div></details></div>`;
  }
  function editRule(name){
    const w=walletList(getData()).find(w=>w.name===name)||{name:"",type:"bank",mode:"manual",fees:freshFees()};
    const rows=Object.entries(feeKinds).map(([k,title])=>{
      const f=w.fees[k];
      return `<details class="fin-fold fin-fee"><summary>رسوم ${title}<small>${f.flat||f.rate?money(f.flat)+" + "+number(f.rate/100)+"٪":"بدون رسوم"}</small></summary><div><div class="two">${field("مبلغ ثابت بالجنيه",amountField(k+"Flat",f.flat/100,false))}${field("نسبة ٪",`<input type="number" min="0" max="100" step=".01" required name="${k}Rate" value="${f.rate/100}">`)}</div>${field("طريقة الخصم",`<select name="${k}Side">${options([["deduct","من المبلغ الواصل"],["extra","فوق المبلغ المطلوب"]],f.side)}</select>`)}</div></details>`;
    }).join("");
    form("walletRule",name?"إعدادات "+name:"إضافة حساب",
      `<input type="hidden" name="isNew" value="${name?"no":"yes"}">`+
      field("اسم الحساب",`<input name="name" maxlength="80" value="${esc(w.name)}" required ${name?"readonly":""}>`)+
      field("نوع الحساب",`<select name="type" ${name?"disabled":""}>${options(Object.entries(walletTypes),w.type)}</select>`)+
      `<div data-wallet-modes ${w.type==="supplier"?"":"hidden"}>${field("طريقة محاسبة المورد",`<select name="mode">${options(modes,w.mode)}</select>`)}</div>`+
      rows,"حفظ الحساب والرسوم");
  }
  function chooseMovement(){
    const option=(title,hint,glyph,act,value="")=>`<button type="button" class="fin-choice" data-act="${act}" data-value="${esc(value)}"><span class="fin-mark">${icon(glyph)}</span><span><strong>${title}</strong><small>${hint}</small></span></button>`;
    const daily=option("دفعت مصروف","إعلان، عيّنة أو مصروف تشغيل","order","expense")+
      option("سحبت من مورد أو منصة","زي محفظة زينك أو Paymob","withdraw","settlement")+
      option("حوّلت بين حسابين","نقلت فلوس بين حساباتك أو شحنت محفظة مورد","transfer","wallet-transfer")+
      option("حصّلت بيع من اللعبة","دخل جديد من «مين في الشلة؟»","wallet","sale");
    const capital=option("ضفت فلوس لجواك","إيداع من رأس مال البراند","add","wallet-deposit")+
      option("سحبت من رأس مال جواك","مبلغ خرج من فلوس البراند","withdraw","wallet-withdraw");
    const funders=(getData().agreements||defaultTerms()).funders;
    show("إيه اللي حصل؟",`<div class="fin fin-chooser">${daily}<details class="fin-fold"><summary>رأس المال وتمويل المموّلين</summary><div>${capital}${funders.length?option("فلوس المموّل","استلام تمويل، ردّ أصله أو تسجيل رصيده القديم","users","profit-capital"):""}</div></details></div>`);
  }
  function moveForm(type="transfer",preset=""){
    const labels={transfer:"تسجيل تحويل وصل",deposit:"إيداع من رأس مال جواك",withdraw:"سحب من رأس مال جواك",reconcile:"مطابقة رصيد حساب"};
    const names=accountNames(),source=preset||names.find(n=>n==="البنك")||names[0],target=names.find(n=>n!==source);
    const fromLabel=type==="reconcile"?"الحساب":"من حساب",toLabel=type==="deposit"?"الحساب اللي استلم":"إلى حساب";
    const noteHint=type==="reconcile"?"مثلاً رصيد أول المدة حسب الكشف":"مثلاً تحويل من البنك لمحفظة زينك";
    form("walletMovement",labels[type],
      `<input type="hidden" name="type" value="${type}">`+
      `<div class="two fin-accounts"><label data-src>${fromLabel}<select name="source">${options(names,source)}</select></label><label data-dest>${toLabel}<select name="target">${options(names,type==="deposit"?source:target)}</select></label></div>`+
      field(type==="reconcile"?"الرصيد الفعلي في الكشف بالجنيه":"المبلغ بالجنيه",'<input type="number" name="amount" step=".01" max="9999999.99" required inputmode="decimal">')+
      (type==="reconcile"?"":'<details data-fee class="fin-fold"><summary>تعديل الرسوم لهذه الحركة</summary><div><label>الرسوم الفعلية بالجنيه<input name="fee" type="number" min="0" step=".01" placeholder="حسب إعدادات الحساب"></label></div></details>')+
      '<p data-quote class="wallet-quote" aria-live="polite"></p>'+field(type==="reconcile"?"سبب المطابقة":"بيان الحركة",`<input name="note" maxlength="180" required placeholder="${noteHint}">`),type==="reconcile"?"حفظ الرصيد":"تسجيل الحركة");
    updateMove(dialog.querySelector("[data-wallet-form]"));
  }
  function updateMove(el){
    const d=getData(),type=el.elements.type.value,source=el.elements.source.value,target=el.elements.target.value;
    const account=type==="deposit"?target:source;
    el.querySelector("[data-src]").hidden=type==="deposit";el.querySelector("[data-dest]").hidden=!["deposit","transfer"].includes(type);
    const recon=type==="reconcile";
    el.elements.amount.min=recon?"-9999999.99":".01";
    const box=el.querySelector("[data-quote]");
    if(recon){box.textContent="الرصيد المسجّل "+money(finance(d).accounts[account]||0)+" · اكتب رصيد الكشف الفعلي وسجّل سبب الفرق.";return;}
    if(type==="transfer"&&source===target){box.textContent="اختار حساب استلام مختلف عن حساب المصدر.";return;}
    if(!el.elements.amount.value){box.textContent=type==="deposit"?"الإيداع يزود رصيد الحساب. رسومه بس تدخل في حساب ربح الراوند.":"رصيد "+source+" حاليًا "+money(finance(d).accounts[account]||0);return;}
    try{
      const q=feeQuote(walletList(d).find(w=>w.name===account),type,parseAmount(el.elements.amount.value),el.elements.fee.value===""?null:parseAmount(el.elements.fee.value));
      const outcome=type==="transfer"?`يخرج من ${source} ${money(q.gross)} · يوصل إلى ${target} ${money(q.net)}`:type==="deposit"?`يدخل ${target} ${money(q.net)}`:`يخرج من ${source} ${money(q.gross)} · المستلم ياخد ${money(q.net)}`;
      const blocked=type!=="deposit"&&(d.withdrawals||[]).some(w=>w.source===source&&w.state==="pending");
      const lowBalance=type!=="deposit"&&(finance(d).accounts[source]||0)<q.gross;
      box.textContent=blocked?"فيه طلب سحب معلّق من "+source+". أكّد استلامه أو الغيه الأول.":lowBalance?"المبلغ والرسوم أكبر من رصيد "+source+".":outcome+" · الرسوم "+money(q.fee);
    }catch(err){box.textContent=err.message;}
  }
  function accountTab(key){
    return "#finance?view=wallets&section="+key;
  }
  function home(s,outcome){
    const cash=`<article class="fin-metric fin-cash-metric"><div class="fin-metric-title"><span class="fin-mark">${icon("wallet")}</span><h2>في البنك والخزنة والمحافظ</h2></div>
      <div class="fin-metric-number"><strong>${number(s.cash/100)}</strong> <small>ج.م</small></div>
      <a class="fin-text-link" href="${accountTab("cash")}">تفاصيل الرصيد</a></article>`;
    const locations=s.external.filter(w=>w.balance!==0).map(w=>`<div class="fin-row"><span>${esc(w.name)}</span><strong class="${w.balance<0?"fin-negative":""}">${w.balance<0?"عليك ":""}${money(Math.abs(w.balance))}</strong></div>`).join("");
    const amounts=`<details class="fin-fold fin-pockets"><summary>باقي فلوسي فين؟</summary><div>
      <a class="fin-pocket-row" href="${accountTab("external")}"><span>عند الموردين والمنصات</span><strong>${money(s.credit)}</strong></a>
      ${locations?`<div class="fin-location-rows">${locations}</div>`:""}
      <a class="fin-pocket-row" href="${accountTab("pending")}"><span>مستني التحصيل</span><strong>${money(s.pending)}</strong></a>
      <a class="fin-pocket-row" href="${accountTab("stock")}"><span>قيمة البضاعة في المخزن <small>بتكلفتها</small></span><strong>${money(s.stockValue)}</strong></a></div></details>`;
    const history=`<details class="fin-fold"><summary>الرسم البياني والتقارير</summary><div>${outcome.chart}<nav class="fin-inline-links" aria-label="تقارير الحسابات"><a href="#finance?view=brand-month">حساب البراند بالشهر</a><a href="#finance?view=game-month">حساب اللعبة بالشهر</a><a href="#finance?view=funds">سجل التمويل</a></nav></div></details>`;
    const setup=can("finance","edit")?`<details class="fin-fold"><summary>بداية الاستخدام وتسجيل الأرصدة الحالية</summary><div class="fin-setup"><p>١. افتح الحساب واختار «مطابقة الرصيد»، واكتب الرقم اللي في كشفه.</p><a class="fin-text-link" href="${accountTab("cash")}">افتح أرصدة جواك</a><p>٢. لو جزء من الرصيد يخص مموّل، سجّل حقّه مرة واحدة من «رصيد أول المدة موجود بالفعل».</p><a class="fin-text-link" href="#finance?view=funds">افتح سجل التمويل</a></div></details>`:"";
    return `<div class="fin-overview">${cash}${outcome.card}</div>${withdrawalList(true)}${amounts}
      <div class="fin-home-tools"><a class="fin-text-link" href="#finance?view=ledger">سجل الحركات</a>${history}${setup}</div>`;
  }
  function withdrawalList(overview=false){
    const requests=getData().withdrawals||[],pending=requests.filter(r=>r.state==="pending");
    if(overview&&!pending.length)return "";
    const edit=can("finance","edit");
    const row=r=>{
      const waiting=r.state==="pending",net=money(r.gross-r.fee);
      const status=waiting?"مستني الوصول":r.state==="received"?"وصل":"اتلغى";
      return `<div class="fin-row fin-request"><div><strong>سحب ${esc(r.source)} · ${status}</strong>
        <small>${net} إلى ${esc(r.account)}${r.fee?" · رسوم "+money(r.fee):""} · ${esc(dayName(r.date))}</small></div>
        ${waiting&&edit?`<div class="actions">${btn("وصلت","check","received",r.id,"fin-receive")}${overview?"":btn("إلغاء الطلب","","cancel-withdrawal",r.id,"link")}</div>`:""}</div>`;
    };
    const past=overview?[]:requests.filter(r=>r.state!=="pending");
    return `<section class="fin-card fin-pending">${head(overview?"سحوبات مستنية الوصول":"طلبات السحب","",!overview&&edit?btn("تسجيل سحب","wallet","settlement"):"")}
      ${pending.map(row).join("")||'<p class="fin-empty">مفيش طلب سحب مستني الاستلام.</p>'}
      ${past.length?`<details class="fin-fold"><summary>طلبات سحب سابقة (${number(past.length)})</summary>${past.map(row).join("")}</details>`:""}</section>`;
  }
  function accounts(s){
    const sections=[["cash","حسابات جواك"],["external","الموردين والمنصات"],["pending","التحصيل والسحب"],["stock","المخزون"]];
    const requested=new URLSearchParams(location.hash.split("?")[1]).get("section");
    const key=sections.some(([k])=>k===requested)?requested:"cash";
    const tabs=`<nav class="fin-tabs" aria-label="أنواع الأرصدة">${sections.map(([k,t])=>`<a href="${accountTab(k)}" ${key===k?'aria-current="page"':""}>${t}</a>`).join("")}</nav>`;
    const d=getData();
    if(key==="stock"){
      const rows=s.stock.map(l=>`<div class="fin-row"><span><strong>${esc(l.name)}</strong><small>${number(l.quantity)} قطعة</small></span><strong>${money(l.value)}</strong></div>`).join("");
      return tabs+`<section class="fin-card">${head("البضاعة الموجودة في المخزن","قيمة القطع المتاحة لإعادة البيع بسعر تكلفتها.",can("inventory")?'<a class="fin-text-link" href="#inventory">افتح المخزون</a>':"")}<div class="fin-balance-total"><span>إجمالي قيمة المخزون</span><strong>${money(s.stockValue)}</strong></div>${rows||'<p class="fin-empty">مفيش قطع متاحة لإعادة البيع.</p>'}</section>`;
    }
    if(key==="pending"){
      const unpaid=d.opening.pending||0;
      const orders=s.awaiting.map(o=>`<div class="fin-row">${can("orders")?`<a class="fin-text-link" href="#orders?record=${encodeURIComponent(o.id)}">أوردر <bdi>${esc(o.id)}</bdi></a>`:`<span>أوردر <bdi>${esc(o.id)}</bdi></span>`}<strong>${money(pendingOrderAmount(o))}</strong></div>`).join("");
      const initial=unpaid?`<div class="fin-row"><span>تحصيل قديم من قبل تسجيل الأوردرات</span><strong>${money(unpaid)}</strong></div>`:"";
      return tabs+`<section class="fin-card">${head("فلوس لسه هتتحصّل","من وقت تسليم الأوردر لحد تسجيل التحصيل.")}<div class="fin-balance-total"><span>إجمالي التحصيل المعلّق</span><strong>${money(s.pending)}</strong></div>${orders||initial?`<details class="fin-fold"><summary>مصدر المبلغ المعلّق</summary>${orders}${initial}</details>`:'<p class="fin-empty">كل الأوردرات المسلّمة متسوّية.</p>'}</section>`+withdrawalList();
    }
    const outside=key==="external",wallets=outside?s.external:s.own;
    const bal=w=>`<button class="fin-account-row" type="button" data-act="wallet-detail" data-value="${esc(w.name)}"><span class="fin-mark">${icon(outside?(w.type==="supplier"?"truck":"shop"):"wallet")}</span><span class="fin-account-name"><strong>${esc(w.name)}</strong><small>${esc(walletTypes[w.type])}</small></span><span class="fin-account-value ${w.balance<0?"fin-negative":""}">${w.balance<0?"عليك ":""}${money(Math.abs(w.balance))}</span></button>`;
    const sums=outside?`<div class="fin-balance-total"><span>أرصدة لصالحك</span><strong>${money(s.credit)}</strong></div>${s.debt?`<div class="fin-row"><span>مبالغ عليك للموردين أو المنصات</span><strong class="fin-negative">${money(s.debt)}</strong></div>`:""}`:`<div class="fin-balance-total"><span>إجمالي أرصدة جواك</span><strong>${money(s.cash)}</strong></div>`;
    return tabs+`<section class="fin-card">${head(outside?"فلوسك عند كل جهة":"البنك والخزنة والمحافظ","اختار حساب عشان تشوف كشفه أو تطابق رصيده.",mayEdit()?action("إضافة حساب","rule"):"")}${sums}<div>${wallets.map(bal).join("")}</div></section>`+
      (!outside?`<details class="fin-fold"><summary>كام متاح لصرف أرباح؟</summary>${moneyAvailable()}</details>`:"")+
      (can("settings")?'<a class="fin-text-link" href="#settings?area=wallet-rules">إعدادات الحسابات والرسوم</a>':"");
  }
  function monthly(activity){
    const params=new URLSearchParams(location.hash.split("?")[1]),selected=params.get("month")||today().slice(0,7);
    const month=/^\d{4}-(0[1-9]|1[0-2])$/.test(selected)?selected:today().slice(0,7);
    const r=tradingReport(getData(),{month,activity,daily:true});
    const lines=[["مبيعات محصّلة",r.sales],["عربون محتفظ بيه",r.keptDeposits],["تكلفة القطع المباعة",-r.goods],["شحن الأوردرات الناجحة",-r.shipping],["خسارة المرتجعات",-r.returnLoss],["مصاريف التشغيل",-r.expenses],["رسوم",-r.fees]];
    const visible=lines.filter(([,n])=>n);
    return `<section class="fin-card">${head("نتيجة الشهر","حسب تاريخ التحصيل أو المصروف.",field("الشهر",`<input type="month" data-finance-month value="${esc(month)}">`))}
      <div class="fin-balance-total"><span>${r.net<0?"صافي الخسارة":"صافي المكسب"}</span><strong>${money(Math.abs(r.net))}</strong></div>
      ${visible.map(([k,n])=>`<div class="fin-row"><span>${k}</span><strong>${money(n)}</strong></div>`).join("")}
      ${r.days.length?`<details class="fin-fold"><summary>الحركات اللي أثّرت في النتيجة</summary>${r.days.flatMap(day=>day.items.map(i=>`<div class="fin-row"><div><strong>${esc(i.label)}</strong><small>${esc(dayName(day.day))}</small></div><strong>${money(i.amount)}</strong></div>`)).join("")}</details>`:'<p class="fin-empty">مفيش حركات مؤثّرة على الربح في الشهر ده.</p>'}</section>`;
  }
  function fundingHistory(){
    const d=getData(),funders=(d.agreements||defaultTerms()).funders;
    return `<section class="fin-card">${head("المبلغ اللي يرجع لكل مموّل","حسب اللي اتستلم واللي اتردّ من أصل التمويل.",can("finance","edit")&&funders.length?btn("تسجيل حركة تمويل","wallet","profit-capital"):"")}
      ${funders.map(f=>`<div class="fin-row"><strong>${esc(f.name)}</strong><strong>${money(principal(d,f.id))}</strong></div>`).join("")||'<p class="fin-empty">لسه مفيش مموّلين متسجلين.</p>'}
      ${can("settings")?'<a class="fin-text-link" href="#settings?area=agreements">إعدادات الشركاء والمموّلين</a>':""}</section>
      <section class="fin-card">${head("حركات التمويل وصرف الأرباح","")}${ledgerRows(filterLedger(d.entries.filter(e=>e.partyId&&e.financeType)))}</section>`;
  }
  function moneyAvailable(){
    const p=cashPosition(getData());
    const rows=[["الأرصدة الموجبة في البنك والخزنة والمحافظ",p.cash],["مطلوب للحسابات اللي عليها فلوس",p.debts],["مبالغ محجوزة للعملاء",p.advances],["أصل تمويل مستحق",p.funding]];
    return `<div>${rows.map(([k,n])=>`<div class="fin-row"><span>${k}</span><strong>${money(n)}</strong></div>`).join("")}<div class="fin-row"><strong>السيولة بعد حجز المستحقات</strong><strong>${money(p.available)}</strong></div><div class="fin-row"><span>أرباح معتمدة لسه متصرفتش</span><strong>${money(p.due)}</strong></div><a class="fin-text-link" href="#finance?view=distribution">مراجعة أنصبة الراوند</a></div>`;
  }
  function ledgerRows(entries,account){
    if(!entries.length)return '<p class="fin-empty">مفيش حركات مسجّلة هنا لحد دلوقتي.</p>';
    return `<ul class="fin-ledger">${entries.map(e=>{
      const row=entryDisplay(e,account);
      const parties=e.kind==="settlement"?"من "+(e.source||"—")+" إلى "+(e.account||"—"):e.account==="أول المدة"?e.category:e.account||e.category;
      const glyph={in:"deposit",out:"withdraw",transfer:"transfer",memo:"order"}[row.type];
      const signed=row.sign<0?"−":row.sign>0?"+":"";
      return `<li class="fin-entry fin-${row.type}"><span class="fin-mark">${icon(glyph)}</span><div><strong>${esc(e.label||e.category||row.label)}</strong><small>${esc(parties)} · <time datetime="${esc(e.date)}">${esc(dayName(e.date))}</time>${e.fee?" · رسوم "+money(e.fee):""}</small></div><span class="fin-entry-value"><bdi dir="rtl"><bdi dir="ltr">${signed}${number(row.amount/100)}</bdi> ج.م</bdi><small>${row.label}</small></span></li>`;
    }).join("")}</ul>`;
  }
  function details(name){
    const d=getData(),wallet=walletList(d).find(w=>w.name===name);
    if(!wallet)return;
    const bal=finance(d).accounts[name]||0,rows=filterLedger(d.entries,{account:name}),edit=can("finance","edit");
    const pending=(d.withdrawals||[]).find(w=>w.source===name&&w.state==="pending");
    const external=!["cash","bank"].includes(wallet.type);
    const withdrawal=edit&&external&&bal>0&&!pending?btn("طلب سحب","wallet","settlement",name):"";
    show("كشف حساب "+name,`<div class="fin fin-statement"><div class="fin-balance-total"><span>${bal<0?"المبلغ اللي عليك":"الرصيد المسجّل"}</span><strong>${money(Math.abs(bal))}</strong></div>
      ${pending?`<a class="fin-text-link" data-fin-nav href="${accountTab("pending")}">متابعة طلب السحب المعلّق</a>`:""}
      ${edit?`<div class="actions">${action("مطابقة الرصيد","reconcile",name)}${!pending?action("تسجيل تحويل","from",name):""}${withdrawal}</div>`:""}
      <h3>آخر حركات الحساب</h3>${ledgerRows(rows.slice(0,5),name)}<a class="fin-text-link" data-fin-nav href="#finance?view=ledger&account=${encodeURIComponent(name)}">عرض كشف الحركات بالكامل</a></div>`);
  }
  function ledgerResult(d,filters,limit){
    const rows=filterLedger(d.entries,filters);
    const reset=filters.account||filters.type||filters.query?.trim()?'<button type="button" class="link" data-reset-entries>مسح الفلاتر</button>':"";
    if(!rows.length)return `<p class="fin-empty" role="status">${d.entries.length?"مفيش حركة مطابقة لاختياراتك.":"الحركات هتظهر هنا بعد أول تسجيل."}</p>${reset}`;
    return `<p class="fin-results-count" role="status">${number(rows.length)} حركة ${reset}</p>${ledgerRows(rows.slice(0,limit),filters.account)}${rows.length>limit?'<button type="button" data-more-entries>عرض حركات أقدم</button>':""}`;
  }
  function ledger(){
    const d=getData(),names=accountNames(),wanted=new URLSearchParams(location.hash.split("?")[1]).get("account");
    const account=names.includes(wanted)?wanted:"";
    return `<section class="fin-card" data-fin-ledger data-limit="20"><div class="fin-ledger-filters"><label>دور على حركة<input type="search" data-ledger-search placeholder="البيان أو رقم الأوردر"></label><label>الحساب<select data-ledger-account>${options([["","كل الحسابات"],...names],account)}</select></label><label>نوع الحركة<select data-ledger-type>${options([["","كل الحركات"],["in","فلوس دخلت"],["out","فلوس خرجت"],["transfer","تحويل بين حسابين"],["memo","بيان تكلفة أو رصيد"]],"")}</select></label></div><div data-wallet-ledger>${ledgerResult(d,{account},20)}</div></section>`;
  }
  function refreshLedger(el,more=false){
    const area=el.closest("[data-fin-ledger]");if(!area)return;
    const filters={query:area.querySelector("[data-ledger-search]").value,account:area.querySelector("[data-ledger-account]").value,type:area.querySelector("[data-ledger-type]").value};
    const limit=more?Number(area.dataset.limit)+20:20;
    area.dataset.limit=String(limit);
    const displayed=area.querySelector("[data-wallet-ledger]");
    displayed.innerHTML=ledgerResult(getData(),filters,limit);
    if(more){const row=displayed.querySelectorAll("li")[limit-20];if(row){row.tabIndex=-1;row.focus({preventScroll:true});}}
  }
  document.addEventListener("input",e=>{
    if(e.target.matches("[data-ledger-search]"))refreshLedger(e.target);
    const el=e.target.closest("[data-wallet-form]");if(el?.dataset.walletForm==="walletMovement")updateMove(el);
  });
  document.addEventListener("change",e=>{
    if(e.target.matches("[data-ledger-account],[data-ledger-type]"))refreshLedger(e.target);
    if(e.target.matches("[data-finance-month]")&&e.target.value){
      const qs=new URLSearchParams(location.hash.split("?")[1]);qs.set("month",e.target.value);ui.go("finance?"+qs.toString());return;
    }
    const el=e.target.closest("[data-wallet-form]");if(!el)return;
    if(el.dataset.walletForm==="walletMovement")updateMove(el);
    else if(e.target.name==="type")el.querySelector("[data-wallet-modes]").hidden=e.target.value!=="supplier";
  });
  document.addEventListener("click",e=>{
    if(e.target.closest("[data-more-entries]"))refreshLedger(e.target,true);
    if(e.target.closest("[data-reset-entries]")){
      const area=e.target.closest("[data-fin-ledger]");
      const search=area.querySelector("[data-ledger-search]");
      search.value="";area.querySelector("[data-ledger-account]").value="";area.querySelector("[data-ledger-type]").value="";
      refreshLedger(search);search.focus();
    }
    if(e.target.closest("[data-fin-nav]")&&dialog.open)dialog.close();
    const t=e.target.closest('[data-act^="wallet-"]');if(!t)return;
    const a=t.dataset.act.slice(7),v=t.dataset.value;
    if(a==="detail"&&can("finance"))details(v);
    if(a==="move"&&can("finance","edit"))chooseMovement();
    if(["transfer","deposit","withdraw","from","reconcile"].includes(a)&&can("finance","edit"))moveForm(a==="from"?"transfer":a,v);
    if(a==="rule"&&mayEdit())editRule(v);
    if(a==="opening"&&mayEdit())form("walletPendingOpening","تحصيل أول المدة",
      field("المتبقي من التحصيل القديم بالجنيه",amountField("amount",(getData().opening.pending||0)/100,false))+
      field("سبب التعديل",'<input name="note" maxlength="180" required>')+
      '<small>مبالغ الأوردرات الموجودة بالفعل بتدخل التحصيل المعلّق تلقائيًا.</small>',"حفظ الرصيد");
  });
  document.addEventListener("submit",async e=>{
    const el=e.target,kind=el.dataset.walletForm;if(!kind)return;e.preventDefault();
    const submit=el.querySelector('[type="submit"]');if(submit.disabled)return;submit.disabled=true;
    const error=el.querySelector("[data-wallet-error]");error.hidden=true;
    try{
      if(Number(el.dataset.revision)!==getRevision())throw Error("البيانات اتغيّرت. افتح النموذج من جديد.");
      const v=Object.fromEntries(new FormData(el));
      if(kind==="walletRule"){
        v.isNew=v.isNew==="yes";v.type=el.elements.type.value;
        v.fees=Object.fromEntries(Object.keys(feeKinds).map(k=>[k,{flat:parseAmount(v[k+"Flat"]),rate:parseAmount(v[k+"Rate"]),side:v[k+"Side"]}]));
      }else if(kind==="walletPendingOpening")v.amount=parseAmount(v.amount);
      else{
        if(v.type==="reconcile"&&String(v.amount).startsWith("-"))v.amount=-parseAmount(v.amount.slice(1));else v.amount=parseAmount(v.amount);
        v.fee=v.fee==null||v.fee===""?null:parseAmount(v.fee);
      }
      await operate(kind,v);dialog.close();render();toast("اتسجّل بنجاح.");
    }catch(err){error.textContent=err.message;error.hidden=false;}
    finally{submit.disabled=false;}
  });
  return {settings,home,accounts,ledger,monthly,fundingHistory};
}
