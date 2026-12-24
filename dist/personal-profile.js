import {permissionSections,permissionsReported} from "./team-ui.js";
export function avatarContent(name,avatar,esc){
  return avatar ? `<img src="${esc(avatar)}" alt="">` : esc(Array.from(name.trim())[0]||"ج");
}

export function mountProfile(main,viewer,draft,{esc,today,api,saved,toast}){
  const input=(label,key,type,max,extra="")=>`<label>${label}<input type="${type}" name="${key}" value="${esc(draft[key])}" maxlength="${max}" ${extra}></label>`;
  const option=(value,label)=>`<option value="${value}" ${draft.gender===value?"selected":""}>${label}</option>`;
  main.innerHTML=`<div class="profile-page">
    <h1>الملف الشخصي</h1>
    <div class="profile-layout">
      <section class="panel profile-identity">
        <span class="profile-portrait" aria-hidden="true"></span>
        <h2>${esc(viewer.name)}</h2><span class="badge">${esc(viewer.role)}</span>
        <bdi>${esc(viewer.email)}</bdi>
        <div class="profile-photo-actions"><button type="button" data-photo-pick>تغيير الصورة</button>
        <button class="link" type="button" data-photo-remove>إزالة الصورة</button></div>
        <input type="file" accept="image/png,image/jpeg,image/webp" hidden aria-label="اختيار صورة الملف الشخصي">
        <details class="profile-grants"><summary>الدور والصلاحيات</summary><p>الدور · <strong>${esc(viewer.role)}</strong></p>
          ${Object.entries(permissionSections).map(([key,label])=>{
            const actions=[["view","عرض"],["edit","تعديل"],["export","تصدير"]].filter(([action])=>(action!=="export"||permissionsReported.has(key))&&(viewer.owner||viewer.permissions.includes(key+":"+action)));
            return actions.length?`<div><strong>${esc(label)}</strong><span>${actions.map(([,text])=>text).join(" · ")}</span></div>`:"";
          }).join("")||"<p>مفيش صلاحيات أقسام مفعّلة.</p>"}
        </details>
      </section>
      <form class="panel profile-form">
        <h2>البيانات الشخصية</h2>
        <fieldset><div class="profile-fields">
          ${input("الاسم","name","text",70,'required autocomplete="name"')}
          ${input("المسمّى الوظيفي","job","text",80,'autocomplete="organization-title"')}
          ${input("تاريخ الميلاد","birthday","date",10,'max="'+today()+'" autocomplete="bday"')}
          <label>النوع<select name="gender">${option("","أفضل عدم التحديد")}${option("male","ذكر")}${option("female","أنثى")}${option("other","آخر")}</select></label>
          ${input("رقم الموبايل","phone","tel",30,'autocomplete="tel" dir="auto"')}
          <label class="profile-bio">نبذة عنّي<textarea name="bio" maxlength="400" rows="3">${esc(draft.bio)}</textarea></label>
        </div></fieldset>
        <div class="actions"><button type="submit" class="primary">حفظ التغييرات</button></div>
      </form>
      <section class="panel profile-login"><h2>تسجيل الدخول</h2>
        <p>بتدخل لوحة جواك بحساب ChatGPT. تقدر تدير كلمة السر من إعدادات الحساب. لو بتسجّل الدخول عن طريق Google أو Apple أو Microsoft، غيّر كلمة السر من حسابك عندهم.</p>
        <a class="join-button" href="https://chatgpt.com/#settings/Account" target="_blank" rel="noopener noreferrer">تغيير كلمة السر في ChatGPT</a>
      </section>
    </div></div>`;
  const form=main.querySelector(".profile-form"),file=main.querySelector('input[type=file]');
  const pick=main.querySelector("[data-photo-pick]"),remove=main.querySelector("[data-photo-remove]");
  const portrait=main.querySelector(".profile-portrait"),submit=form.querySelector("[type=submit]");
  function photo(){portrait.innerHTML=avatarContent(draft.name,draft.avatar,esc);remove.hidden=!draft.avatar;}
  function lock(locked){submit.disabled=pick.disabled=remove.disabled=locked;form.querySelector("fieldset").disabled=locked;}
  photo();
  form.addEventListener("input",event=>{draft[event.target.name]=event.target.value;if(event.target.name==="name")photo();});
  pick.onclick=()=>file.click();
  remove.onclick=()=>{draft.avatar="";file.value="";photo();};
  file.onchange=async()=>{
    const next=file.files[0];if(!next)return;
    lock(true);
    let bitmap;
    try{
      if(!["image/png","image/jpeg","image/webp"].includes(next.type))throw Error("اختار صورة PNG أو JPG أو WebP.");
      bitmap=await createImageBitmap(next);
      const size=Math.min(bitmap.width,bitmap.height),canvas=document.createElement("canvas");
      canvas.width=canvas.height=224;const ctx=canvas.getContext("2d");
      ctx.fillStyle="#fff";ctx.fillRect(0,0,224,224);
      ctx.drawImage(bitmap,(bitmap.width-size)/2,(bitmap.height-size)/2,size,size,0,0,224,224);
      draft.avatar=canvas.toDataURL("image/jpeg",.84);photo();
    }catch(error){toast(error.message||"تعذّرت قراءة الصورة.","error");}
    finally{bitmap?.close();file.value="";lock(false);}
  };
  form.onsubmit=async event=>{
    event.preventDefault();if(submit.disabled)return;
    const payload={...draft,...Object.fromEntries(new FormData(form))};
    lock(true);
    try{const result=await api("profile",payload);saved(result);toast("اتحفظت بيانات البروفايل.");}
    catch(error){toast(error.message,"error");}
    finally{lock(false);}
  };
}
