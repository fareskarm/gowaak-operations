import test from "node:test";
import assert from "node:assert/strict";
import {DatabaseSync} from "node:sqlite";
import {readFileSync,readdirSync} from "node:fs";
import worker from "../dist/server/index.js";
import {finance,demo,today} from "../dist/model.js";
import {availableStock} from "../dist/order-flow.js";
const origin="https://test.example",owner="ops@example.test",uuid="b70c893d-f2a7-4027-a188-0525207c9ad5";
function database(){
  const sql=new DatabaseSync(":memory:");
  for(const n of readdirSync("drizzle").filter(n=>n.endsWith(".sql")).sort())sql.exec(readFileSync("drizzle/"+n,"utf8"));
  function prepare(query,args=[]){
    const s=sql.prepare(query);
    return {bind:(...args)=>prepare(query,args),first:()=>s.get(...args),all:()=>({results:s.all(...args)}),run:()=>({meta:{changes:Number(s.run(...args).changes)}}),execute(){return /^SELECT/i.test(query.trim())?this.all():this.run();}};
  }
  return {prepare,batch(stmts){sql.exec("BEGIN");try{const r=stmts.map(s=>s.execute());sql.exec("COMMIT");return r;}catch(e){sql.exec("ROLLBACK");throw e;}}};
}
async function setup(){
  const env={DB:database(),WORKSPACE_OWNER_EMAIL:owner};let revision=0,data;
  async function call(path,body,ext=false){
    const headers=ext?{"secret":"webhook-test"}:{"oai-authenticated-user-id":"1","oai-authenticated-user-email":owner,Origin:origin};
    const res=await worker.fetch(new Request(origin+"/api/"+path,{headers:{...headers,"Content-Type":"application/json"},method:body?"POST":"GET",body:body?JSON.stringify(body):undefined}),env);
    const answer=await res.json();if(answer.data){data=answer.data;revision=answer.revision;}return [res.status,answer];
  }
  async function op(action,fields){const [code,msg]=await call("operations",{action,revision,fields});assert.equal(code,200,msg.error);return data;}
  const line={sku:"S",name:"تيشيرت",variant:"أسود L",price:50000,cost:10000,quantity:1};
  const seed=demo();seed.orders=["A","B","C","D"].map(id=>({id,status:"ready",sku:"S",product:line.name,variant:line.variant,quantity:1,items:[{...line}],cost:10000,amount:50000,shipping:7000,created:today(),payment:id==="D"?"paymob":"cod",source:"بيع مباشر",vendor:"ZinkPrint"}));seed.opening={pending:0};seed.entries=[];seed.products=[{sku:"S",name:line.name,vendor:"ZinkPrint",price:50000,cost:10000,stock:{}}];
  const [rc]=await call("operations",{action:"init",seed});assert.equal(rc,200);
  return {call,op,env,get revision(){return revision;},get data(){return data;},line};
}
test("deposits, collection and source-specific pending withdrawals are atomic",async()=>{
  const s=await setup();
  await s.op("deposit",{ids:["A"],amount:"100"});
  await s.op("status",{ids:["A"],status:"delivered"});let f=finance(s.data);assert.equal(f.revenue,0);assert.equal(f.pending,40000);assert.equal(f.cash,10000);
  await s.op("status",{ids:["A"],status:"paid"});f=finance(s.data);assert.equal(f.accounts.ZinkPrint,40000);assert.equal(f.revenue,50000);assert.equal(f.pending,0);
  await s.op("request",{source:"ZinkPrint",account:"البنك",amount:"400"});
  assert.equal((await s.call("operations",{action:"request",revision:s.revision,fields:{source:"ZinkPrint",account:"البنك",amount:"1"}}))[0],400);
  await s.op("status",{ids:["D"],status:"paymentPaid"});await s.op("request",{source:"Paymob",account:"البنك",amount:"100"});
  await s.op("status",{ids:["D"],status:"paid"});assert.equal(finance(s.data).accounts.Paymob,50000);
  const w=s.data.withdrawals.find(x=>x.source==="ZinkPrint");
  await s.op("receive",{id:w.id,account:"الخزنة"});f=finance(s.data);assert.equal(f.accounts["الخزنة"],40000);assert.equal(f.revenue,100000);assert.equal(f.accounts.ZinkPrint,0);
  const stale=s.revision;await s.op("archive",{ids:["A"]});await s.op("restore",{ids:["A"]});
  assert.equal((await s.call("operations",{action:"archive",revision:stale,fields:{ids:["A"]}}))[0],409);
  assert.equal(finance(s.data).revenue,100000);
});
test("a withdrawal received now or later posts once, credits the net and locks only while waiting",async()=>{
  const s=await setup();
  await s.op("status",{ids:["A"],status:"paid"});
  const fields={source:"ZinkPrint",account:"البنك",amount:"100",fee:"2",arrival:"received"};
  const revision=s.revision;
  await s.op("request",fields);
  const first=s.data.withdrawals[0];
  assert.equal(first.state,"received");
  const transferEntries=id=>s.data.entries.filter(e=>e.references?.includes(id));
  assert.equal(transferEntries(first.id).length,1);
  const balances=()=>[...["ZinkPrint","البنك","الخزنة"].map(k=>finance(s.data).accounts[k]||0)];
  assert.deepEqual(balances(),[40000,9800,0]);
  assert.equal((await s.call("operations",{action:"request",revision,fields}))[0],409);
  assert.equal((await s.call("operations",{action:"receive",revision:s.revision,fields:{id:first.id,account:"البنك"}}))[0],400);
  await s.op("request",{...fields,arrival:"pending"});
  const second=s.data.withdrawals[0];
  assert.equal(second.state,"pending");assert.deepEqual(balances(),[40000,9800,0]);
  assert.equal(transferEntries(second.id).length,0);
  assert.equal((await s.call("operations",{action:"request",revision:s.revision,fields}))[0],400);
  await s.op("receive",{id:second.id,account:"الخزنة"});
  assert.equal(transferEntries(second.id).length,1);
  assert.deepEqual(balances(),[30000,9800,9800]);
});
test("an order without a collection destination can be confirmed into a registered account",async()=>{
  const s=await setup();
  await s.op("edit",{ids:["B"],fields:{customer:"اختبار",payment:"cod",vendor:"",shipping:0,deposit:0,discount:0,adjustment:0},lines:[{...s.line,originalIndex:0}]});
  await s.op("status",{ids:["B"],status:"delivered"});
  const fields={ids:["B"],status:"paid"};
  for(const collector of ["","حساب مجهول"]){
    assert.equal((await s.call("operations",{action:"status",revision:s.revision,fields:{...fields,collector}}))[0],400);
  }
  await s.op("status",{...fields,collector:"البنك"});
  const order=s.data.orders.find(o=>o.id==="B");
  assert.equal(order.collectionPosted,50000);
  assert.equal(order.collectionSource,"البنك");assert.equal(finance(s.data).cash,50000);
});
test("archive batches, rounds, returns, exact variant stock and resale",async()=>{
  const s=await setup();const original=s.data.round;
  await s.op("deposit",{ids:["A"],amount:"100"});
  await s.op("status",{ids:["A"],status:"returned",outbound:"70",refund:"40",own0:"1",note:"رفض الاستلام"});
  assert.equal(s.data.orders.find(x=>x.id==="A").returnLoss,17000);assert.equal(finance(s.data).cash,6000);
  assert.equal(availableStock(s.data,s.line)["مخزن جواك"],1);assert.equal(availableStock(s.data,{...s.line,variant:"أبيض L"})["مخزن جواك"],undefined);
  let [rc,msg]=await s.call("operations",{revision:s.revision,action:"archive",fields:{ids:["A","B"]}});assert.equal(rc,400);assert.match(msg.error,/B/);
  await s.op("archive",{ids:["A"]});await s.op("round",{round:"2099-01",carry:"yes"});await s.op("restore",{ids:["A"]});assert.equal(s.data.orders.find(x=>x.id==="A").round,original);
  await s.op("status",{ids:["B"],status:"production",manual:"yes",margin:"180",vendor:"ZinkPrint",location0:"مخزن جواك",qty0:"1"});
  const b=s.data.orders.find(x=>x.id==="B");assert.equal(b.cost,0);assert.equal(b.margin,18000);assert.equal(availableStock(s.data,s.line)["مخزن جواك"],0);
  [rc]=await s.call("operations",{revision:s.revision,action:"status",fields:{ids:["A"],status:"ready"}});assert.equal(rc,400);
  await s.op("status",{ids:["B"],status:"canceled",note:"تصحيح"});await s.op("status",{ids:["A"],status:"ready"});assert.equal(availableStock(s.data,s.line)["مخزن جواك"],0);
});
test("webhook deduplicates UUID and authenticated status update uses queued mapping",async()=>{
  const s=await setup();await s.call("eo-config",{key:"test-fixture",secret:"webhook-test"});
  await s.call("eo-incoming",{id:uuid,total_cost:500,shipping_cost:70,payment_method:"cod",status:"pending",cart_items:[{product_id:"S",price:430,quantity:1,product:{name:"تيشيرت",sku:"S"}}]},true);
  await s.call("eo-incoming",{id:uuid,total_cost:500,cart_items:[{}]},true);await s.call("operations");
  assert.equal(s.data.orders.filter(o=>o.uuid===uuid).length,1);
  const id=s.data.orders.find(o=>o.uuid===uuid).id;const requests=[];
  const original=globalThis.fetch;globalThis.fetch=async(url,init)=>{requests.push([url,JSON.parse(init.body).status]);return new Response(null,{status:200});};
  try{await s.op("status",{ids:[id],status:"ready"});assert.deepEqual(requests,[[`https://api.easy-orders.net/api/v1/external-apps/orders/${uuid}/status`,"confirmed"]]);assert.equal(s.data.orders.find(o=>o.id===id).syncState,"synced");}finally{globalThis.fetch=original;}
});

