import {grip} from './reorder.js';
const pageSizes=[10,20,35,50,100];

export function readLayout(raw, defaults) {
  const keys=defaults.map(([key])=>key);
  const seen=new Set();
  const provided=Array.isArray(raw?.columns)?raw.columns.filter(key=>keys.includes(key)&&!seen.has(key)&&seen.add(key)):[];
  return {
    columns:provided.length?provided:defaults.filter(([, ,initial])=>initial!==false).map(([key])=>key),
    density:["compact","comfortable"].includes(raw?.density)?raw.density:"inherit",
    pageSize:pageSizes.includes(raw?.pageSize)?raw.pageSize:20
  };
}

export function cleanLayouts(value) {
  if(!value||typeof value!=="object") return {};
  const result={};
  for(const [key,layout] of Object.entries(value).slice(0,32)) {
    if(!/^[a-z][a-z0-9-]{0,38}$/.test(key)||!layout||typeof layout!=="object") continue;
    const columns=Array.isArray(layout.columns)?[...new Set(layout.columns.filter(x=>typeof x==="string"&&/^[a-z0-9-]{1,30}$/.test(x)))].slice(0,36):[];
    if(!columns.length) continue;
    result[key]={columns,density:["compact","comfortable"].includes(layout.density)?layout.density:"inherit",
      pageSize:pageSizes.includes(layout.pageSize)?layout.pageSize:20};
  }
  return result;
}

export function columnEditor(key,columns,raw,ui) {
  const {esc,btn,options,icon}=ui;
  const view=readLayout(raw,columns);
  const order=[...view.columns,...columns.map(([column])=>column).filter(column=>!view.columns.includes(column))];
  return `<form data-form="view-layout" class="view-form">
    <input type="hidden" name="view" value="${esc(key)}">
    <div class="two view-options">
      <label>كثافة الجدول<select name="density">${options([["inherit","حسب إعدادات اللوحة"],["comfortable","مريح"],["compact","مضغوط"]],view.density)}</select></label>
    </div>
    <div class="view-form-heading"><strong>الأعمدة وترتيبها</strong><small>اختار الأعمدة، واسحب من الست نقط لتغيير ترتيبها.</small></div>
    <div class="view-column-list">${order.map((column,i)=>{
      const title=columns.find(([k])=>k===column)[1];
      return `<div class="view-column" data-column-row data-sort-id="${esc(column)}"><label><input type="checkbox" name="column" value="${esc(column)}" ${view.columns.includes(column)?"checked":""}>${esc(title)}</label><span class="actions">
        ${grip(esc(title))}
      </span></div>`;
    }).join("")}</div>
    <p class="error" role="alert" hidden></p>
    <footer class="dialog-actions">${btn("استعادة الافتراضي","","view-reset",key,"quiet")}<button class="primary" type="submit">حفظ العرض</button></footer>
  </form>`;
}
