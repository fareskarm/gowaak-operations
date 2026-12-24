import test from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas,ImageData} from 'canvas';
import {mockup} from '../src/studio/render.js';
import {inspectTemplate} from '../src/studio/inspection.js';
globalThis.document={createElement:()=>{const c=createCanvas(1,1);c.toBlob=fn=>fn(new Blob([c.toBuffer('image/png')],{type:'image/png'}));return c;}};globalThis.ImageData=ImageData;
const image=(r,g,b)=>({width:2,height:2,data:new Uint8ClampedArray(Array.from({length:4},()=>[r,g,b,255]).flat())});
const node=(id,r,g,b)=>({id,name:id,left:0,top:0,width:2,height:2,opacity:1,blend:'normal',image:image(r,g,b)});
const opts={background:'transparent'};
test('pass-through group keeps parent backdrop for multiply and respects parent visibility',()=>{
 const child={...node('1.0',128,128,128),blend:'multiply'},doc={width:2,height:2,children:[node('0',255,0,0),{id:'1',blend:'pass through',opacity:1,children:[child]}]};
 const pixel=c=>[...c.getContext('2d').getImageData(0,0,1,1).data];assert.deepEqual(pixel(mockup(doc,null,null,opts,2)),[128,0,0,255]);assert.deepEqual(pixel(mockup(doc,null,null,opts,2,{'1':true})),[255,0,0,255]);
});
test('fidelity check compares layers against original composite rather than comparing composite to itself',async()=>{
 const doc={width:2,height:2,composite:image(255,255,255),children:[node('0',0,0,0)]};
 const report=await inspectTemplate(doc,{designIds:['0'],backgroundIds:[],colorIds:[],variantGroupIds:[]});assert.ok(report.fidelity>.7);assert.equal(report.checks.find(c=>c.key==='fidelity').status,'warn');assert.equal(report.checks.find(c=>c.key==='export').status,'pass');
});
test('linear burn and solid fill layers reproduce PSD backdrop without raster cache',()=>{
 const doc={width:2,height:2,children:[{id:'0',opacity:1,blend:'normal',fillColor:'#c8c8c8'}, {...node('1',150,150,150),blend:'linear burn'}]};
 assert.deepEqual([...mockup(doc,null,null,opts,2).getContext('2d').getImageData(0,0,1,1).data],[95,95,95,255]);
 doc.children[1].opacity=.5;const pixel=mockup(doc,null,null,opts,2).getContext('2d').getImageData(0,0,1,1).data;assert.ok(Math.abs(pixel[0]-148)<=1);assert.equal(pixel[3],255);
});
test('a group mask uses its own opacity regardless of the last child opacity',()=>{
 const mask={left:0,top:0,defaultColor:0,image:image(255,255,255)};
 const children=[node('0.0',10,10,10),{...node('0.1',255,255,255),opacity:0}];
 const group={id:'0',opacity:1,blend:'normal',mask,children};
 const result=mockup({width:2,height:2,children:[group]},null,null,opts,2);
 assert.deepEqual([...result.getContext('2d').getImageData(0,0,1,1).data],[10,10,10,255]);
});
test('offset warp preserves white ink and transparency on a hidden optional layer',()=>{
 const width=32,art=createCanvas(width,width),brush=art.getContext('2d');brush.fillStyle='white';brush.fillRect(8,8,16,16);
 const mesh=Array.from({length:16},(_,i)=>({x:80+(i%4)*width/3,y:50+Math.floor(i/4)*width/3}));
 const target={id:'0',name:'Optional design',hidden:true,blend:'linear burn',placed:{width,height:width,transform:[0,0,32,0,32,32,0,32],mesh}};
 const doc={width,height:width,children:[target]},options={background:'transparent',scale:100,fit:'contain',x:0,y:0,rotation:0};
 const render=(visibility={})=>mockup(doc,target,art,options,width,visibility).getContext('2d');
 assert.deepEqual([...render().getImageData(16,16,1,1).data],[255,255,255,255]);
 assert.equal(render().getImageData(1,1,1,1).data[3],0);
 assert.equal(render({'0':true}).getImageData(16,16,1,1).data[3],0);
});
test('transparent artwork keeps the masked material that anchors a clipped texture stack',()=>{
 const base={...node('0',160,160,160),mask:{image:image(255,255,255),defaultColor:0}};
 const texture={...node('1',255,255,255),name:'Texture 4',blend:'multiply',clipping:true};
 const scene={width:2,height:2,children:[base,texture]},ink=createCanvas(2,2);
 const options={background:'transparent',printBackground:'transparent',scale:100,rotation:0,fit:'contain',x:0,y:0};
 const out=mockup(scene,base,ink,options,2);assert.deepEqual([...out.getContext('2d').getImageData(0,0,1,1).data],[160,160,160,255]);
});
