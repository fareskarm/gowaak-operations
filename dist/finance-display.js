import {finance,pendingOrderAmount} from "./model.js";
import {walletList,stockValuation} from "./finance-wallets.js";

const monthFormatter=new Intl.DateTimeFormat("ar-EG",{month:"long",year:"numeric",timeZone:"UTC"});
const dayFormatter=new Intl.DateTimeFormat("ar-EG",{day:"numeric",month:"short",timeZone:"UTC"});
export const roundName=id=>/^\d{4}-(0[1-9]|1[0-2])$/.test(id)?monthFormatter.format(new Date(id+"-01T12:00:00Z")):String(id||"");
export const dayName=id=>/^\d{4}-\d\d-\d\d$/.test(id)&&Number.isFinite(Date.parse(id))?dayFormatter.format(new Date(id+"T12:00:00Z")):String(id||"");

export function walletSnapshot(data,balances=finance(data)){
  const wallets=walletList(data).map(w=>({...w,balance:balances.accounts[w.name]||0}));
  const own=wallets.filter(w=>["bank","cash"].includes(w.type));
  const external=wallets.filter(w=>!["bank","cash"].includes(w.type));
  const stock=data.stockSummary||stockValuation(data.products);
  return {own,external,cash:balances.cash,pending:balances.pending,stock,
    credit:external.reduce((sum,w)=>sum+Math.max(0,w.balance),0),
    debt:external.reduce((sum,w)=>sum+Math.max(0,-w.balance),0),
    stockValue:stock.reduce((sum,item)=>sum+item.value,0),stockUnits:stock.reduce((sum,item)=>sum+item.quantity,0),
    awaiting:(data.orders||[]).filter(o=>o.status==="delivered"&&pendingOrderAmount(o)>0),
    requests:(data.withdrawals||[]).filter(w=>w.state==="pending")};
}

export function entryDisplay(entry,account=""){
  if(entry.kind==="capital-opening"||entry.kind==="opening-pending"||entry.kind==="return-cost"||entry.kind==="cost-adjustment")
    return {type:"memo",label:entry.kind==="capital-opening"?"رصيد تمويل":entry.kind==="opening-pending"?"تحصيل أول المدة":"بيان تكلفة",amount:entry.amount,sign:0};
  if(entry.kind==="settlement"){
    const from=account&&account===entry.source;
    return {type:"transfer",label:"تحويل",amount:from?entry.gross:entry.amount,sign:account?(from?-1:1):0};
  }
  const change=entry.delta??(entry.kind==="expense"?-entry.amount:entry.amount);
  return {type:change<0?"out":"in",label:change<0?"خرج":"دخل",amount:Math.abs(change),sign:Math.sign(change)};
}

export function filterLedger(entries,{account="",type="",query=""}={}){
  const q=query.trim().toLocaleLowerCase();
  return entries.filter(e=>{
    if(account&&e.account!==account&&!(e.kind==="settlement"&&e.source===account&&(e.workflow||e.source==="Paymob")))return false;
    if(type&&entryDisplay(e,account).type!==type)return false;
    return !q||[e.label,e.account,e.source,e.orderId,e.category,e.id].some(value=>String(value||"").toLocaleLowerCase().includes(q));
  }).sort((a,b)=>String(b.date||"").localeCompare(String(a.date||"")));
}