test("editing paid totals reconciles the deposit and collection once; trash restores the archive with its ledger",async()=>{
  const s=await setup();
  await s.op("deposit",{ids:["A"],amount:"100"});
  await s.op("status",{ids:["A"],status:"paid"});
  const fields={customer:"عميل اختبار",shipping:"70",discount:"20",adjustment:"0",deposit:"120"};
  const payload={ids:["A"],fields,lines:[{...s.line,originalIndex:0}]};
  await s.op("edit",payload);let f=finance(s.data);
  assert.equal(f.accounts.ZinkPrint,43000);assert.equal(f.accounts["البنك"],12000);assert.equal(f.revenue,55000);
  const n=s.data.entries.length;await s.op("edit",payload);assert.equal(s.data.entries.length,n);
  await s.op("archive",{ids:["A"]});await s.op("trash",{ids:["A"]});
  assert.equal((await s.call("operations",{action:"status",revision:s.revision,fields:{ids:["A"],status:"ready"}}))[0],400);
  await s.op("untrash",{ids:["A"]});const a=s.data.orders.find(o=>o.id==="A");assert.ok(a.archived);assert.equal(a.status,"paid");assert.equal(s.data.entries.length,n);
});
test("edits with a returned unit preserve the stored variant and reject inconsistent quantities atomically",async()=>{
  const s=await setup();await s.op("status",{ids:["A"],status:"returned",outbound:"70",refund:"0",own0:"1",note:"رفض الاستلام"});
  const fields={customer:"عميل اختبار",shipping:"70",discount:"70",adjustment:"0",deposit:"0"};
  const bad=await s.call("operations",{action:"edit",revision:s.revision,fields:{ids:["A"],fields,lines:[{...s.line,originalIndex:0,variant:"أحمر L"}]}});
  assert.equal(bad[0],400);await s.op("edit",{ids:["A"],fields,lines:[{...s.line,originalIndex:0}]});
  assert.equal(availableStock(s.data,s.line)["مخزن جواك"],1);
});
test("manual retry patches only the chosen UUID and preserves pending status on service failure",async()=>{
  const s=await setup();
  const fields={customer:"اختبار",shipping:0,discount:0,adjustment:0,deposit:0};
  const other="c70c893d-f2a7-4027-a188-0525207c9ad6";
  for(const [id,ref] of [["A",uuid],["B",other]]){await s.op("edit",{ids:[id],fields:{...fields,uuid:ref},lines:[s.line]});await s.op("status",{ids:[id],status:"shipped"});}
  await s.call("eo-config",{key:"test",secret:"webhook-test"});
  const original=globalThis.fetch,requests=[];let status=503;
  globalThis.fetch=async(url,init)=>{requests.push([url,JSON.parse(init.body).status]);return new Response(null,{status});};
  try{
    await s.op("syncOrder",{id:"A"});assert.equal(s.data.orders.find(o=>o.id==="A").syncState,"pending");
    status=200;await s.op("syncOrder",{id:"A"});assert.equal(s.data.orders.find(o=>o.id==="A").syncState,"synced");
    assert.equal(s.data.orders.find(o=>o.id==="B").syncState,"pending");
    assert.deepEqual(requests,Array(2).fill(["https://api.easy-orders.net/api/v1/external-apps/orders/"+uuid+"/status","in_delivery"]));
  }finally{globalThis.fetch=original;}
});
test("replacing a reserved item releases its exact stock variant and recalculates manufacturing",async()=>{
  const s=await setup();
  await s.op("status",{ids:["A"],status:"returned",outbound:"70",refund:"0",own0:"1",note:"رفض"});
  await s.op("status",{ids:["B"],status:"production",manual:"yes",vendor:"ZinkPrint",margin:"50",location0:"مخزن جواك",qty0:1});
  await s.op("edit",{ids:["B"],fields:{customer:"اختبار",shipping:70,deposit:0,adjustment:0,discount:0},lines:[{...s.line,originalIndex:0,variant:"أحمر L"}]});
  const b=s.data.orders.find(o=>o.id==="B");assert.equal(b.cost,10000);assert.equal(b.method,"production");assert.equal(availableStock(s.data,s.line)["مخزن جواك"],1);
});

