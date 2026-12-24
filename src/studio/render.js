import {paintTriangle} from './warp-raster.js';
export function canvas(width,height=width) {
  const node=document.createElement('canvas');node.width=width;node.height=height;return node;
}
const sources=new WeakMap();
function source(image) {
  if(!image) return null;
  if(!sources.has(image)) {
    const node=canvas(image.width,image.height);
    node.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(image.data),image.width,image.height),0,0);
    sources.set(image,node);
  }
  return sources.get(image);
}
export function allLayers(document) {
  const result=[];
  function visit(nodes) {for(const node of nodes){result.push(node);if(node.children)visit(node.children);}}
  visit(document.children||[]);return result;
}
export function candidates(document) {
  return allLayers(document).filter(l=>l.placed).sort((a,b)=>score(b)-score(a));
}
function score(layer) {
  return (/design|artwork|print|replace|your|here|تصميم|طباعة/i.test(layer.name)?10:0)-(layer.hidden||layer.ancestorsHidden?20:0);
}
export function artSize(layer) {
  const w=layer?.placed?.width||layer?.width||1000,h=layer?.placed?.height||layer?.height||1000;
  const ratio=Math.max(.05,Math.min(20,w/h));
  return ratio>=1?[1200,Math.max(60,Math.round(1200/ratio))]:[Math.max(60,Math.round(1200*ratio)),1200];
}
export function artwork(image,layer,options) {
  const [w,h]=artSize(layer),out=canvas(w,h),ctx=out.getContext('2d');
  if(options.printBackground&&options.printBackground!=='transparent'){ctx.fillStyle=options.printBackground;ctx.fillRect(0,0,w,h);}
  if(!image) return out;
  const fit=(options.fit==='cover'?Math.max:Math.min)(w/image.width,h/image.height)*options.scale/100;
  ctx.translate(w/2+options.x*w/100,h/2+options.y*h/100);
  ctx.rotate(options.rotation*Math.PI/180);ctx.scale(options.flip?-1:1,1);
  ctx.drawImage(image,-image.width*fit/2,-image.height*fit/2,image.width*fit,image.height*fit);
  return out;
}

