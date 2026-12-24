import test from "node:test";
import assert from "node:assert/strict";
import {entryDisplay,filterLedger,walletSnapshot,roundName} from "../dist/finance-display.js";
import {demo,finance,pendingOrderAmount} from "../dist/model.js";
import {orderMoneySummary} from "../dist/workspace-ui.js";

test("order cash summary explains the real receipt, outstanding amount and separately recorded costs",()=>{
  const money=n=>String(n/100);
  const o={status:"shipped",payment:"cod",vendor:"ZinkPrint",amount:50000,deposit:10000};
  assert.match(orderMoneySummary(o,money),/100 من العربون في البنك، باقي للتحصيل 400 عن طريق ZinkPrint/);
  assert.match(orderMoneySummary({...o,status:"delivered",gatewayReceived:8000,depositRefund:2000},money),/مستني تحصيل 340/);
  const returned=orderMoneySummary({...o,status:"returned",depositRefund:2000},money);
  assert.match(returned,/80 من العربون في البنك، اتردّ للعميل 20/);
  assert.doesNotMatch(returned,/باقي للتحصيل|مستني تحصيل/);
  const paid={...o,status:"paid",collectionPosted:40000,collectionSource:"تي بلس",supplierBill:{mode:"net",charged:17000,account:"تي بلس"}};
  assert.match(orderMoneySummary(paid,money),/400 في تي بلس، واتخصم 170/);
  assert.match(orderMoneySummary({...o,status:"paid"},money),/اكتمل تحصيل الأوردر/);
  assert.match(orderMoneySummary({...o,gatewayReceived:40000},money),/المتبقي على العميل صفر/);
});

test("each overview balance drills down to the same signed balances, stock and pending receipts",()=>{
  const d=demo();
  d.opening={"البنك":150000,"الخزنة":-10000,ZinkPrint:70000,"تي بلس":-23000,pending:800};
  d.orders=[{id:"one",status:"delivered",amount:50000,deposit:10000,gatewayReceived:8000,depositRefund:2000},
    {id:"two",status:"delivered",amount:5000,deposit:5000},{id:"three",status:"ready",amount:10000}];
  d.withdrawals=[{source:"ZinkPrint",gross:30000,state:"pending"},{source:"Paymob",gross:100,state:"received"}];
  d.entries=[];d.stockSummary=[{name:"مخزن جواك",quantity:3,value:9000}];
  const s=walletSnapshot(d);
  assert.equal(s.own.reduce((n,w)=>n+w.balance,0),s.cash);
  assert.deepEqual([s.cash,s.credit,s.debt,s.stockValue,s.stockUnits],[140000,70000,23000,9000,3]);
  assert.deepEqual(s.awaiting.map(o=>o.id),["one"]);
  assert.equal(s.awaiting.reduce((n,o)=>n+pendingOrderAmount(o),d.opening.pending),finance(d).pending);
  assert.equal(s.pending,34800);assert.equal(s.requests.length,1);
});

test("wallet and global statements distinguish transfers and costs that never moved cash",()=>{
  const transfer={kind:"settlement",source:"أ",account:"ب",gross:40000,amount:39000,fee:1000,workflow:true,date:"2026-12-01",label:"تحويل"};
  const expense={kind:"expense",amount:1000,account:"أ",date:"2026-11-28",label:"تصنيع عيّنة"};
  const cost={kind:"return-cost",amount:8000,account:"أ",date:"2026-11-29",label:"تكلفة مرتجع GW-12"};
  const historic={...transfer,workflow:false,source:"ج",date:"2026-11-01"};
  const all=[expense,cost,transfer,historic];
  assert.deepEqual(entryDisplay(transfer,"أ"),{type:"transfer",label:"تحويل",amount:40000,sign:-1});
  assert.equal(entryDisplay(transfer,"ب").amount,39000);assert.equal(entryDisplay(transfer).sign,0);
  assert.equal(entryDisplay(expense).sign,-1);assert.equal(entryDisplay(cost).sign,0);
  assert.deepEqual(filterLedger(all,{account:"ج"}),[]);
  assert.deepEqual(filterLedger(all,{query:"gw-12",type:"memo"}),[cost]);
  assert.deepEqual(filterLedger(all,{type:"out"}),[expense]);
  assert.deepEqual(filterLedger(all,{account:"أ"}),[transfer,cost,expense]);
  assert.match(roundName("2026-11"),/نوفمبر/);
});
