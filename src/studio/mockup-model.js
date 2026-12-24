import {allLayers,candidates} from './render.js';
export function designLayers(document){if(!document)return [];if(document.mapping?.designIds)return allLayers(document).filter(l=>document.mapping.designIds.includes(l.id));const smart=candidates(document);return smart.length?smart:allLayers(document).filter(l=>l.image&&!l.children);}
export function areaKey(id,links){const seen=new Set();let key=id;while(links[key]&&links[key]!==key){if(seen.has(key))throw Error('ربط المناطق فيه حلقة. اختار منطقة مستقلة.');seen.add(key);key=links[key];}return key;}
export function areaLinks(document,saved={}){
 const nodes=designLayers(document),ids=new Set(nodes.map(l=>l.id)),sources=new Map(),links={};
 for(const node of nodes){const source=node.placed?.sourceId;if(source&&!sources.has(source))sources.set(source,node.id);links[node.id]=source?sources.get(source):node.id;}
 for(const [id,other] of Object.entries(saved||{}))if(ids.has(id)&&ids.has(other))links[id]=other;
 for(const id of ids){try{areaKey(id,links);}catch{links[id]=id;}}
 return links;
}
export function ancestors(id){const result=[];let parts=id.split('.');while(parts.length>1){parts.pop();result.unshift(parts.join('.'));}return result;}
export function effectivelyHidden(node,document,visibility={}){
 const nodes=allLayers(document),parents=ancestors(node.id);return Boolean(visibility[node.id]??node.hidden)||parents.some(id=>{const parent=nodes.find(l=>l.id===id);return Boolean(parent&&(visibility[id]??parent.hidden));});
}
export function parentLayers(document,parent=''){return allLayers(document).filter(l=>{const parts=l.id.split('.');parts.pop();return parts.join('.')===parent;});}