test("EasyOrders lookup accepts the displayed number, reports failures, and saves the resolved link",async()=>{
  const s=await setup();
  const original=globalThis.fetch;
  await s.call("eo-config",{key:"test-fixture",secret:"webhook-test"});
  try{
    globalThis.fetch=async()=>new Response(null,{status:404});
    const [missing]=await s.call("eo-lookup",{shortId:"# ٥٥٤"});
    assert.equal(missing,404);
    globalThis.fetch=async(url,init)=>{
      if(init.method==="PATCH")return new Response(null,{status:200});
      assert.match(url,/\/orders\/short\/554$/);
      return Response.json({id:uuid,full_name:"عميل اختبار"});
    };
    const [code,link]=await s.call("eo-lookup",{shortId:"# ٥٥٤"});
    assert.equal(code,200);assert.equal(link.uuid,uuid);
    await s.op("status",{ids:["A"],status:"production",vendor:"ZinkPrint",margin:0,shortId:link.number,uuid:link.uuid});
    const order=s.data.orders.find(row=>row.id==="A");
    assert.equal(order.easyNumber,"554");assert.equal(order.uuid,uuid);
  }finally{globalThis.fetch=original;}
});

test("restoring a legacy order retains the sheet's supplementary columns",async()=>{
  const {workbook}=await import("../dist/workbook.js");
  const index=workbook["orders-history"].rows.findIndex(row=>["تم التحصيل","تم الغاء الطلب","مرتجع من الشحن"].includes(row[23])&&row[29]&&row[30]);
  assert.ok(index>=0);
  const row=workbook["orders-history"].rows[index];
  const s=await setup();await s.op("restoreLegacy",{index});
  const order=s.data.orders.find(order=>order.id===String(row[10]));
  assert.deepEqual(
    [order.taager,order.extra,order.extra2,order.coupon,order.altPhone,order.inventoryNotification,order.inventoryProcessed,order.orderMonth],
    [row[11],row[14],row[15],row[19],row[21],row[29],row[30],row[31]]
  );
});

