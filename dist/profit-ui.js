import {defaultTerms,validateTerms,roundAgreement,roundResult,cashPosition,principal,pendingPrincipal,paidShare} from "./profit-agreements.js";
import {tradingReport} from "./round-accounts.js";
import {roundName,dayName} from "./finance-display.js";
import {finalStates} from "./order-flow.js";
import {liquidNames} from "./finance-wallets.js";
import {parseAmount,statuses} from "./model.js";

export function profitViews(ui){
  const {getData,getRevision,can,esc,number,money,panel,head,icon,btn,options,field,amountField,show,dialog,toast,operate,render,go}=ui;
  const pct=bps=>number(bps/100)+"٪";
  const currentTerms=()=>getData().agreements||defaultTerms();
  const mayEditTerms=()=>can("settings","edit")&&can("finance","edit");
  const roundLink="#finance?view=distribution";
  const termsLink='<a class="fin-text-link" href="#settings?area=agreements">اتفاقات الشركاء والمموّلين</a>';
  const sumRetained=terms=>terms.partners.reduce((n,p)=>n+p.retained,0);
  const funderRule=f=>f.mode==="capital"?"حسب حصته في تمويل الراوند":pct(f.rate)+" من صافي ربح الراوند";
  const personRow=(name,meta,value)=>`<div class="row"><div><strong>${esc(name)}</strong><small>${esc(meta)}</small></div><strong class="number-value">${value}</strong></div>`;
  const params=()=>new URLSearchParams(location.hash.split("?")[1]||"");
  const selectedRound=()=>roundAgreement(getData(),params().get("round")||getData().round);
  const numberInput=(key,value,max=100)=>`<input data-key="${key}" type="number" min="0" max="${max}" step="0.01" inputmode="decimal" dir="ltr" value="${esc(value)}" required>`;
  const act=(label,key,value="",primary=false)=>btn(label,"","profit-"+key,value,primary?"primary":"");
  function summary(terms){
    const list=[...terms.partners.map(p=>({name:p.name,value:p.base-p.retained})),{name:"جواك",value:sumRetained(terms)}];
    return `<div class="profit-split">${list.map((r,i)=>`<div class="profit-share"><i class="profit-dot color-${i%5}" aria-hidden="true"></i><span>${esc(r.name)}</span><strong>${pct(r.value)}</strong></div>`).join("")}</div>
    <div class="split-track" aria-hidden="true">${list.filter(r=>r.value>0).map((r)=>`<i class="color-${list.indexOf(r)%5}" style="flex:${r.value}"></i>`).join("")}</div>`;
  }
  function settings(){
    const t=currentTerms(),edit=mayEditTerms();
    const partnerTools=edit?act("تعديل نسب الشركاء","terms","partners"):"";
    const funderTools=edit?act("تعديل المموّلين","terms","funders"):"";
    return `<div class="fin fin-settings profit-area"><section class="fin-card">${head("توزيع الربح بين الشركاء وجواك","دي نسب الباقي بعد ما يتحسب ربح المموّلين.",partnerTools)}${summary(t)}
      <details class="fin-fold"><summary>النسب دي اتحسبت إزاي؟</summary>${t.partners.map(p=>personRow(p.name,`حصته الأصلية ${pct(p.base)} · سايب لجواك ${number(p.retained/100)} نقطة`,pct(p.base-p.retained))).join("")}</details>${edit?act("إضافة شريك","terms","partner"):""}</section>
      <section class="fin-card">${head("اتفاقات المموّلين","المموّل له أصل يرجع له، وربح حسب اتفاقه لما الراوند يكسب. الخسارة على جواك.",funderTools)}${t.funders.map(f=>personRow(f.name,funderRule(f),money(principal(getData(),f.id))+" أصل مستحق")).join("")||'<p class="fin-empty">لسه مفيش مموّلين.</p>'}${edit?act("إضافة مموّل","terms","funder"):""}</section>
      <a class="fin-text-link" href="${roundLink}">الرجوع لتقفيلة الراوند</a></div>`;
  }
  function partnerInput(p){
    return `<div class="profit-contract-row" data-person="partner" data-id="${esc(p.id)}">
      ${field("اسم الشريك",`<input data-key="name" value="${esc(p.name)}" maxlength="80" required>`)}
      ${field("النسبة الأصلية ٪",numberInput("base",p.base/100))}
      ${field("نقاط لجواك",numberInput("retained",p.retained/100))}
      <span class="final-share"><small>الصافي</small><output data-final>${pct(p.base-p.retained)}</output></span>
      <button type="button" data-contract-remove aria-label="إزالة الشريك">إزالة</button>
    </div>`;
  }
  function funderInput(f){
    return `<div class="profit-contract-row funder-row" data-person="funder" data-id="${esc(f.id)}">
    ${field("اسم المموّل",`<input data-key="name" value="${esc(f.name)}" maxlength="80" required>`)}
    ${field("طريقة حساب مكسبه",`<select data-key="mode">${options([["capital","حسب نسبة التمويل المستخدم"],["fixed","نسبة متفق عليها من صافي الربح"]],f.mode)}</select>`)}
    <label data-rate-wrap ${f.mode==="fixed"?"":"hidden"}>نسبة الربح ٪${numberInput("rate",f.rate/100)}</label>
    <button type="button" data-contract-remove aria-label="إزالة المموّل">إزالة</button></div>`;
  }
  function form(kind,round,body,submit){
    return `<form class="controls profit-form" data-profit-form="${kind}" data-round="${esc(round||"")}" data-revision="${getRevision()}">${body}
      <p class="error" role="alert" data-profit-error hidden></p><div class="actions"><button class="primary" type="submit">${submit}</button>${btn("رجوع","","close")}</div></form>`;
  }
  function addPerson(el,type){
    const id=crypto.randomUUID();
    const html=type==="partner"?partnerInput({id,name:"",base:0,retained:0}):funderInput({id,name:"",mode:"capital",rate:0});
    const area=el.querySelector(`[data-list="${type}"]`);area.insertAdjacentHTML("beforeend",html);area.lastElementChild.querySelector("input").focus();
    syncInputs(el);
  }
  function termsForm(section){
    const t=currentTerms(),funders=["funder","funders"].includes(section);
    const partnerList=`<p class="hint">ابدأ بنسبة كل شريك، وبعدها اكتب عدد النقاط اللي هيسيبها لجواك. الصافي بيتحسب فورًا.</p>
      <div data-list="partner">${t.partners.map(partnerInput).join("")}</div>
      <div class="actions"><button type="button" data-contract-add="partner">إضافة شريك</button><span data-total role="status"></span></div>
      ${field("الأنشطة اللي تدخل في ربح الراوند",`<select name="scope">${options([["brand","البراند"],["all","البراند واللعبة"]],t.includeGame?"all":"brand")}</select>`)}`;
    const funderList=`<p class="hint">اختار لكل مموّل نصيب حسب المبلغ اللي اشتغل في الراوند، أو نسبة اتفقتوا عليها من صافي المكسب.</p>
      <div data-list="funder">${t.funders.map(funderInput).join("")}</div><div class="actions"><button type="button" data-contract-add="funder">إضافة مموّل</button></div>`;
    show(funders?"اتفاقات المموّلين":"نسب الشركاء وجواك",form("profitTerms",getData().round,(funders?funderList:partnerList)+
      '<small>الحفظ يطبّق الاتفاق على الراوند المفتوح والراوندات الجديدة.</small>',"حفظ الاتفاق"));
    const el=dialog.querySelector("[data-profit-form]");
    if(section==="partner"||section==="funder")addPerson(el,section);else syncInputs(el);
  }
  function readTerms(el){
    const existing=currentTerms();
    const value=(row,k)=>row.querySelector(`[data-key="${k}"]`).value;
    const bps=(row,k)=>Math.round(Number(value(row,k))*100);
    const partners=el.querySelector('[data-list="partner"]')?Array.from(el.querySelectorAll('[data-person="partner"]'),row=>({id:row.dataset.id,name:value(row,"name"),base:bps(row,"base"),retained:bps(row,"retained")})):existing.partners;
    const funders=el.querySelector('[data-list="funder"]')?Array.from(el.querySelectorAll('[data-person="funder"]'),row=>({id:row.dataset.id,name:value(row,"name"),mode:value(row,"mode"),rate:bps(row,"rate")})):existing.funders;
    return {includeGame:el.elements.scope?el.elements.scope.value==="all":existing.includeGame,partners,funders};
  }
  function syncInputs(el){
    if(el.dataset.profitForm==="profitTerms"){
      const t=readTerms(el);
      el.querySelectorAll('[data-person="partner"]').forEach((row,i)=>{row.querySelector("[data-final]").value=pct(t.partners[i].base-t.partners[i].retained);});
      el.querySelectorAll('[data-person="funder"]').forEach((row,i)=>{
        const fixed=t.funders[i].mode==="fixed";row.querySelector("[data-rate-wrap]").hidden=!fixed;row.querySelector('[data-key="rate"]').disabled=!fixed;
      });
      const total=t.partners.reduce((n,p)=>n+p.base,0);
      const label=el.querySelector("[data-total]");if(!label)return;label.textContent=`الإجمالي ${pct(total)} · حصة جواك ${pct(sumRetained(t))}`;
      label.classList.toggle("profit-error",total!==10000);
    }
    if(el.dataset.profitForm==="fundingMovement"){
      const opening=el.elements.type.value==="capital-opening";
      el.elements.account.closest("label").hidden=opening;el.elements.account.disabled=opening;
      const id=el.elements.partyId.value;
      el.querySelector("[data-principal-balance]").textContent="أصل التمويل المستحق حاليًا "+money(principal(getData(),id));
    }
  }
  function fundingForm(r){
    show("التمويل المستخدم في الراوند",form("roundFunding",r.id,
      `<p class="hint">اكتب اللي استخدمته فعلاً في راوند <bdi>${esc(r.id)}</bdi>. تخصيص المبلغ هنا بيحدد نصيب الربح. حركة دخول الفلوس أو ردّها تتسجّل من «حركة تمويل».</p>`+
      field("تمويل جواك المستخدم بالجنيه",amountField("brandCapital",r.brandCapital/100,false))+
      r.terms.funders.map(f=>field("تمويل "+esc(f.name)+" المستخدم",amountField("cap-"+f.id,(r.capital[f.id]||0)/100,false),"الأصل المتاح للراوند "+money(principal(getData(),f.id,r.id)))).join(""),"تأكيد التمويل"));
  }
  function capitalForm(id,type="capital-in"){
    const parties=currentTerms().funders;
    if(!parties.length)throw Error("أضف مموّل من إعدادات الاتفاق الأول.");
    show("حركة أصل التمويل",form("fundingMovement",getData().round,
      field("المموّل",`<select name="partyId">${options(parties.map(p=>[p.id,p.name]),id||parties[0].id)}</select>`)+
      '<p class="hint" data-principal-balance></p>'+
      field("الحركة",`<select name="type">${options([["capital-in","استلمت تمويل جديد"],["capital-out","ردّيت أصل التمويل"],["capital-opening","رصيد أول المدة موجود بالفعل"]],type)}</select>`)+
      field("المبلغ بالجنيه",amountField("amount",null))+field("الحساب",`<select name="account">${options(liquidNames(getData()),"البنك")}</select>`)+
      '<small>رصيد أول المدة يسجّل حق المموّل من فلوس موجودة بالفعل. التحصيل الفعلي أو الردّ بيعمل حركة على الحساب المختار.</small>',"تسجيل الحركة"));
    syncInputs(dialog.querySelector("[data-profit-form]"));
  }
  function closeForm(r){
    const result=roundResult(getData(),r);
    if(!r.reviewed)throw Error("افتح «التمويل المستخدم» وأكّد المبالغ الأول.");
    if(result.trading.openOrders)throw Error("فيه "+number(result.trading.openOrders)+" أوردر مفتوح في الراوند.");
    const d=getData(),position=cashPosition(d);
    const pending=(d.withdrawals||[]).filter(w=>w.state==="pending").reduce((n,w)=>n+w.gross,0);
    show("اعتماد تقفيلة الراوند",form("closeDistribution",r.id,
      `<p>هتعتمد نتيجة راوند <bdi>${esc(r.id)}</bdi> وتحفظ الاتفاق والأرقام دي في سجل التقفيلات.</p>`+
      personRow("صافي الراوند","بعد التكاليف والتسويات",money(result.split.net))+
      personRow("أرباح المموّلين","حسب اتفاق كل مموّل",money(result.split.funderTotal))+
      personRow("المتبقي للتوزيع","الشركاء وحصة جواك",money(result.split.pool))+
      personRow("سيولة متاحة للدفع","بعد حجز أصل التمويل ومستحقات العملاء والمديونيات",money(position.available))+
      (pending?personRow("طلبات سحب قيد التنفيذ","لسه في حساب المصدر",money(pending)):"")+
      `<small>صرف الأنصبة يتسجّل عند الدفع الفعلي.</small>`,"اعتماد التقفيلة"));
  }
  function payForm(r,id){
    const party=[...r.closed.split.partners,...r.closed.split.funders].find(p=>p.id===id);
    const remaining=party.amount-paidShare(getData(),r.id,id);
    if(pendingPrincipal(getData(),r))throw Error("سجّل ردّ أصل التمويل المستخدم الأول.");
    show("تسجيل صرف الربح",form("profitPayment",r.id,`<input type="hidden" name="partyId" value="${esc(id)}">`+
      personRow(party.name,"نصيب مستحق الصرف",money(remaining))+field("المبلغ المدفوع",amountField("amount",remaining/100))+
      field("الحساب اللي دفعت منه",`<select name="account">${options(liquidNames(getData()),"البنك")}</select>`),"تأكيد الدفع"));
  }
  function trend(data,selected){
    const points=[...(data.financeRounds||[]).filter(x=>x.closed&&x.id<selected.id).map(x=>({id:x.id,n:x.closed.split.net})),{id:selected.id,n:roundResult(data,selected).split.net}].sort((a,b)=>a.id.localeCompare(b.id)).slice(-10);
    if(points.length<2)return "";
    const values=points.map(p=>p.n),max=Math.max(0,...values),min=Math.min(0,...values);
    const y=n=>82-(n-min)/(max-min||1)*68,x=i=>12+i*276/(points.length-1);
    const line=points.map((p,i)=>`${x(i)},${y(p.n)}`).join(" ");
    return panel(head("صافي الربح حسب الراوند","النقطة الأخيرة "+(selected.closed?"تقفيلة معتمدة.":"نتيجة الراوند حتى الآن."))+
      `<svg class="profit-chart" viewBox="0 0 300 94" preserveAspectRatio="none" role="img" aria-label="اتجاه صافي نتيجة الراوندات"><line x1="0" x2="300" y1="${y(0)}" y2="${y(0)}"></line><polyline points="${line}"></polyline>${points.map((p,i)=>`<circle cx="${x(i)}" cy="${y(p.n)}" r="3"><title>${p.id} · ${money(p.n)}</title></circle>`).join("")}</svg>`+
      `<div class="trend-values">${points.map(p=>`<span><bdi>${p.id}</bdi><strong>${money(p.n)}</strong></span>`).join("")}</div>`);
  }
  function rounds(){
    const data=getData(),r=selectedRound();
    if(!r)return `<section class="fin-card"><p>مفيش اتفاق توزيع محفوظ للراوند ده.</p><a class="fin-text-link" href="${roundLink}">افتح الراوند الحالي</a></section>`;
    const ids=[...new Set([data.round,...(data.financeRounds||[]).map(x=>x.id)])].sort().reverse();
    const {trading:t,corrections,split:s}=roundResult(data,r),edit=can("finance","edit"),closed=Boolean(r.closed);
    const open=data.orders.filter(o=>!o.trashedAt&&!finalStates.includes(o.status)&&(o.round||o.created?.slice(0,7))===r.id);
    const older=(data.financeRounds||[]).filter(x=>x.id<r.id&&!x.closed).sort((a,b)=>a.id.localeCompare(b.id))[0];
    const protectedAmount=pendingPrincipal(data,r);
    const selector=field("الراوند",`<select data-finance-round>${options(ids.map(id=>[id,roundName(id)]),r.id)}</select>`);
    const toolbar=`<div class="fin-round-tools">${selector}<span class="fin-tag">${closed?"مقفول ومعتمد":"مفتوح"}</span></div>`;
    const people=[...s.funders.map(f=>({...f,role:"ربح المموّل · أصل التمويل المستخدم "+money(f.capital??r.capital[f.id]??0)})),...s.partners.map(p=>({...p,role:pct(p.rate)+" من الباقي بعد المموّلين"}))];
    const shares=people.map(p=>{
      const paid=paidShare(data,r.id,p.id),left=p.amount-paid;
      const pay=closed&&edit&&left>0&&!protectedAmount?act("تسجيل صرف","pay",p.id):"";
      return `<div class="fin-row"><div><strong>${esc(p.name)}</strong><small>${p.role}</small></div><div class="fin-amount"><strong>${money(p.amount)}</strong>${closed&&p.amount>0?`<small>${left?`متبقي ${money(left)}`:"اتصرف بالكامل"}</small>`:""}</div>${pay}</div>`;
    }).join("")+`<div class="fin-row"><div><strong>جواك</strong><small>${s.net<0?"خسارة يتحمّلها البراند":"حصة تفضل للتشغيل"}</small></div><strong>${money(s.brand)}</strong></div>`;
    const orderRow=o=>{
      const id=`<bdi>${esc(o.id)}</bdi>`;
      const link=can("orders")?`<a class="fin-text-link" href="#orders?record=${encodeURIComponent(o.id)}">${id}</a>`:id;
      return `<div class="fin-row">${link}<span>${esc(statuses[o.status]?.[0]||o.status)}</span></div>`;
    };
    let prompt;
    if(closed){
      prompt=head("التقفيلة معتمدة",`اعتمدها ${esc(r.closed.by)} يوم ${esc(dayName(r.closed.date))}.`)+
        (protectedAmount?`<p>فاضل ردّ ${money(protectedAmount)} من أصل التمويل قبل صرف الأرباح.</p>${edit?act("تسجيل ردّ أصل التمويل","repay"):""}`:"");
    }else if(older){
      prompt=head("راجع الراوند الأقدم الأول","الراوندات بتتقفل بالترتيب.")+`<a class="fin-text-link" href="#finance?view=distribution&round=${encodeURIComponent(older.id)}">راجع راوند ${esc(roundName(older.id))}</a>`;
    }else if(open.length){
      prompt=head("أوردرات مستنية تخلص",`فاضل ${number(open.length)} أوردر قبل اعتماد التقفيلة.`)+open.slice(0,3).map(orderRow).join("")+
        (open.length>3?`<details class="fin-fold"><summary>باقي الأوردرات (${number(open.length-3)})</summary><div>${open.slice(3).map(orderRow).join("")}</div></details>`:"");
    }else if(!r.reviewed){
      prompt=head("حدّد تمويل الراوند","كل الأوردرات خلصت. أكّد المبلغ اللي اشتغلت بيه من جواك ومن كل مموّل عشان يظهر نصيب كل طرف.")+
        (edit?act("تحديد التمويل","funding","",true):"");
    }else{
      prompt=head("الراوند جاهز للتقفيل","كل الأوردرات خلصت والتمويل اتحدّد. راجع الأنصبة واعتمدها.")+
        (edit?act("مراجعة واعتماد التقفيلة","close","",true):"");
    }
    const progress=`<section class="fin-card fin-round-next">${prompt}</section>`;
    const fundingButton=edit&&!closed&&r.reviewed?act("تعديل التمويل","funding"):"";
    const funding= `<details class="fin-fold"><summary>التمويل المستخدم وفلوس المموّلين</summary><div>${personRow("جواك","تمويل مستخدم في الراوند",money(r.brandCapital))}${r.terms.funders.map(f=>personRow(f.name,funderRule(f),money(r.capital[f.id]||0))).join("")}${currentTerms().funders.map(f=>personRow(f.name,"أصل مستحق الرد حاليًا",money(principal(data,f.id)))).join("")}<div class="actions">${fundingButton}${edit&&currentTerms().funders.length?act("تسجيل حركة تمويل","capital"):""}${can("settings")?termsLink:""}</div></div></details>`;
    const detailRows=[["مبيعات محصّلة",t.sales],["عربون محتفظ بيه",t.keptDeposits],["تكلفة القطع المباعة",-t.goods],["شحن الأوردرات الناجحة",-t.shipping],["خسارة المرتجعات",-t.returnLoss],["مصاريف التشغيل",-t.expenses],["الرسوم",-t.fees],...corrections.map(c=>["تسوية "+roundName(c.round),c.amount])];
    const details=`<details class="fin-fold"><summary>المكسب اتحسب إزاي؟</summary><div>${detailRows.map(([k,n])=>`<div class="fin-row"><span>${esc(k)}</span><strong>${money(n)}</strong></div>`).join("")}${t.recovered?`<p>قيمة البضاعة اللي رجعت للمخزن ${money(t.recovered)}.</p>`:""}</div></details>`;
    const resultName=s.net<0?"صافي خسارة الراوند":s.net>0?"صافي مكسب الراوند":"صافي الراوند";
    const sharesReady=r.reviewed||closed;
    const splitNote=closed?"الأنصبة المعتمدة في التقفيلة.":sharesReady?"تقديري لحد ما تعتمد التقفيلة.":"الأنصبة هتظهر لما تأكّد التمويل المستخدم.";
    const reviewFunding=edit&&!sharesReady&&(older||open.length)?act("تحديد التمويل","funding"):"";
    const out=`<section class="fin-card"><div class="fin-balance-total"><span>${resultName}</span><strong>${money(Math.abs(s.net))}</strong></div>${head("نصيب كل طرف",splitNote)}${sharesReady?shares:reviewFunding}</section>`;
    const manage=can("orders","edit")?`<div class="actions">${btn("فتح راوند جديد","calendar","new-round")}</div>`:"";
    return toolbar+`<div class="fin-columns fin-close-grid">${progress}${out}</div>${details}${funding}`+trend(data,r)+manage;
  }
  document.addEventListener("click",e=>{
    const add=e.target.closest("[data-contract-add]"),remove=e.target.closest("[data-contract-remove]");
    if(add){addPerson(add.form,add.dataset.contractAdd);return;}
    if(remove){const el=remove.form;remove.closest("[data-person]").remove();syncInputs(el);return;}
    const target=e.target.closest('[data-act^="profit-"]');if(!target)return;
    const action=target.dataset.act.slice(7),id=target.dataset.value;
    try{
      if(action==="terms"){if(mayEditTerms())termsForm(id);return;}
      if(!can("finance","edit"))return;
      const r=selectedRound();
      if(action==="capital")capitalForm(id);
      if(action==="repay")capitalForm(id,"capital-out");
      if(action==="funding")fundingForm(r);
      if(action==="close")closeForm(r);
      if(action==="pay")payForm(r,id);
    }catch(err){toast(err.message,"error");}
  });
  document.addEventListener("input",e=>{
    const el=e.target.closest("[data-profit-form]");if(el)syncInputs(el);
  });
  document.addEventListener("change",e=>{
    if(e.target.matches("[data-finance-round]"))go("finance?view=distribution&round="+encodeURIComponent(e.target.value));
    const el=e.target.closest("[data-profit-form]");if(el)syncInputs(el);
  });
  document.addEventListener("submit",async e=>{
    const el=e.target,kind=el.dataset.profitForm;
    if(!kind)return;e.preventDefault();
    const submit=el.querySelector('[type="submit"]');if(submit.disabled)return;submit.disabled=true;
    const error=el.querySelector("[data-profit-error]");error.hidden=true;
    try{
      if(Number(el.dataset.revision)!==getRevision())throw Error("البيانات اتغيّرت. اقفل النموذج وافتحه تاني لمراجعة آخر أرقام.");
      const fields=Object.fromEntries(new FormData(el));fields.round=el.dataset.round;
      if(kind==="profitTerms")fields.terms=validateTerms(readTerms(el));
      if(kind==="roundFunding"){
        const r=roundAgreement(getData(),fields.round);
        fields.brandCapital=parseAmount(fields.brandCapital);
        fields.capital=Object.fromEntries(r.terms.funders.map(f=>[f.id,parseAmount(fields["cap-"+f.id])]));
      }
      if(kind==="fundingMovement"||kind==="profitPayment")fields.amount=parseAmount(fields.amount);
      await operate(kind,fields);dialog.close();render();toast("اتسجّل بنجاح.");
    }catch(err){error.textContent=err.message;error.hidden=false;error.scrollIntoView({block:"nearest"});}
    finally{submit.disabled=false;}
  });
  function highlight(){
    const d=getData(),r=roundAgreement(d);
    if(!r)return {card:'<article class="fin-metric"><h2>نتيجة الراوند</h2><p>افتح راوند عشان تتابع نتيجته.</p></article>',chart:""};
    const result=roundResult(d,r),net=result.split.net,settled=Boolean(r.closed);
    const daily=settled?r.closed.days||[]:tradingReport(d,{round:r.id,activity:r.terms.includeGame?"all":"brand",daily:true}).days;
    let cumulative=result.corrections.reduce((n,t)=>n+t.amount,0);
    const points=daily.map(p=>({day:p.day,value:cumulative+=p.net}));
    const previous=(d.financeRounds||[]).filter(p=>p.id<r.id&&p.closed).sort((a,b)=>b.id.localeCompare(a.id))[0];
    const diff=previous?net-previous.closed.split.net:0;
    const comparison=previous?`<small>${diff===0?"نفس نتيجة":(diff>0?"أعلى بـ ":"أقل بـ ")+money(Math.abs(diff))+" من"} تقفيلة ${esc(roundName(previous.id))}</small>`:"";
    let chart='<p class="fin-chart-empty">أول تحصيل أو مصروف في الراوند هيظهر هنا.</p>';
    if(points.length){
      const amounts=[0,...points.map(p=>p.value)],lo=Math.min(...amounts),hi=Math.max(...amounts);
      const y=n=>108-(n-lo)/(hi-lo||1)*92;
      const start=Date.parse(points[0].day),span=Date.parse(points.at(-1).day)-start;
      const x=day=>span?8+(Date.parse(day)-start)/span*384:200;
      const line=points.map(p=>`${x(p.day)},${y(p.value)}`).join(" ");
      const labels=[hi,...(lo<0&&hi>0?[0]:[]),...(lo===hi?[]:[lo])];
      chart=`<div class="fin-plot" dir="ltr"><div class="fin-y-axis">${labels.map(value=>`<span style="top:${y(value)/1.2}%">${number(value/100)}</span>`).join("")}</div><div><svg viewBox="0 0 400 120" preserveAspectRatio="none" role="img" aria-label="صافي الربح التراكمي بالجنيه">
        ${labels.map(value=>`<line x1="0" x2="400" y1="${y(value)}" y2="${y(value)}" class="${value===0?"fin-zero":""}"></line>`).join("")}
        <polygon points="${x(points[0].day)},${y(0)} ${line} ${x(points.at(-1).day)},${y(0)}"></polygon><polyline points="${line}"></polyline>${points.map(p=>`<circle cx="${x(p.day)}" cy="${y(p.value)}" r="2.2"><title>${esc(dayName(p.day))} · ${money(p.value)}</title></circle>`).join("")}</svg><div class="fin-dates"><span>${esc(dayName(points[0].day))}</span>${points.length>1?`<span>${esc(dayName(points.at(-1).day))}</span>`:""}</div></div></div>`;
    }
    const label=net>0?"مكسب الراوند":net<0?"خسارة الراوند":"نتيجة الراوند";
    const scope=r.terms.includeGame?"البراند واللعبة":"البراند";
    const card=`<article class="fin-metric fin-round-metric"><div class="fin-metric-title"><span class="fin-mark">${icon("chart")}</span><h2>${label}</h2></div>
      <div class="fin-metric-number ${net>0?"fin-gain":net<0?"fin-negative":""}"><strong>${number(Math.abs(net)/100)}</strong> <small>ج.م</small></div>
      <p>${esc(roundName(r.id))} · ${scope} · ${settled?"تقفيلة معتمدة":"لحد دلوقتي"}</p>
      <a class="fin-text-link" href="${roundLink}">راجع الراوند</a></article>`;
    return {card,chart:`<figure class="fin-figure"><figcaption>تغيّر مكسب الراوند <small>بالجنيه</small></figcaption>${chart}${comparison}</figure>`};
  }
  return {settings,rounds,highlight};
}
