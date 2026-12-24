import {liquidNames} from "./finance-wallets.js";
import {apportion,roundTrading,tradingReport} from "./round-accounts.js";
import {finance} from "./model.js";

const ONE=10000;
const requireValue=(test,message)=>{if(!test)throw Error(message);};
const safeMoney=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999;
const validRate=n=>Number.isInteger(n)&&n>=0&&n<=ONE;
const sum=(rows,read)=>rows.reduce((n,row)=>n+read(row),0);
export function defaultTerms(){
  return {includeGame:false,partners:[
    {id:"fares",name:"الشريك الأول",base:6000,retained:1000},
    {id:"partner-two",name:"الشريك الثاني",base:4000,retained:1000}
  ],funders:[{id:"funder-one",name:"المموّل الحالي",mode:"capital",rate:0}]};
}
export function validateTerms(input){
  requireValue(input && typeof input.includeGame==="boolean" && Array.isArray(input.partners)&&input.partners.length&&Array.isArray(input.funders),"راجع بيانات الاتفاق.");
  const ids=new Set(["brand"]),names=new Set(["جواك"]);
  function identity(row){
    const name=String(row?.name??"").trim(),id=row?.id;
    requireValue(typeof id==="string"&&/^[a-z0-9][a-z0-9-]{0,64}$/.test(id)&&!Object.hasOwn(Object.prototype,id)&&!ids.has(id),"كل طرف لازم يكون له سجل مستقل.");
    requireValue(name&&name.length<=80&&!names.has(name.toLocaleLowerCase()),"راجع أسماء الأطراف. اكتب اسم مختلف لكل طرف.");
    ids.add(id);names.add(name.toLocaleLowerCase());return {id,name};
  }
  const partners=input.partners.map(row=>{
    const key=identity(row);
    requireValue(validRate(row.base)&&validRate(row.retained)&&row.retained<=row.base,"نقاط جواك لازم تكون بين صفر ونسبة الشريك الأصلية.");
    return {...key,base:row.base,retained:row.retained};
  });
  requireValue(sum(partners,r=>r.base)===ONE,"لازم مجموع نسب الشركاء الأصلية يساوي ١٠٠٪.");
  const funders=input.funders.map(row=>{
    const key=identity(row);
    requireValue(["capital","fixed"].includes(row.mode),"اختار طريقة حساب ربح المموّل.");
    requireValue(row.mode==="capital"||validRate(row.rate),"نسبة ربح المموّل لازم تكون من صفر إلى ١٠٠٪.");
    return {...key,mode:row.mode,rate:row.mode==="fixed"?row.rate:0};
  });
  return {includeGame:input.includeGame,partners,funders};
}

export function roundAgreement(data,id=data.round){
  const saved=(data.financeRounds||[]).find(r=>r.id===id);
  if(saved)return saved;
  // Earlier rounds that predate this feature have no agreed distribution.
  if(id!==data.round)return null;
  return {id,terms:structuredClone(data.agreements||defaultTerms()),brandCapital:0,capital:{},reviewed:false};
}
export function retainRound(data,id=data.round){
  const r=roundAgreement(data,id);
  requireValue(r,"الراوند ده ملوش اتفاق توزيع مسجّل.");
  data.financeRounds??=[];
  if(!data.financeRounds.some(row=>row.id===id))data.financeRounds.push(r);
  return r;
}