test("the order picker serves fixture photos and keeps variant prices from the linked catalog",async()=>{
  const s=await setup();
  const [code,cache]=await s.call("order-catalog");
  assert.equal(code,200);assert.equal(cache.live,false);
  assert.ok(cache.products.some(product=>product.sku==="TB-40-04"&&product.image==="/order-samples/TB-40-04.png"));
  await s.call("eo-config",{key:"read-catalog-fixture",secret:"webhook-test"});
  const original=globalThis.fetch;
  globalThis.fetch=async(url,init)=>{
    assert.equal(new URL(url).pathname,"/api/v1/external-apps/products");
    assert.equal(new URL(url).searchParams.get("join"),"Variations.Props,Variants.VariationProps");
    assert.equal(init.headers["Api-Key"],"read-catalog-fixture");
    return Response.json({data:[{id:"p",name:"Test product",sku:"BASE",thumb:"https://example.test/cover.webp",price:100,
      variants:[{taager_code:"MED",sale_price:115,variation_props:[{variation:"المقاس",variation_prop:"Medium"}]}]}]});
  };
  try {
    const [,live]=await s.call("order-catalog");
    assert.equal(live.live,true);
    assert.deepEqual(live.products[0].options[0],{title:"المقاس=Medium",price:11500,sku:"MED",image:"https://example.test/cover.webp"});
  } finally {globalThis.fetch=original;}
});

