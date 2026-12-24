const sections=["home","orders","inventory","studio","vendors","finance","reports","marketing","notices","team","meetings","settings"];
const allowedPermissions=sections.flatMap(section=>["view","edit","export"].map(action=>section+":"+action));
const ownerPermissions=[...allowedPermissions,"admin"];
const headers={"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
const reply=(body,status=200)=>Response.json(body,{status,headers});
const fail=(message,status=400)=>reply({error:message},status);
const field=(value,max)=>typeof value==="string"?value.trim().slice(0,max):"";
const email=value=>field(value,254).toLowerCase();
const parse=value=>JSON.parse(value);
const isEmail=value=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

async function getViewer(request,env) {
  const key=request.headers.get("oai-authenticated-user-id");
  const address=email(request.headers.get("oai-authenticated-user-email"));
  if(!key || !isEmail(address)) return null;
  let name=request.headers.get("oai-authenticated-user-full-name")||address.split("@")[0];
  if(request.headers.get("oai-authenticated-user-full-name-encoding")==="percent-encoded-utf-8") {
    try{name=decodeURIComponent(name);}catch{}
  }
  if(address===email(env.WORKSPACE_OWNER_EMAIL)) return {email:address,name:(await env.DB.prepare("SELECT name FROM user_profiles WHERE email=?").bind(address).first())?.name||name,owner:true,role:"الأدمن",permissions:ownerPermissions};
  const member=await env.DB.prepare("SELECT m.name,r.name AS role,r.permissions FROM members m JOIN roles r ON m.role_id=r.id WHERE m.email=? AND m.active=1").bind(address).first();
  return member?{email:address,name:member.name,owner:false,role:member.role,permissions:parse(member.permissions)}:null;
}
const has=(viewer,permission)=>viewer.owner||viewer.permissions.includes(permission);
async function everyone(db,env,viewer) {
  const {results}=await db.prepare("SELECT email,name FROM members WHERE active=1 ORDER BY name LIMIT 100").all();
  const root=email(env.WORKSPACE_OWNER_EMAIL);
  return [{email:root,name:viewer.owner?viewer.name:"مسؤول جواك"},...results];
}
async function teamSnapshot(db,env,viewer,requested) {
  const people=await everyone(db,env,viewer);
  const rooms=has(viewer,"team:view")?(await db.prepare("SELECT * FROM rooms WHERE EXISTS(SELECT 1 FROM json_each(rooms.people) WHERE value=?) ORDER BY updated DESC LIMIT 100").bind(viewer.email).all()).results.map(r=>({...r,people:parse(r.people)})):[];
  const room=rooms.find(r=>r.id===requested)||rooms[0];
  const messages=room?(await db.prepare("SELECT * FROM (SELECT * FROM messages WHERE room_id=? ORDER BY sent DESC,id DESC LIMIT 160) ORDER BY sent,id").bind(room.id).all()).results:[];
  const meetings=has(viewer,"meetings:view")?(await db.prepare("SELECT * FROM meetings WHERE EXISTS(SELECT 1 FROM json_each(meetings.people) WHERE value=?) ORDER BY starts DESC LIMIT 100").bind(viewer.email).all()).results.map(m=>({...m,people:parse(m.people)})):[];
  return {people,rooms,room:room?.id||null,messages,meetings};
}
async function adminSnapshot(db) {
  const {results:roles}=await db.prepare("SELECT * FROM roles ORDER BY name").all();
  const {results:members}=await db.prepare("SELECT * FROM members ORDER BY name").all();
  return {roles:roles.map(r=>({...r,permissions:parse(r.permissions)})),members};
}
async function api(request,env,url) {
  if(!env.DB||!env.WORKSPACE_OWNER_EMAIL) return fail("إعداد حسابات الفريق لسه ما اكتملش.",503);
  if(url.pathname==="/api/eo-incoming")return GowaakOps.operationsApi(request,env,url,null);
  const viewer=await getViewer(request,env);
  if(!viewer) return fail("سجّل الدخول بحساب عنده وصول لمساحة جواك.",403);
  const db=env.DB, route=url.pathname;
  if(["/api/operations","/api/eo-config","/api/eo-lookup","/api/order-catalog"].includes(route))return GowaakOps.operationsApi(request,env,url,viewer);
  if(route.startsWith("/api/studio")) return studioApi(request,env,url,viewer);
  if(request.method==="GET") {
    if(route==="/api/session") {
      const prefs=await db.prepare("SELECT value FROM user_preferences WHERE email=?").bind(viewer.email).first();
      const profile=await db.prepare("SELECT birthday,gender,phone,job,bio,avatar FROM user_profiles WHERE email=?").bind(viewer.email).first();
      return reply({viewer,profile:profile||{},preferences:prefs?parse(prefs.value):null});
    }
    if(route==="/api/admin") return viewer.owner?reply(await adminSnapshot(db)):fail("الإعداد ده للأدمن.",403);
    if(route==="/api/team") return has(viewer,"team:view")||has(viewer,"meetings:view")?reply(await teamSnapshot(db,env,viewer,url.searchParams.get("room"))):fail("الدور الحالي معندوش صلاحية عرض صفحة الفريق.",403);
    return fail("المسار غير متاح.",404);
  }
  if(request.method!=="POST") return fail("الطريقة غير متاحة.",405);
  if(request.headers.get("Origin")!==url.origin || !request.headers.get("Content-Type")?.startsWith("application/json")) return fail("الطلب لازم ييجي من لوحة جواك.",403);
  const raw=await request.text();
  if(raw.length>(route==="/api/profile"?100000:24000)) return fail("البيانات أكبر من الحجم المسموح.",413);
  const input=parse(raw);
  if(!input||typeof input!=="object") return fail("راجع البيانات.");
  const {action}=input;
  if(route==="/api/profile"){
    const limits={name:70,birthday:10,gender:10,phone:30,job:80,bio:400,avatar:95000};
    if(Object.keys(input).some(k=>!Object.hasOwn(limits,k))||Object.entries(limits).some(([k,max])=>typeof input[k]!=="string"||input[k].length>max))return fail("راجع بيانات الملف الشخصي.");
    const {name,birthday,gender,phone,job,bio,avatar}=Object.fromEntries(Object.keys(limits).map(k=>[k,input[k].trim()]));
    if(!name||!["","male","female","other"].includes(gender))return fail("راجع الاسم والنوع.");
    if(birthday){
      const time=Date.parse(birthday+"T00:00:00Z");
      if(!/^\d{4}-\d{2}-\d{2}$/.test(birthday)||!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==birthday||birthday>new Intl.DateTimeFormat("en-CA",{timeZone:"Africa/Cairo"}).format(new Date()))return fail("راجع تاريخ الميلاد.");
    }
    if(avatar&&!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(avatar))return fail("اختار صورة صالحة للبروفايل.");
    const update=db.prepare("INSERT INTO user_profiles (email,name,birthday,gender,phone,job,bio,avatar) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET name=excluded.name,birthday=excluded.birthday,gender=excluded.gender,phone=excluded.phone,job=excluded.job,bio=excluded.bio,avatar=excluded.avatar").bind(viewer.email,name,birthday,gender,phone,job,bio,avatar);
    if(viewer.owner)await update.run();
    else await db.batch([update,db.prepare("UPDATE members SET name=? WHERE email=?").bind(name,viewer.email)]);
    return reply({name,profile:{birthday,gender,phone,job,bio,avatar}});
  }
  if(route==="/api/session"&&action==="preferences") {
    const value=JSON.stringify(input.value);
    if(!input.value||typeof input.value!=="object"||value.length>8000) return fail("راجع إعدادات الحساب.");
    await db.prepare("INSERT INTO user_preferences (email,value) VALUES (?,?) ON CONFLICT(email) DO UPDATE SET value=excluded.value").bind(viewer.email,value).run();
    return reply({ok:true});
  }
  if(route==="/api/admin") {
    if(!viewer.owner) return fail("الإعداد ده للأدمن.",403);
    if(action==="role") {
      const name=field(input.name,70);
      const id=field(input.id,50)||crypto.randomUUID();
      const permissions=Array.isArray(input.permissions)?[...new Set(input.permissions.filter(p=>allowedPermissions.includes(p)))]:[];
      if(!name || name==="الأدمن" || !permissions.length) return fail("اختار اسم للدور وصلاحية واحدة على الأقل.");
      for(const access of permissions.slice()) if(!access.endsWith(":view")) {
        const view=access.split(":")[0]+":view";
        if(!permissions.includes(view)) permissions.push(view);
      }
      if(await db.prepare("SELECT id FROM roles WHERE name=? AND id<>?").bind(name,id).first()) return fail("فيه دور بالفعل بالاسم ده.");
      await db.prepare("INSERT INTO roles (id,name,permissions) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,permissions=excluded.permissions").bind(id,name,JSON.stringify(permissions)).run();
      return reply(await adminSnapshot(db));
    }
    if(action==="bulk-members") {
      const ids=Array.isArray(input.emails)?[...new Set(input.emails.map(email))]:[];
      const role=field(input.role,50),active=input.active;
      if(!ids.length||ids.length>100||ids.some(address=>!isEmail(address)||address===email(env.WORKSPACE_OWNER_EMAIL))||
        !["","yes","no"].includes(active)||(!role&&!active)) return fail("راجع الأعضاء والتغييرات.");
      if(role&&!await db.prepare("SELECT id FROM roles WHERE id=?").bind(role).first()) return fail("الدور ده مش موجود.");
      const list=JSON.stringify(ids);
      const target=await db.prepare("SELECT COUNT(*) AS n FROM members WHERE email IN (SELECT value FROM json_each(?))").bind(list).first();
      if(target.n!==ids.length) return fail("في أعضاء في التحديد مبقوش موجودين.");
      await db.prepare("UPDATE members SET role_id=COALESCE(?,role_id),active=COALESCE(?,active) WHERE email IN (SELECT value FROM json_each(?))")
        .bind(role||null,active==="yes"?1:active==="no"?0:null,list).run();
      return reply(await adminSnapshot(db));
    }
    if(action==="member") {
      const address=email(input.email), name=field(input.name,70), role=field(input.role,50);
      if(!isEmail(address)||!name||address===email(env.WORKSPACE_OWNER_EMAIL)||!await db.prepare("SELECT id FROM roles WHERE id=?").bind(role).first()) return fail("راجع البريد والاسم والدور.");
      await db.prepare("INSERT INTO members (email,name,role_id,active) VALUES (?,?,?,?) ON CONFLICT(email) DO UPDATE SET name=excluded.name,role_id=excluded.role_id,active=excluded.active").bind(address,name,role,input.active===false?0:1).run();
      return reply(await adminSnapshot(db));
    }
    return fail("الإجراء غير متاح.",404);
  }
  if(route==="/api/team") {
    if(action==="room"&&has(viewer,"team:edit")) {
      const people=await everyone(db,env,viewer);
      const selected=[...new Set((Array.isArray(input.people)?input.people:[]).map(email))].filter(x=>x!==viewer.email);
      const title=field(input.title,80)||people.find(p=>p.email===selected[0])?.name;
      if(!selected.length||selected.length>20||selected.some(x=>!people.some(p=>p.email===x))) return fail("اختار أعضاء فعالين للمحادثة.");
      const id=crypto.randomUUID();
      await db.prepare("INSERT INTO rooms (id,title,creator,people,updated) VALUES (?,?,?,?,?)").bind(id,title,viewer.email,JSON.stringify([viewer.email,...selected]),Date.now()).run();
      return reply(await teamSnapshot(db,env,viewer,id));
    }
    if(action==="message"&&has(viewer,"team:edit")) {
      const id=field(input.room,50), text=field(input.text,2500);
      const room=await db.prepare("SELECT id FROM rooms WHERE id=? AND EXISTS(SELECT 1 FROM json_each(rooms.people) WHERE value=?)").bind(id,viewer.email).first();
      if(!room) return fail("المحادثة دي مش متاحة لحسابك.",403);
      if(!text) return fail("اكتب رسالة الأول.");
      const now=Date.now();
      await db.batch([
        db.prepare("INSERT INTO messages (id,room_id,author,name,text,sent) VALUES (?,?,?,?,?,?)").bind(crypto.randomUUID(),id,viewer.email,viewer.name,text,now),
        db.prepare("UPDATE rooms SET updated=? WHERE id=?").bind(now,id)
      ]);
      return reply(await teamSnapshot(db,env,viewer,id));
    }
    if(action==="meeting"&&has(viewer,"meetings:edit")) {
      const people=await everyone(db,env,viewer);
      const selected=[...new Set((Array.isArray(input.people)?input.people:[]).map(email))].filter(x=>x!==viewer.email);
      const title=field(input.title,100), starts=field(input.starts,40), duration=Number(input.duration);
      let href;try{href=new URL(input.href);}catch{}
      if(!title||!href||href.protocol!=="https:"||href.username||href.password||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(starts)||!Number.isFinite(Date.parse(starts))||!Number.isInteger(duration)||duration<5||duration>240||selected.length>20||selected.some(x=>!people.some(p=>p.email===x))) return fail("راجع وقت الاجتماع والأعضاء ورابط الانضمام الآمن.");
      await db.prepare("INSERT INTO meetings (id,title,creator,people,starts,duration,href,note) VALUES (?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),title,viewer.email,JSON.stringify([viewer.email,...selected]),starts,duration,href.href,field(input.note,500)).run();
      return reply(await teamSnapshot(db,env,viewer,null));
    }
    return fail("الدور الحالي معندوش صلاحية للإجراء ده.",403);
  }
  return fail("المسار غير متاح.",404);
}

export default {async fetch(request,env) {
  const url=new URL(request.url);
  if(url.pathname.startsWith("/api/")) {
    try{return await api(request,env,url);}catch(error){
      console.error("Gowaak API",url.pathname,error?.message);
      return fail("حصل خطأ في حفظ أو قراءة البيانات. جرّب تاني.",500);
    }
  }
  const path=url.pathname==="/"?"/index.html":url.pathname;
  const file=Object.hasOwn(ASSETS,path)?ASSETS[path]:null;
  if(!file||!["GET","HEAD"].includes(request.method)) return new Response("Not found",{status:404});
  const bytes=request.method==="HEAD"?null:Uint8Array.from(atob(file[1]),c=>c.charCodeAt(0));
  return new Response(bytes,{headers:{"Content-Type":file[0],"Cache-Control":path==="/index.html"?"no-store":"no-cache","X-Content-Type-Options":"nosniff","Referrer-Policy":"same-origin"}});
}};
