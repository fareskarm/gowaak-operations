import test from 'node:test';
import assert from 'node:assert/strict';
import {Rect} from 'fabric';
import {createCanvas,ImageData} from 'canvas';
import {DesignEditor} from '../src/studio/design-editor.js';
import {mockup} from '../src/studio/render.js';
import {detectTemplate} from '../src/studio/inspection.js';
import {materialGroups} from '../src/studio/material-colors.js';
import {TemplateLibrary} from '../src/studio/template-library.js';
globalThis.document={createElement:()=>createCanvas(1,1)};
globalThis.ImageData=ImageData;

test('front and back fabric share one swatch, separate print surfaces and independent background',()=>{
  const view=(id,name,left)=>({id,name,children:[
    {id:id+'.1',name:'Color',left,top:0,width:24,height:24,fillColor:'#000000'},
    {id:id+'.2.0',name:'Design Place',placed:{width:12,height:10,transform:[left+4,4,left+16,4,left+16,14,left+4,14]}}
  ]});
  const doc={width:50,height:24,children:[
    {id:'0',name:'Background',left:0,top:0,width:50,height:24,fillColor:'#ffffff'},
    view('1','Back Tshirt',0),view('2','Front Tshirt',26)
  ]};
  const saved={designIds:['1.2.0','2.2.0'],backgroundIds:['0'],colorIds:['1.1','2.1'],variantGroupIds:[]};
  for(const mapping of [detectTemplate(doc).mapping,detectTemplate(doc,saved).mapping]){
    const groups=materialGroups(doc,mapping);assert.equal(groups.length,1);assert.deepEqual(groups[0].ids,saved.colorIds);
    const tint=Object.fromEntries(groups[0].ids.map(id=>[id,'#65c5b1']));
    const out=mockup(doc,null,null,{background:'transparent'},50,{},{},tint);
    const pixel=x=>[...out.getContext('2d').getImageData(x,24,1,1).data];
    assert.deepEqual(pixel(1),[101,197,177,255]);assert.deepEqual(pixel(48),pixel(1));assert.deepEqual(pixel(25),[255,255,255,255]);
  }
});
test('warped semitransparent artwork has even alpha along every interior triangle edge',()=>{
  const art=createCanvas(16,16),ctx=art.getContext('2d');ctx.fillStyle='rgba(63,129,202,.5)';ctx.fillRect(0,0,16,16);
  const t=[2,3,93,1,96,95,0,96],points=Array.from({length:16},(_,i)=>({x:(i%4)*16/3,y:Math.floor(i/4)*16/3+(i===5?1:0)}));
  for(const mesh of [null,points]){
    const n={id:'0',name:'Design',placed:{width:16,height:16,transform:t,mesh}};
    const options={fit:'contain',scale:100,x:0,y:0,rotation:0,printBackground:'transparent',background:'transparent'};
    const out=mockup({width:96,height:96,children:[n]},n,art,options,96);
    const buf=out.getContext('2d').getImageData(12,12,72,72).data;
    for(let i=3;i<buf.length;i+=4)assert.ok(buf[i]>=126&&buf[i]<=129,'seam at pixel '+((i-3)/4));
  }
});
test('all six alignment controls use transformed boundaries on a non-square artboard',()=>{
  for(const [key,axis,edge] of [['left','x',0],['middle-x','x',.5],['right','x',1],['top','y',0],['middle-y','y',.5],['bottom','y',1]]){
    const item=new Rect({left:53,top:64,width:91,height:68,angle:29,scaleX:2,flipX:true});item.setCoords();
    const editor={width:320,height:180,selected:()=>item,record(){this.undo=true},changed(){this.dirty=true}};
    const other=axis==='x'?item.top:item.left;DesignEditor.prototype.align.call(editor,key);
    const b=item.getBoundingRect();assert.ok(Math.abs(axis==='x'?b.left+edge*b.width-edge*320:b.top+edge*b.height-edge*180)<.0001);
    assert.equal(axis==='x'?item.top:item.left,other);assert.ok(editor.dirty&&editor.undo);
  }
});
test('catalog renders every matching template and all children of expanded categories',()=>{
  const lib=new TemplateLibrary({canEdit:()=>true});
  lib.categories=[{id:'root',name:'root'},...Array.from({length:12},(_,i)=>({id:'c'+i,name:'child'+i,parentId:'root'}))];
  lib.templates=Array.from({length:54},(_,i)=>({id:'t'+i,name:'template'+i,categoryId:'c0'}));lib.expanded.add('root');
  assert.equal((lib.gallery().match(/<article/g)||[]).length,54);assert.match(lib.tree(),/child11/);
  lib.query='template53';assert.equal((lib.gallery().match(/<article/g)||[]).length,1);
});