test("profit agreements have separate capital and ownership and conserve every piastre",async()=>{
  const {defaultTerms,distribution,validateTerms}=await import("../dist/profit-agreements.js");
  const t=defaultTerms();const f="funder-one";
  let split=distribution(1000000,t,3000000,{[f]:1000000});
  assert.deepEqual([split.funderTotal,...split.partners.map(p=>p.amount),split.brand],[250000,375000,225000,150000]);
  split=distribution(-10000,t,3000000,{[f]:1000000});
  assert.deepEqual([split.funderTotal,...split.partners.map(p=>p.amount),split.brand], [0,0,0,-10000]);
  assert.equal(split.funders[0].capital,1000000);
  const invalid=structuredClone(t);invalid.partners[0].base=5999;
  assert.throws(()=>validateTerms(invalid),/١٠٠/);
  invalid.partners[0].base=6000;invalid.partners[0].retained=6001;
  assert.throws(()=>validateTerms(invalid),/نقاط/);
  t.partners=[{id:"a",name:"أ",base:3333,retained:100},{id:"b",name:"ب",base:3333,retained:100},{id:"c",name:"ج",base:3334,retained:100}];
  t.funders.push({id:"second",name:"مموّل تاني",mode:"fixed",rate:1000});validateTerms(t);
  for(const cents of [0,1,2,5,11,11111,999999999]){
    split=distribution(cents,t,3000000,{[f]:1000000,second:1000000});
    assert.equal(split.partners.reduce((n,p)=>n+p.amount,split.funderTotal+split.brand),cents);
  }
  t.funders[1].rate=9000;assert.throws(()=>distribution(10000,t,0,{[f]:10000,second:10000}),/أكتر/);
});

test("financing principal, frozen agreements, profit disbursements and later corrections",async()=>{
  const s=await setup(),r=s.data.round,f="funder-one";
  const terms=s.data.agreements;terms.partners[1].name="شريك الاختبار";await s.op("profitTerms",{terms});
  const act=(action,fields={})=>s.op(action,{round:r,...fields});
  const reject=async(action,fields={})=>assert.equal((await s.call("operations",{action,revision:s.revision,fields:{round:r,...fields}}))[0],400);
  await reject("roundFunding",{brandCapital:30000,capital:{[f]:10000}});
  await act("fundingMovement",{partyId:f,type:"capital-in",amount:10000,account:"البنك"});
  await reject("fundingMovement",{partyId:f,type:"capital-opening",amount:10000});
  await act("roundFunding",{brandCapital:30000,capital:{[f]:10000}});await reject("closeDistribution");
  await s.op("status",{ids:["A"],status:"paid"});
  await s.op("status",{ids:["B","C","D"],status:"canceled",note:"ملغي"});
  await act("closeDistribution");
  const closed=structuredClone(s.data.financeRounds.find(x=>x.id===r).closed);
  assert.equal(closed.trading.net,33000);
  assert.deepEqual([closed.split.funderTotal,...closed.split.partners.map(x=>x.amount),closed.split.brand],[8250,12375,7425,4950]);
  await reject("profitPayment",{partyId:f,amount:1,account:"البنك"});
  await reject("fundingMovement",{partyId:f,type:"capital-out",amount:10001,account:"البنك"});
  await act("fundingMovement",{partyId:f,type:"capital-out",amount:10000,account:"البنك"});
  await s.op("request",{source:"ZinkPrint",account:"البنك",amount:"500"});
  await s.op("receive",{id:s.data.withdrawals[0].id,account:"البنك"});
  await act("profitPayment",{partyId:f,amount:8250,account:"البنك"});await reject("profitPayment",{partyId:f,amount:1,account:"البنك"});
  await act("profitPayment",{partyId:"fares",amount:10000,account:"البنك"});
  await reject("roundFunding",{brandCapital:0,capital:{}});
  terms.partners[0].retained=2000;await s.op("profitTerms",{terms});
  assert.deepEqual(s.data.financeRounds.find(x=>x.id===r).closed,closed);
  assert.equal(s.data.financeRounds.find(x=>x.id===r).terms.partners[0].retained,1000);
  await s.op("round",{round:"2098-03",carry:"yes"});
  assert.equal(s.data.financeRounds.find(x=>x.id==="2098-03").terms.partners[0].retained,2000);
  await s.op("status",{ids:["A"],status:"canceled",note:"تصحيح بعد القفل"});
  await s.op("roundFunding",{round:"2098-03",brandCapital:0,capital:{}});
  await s.op("closeDistribution",{round:"2098-03"});
  const next=s.data.financeRounds.find(x=>x.id==="2098-03").closed;
  assert.deepEqual(next.corrections,[{round:r,amount:-33000}]);assert.equal(next.split.brand,-33000);
  await s.op("round",{round:"2098-04",carry:"yes"});await s.op("roundFunding",{round:"2098-04",brandCapital:0,capital:{}});
  await s.op("closeDistribution",{round:"2098-04"});
  assert.deepEqual(s.data.financeRounds.find(x=>x.id==="2098-04").closed.corrections,[]);
});

