import test from 'node:test';
import assert from 'node:assert/strict';
import {outlineMask,alphaBounds,stickerSize} from '../src/studio/sticker-mask.js';
test('round and sharp offsets preserve silhouette and distinguish corners',()=>{
 const a=new Uint8ClampedArray(121);a[60]=255;
 const round=outlineMask(a,11,11,2),sharp=outlineMask(a,11,11,2,false);
 assert.equal(round[5*11+7],128);assert.equal(round[7*11+7],0);assert.equal(sharp[7*11+7],255);assert.equal(round[60],255);
 assert.ok(outlineMask(new Uint8ClampedArray(121),11,11,2).every(v=>v===0));
});
test('disconnected elements match exact Euclidean distance oracle',()=>{
 const w=23,h=17,a=new Uint8ClampedArray(w*h),points=[[3,2],[18,12],[8,9]];for(const[x,y]of points)a[y*w+x]=255;
 const out=outlineMask(a,w,h,3);const expected=new Uint8ClampedArray(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const d=Math.min(...points.map(([px,py])=>Math.hypot(x-px,y-py)));expected[y*w+x]=Math.max(0,Math.min(255,(3.5-d)*255));}
 assert.deepEqual(out,expected);
});
test('sharp dilation matches square neighborhood on non-square image',()=>{
 const w=13,h=7,a=new Uint8ClampedArray(w*h);a[1]=150;a[66]=255;const out=outlineMask(a,w,h,2,false);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){let expected=0;for(let yy=Math.max(0,y-2);yy<=Math.min(h-1,y+2);yy++)for(let xx=Math.max(0,x-2);xx<=Math.min(w-1,x+2);xx++)expected=Math.max(expected,a[yy*w+xx]);assert.equal(out[y*w+x],expected);}
});
test('cm sizing includes border, preserves artwork ratio, validates excessive values',()=>{
 const d=stickerSize(7,2,.2);assert.equal(d.width,827);assert.ok(Math.abs((d.width-2*d.border)/(d.height-2*d.border)-2)<.01);
 assert.equal(stickerSize(7,2,.2,300,'circle').height,827);assert.throws(()=>stickerSize(1,2,1));assert.throws(()=>stickerSize(30,.01,.2));
 const pixels=new Uint8ClampedArray(4*4*4);pixels[(2*4+1)*4+3]=255;assert.deepEqual(alphaBounds(pixels,4,4),{left:1,top:2,width:1,height:1});
 assert.equal(alphaBounds(new Uint8ClampedArray(64),4,4),null);
});
