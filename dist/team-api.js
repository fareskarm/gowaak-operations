export async function api(path,data) {
  const response=await fetch("/api/"+path,data?{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)
  }:{cache:"no-store"});
  const result=await response.json().catch(()=>({}));
  if(!response.ok) throw Error(result.error||"الاتصال بمساحة الفريق غير متاح دلوقتي.");
  return result;
}

export function dateInCairo(value) {
  const [day,clock]=value.split("T");
  if(!day||!clock) throw Error("اختار تاريخ ووقت الاجتماع.");
  const target=Date.parse(day+"T"+clock+":00Z");
  const formatter=new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Cairo",hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit"});
  const asLocal=utc=>{
    const parts=Object.fromEntries(formatter.formatToParts(new Date(utc)).filter(part=>part.type!=="literal").map(part=>[part.type,part.value]));
    return Date.parse(parts.year+"-"+parts.month+"-"+parts.day+"T"+parts.hour+":"+parts.minute+":"+parts.second+"Z");
  };
  const candidate=target-(asLocal(target)-target);
  if(!Number.isFinite(candidate)||asLocal(candidate)!==target) throw Error("الوقت ده مش متاح في توقيت القاهرة.");
  return new Date(candidate).toISOString();
}