// A contribution used in several rounds remains one outstanding principal.
export function principal(data,id,round=null){
  return (data.entries||[]).reduce((balance,e)=>{
    if(e.partyId!==id || !["capital-in","capital-opening","capital-out"].includes(e.financeType))return balance;
    if(round && (e.round>round || (e.round===round && e.financeType==="capital-out")))return balance;
    return balance+(e.financeType==="capital-out"?-e.amount:e.amount);
  },0);
}
function returnedSince(data,id,round){
  return sum((data.entries||[]).filter(e=>e.partyId===id&&e.financeType==="capital-out"&&e.round>=round),e=>e.amount);
}
export function pendingPrincipal(data,r){
  return sum(r.terms.funders,f=>Math.max(0,Math.min(principal(data,f.id),(r.capital[f.id]||0)-returnedSince(data,f.id,r.id))));
}
export function distribution(net,terms,brandCapital,capital){
  const totalCapital=brandCapital+sum(terms.funders,f=>capital[f.id]||0);
  const denominator=BigInt(totalCapital||1)*BigInt(ONE);
  const weights=terms.funders.map(f=>{
    const amount=capital[f.id]||0;
    if(!amount)return 0n;
    return f.mode==="fixed"?BigInt(f.rate)*BigInt(totalCapital):BigInt(amount)*BigInt(ONE);
  });
  const remainder=denominator-weights.reduce((n,w)=>n+w,0n);
  requireValue(remainder>=0n,"اتفاقات المموّلين المشاركين بتوزّع أكتر من ربح الراوند. راجع النسب أو المساهمات.");
  const first=apportion(Math.max(net,0),[...weights,remainder]);
  const pool=first.pop();
  const brandRate=sum(terms.partners,r=>r.retained);
  const shares=apportion(pool,[...terms.partners.map(p=>p.base-p.retained),brandRate]);
  return {net,funderTotal:sum(first,x=>x),pool,brandRate,brand:net<0?net:shares.pop(),
    partners:terms.partners.map((p,i)=>({id:p.id,name:p.name,rate:p.base-p.retained,amount:shares[i]})),
    funders:terms.funders.map((f,i)=>({id:f.id,name:f.name,capital:capital[f.id]||0,amount:first[i]}))};
}
export function roundResult(data,r){
  if(r.closed)return r.closed;
  const trading=roundTrading(data,r.id,r.terms.includeGame);
  const earlier=(data.financeRounds||[]).filter(row=>row.id<r.id&&row.closed);
  const corrections=[];
  // Charge only changes since the last approved statement that recognized them.
  for(const prev of earlier){
    const already=sum(earlier,x=>sum(x.closed.corrections.filter(c=>c.round===prev.id),c=>c.amount));
    const delta=roundTrading(data,prev.id,prev.terms.includeGame).net-prev.closed.trading.net-already;
    if(delta)corrections.push({round:prev.id,amount:delta});
  }
  const split=distribution(trading.net+sum(corrections,c=>c.amount),r.terms,r.brandCapital,r.capital);
  return {trading,corrections,split};
}
export function paidShare(data,round,id){
  return sum((data.entries||[]).filter(e=>e.financeType==="profit-paid"&&e.distributionRound===round&&e.partyId===id),e=>e.amount);
}

export function cashPosition(data,accounts=finance(data).accounts){
  const liquid=new Set(liquidNames(data));
  const cash=sum(Object.entries(accounts),([name,value])=>liquid.has(name)?Math.max(0,value):0);
  const debts=sum(Object.values(accounts),n=>Math.max(0,-n));
  const funderIds=new Set((data.entries||[]).filter(e=>e.partyId&&e.financeType?.startsWith("capital-")).map(e=>e.partyId));
  const funding=sum([...funderIds],id=>principal(data,id));
  // Deposits on open orders and unsettled online refunds are held for customers.
  const advances=sum(data.orders||[],o=>o.status==="paid"?0:Math.max(0,o.gatewayReceived||0)+
    (["returned","canceled"].includes(o.status)?0:Math.max(0,(o.deposit||0)-(o.depositRefund||0))));
  const due=sum(data.financeRounds||[],r=>r.closed?sum([...r.closed.split.partners,...r.closed.split.funders],p=>Math.max(0,p.amount-paidShare(data,r.id,p.id))):0);
  return {cash,debts,funding,advances,due,available:Math.max(0,cash-debts-funding-advances)};
}