// Map a rectangular artwork onto the PSD's four Smart Object corners.
function projective(corners,u,v) {
  const [x0,y0,x1,y1,x2,y2,x3,y3]=corners;
  const dx=x0-x1+x2-x3,dy=y0-y1+y2-y3;
  const a=x1-x2,b=x3-x2,c=y1-y2,d=y3-y2,det=a*d-b*c;
  const g=Math.abs(det)<1e-8?0:(dx*d-b*dy)/det;
  const h=Math.abs(det)<1e-8?0:(a*dy-dx*c)/det;
  const den=g*u+h*v+1;
  return [((x1-x0+g*x1)*u+(x3-x0+h*x3)*v+x0)/den,
    ((y1-y0+g*y1)*u+(y3-y0+h*y3)*v+y0)/den];
}
function meshPoint(placed,u,v) {
  if(!placed.mesh)return [u,v];
  const basis=t=>[(1-t)**3,3*t*(1-t)**2,3*t*t*(1-t),t**3];
  const bu=basis(u),bv=basis(v);let x=0,y=0;
  for(let j=0;j<4;j++)for(let i=0;i<4;i++) {
    const point=placed.mesh[j*4+i],weight=bu[i]*bv[j];x+=point.x*weight;y+=point.y*weight;
  }
  return [x/placed.width,y/placed.height];
}
function warp(ctx,image,placed,scale) {
  const corners=placed.transform,grid=placed.mesh?20:12;
  const [x0,y0,x1,y1,x2,y2,x3,y3]=corners;
  if(!placed.mesh&&Math.abs(x0-x1+x2-x3)<.001&&Math.abs(y0-y1+y2-y3)<.001) {
    ctx.save();ctx.transform((x1-x0)*scale/image.width,(y1-y0)*scale/image.width,
      (x3-x0)*scale/image.height,(y3-y0)*scale/image.height,x0*scale,y0*scale);
    ctx.drawImage(image,0,0);ctx.restore();return;
  }
  const pixels=image.getContext('2d').getImageData(0,0,image.width,image.height);
  const output=ctx.createImageData(ctx.canvas.width,ctx.canvas.height);
  const lattice=Array.from({length:grid+1},(_,y)=>Array.from({length:grid+1},(_,x)=>meshPoint(placed,x/grid,y/grid)));
  // Some PSDs retain an offset envelope from the original placed document.
  // Its Bezier extrema, not the outer control handles, delimit the rendered design.
  const samples=lattice.flat(),xs=samples.map(p=>p[0]),ys=samples.map(p=>p[1]);
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const offset=placed.mesh&&(Math.abs((left+right)/2-.5)>.33||Math.abs((top+bottom)/2-.5)>.33);
  const projected=lattice.map(row=>row.map(([x,y])=>{
    if(offset&&right>left&&bottom>top){x=(x-left)/(right-left);y=(y-top)/(bottom-top);}
    return projective(corners,x,y).map(value=>value*scale);
  }));
  for(let y=0;y<grid;y++)for(let x=0;x<grid;x++) {
    const uv=[[x/grid,y/grid],[(x+1)/grid,y/grid],[(x+1)/grid,(y+1)/grid],[x/grid,(y+1)/grid]];
    const src=uv.map(([u,v])=>[u*image.width,v*image.height]);
    const dst=[projected[y][x],projected[y][x+1],projected[y+1][x+1],projected[y+1][x]];
    paintTriangle(output,pixels,[dst[0],dst[1],dst[2]],[src[0],src[1],src[2]]);
    paintTriangle(output,pixels,[dst[0],dst[2],dst[3]],[src[0],src[2],src[3]]);
  }
  ctx.putImageData(output,0,0);
}
const blends={'normal':'source-over','pass through':'source-over','multiply':'multiply','screen':'screen',
  'overlay':'overlay','darken':'darken','lighten':'lighten','color dodge':'color-dodge','color burn':'color-burn',
  'hard light':'hard-light','soft light':'soft-light','difference':'difference','exclusion':'exclusion',
  'hue':'hue','saturation':'saturation','color':'color','luminosity':'luminosity'};
