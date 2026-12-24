import {allLayers} from './render.js';
import {ancestors} from './mockup-model.js';

const scenery=/\b(?:bg|background|backdrop|wall|floor|sofa|window|dresser|stool|scene|reference|logo|watermark|shadow|brightness|highlight|overlay)\b|خلفية|علامة مائية|إضاءة|مرجع/i;
export function isSceneColor(node, byId) {
  return [node,...ancestors(node.id).map(id=>byId.get(id))].some(n=>scenery.test(n?.name||''));
}

// Only combine explicit base materials and corresponding parts across views.
// More ambiguous swatches remain individually adjustable in the layer review.
export function materialGroups(doc,mapping=doc?.mapping) {
  if(!mapping)return [];
  const nodes=allLayers(doc),byId=new Map(nodes.map(n=>[n.id,n])),groups=new Map();
  for(const id of mapping.colorIds){
    const n=byId.get(id);
    if(!n||n.children||mapping.backgroundIds.includes(id)||mapping.designIds.includes(id)||isSceneColor(n,byId))continue;
    const name=n.name.trim(),context=ancestors(id).map(k=>byId.get(k)?.name||'').join(' ');
    const apparel=/t[. -]?shirt|garment|hoodie|تيشيرت|تيشرت/i.test(context+' '+name);
    const label=name.replace(/^\d+[\s•.-]+/,'').split(/\s+(?:[-—|/]|•)\s+/)[0].trim();
    const garmentPart=/^(?:(?:front|back|body|sleeves?|collar|rib|fabric|base|t[. -]?shirt|garment)\s*)*(?:colou?r)(?:\s+(?:front|back|body|sleeves?|collar))?$/i.test(label);
    const fabric=/^(?:fabric(?: base)? colou?r|base fabric colou?r|fabric ground|لون القماش)$/i.test(label);
    const mirrored=/\b(?:front|back)\b|الوش|الضهر/i.test(context);
    const generic=/^(?:colou?r(?: fill)?(?: \d+)?|لون)$/i.test(label);
    const key=((apparel||mirrored)&&garmentPart)||fabric?'fabric':generic?id:label.toLowerCase();
    if(!groups.has(key))groups.set(key,{title:key==='fabric'?'لون القماش':label,ids:[]});
    groups.get(key).ids.push(id);
  }
  return [...groups.values()];
}
