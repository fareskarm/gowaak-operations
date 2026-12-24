import test from 'node:test';
import assert from 'node:assert/strict';
import {validArea,detectTemplate,configurationFor} from '../src/studio/inspection.js';
import {designLayers,areaLinks,areaKey} from '../src/studio/mockup-model.js';
const area=(id,name,source='a',hidden=false)=>({id,name,width:0,height:0,hidden,blend:'normal',placed:{sourceId:source,width:100,height:200,transform:[10,10,90,10,90,190,10,190]}});
test('a valid smart transform does not require a raster bounding box; logos are excluded',()=>{
 const doc={width:200,height:200,children:[area('0','Design'),area('1','Logo','b')]};assert.equal(validArea(doc.children[0]),true);
 assert.deepEqual(detectTemplate(doc).mapping.designIds,['0']);const bad=area('2','bad');bad.placed.transform.fill(0);assert.equal(validArea(bad),false);
});
test('pouf sources share sides independently of top across variants',()=>{
 const doc={width:200,height:200,children:[{id:'0',name:'round',children:[area('0.0','BODY DESIGN','body'),area('0.1','TOP DESIGN','top')]},{id:'1',name:'square',hidden:true,children:[area('1.0','BODY DESIGN','body'),area('1.1','TOP DESIGN','top')]}]};
 const found=detectTemplate(doc),config=configurationFor(doc,found.mapping);doc.mapping=config.mapping;const links=areaLinks(doc,config.links);
 assert.equal(designLayers(doc).length,4);assert.equal(config.variants.length,2);assert.equal(areaKey('1.0',links),areaKey('0.0',links));assert.notEqual(areaKey('0.0',links),areaKey('0.1',links));assert.deepEqual(config.variants[1].visibility,{'0':true,'1':false});
});
test('frame colors avoid shadow layers and generate editable black and white variants',()=>{
 const doc={width:200,height:200,children:[area('0','Design'),{id:'1',name:'Background',width:200,height:200,fillColor:'#fff'},{id:'2',name:'Frame',fillColor:'#fff'},{id:'3',name:'Shadow',fillColor:'#000'}]};
 const mapping=detectTemplate(doc).mapping;assert.deepEqual(mapping.colorIds,['2']);assert.deepEqual(mapping.backgroundIds,['1']);const cfg=configurationFor(doc,mapping);assert.equal(cfg.variants.length,2);assert.equal(cfg.variants[0].colors['2'],'#ffffff');
 const manual={...mapping,designIds:['2']};doc.mapping=manual;assert.deepEqual(designLayers(doc).map(n=>n.id),['2']);
});
