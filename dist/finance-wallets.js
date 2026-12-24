export const walletTypes={cash:"خزنة أو محفظة",bank:"بنك",gateway:"بوابة دفع",supplier:"مورد",market:"ماركت بليس"};
const basics=[["الخزنة","cash"],["البنك","bank"],["المحفظة","cash"],["Paymob","gateway"]];
const check=(c,m)=>{if(!c)throw Error(m);};
const cents=n=>Number.isSafeInteger(n)&&n>=0&&n<=999999999;
const defaultFee=()=>({flat:0,rate:0,side:"deduct"});
export const feeKinds={transfer:"التحويل",withdraw:"السحب",deposit:"الإيداع"};
export const freshFees=()=>Object.fromEntries(Object.keys(feeKinds).map(k=>[k,defaultFee()]));
const alias=s=>String(s).trim().toLowerCase().replace(/[\s_-]/g,"");
const knownSuppliers=[
  ["ZinkPrint",["zinkprint","zink","زينك","زينكبرنت"],"prepaid"],
  ["برنليت",["printlet","prntlet","برنليت","برنتليت"],"prepaid"],
  ["تي بلس",["tplus","t+","تيبلس","تىبلس"],"net"]
];
function known(name){return knownSuppliers.find(([,tags])=>tags.includes(alias(name)));}
export function walletList(data){
  const names=new Map(basics);
  for(const s of data.suppliers||[])if(s.name&&["مورد","ماركت بليس"].includes(s.role))names.set(s.name,s.role==="مورد"?"supplier":"market");
  for(const w of data.walletRules||[])names.set(w.name,w.type);
  for(const e of data.entries||[])for(const name of [e.account,e.source])if(name && name!=="أول المدة" && !names.has(name))names.set(name,"supplier");
  for(const name of Object.keys(data.opening||{}))if(name!=="pending" && !names.has(name))names.set(name,known(name)?"supplier":"cash");
  for(const [name,aliases] of knownSuppliers)if(![...names.keys()].some(n=>aliases.includes(alias(n))))names.set(name,"supplier");
  return [...names].map(([name,type])=>{
    const custom=(data.walletRules||[]).find(w=>w.name===name);
    return custom||{name,type,mode:type==="supplier"?(known(name)?.[2]||"manual"):"manual",fees:freshFees()};
  });
}
export const liquidNames=data=>walletList(data).filter(w=>["bank","cash"].includes(w.type)).map(w=>w.name);
export function supplierMode(data,name){
  return (data.walletRules||[]).find(w=>w.name===name)?.mode||known(name)?.[2]||"manual";
}
export function walletName(data,entered){
  const wallets=walletList(data);
  const exact=wallets.find(w=>w.name===entered);
  if(exact)return exact.name;
  const supplier=known(entered);
  return wallets.find(w=>alias(w.name)===alias(entered)||(supplier&&known(w.name)===supplier))?.name||entered;
}
export function saveWallet(data,v){
  const name=typeof v.name==="string"?v.name.trim():"";
  check(name&&name.length<=80&&name!=="pending"&&name!=="أول المدة"&&name!=="prototype"&&!Object.hasOwn(Object.prototype,name),"راجع اسم الحساب.");
  const canonical=walletName(data,name);
  const existing=walletList(data).find(w=>w.name===canonical);
  check(v.isNew?!existing:existing&&existing.name===name,"اسم الحساب مستخدم أو اتغيّر. اختار من الحسابات الموجودة.");
  check(Object.hasOwn(walletTypes,v.type),"حدّد نوع الحساب.");
  check(!existing||existing.type===v.type,"نوع الحساب المسجّل مرتبط بحركاته.");
  check(v.type!=="supplier"||["net","prepaid","manual"].includes(v.mode),"راجع اتفاق محفظة المورد.");
  const fees={};
  for(const k of Object.keys(feeKinds)){
    const f=v.fees?.[k];
    check(f&&cents(f.flat)&&Number.isInteger(f.rate)&&f.rate>=0&&f.rate<=10000&&["deduct","extra"].includes(f.side),"راجع مبلغ الرسوم ونسبتها وطريقة خصمها.");
    fees[k]={flat:f.flat,rate:f.rate,side:f.side};
  }
  const rule={name,type:v.type,mode:v.type==="supplier"?v.mode:"manual",fees};
  data.walletRules=[...(data.walletRules||[]).filter(w=>w.name!==name),rule];
  if(v.type==="supplier"&&!data.suppliers.some(s=>s.name===name))data.suppliers.push({id:"V-"+data.seq++,name,role:"مورد",note:""});
}
export function feeQuote(wallet,type,amount,override){
  const r=wallet?.fees?.[type]||defaultFee();
  check(cents(amount)&&amount>0,"اكتب مبلغ أكبر من صفر.");
  const fee=override==null?r.flat+Math.round(amount*r.rate/10000):override;
  const gross=amount+(r.side==="extra"?fee:0),net=gross-fee;
  check(cents(fee)&&cents(gross)&&net>=0,"راجع الرسوم وإجمالي الحركة.");
  return {gross,fee,net};
}
export function manualMovement(data,v,balances,date,who){
  const list=walletList(data),type=v.type;
  check(["transfer","deposit","withdraw","reconcile"].includes(type),"اختار نوع حركة صحيح.");
  const source=list.find(w=>w.name===v.source),target=list.find(w=>w.name===v.target);
  const wallet=type==="deposit"?target:source;
  check(wallet&&(type!=="transfer"||target&&source.name!==target.name),"راجع الحساب المصدر والحساب المستلم.");
  check(typeof v.note==="string"&&v.note.trim()&&v.note.length<=180,"اكتب بيان للحركة.");
  const row={id:"TX-"+data.seq++,date,round:data.round,author:who,label:v.note.trim(),category:"حركة رصيد",financeType:type};
  const before=balances[wallet.name]||0;
  if(type==="reconcile"){
    check(Number.isSafeInteger(v.amount)&&Math.abs(v.amount)<=999999999&&v.amount!==before,"أدخل الرصيد الفعلي المختلف، مع سبب الفرق.");
    data.entries.unshift({...row,kind:"movement",account:wallet.name,delta:v.amount-before,amount:Math.abs(v.amount-before),balanceBefore:before,balanceAfter:v.amount,category:"مطابقة رصيد"});return;
  }
  const q=feeQuote(wallet,type,v.amount,v.fee);
  if(type!=="deposit"){
    check(!data.withdrawals?.some(w=>w.source===source.name&&w.state==="pending"),"في طلب سحب معلّق من نفس الحساب.");
    check(before>=q.gross,"الرصيد المتاح في الحساب أقل من المبلغ والرسوم.");
  }
  if(type==="transfer"){
    data.entries.unshift({...row,kind:"settlement",workflow:true,account:target.name,source:source.name,gross:q.gross,amount:q.net,fee:q.fee,category:"تحويل بين الحسابات"});return;
  }
  const delta=type==="deposit"?q.net:-q.gross;
  data.entries.unshift({...row,kind:"movement",account:wallet.name,delta,amount:Math.abs(delta),fee:q.fee,category:type==="deposit"?"إيداع رأس مال":"سحب رأس مال"});
}

export function stockValuation(products){
  const locations=new Map();
  for(const p of products||[]){
    for(const [location,count] of Object.entries(p.stock||{})){
      if(!(count>0))continue;
      let value=count*(p.cost||0);
      for(const [variant,balances] of Object.entries(p.stockVariants||{})){
        const booked=p.stockValues?.[variant]?.[location];
        if(booked!=null)value+=booked-(balances[location]||0)*(p.cost||0);
      }
      const group=locations.get(location)||{name:location,quantity:0,value:0};
      group.quantity+=count;group.value+=value;locations.set(location,group);
    }
  }
  return [...locations.values()];
}