test("sound returned stock keeps its actual value until resale, financing is never an operating expense",async()=>{
  const {roundTrading}=await import("../dist/round-accounts.js");
  const {principal}=await import("../dist/profit-agreements.js");
  const s=await setup(),r=s.data.round;
  await s.op("fundingMovement",{round:r,partyId:"funder-one",type:"capital-opening",amount:123400});
  assert.equal(finance(s.data).cash,0);assert.equal(principal(s.data,"funder-one"),123400);
  await s.op("status",{ids:["A"],status:"returned",note:"رفض",outbound:"70",manufacturing:"120",own0:"1"});
  let t=roundTrading(s.data,r);assert.equal(t.recovered,12000);assert.equal(t.returnLoss,7000);assert.equal(t.net,-7000);
  await s.op("status",{ids:["B"],status:"production",manual:"yes",vendor:"ZinkPrint",margin:"280",qty0:"1",location0:"مخزن جواك",supplierShipping:"85"});
  await s.op("status",{ids:["B"],status:"paid"});
  t=roundTrading(s.data,r);assert.equal(t.goods,12000);assert.equal(t.shipping,8500);
  assert.equal(t.net,22500);assert.equal(finance(s.data).contribution,22500);
});

test("order-only roles cannot see or change financial agreements",async()=>{
  const s=await setup();
  s.env.DB.prepare("INSERT INTO roles VALUES(?,?,?)").bind("orders-only","أوردرات",JSON.stringify(["orders:view","orders:edit","settings:edit"])).run();
  s.env.DB.prepare("INSERT INTO members VALUES(?,?,?,1)").bind("staff@example.test","عضو","orders-only").run();
  const headers={"oai-authenticated-user-id":"2","oai-authenticated-user-email":"staff@example.test",Origin:origin,"Content-Type":"application/json"};
  const get=await worker.fetch(new Request(origin+"/api/operations",{headers}),s.env);
  const snap=await get.json();assert.equal(snap.data.agreements,null);assert.deepEqual(snap.data.financeRounds,[]);
  const res=await worker.fetch(new Request(origin+"/api/operations",{method:"POST",headers,body:JSON.stringify({action:"profitTerms",revision:s.revision,fields:{terms:s.data.agreements}})}),s.env);
  assert.equal(res.status,403);
});

test("prepaid and net suppliers book the unpaid customer balance and actual shipping exactly once",async()=>{
  const {roundTrading}=await import("../dist/round-accounts.js");
  for(const [vendor,atPreparation] of [["ZinkPrint",-20000],["برنليت",-20000],["تي بلس",0]]){
    const s=await setup();
    const status=(target,fields={})=>s.op("status",{ids:["A"],status:target,...fields});
    await s.op("deposit",{ids:["A"],amount:"100"});
    await status("production",{vendor,manual:"yes",margin:"300",supplierShipping:"100"});
    assert.equal(finance(s.data).accounts[vendor],atPreparation,vendor);
    await status("delivered");assert.equal(finance(s.data).pending,40000);
    assert.equal(roundTrading(s.data,s.data.round).net,0);
    await status("paid");const count=s.data.entries.length;await status("paid");
    assert.equal(s.data.entries.length,count);
    assert.equal(finance(s.data).accounts[vendor],20000);
    assert.equal(finance(s.data).accounts["البنك"],10000);
    assert.equal(finance(s.data).pending,0);
    assert.equal(roundTrading(s.data,s.data.round).net,30000);
  }
  const s=await setup();
  await s.op("deposit",{ids:["A"],amount:"500"});
  await s.op("status",{ids:["A"],status:"production",vendor:"T Plus",manual:"yes",margin:"300",supplierShipping:"100"});
  assert.equal(finance(s.data).accounts["تي بلس"],-20000);
  await s.op("status",{ids:["A"],status:"paid"});
  assert.equal(finance(s.data).accounts["تي بلس"],-20000);
  assert.equal(finance(s.data).accounts["البنك"],50000);
});

