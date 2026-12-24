import {orderLines} from "./model.js";

export function photoUrl(...values){
  for(const value of values.flat(Infinity)){
    const url=typeof value==="string"?value:value?.url||value?.src||value?.image_url;
    if(typeof url==="string"&&url.length<=3000){
      try{const parsed=new URL(url);if(parsed.protocol==="https:"&&!parsed.username&&!parsed.password)return parsed.href;}catch{}
    }
  }
  return "";
}
export function whatsappDraft(order,money){
  let phone=String(order.phone||"").replace(/[٠-٩]/g,c=>"٠١٢٣٤٥٦٧٨٩".indexOf(c)).replace(/[()\s-]/g,"").replace(/^\+|^00/,"");
  if(/^01[0125]\d{8}$/.test(phone))phone="20"+phone.slice(1);
  if(!/^[1-9]\d{7,14}$/.test(phone))return "";
  const items=orderLines(order).map(l=>l.quantity+" × "+l.name+(l.variant?" ("+l.variant+")":"")).join("\n");
  const draft="أهلاً "+(order.customer||"بيك")+"، معاك جواك. بنأكد معاك أوردر "+order.id+" 👋\n"+items+"\nالإجمالي شامل الشحن "+money(order.amount)+(order.deposit?"\nالعربون "+money(order.deposit):"")+(order.address?"\nعنوان التوصيل "+order.address:"")+"\nممكن تأكدلنا التفاصيل؟";
  return "https://wa.me/"+phone+"?text="+encodeURIComponent(draft);
}

export function normalizeOrderNumber(value){
  const number=String(value??"").trim().replace(/^#\s*/,"").replace(/[٠-٩۰-۹]/g,c=>String("٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹".indexOf(c)%10));
  return /^\d{1,15}$/.test(number)?number:"";
}
export function easyOrderNumber(order){
  return normalizeOrderNumber(order.easyNumber)||((order.legacy||order.source==="EasyOrders")?normalizeOrderNumber(order.id):"");
}
export function inventoryProcessed(order){
  if(order.allocation?.length||order.returnStock?.length||order.method==="stock"||order.status==="resell")return "نعم";
  return order.inventoryProcessed ?? "لا";
}
export function productSubtotal(order){
  return order.productValue??(order.items?.length?
    order.items.reduce((sum,line)=>sum+line.price*line.quantity,0):
    Math.max(0,order.amount-(order.shipping||0)+(order.discount||0)-(order.adjustment||0)));
}
