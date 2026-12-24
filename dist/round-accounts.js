import {orderLines} from "./model.js";

// All amounts are piastres. Use exact integer remainders even when several
// funders have different percentage bases.
export function apportion(amount, weights) {
  if (!Number.isSafeInteger(amount) || amount < 0) throw Error("راجع قيمة المبلغ المطلوب توزيعه.");
  const parts = weights.map(weight => BigInt(weight));
  const total = parts.reduce((a,b) => a+b, 0n);
  if (parts.some(w => w < 0n) || (!total && amount)) throw Error("راجع أوزان التوزيع.");
  if (!total) return parts.map(() => 0);
  const rows = parts.map((w,index) => {
    const value = BigInt(amount)*w;
    return {index, amount:Number(value/total), remainder:value%total};
  });
  const left = amount - rows.reduce((n,row) => n+row.amount,0);
  const ranked = [...rows].sort((a,b) => a.remainder===b.remainder ? a.index-b.index : a.remainder>b.remainder ? -1 : 1);
  for (let i=0;i<left;i++) ranked[i].amount++;
  return rows.map(row => row.amount);
}

export function inventoryUsed(order) {
  if (order.bookedStockCost !== undefined) return order.bookedStockCost;
  const lines = orderLines(order);
  if (!order.allocation && order.method === "stock")
    return lines.reduce((n,l) => n+(l.cost||0)*l.quantity,0);
  return (order.allocation||[]).reduce((n,r) => n+(r.value??((lines[r.index]?.cost||0)*r.quantity)),0);
}

// Historic returns may lack a disposition. Recover only stock actually received.
export function returnBasis(order) {
  if (order.bookedReturn) return order.bookedReturn;
  const lines = orderLines(order);
  const reserved = lines.map(() => ({quantity:0,value:0}));
  for (const r of order.allocation||[]) {
    if (!reserved[r.index]) continue;
    reserved[r.index].quantity += r.quantity;
    reserved[r.index].value += r.value??((lines[r.index].cost||0)*r.quantity);
  }
  if (!order.allocation && order.method==="stock")
    lines.forEach((l,i) => {reserved[i]={quantity:l.quantity,value:(l.cost||0)*l.quantity};});
  const outlay = order.returnLoss??((order.cost||0)+(order.shipping||0));
  const manufacturing = order.returnManufacturing??Math.min(order.cost||0,outlay);
  const newUnits=lines.map((l,i) => Math.max(0,l.quantity-reserved[i].quantity));
  let weights=newUnits.map((q,i) => q*(lines[i].cost||0));
  if (!weights.some(Boolean)) weights=newUnits;
  const made=weights.some(Boolean)?apportion(manufacturing,weights):weights.map(()=>0);
  const returned=order.returnStock||[];
  const values = returned.map(()=>0);
  for(let i=0;i<lines.length;i++){
    const indices=returned.map((r,j)=>r.index===i?j:-1).filter(j=>j>=0);
    const quantities=indices.map(j=>returned[j].quantity);
    const excluded=Math.max(0,lines[i].quantity-quantities.reduce((a,b)=>a+b,0));
    const parts=apportion(made[i]+reserved[i].value,[...quantities,excluded]);
    indices.forEach((j,k)=>{values[j]=parts[k];});
  }
  const recovered=values.reduce((a,b)=>a+b,0);
  return {values,recovered,loss:Math.max(0,outlay+reserved.reduce((n,r)=>n+r.value,0)-recovered)};
}

export function tradingReport(data,{round,month,activity="brand",daily=false}={}){
  const out={sales:0,keptDeposits:0,goods:0,shipping:0,returnLoss:0,recovered:0,expenses:0,fees:0,openOrders:0,net:0};
  const days=new Map();
  function record(day,label,value){
    out.net+=value;
    if(!daily||!day||!value)return;
    const row=days.get(day)||{day,net:0,items:[]};
    row.net+=value;row.items.push({label,amount:value});days.set(day,row);
  }
  if(activity!=="game")for(const o of data.orders||[]){
    if(round&&(o.round||o.created?.slice(0,7))!==round)continue;
    const day=o.status==="paid"?(o.paidAt||o.delivered||o.created):o.status==="returned"?(o.returnedAt||o.created):o.status==="canceled"?(o.canceledAt||o.created):o.created;
    if(month&&day?.slice(0,7)!==month)continue;
    if(o.status==="paid"){
      const goods=(o.cost||0)+inventoryUsed(o),shipping=o.supplierShipping??o.shipping??0;
      out.sales+=o.amount;out.goods+=goods;out.shipping+=shipping;
      record(day,"أوردر "+o.id,o.amount-goods-shipping);
    }else if(o.status==="returned" || o.status==="canceled"){
      const kept=Math.max(0,(o.deposit||0)-(o.depositRefund||0));out.keptDeposits+=kept;
      if(o.status==="returned"){
        const b=returnBasis(o);out.returnLoss+=b.loss;out.recovered+=b.recovered;
        record(day,"مرتجع "+o.id,kept-b.loss);
      }else{
        const charge=o.canceledSupplierCost||0;out.expenses+=charge;
        record(day,"إلغاء "+o.id,kept-charge);
      }
    }else if(!o.trashedAt)out.openOrders++;
  }
  for(const e of data.entries||[]){
    if(round&&(e.round||e.date?.slice(0,7))!==round)continue;
    if(month&&e.date?.slice(0,7)!==month)continue;
    const group=e.activity||(e.category==="اللعبة"?"game":"brand");
    if(activity!=="all"&&activity!==group)continue;
    const sale=e.kind==="sale"?e.amount:0,expense=e.kind==="expense"?e.amount:0,fee=e.fee||0;
    out.sales+=sale;out.expenses+=expense;out.fees+=fee;
    record(e.date,e.label||e.category,sale-expense-fee);
  }
  if(daily)out.days=[...days.values()].sort((a,b)=>a.day.localeCompare(b.day));
  return out;
}
export function roundTrading(data,round,includeGame=false){
  return tradingReport(data,{round,activity:includeGame?"all":"brand"});
}