test("cancellation reflects the actual supplier refund and retained deposit",async()=>{
  for(const [refundCost,balance,net] of [["yes",-20000,-14000],["no",0,6000]]){
    const s=await setup();
    await s.op("deposit",{ids:["A"],amount:"100"});
    await s.op("status",{ids:["A"],status:"production",vendor:"ZinkPrint",manual:"yes",margin:"300",supplierShipping:"100"});
    await s.op("status",{ids:["A"],status:"canceled",keepSupplierCost:refundCost,refund:"40",note:"اختبار مصير التكلفة"});
    assert.equal(finance(s.data).accounts.ZinkPrint,balance);
    assert.equal(finance(s.data).accounts["البنك"],6000);
    assert.equal(finance(s.data).contribution,net);
  }
});

test("configured fees, pending source locks, monthly activity and opening pending reconcile",async()=>{
  const {freshFees}=await import("../dist/finance-wallets.js");
  const {tradingReport}=await import("../dist/round-accounts.js");
  const s=await setup(),name="منصة تجريبية",fees=freshFees();
  fees.withdraw={flat:1000,rate:250,side:"deduct"};
  fees.deposit={flat:100,rate:0,side:"extra"};
  fees.transfer={flat:0,rate:100,side:"extra"};
  await s.op("walletRule",{name,isNew:true,type:"market",mode:"manual",fees});
  const move=(type,source,target,amount)=>s.op("walletMovement",{type,source,target,amount,note:"تسوية اختبار"});
  const status=(action,fields)=>s.call("operations",{revision:s.revision,action,fields});
  await move("deposit",null,name,100000);
  await s.op("request",{source:name,account:"البنك",amount:"200"});
  assert.equal(s.data.withdrawals[0].fee,1500);
  assert.equal((await status("walletMovement",{type:"transfer",source:name,target:"البنك",amount:1000,note:"معلّق"}))[0],400);
  await move("deposit",null,"الخزنة",5000);
  await move("transfer","الخزنة","البنك",5000);
  const withdrawal=s.data.withdrawals[0].id;
  await s.op("receive",{id:withdrawal,account:"البنك"});
  assert.equal((await status("receive",{id:withdrawal,account:"البنك"}))[0],400);
  await move("transfer",name,"الخزنة",10000);
  let f=finance(s.data);
  assert.deepEqual([f.accounts[name],f.accounts["البنك"],f.accounts["الخزنة"]],[69900,23500,10000]);
  assert.equal(f.contribution,-1700);
  await s.op("entry",{kind:"sale",account:"البنك",amount:"60",label:"دخول للعبة",date:today()});
  await s.op("entry",{kind:"expense",activity:"game",account:"البنك",amount:"10",label:"مصروف للعبة",date:today()});
  await s.op("walletPendingOpening",{amount:30000,note:"كشف التحصيل السابق"});
  await s.op("status",{ids:["B"],status:"delivered"});
  f=finance(s.data);
  assert.equal(f.pending,80000);assert.equal(f.cash,38500);assert.equal(f.contribution,3300);
  assert.ok(!Object.hasOwn(f.accounts,"undefined"));
  const month=today().slice(0,7);
  assert.equal(tradingReport(s.data,{month,activity:"game"}).net,5000);
  const result=tradingReport(s.data,{month,activity:"brand",daily:true});
  assert.equal(result.net,-1700);assert.equal(result.days.reduce((n,d)=>n+d.net,0),result.net);
});

test("preparation automatically reuses exact stock held at the selected supplier",async()=>{
  const s=await setup();
  await s.op("status",{ids:["A"],status:"returned",note:"إعادة بيع",outbound:"70",supplier0:"1"});
  await s.op("status",{ids:["B"],status:"production",vendor:"ZinkPrint",manual:"yes",margin:"300",supplierShipping:"70"});
  const order=s.data.orders.find(o=>o.id==="B");
  assert.equal(order.cost,0);assert.equal(order.allocation[0].value,10000);
  assert.equal(availableStock(s.data,s.line).ZinkPrint,0);
  assert.equal(finance(s.data).accounts.ZinkPrint,-7000);
});