function linearBlend(ctx,layer,opacity,mode){
 const backdrop=ctx.getImageData(0,0,layer.width,layer.height),src=layer.getContext('2d').getImageData(0,0,layer.width,layer.height).data,dst=backdrop.data;
 for(let i=0;i<dst.length;i+=4){const sa=src[i+3]/255*opacity;if(!sa)continue;const ba=dst[i+3]/255,alpha=sa+ba*(1-sa);for(let c=0;c<3;c++){const a=src[i+c],b=dst[i+c],mix=mode==='linear burn'?Math.max(0,a+b-255):Math.min(255,a+b);dst[i+c]=(sa*(1-ba)*a+ba*(1-sa)*b+sa*ba*mix)/alpha;}dst[i+3]=alpha*255;}ctx.putImageData(backdrop,0,0);
}
function maskLayer(layer,node,scale) {
  const mask=node.mask;
  if(!mask||mask.disabled) return;
  const image=source(mask.image);
  if(!image) return;
  const alpha=canvas(layer.width,layer.height),a=alpha.getContext('2d');
  const value=mask.defaultColor===255?255:0;a.fillStyle='rgba(255,255,255,'+value/255+')';a.fillRect(0,0,alpha.width,alpha.height);
  const raw=canvas(image.width,image.height),r=raw.getContext('2d');
  const pixels=r.createImageData(image.width,image.height);
  for(let i=0;i<mask.image.data.length;i+=4){pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=255;pixels.data[i+3]=mask.image.data[i];}
  r.putImageData(pixels,0,0);
  const left=(mask.left||0)+(mask.positionRelativeToLayer?node.left:0),top=(mask.top||0)+(mask.positionRelativeToLayer?node.top:0);
  a.clearRect(left*scale,top*scale,raw.width*scale,raw.height*scale);
  a.drawImage(raw,left*scale,top*scale,raw.width*scale,raw.height*scale);
  const ctx=layer.getContext('2d');
  ctx.save();ctx.globalAlpha=1;ctx.globalCompositeOperation='destination-in';
  ctx.drawImage(alpha,0,0);ctx.restore();
}
const materialBases=new WeakMap();
function clippedMaterialBase(node){
 if(materialBases.has(node))return materialBases.get(node);
 const pixels=node.image,counts=new Uint32Array(32),totals=new Float64Array(32);
 // In a clipped texture stack the print raster can also be the physical sole or strap.
 // Recover its dominant neutral tone while retaining the PSD's original alpha.
 const stride=Math.max(1,Math.floor(pixels.width*pixels.height/4096))*4;
 for(let i=0;i<pixels.data.length;i+=stride){
  const [r,g,b,a]=pixels.data.subarray(i,i+4);
  if(a<220||Math.max(r,g,b)-Math.min(r,g,b)>26)continue;
  const tone=(r+g+b)/3,bin=Math.min(31,Math.floor(tone/8));
  counts[bin]++;totals[bin]+=tone;
 }
 const peak=counts.indexOf(Math.max(...counts));
 if(!counts[peak]){materialBases.set(node,null);return null;}
 const tone=Math.round(totals[peak]/counts[peak]),base=canvas(pixels.width,pixels.height),ctx=base.getContext('2d');
 ctx.drawImage(source(pixels),0,0);ctx.globalCompositeOperation='source-in';ctx.fillStyle='rgb('+tone+','+tone+','+tone+')';ctx.fillRect(0,0,base.width,base.height);
 materialBases.set(node,base);return base;
}
function composite(nodes,width,height,scale,replacements,visibility,layerColors) {
  const out=canvas(width,height),ctx=out.getContext('2d');let base=null;
  function flatten(nodes){return nodes.flatMap(node=>{
    if(visibility[node.id]??node.hidden)return [];
    return node.children&&node.blend==='pass through'&&(node.opacity??1)===1&&!node.mask&&!node.clipping?flatten(node.children):[node];
  });}
  const layers=flatten(nodes);
  for(const [index,node] of layers.entries()) {
    if(visibility[node.id]??node.hidden) continue;
    let layer;
    if(node.children) layer=composite(node.children,width,height,scale,replacements,visibility,layerColors);
    else {
      layer=canvas(width,height);const l=layer.getContext('2d');
      const art=replacements[node.id];
      if(art) {
        const points=node.placed?.transform;
        if(points?.length===8&&points.every(Number.isFinite)) warp(l,art,node.placed,scale);
        else l.drawImage(art,node.left*scale,node.top*scale,node.width*scale,node.height*scale);
        const detail=layers[index+1];
        if(node.image&&node.mask&&!node.clipping&&detail?.clipping&&/texture|نسيج/i.test(detail.name)){
          const material=clippedMaterialBase(node);
          if(material){l.save();l.globalCompositeOperation='destination-over';l.drawImage(material,node.left*scale,node.top*scale,material.width*scale,material.height*scale);l.restore();}
        }
      } else {
        const image=source(node.image);if(image)l.drawImage(image,node.left*scale,node.top*scale,image.width*scale,image.height*scale);
        else if(node.fillColor){l.fillStyle=node.fillColor;if(node.width>0&&node.height>0)l.fillRect(node.left*scale,node.top*scale,node.width*scale,node.height*scale);else l.fillRect(0,0,width,height);}
        const tint=layerColors[node.id]||node.fillColor;
        if(tint){l.globalCompositeOperation='source-in';l.fillStyle=tint;l.fillRect(0,0,width,height);l.globalCompositeOperation='source-over';}
      }
    }
    maskLayer(layer,node,scale);
    if(node.clipping&&base){const l=layer.getContext('2d');l.save();l.globalAlpha=1;l.globalCompositeOperation='destination-in';l.drawImage(base,0,0);l.restore();}
    else base=layer;
    if(replacements[node.id]&&node.blend==='linear burn'){ctx.globalAlpha=node.opacity??1;ctx.globalCompositeOperation='source-over';ctx.drawImage(layer,0,0);}
    else if(node.blend==='linear burn'||node.blend==='linear dodge')linearBlend(ctx,layer,node.opacity??1,node.blend);
    else{ctx.globalAlpha=node.opacity??1;ctx.globalCompositeOperation=blends[node.blend]||'source-over';ctx.drawImage(layer,0,0);}
  }
  return out;
}
export function replacementVisibility(doc,replacements,overrides={}){
 const automatic={};
 for(const node of allLayers(doc)){
  if(replacements[node.id]&&/optional|all.over|enable (?:to override|layer)|اختياري/i.test(node.name))automatic[node.id]=false;
  if(/solid colou?r option.*show to use plain/i.test(node.name)){
   const parent=node.id.split('.').slice(0,-1).join('.');
   if(Object.keys(replacements).some(id=>id.split('.').slice(0,-1).join('.')===parent))automatic[node.id]=true;
  }
 }
 return {...automatic,...overrides};
}
export function mockup(document,target,image,options,size,visibility={},bindings=null,layerColors={},forceLayers=false) {
  const out=canvas(size),ctx=out.getContext('2d');
  if(options.background!=='transparent'){ctx.fillStyle=options.background;ctx.fillRect(0,0,size,size);}
  const scale=size/Math.max(document.width,document.height),w=Math.round(document.width*scale),h=Math.round(document.height*scale);
  const replacements={};
  if(bindings){for(const node of allLayers(document)){const binding=bindings[node.id];if(binding)replacements[node.id]=artwork(binding.canvas,node,{...options,...binding.options});}}
  else if(image&&target)replacements[target.id]=artwork(image,target,options);
  visibility=replacementVisibility(document,replacements,visibility);
  let scene;
  if(!forceLayers&&!Object.keys(replacements).length&&!Object.keys(visibility).length&&!Object.keys(layerColors).length&&document.composite) scene=source(document.composite);
  else scene=composite(document.children,w,h,scale,replacements,visibility,layerColors);
  ctx.drawImage(scene,(size-w)/2,(size-h)/2,w,h);return out;
}
export function demoMockup(image,options,size) {
  const out=canvas(size),ctx=out.getContext('2d');
  if(options.background!=='transparent'){ctx.fillStyle=options.background;ctx.fillRect(0,0,size,size);}
  ctx.save();ctx.translate(size*.5,size*.5);ctx.rotate(-.11);
  ctx.shadowColor='#0005';ctx.shadowBlur=size*.025;ctx.shadowOffsetY=size*.035;
  ctx.fillStyle='#26292f';ctx.beginPath();ctx.roundRect(-size*.37,-size*.29,size*.74,size*.58,size*.045);ctx.fill();
  ctx.shadowColor='transparent';ctx.beginPath();ctx.roundRect(-size*.36,-size*.28,size*.72,size*.56,size*.035);ctx.clip();
  ctx.fillStyle='#f4f3ef';ctx.fillRect(-size*.36,-size*.28,size*.72,size*.56);
  if(image)ctx.drawImage(artwork(image,{width:900,height:700},options),-size*.36,-size*.28,size*.72,size*.56);
  else {ctx.fillStyle='#9a9a96';ctx.font='500 '+size*.035+'px Rubik,Arial';ctx.textAlign='center';ctx.fillText('تصميمك هنا',0,0);}
  const shine=ctx.createLinearGradient(0,-size*.28,0,size*.28);shine.addColorStop(0,'#ffffff24');shine.addColorStop(1,'#00000016');ctx.fillStyle=shine;ctx.fillRect(-size*.36,-size*.28,size*.72,size*.56);ctx.restore();return out;
}