export function updateTerms(data,input){
  const terms=validateTerms(input);
  const r=retainRound(data);
  const previous=data.agreements||defaultTerms();
  for(const f of previous.funders){
    const found=terms.funders.some(n=>n.id===f.id);
    requireValue(found || (principal(data,f.id)===0 && (r.closed||!r.capital[f.id])),"المموّل "+f.name+" له أصل تمويل أو مساهمة في الراوند. سوّيها قبل إزالته.");
  }
  if(!r.closed){
    distribution(0,terms,r.brandCapital,r.capital);
    r.terms=structuredClone(terms);r.reviewed=false;
  }
  data.agreements=terms;
}
export function financialAction(data,action,v,who,date){
  if(action==="profitTerms"){updateTerms(data,v.terms);return;}
  const r=retainRound(data,v.round);
  if(action==="roundFunding"){
    requireValue(!r.closed,"اتفاق الراوند مقفول.");
    requireValue(safeMoney(v.brandCapital)&&v.capital&&typeof v.capital==="object"&&!Array.isArray(v.capital),"راجع مبالغ التمويل المستخدمة.");
    const capital={};
    for(const f of r.terms.funders){
      const n=v.capital[f.id]??0;
      requireValue(safeMoney(n)&&n<=principal(data,f.id,r.id),"تمويل "+f.name+" أكبر من الأصل المسجّل والمتاح للراوند. سجّل التمويل أو رصيد أول المدة.");
      capital[f.id]=n;
    }
    requireValue(Object.keys(v.capital).every(id=>r.terms.funders.some(f=>f.id===id)),"راجع أطراف التمويل.");
    distribution(0,r.terms,v.brandCapital,capital);
    Object.assign(r,{capital,brandCapital:v.brandCapital,reviewed:true});return;
  }
  if(action==="closeDistribution"){
    requireValue(!r.closed,"الراوند اتقفل بالفعل.");
    requireValue(r.reviewed,"راجع وسجّل التمويل المستخدم في الراوند الأول، حتى لو كان صفر.");
    const result=roundResult(data,r);
    requireValue(!result.trading.openOrders,"لسه فيه أوردرات مفتوحة في الراوند. خلّصها قبل اعتماد التوزيع.");
    requireValue(!(data.financeRounds||[]).some(other=>other.id<r.id&&!other.closed),"اقفل توزيع الراوند الأقدم الأول عشان تتسجّل تسوياته بالترتيب.");
    const report=tradingReport(data,{round:r.id,activity:r.terms.includeGame?"all":"brand",daily:true});
    r.closed={...result,date,by:who,days:report.days.map(({day,net})=>({day,net}))};return;
  }
  const amount=v.amount,account=v.account;
  requireValue(safeMoney(amount)&&amount>0,"اكتب مبلغ أكبر من صفر بالجنيه.");
  const isCapital=action==="fundingMovement";
  const type=isCapital?v.type:"profit-paid";
  const opening=type==="capital-opening",repayment=type==="capital-out",payout=type==="profit-paid";
  requireValue(isCapital?["capital-opening","capital-in","capital-out"].includes(type):action==="profitPayment","راجع نوع الحركة.");
  requireValue(opening||liquidNames(data).includes(account),"حدّد حساب الحركة.");
  const party=(isCapital?(data.agreements||defaultTerms()).funders:[...r.terms.funders,...r.terms.partners]).find(p=>p.id===v.partyId);
  requireValue(party,"الطرف مش موجود في الاتفاق.");
  if(isCapital){
    requireValue(r.id===data.round,"حركات أصل التمويل بتتسجّل في الراوند الحالي.");
    if(opening)requireValue(!data.entries.some(e=>e.partyId===party.id&&e.financeType?.startsWith("capital-")),"أول المدة يتسجل مرة واحدة قبل حركات التمويل.");
    if(repayment)requireValue(amount<=principal(data,party.id),"المبلغ أكبر من أصل التمويل المتبقي.");
  }else{
    requireValue(r.closed,"اعتمد التوزيع الأول.");
    requireValue(!pendingPrincipal(data,r),"ردّ أصل التمويل المستخدم في الراوند الأول.");
    const entitled=[...r.closed.split.funders,...r.closed.split.partners].find(p=>p.id===party.id)?.amount||0;
    requireValue(amount<=entitled-paidShare(data,r.id,party.id),"المبلغ أكبر من نصيب الطرف المتبقي.");
  }
  if(repayment||payout)requireValue((finance(data).accounts[account]||0)>=amount,"رصيد الحساب المختار أقل من المبلغ.");
  const labels={"capital-in":"استلام تمويل","capital-out":"رد أصل التمويل","capital-opening":"رصيد تمويل أول المدة","profit-paid":"صرف نصيب الربح"};
  data.entries.unshift({id:"TX-"+data.seq++,kind:opening?"capital-opening":"movement",financeType:type,partyId:party.id,amount,delta:opening?0:(payout||repayment?-amount:amount),
    account:opening?"أول المدة":account,round:data.round,distributionRound:payout?r.id:undefined,category:payout?"توزيع أرباح":"أصل التمويل",label:labels[type]+" · "+party.name,date,author:who});
}

