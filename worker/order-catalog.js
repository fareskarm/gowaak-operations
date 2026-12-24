import snapshot from "./store-catalog.json";
import {parseAmount} from "../dist/model.js";
import {photoUrl} from "../dist/order-detail-tools.js";

const endpoint="https://api.easy-orders.net/api/v1/external-apps/products";
const validPrice=value=>Number.isSafeInteger(value)&&value>=0;
const productPrice=(product,fallback=NaN)=>{
  const sale=parseAmount(product.sale_price);
  const price=parseAmount(product.price);
  return sale>0?sale:validPrice(price)?price:fallback;
};
const clean=value=>typeof value==="string"?value.trim():"";

function formatCatalog(rows, localDemo=false) {
  const imageFor=(...values)=>photoUrl(...values)||(localDemo&&values.find(v=>typeof v==="string"&&/^\/order-samples\/[A-Z0-9-]+\.png$/.test(v)))||"";
  return rows.flatMap(row=>{
    const name=clean(row.name),sku=clean(row.sku)||clean(row.taager_code)||clean(row.id);
    const price=productPrice(row),image=imageFor(row.thumb,row.images);
    if(!sku||!name||!validPrice(price))return [];
    const options=new Map();
    for(const variant of Array.isArray(row.variants)?row.variants:[]){
      const title=clean(variant.title)||(Array.isArray(variant.variation_props)?variant.variation_props:[]).map(p=>p.variation+"="+p.variation_prop).sort().join(" / ");
      if(title&&!options.has(title)){
        options.set(title,{title,price:productPrice(variant,price),sku:clean(variant.sku)||clean(variant.taager_code)||sku,image:imageFor(variant.thumb,variant.image)||image});
      }
    }
    return [{pickerId:"store:"+row.id,name,sku,price,image,options:[...options.values()]}];
  });
}

const savedCatalog=formatCatalog(snapshot,true);
let cached;
async function fetchCatalog(key) {
  const products=new Map();
  const deadline=AbortSignal.timeout(8500);
  for(let page=1;page<=20;page++){
    const query=new URLSearchParams({page:String(page),limit:"50",join:"Variations.Props,Variants.VariationProps"});
    const result=await fetch(endpoint+"?"+query,{headers:{"Api-Key":key},redirect:"error",signal:deadline});
    if(!result.ok)throw Error("Catalog unavailable");
    const payload=await result.json();
    const rows=Array.isArray(payload)?payload:payload.data;
    if(!Array.isArray(rows))throw Error("Unexpected catalog response");
    const size=products.size;
    for(const row of rows)if(row.id&&!["draft","archived","inactive"].includes(row.status))products.set(row.id,row);
    if(rows.length<50||size===products.size)break;
  }
  return formatCatalog([...products.values()]);
}

export async function orderCatalog(key){
  if(!key)return {products:savedCatalog,live:false};
  if(cached?.key!==key||cached.expires<=Date.now()){
    cached={key,expires:Date.now()+5*60*1000,result:fetchCatalog(key).then(products=>({products,live:true})).catch(()=>({products:savedCatalog,live:false}))};
  }
  return cached.result;
}
