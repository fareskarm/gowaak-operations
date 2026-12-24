import {Canvas,FabricImage,Rect,Circle,Triangle,IText,Pattern,Point} from 'fabric';

const properties=['studioId','studioName','studioAsset','studioBaseScale','studioPattern'];
const colors={borderColor:'#f9ed37',cornerColor:'#f9ed37',cornerStrokeColor:'#252629',transparentCorners:false,cornerSize:10,padding:3};
export class DesignEditor {
  constructor(callbacks) {
    this.callbacks=callbacks;this.assets=new Map();this.history=[];this.future=[];this.width=1200;this.height=933;
    this.zoom=100;this.uniform=true;this.art=null;this.readonly=false;this.hydrating=false;
    const element=document.createElement('canvas');
    this.canvas=new Canvas(element,{width:500,height:500,enableRetinaScaling:false,preserveObjectStacking:true,uniformScaling:true,selection:false});
    this.wrapper=this.canvas.wrapperEl;
    this.canvas.upperCanvasEl.tabIndex=0;
    this.board=new Rect({originX:'left',originY:'top',left:0,top:0,width:this.width,height:this.height,fill:this.callbacks.getMeta().printBackground||'transparent',selectable:false,evented:false,excludeFromExport:true});
    this.canvas.add(this.board);this.updateClip();
    this.canvas.on('before:transform',()=>{if(!this.readonly)this.beforeTransform=this.snapshot();});
    this.canvas.on('object:modified',()=>{if(this.beforeTransform){this.push(this.beforeTransform);this.beforeTransform=null;}this.changed();});
    for(const event of ['object:moving','object:scaling','object:rotating','text:changed'])this.canvas.on(event,()=>{this.art=null;this.callbacks.change(false);});
    for(const event of ['selection:created','selection:updated','selection:cleared'])this.canvas.on(event,()=>{if(!this.hydrating)this.callbacks.selection();});
    this.canvas.on('text:editing:entered',()=>{this.textBefore=this.snapshot();});
    this.canvas.on('text:editing:exited',()=>{if(this.textBefore){this.push(this.textBefore);this.textBefore=null;this.changed();}});
    this.canvas.on('mouse:wheel',({e})=>{e.preventDefault();e.stopPropagation();this.zoom=Math.max(25,Math.min(300,this.zoom*(e.deltaY>0?.9:1.1)));this.fit();this.callbacks.zoom(Math.round(this.zoom));});
    this.canvas.on('mouse:down',({e})=>{if(this.panMode)this.panStart={x:e.clientX,y:e.clientY};});
    this.canvas.on('mouse:move',({e})=>{if(!this.panStart)return;this.canvas.relativePan(new Point(e.clientX-this.panStart.x,e.clientY-this.panStart.y));this.panStart={x:e.clientX,y:e.clientY};});
    this.canvas.on('mouse:up',()=>{this.panStart=null;});
    this.observer=new ResizeObserver(()=>this.fit());
  }
  mount(container,readonly=false) {
    if(this.container!==container){if(this.container)this.observer.unobserve(this.container);this.container=container;container.append(this.wrapper);this.observer.observe(container);}
    this.readonly=readonly;this.canvas.selection=false;
    for(const object of this.objects())object.set({selectable:!readonly,evented:!readonly});
    this.fit();
  }
  fit() {
    if(!this.container?.isConnected)return;
    if(!this.container.clientWidth||!this.container.clientHeight)return;
    const w=Math.max(1,this.container.clientWidth),h=Math.max(1,this.container.clientHeight);
    if(this.canvas.width!==w||this.canvas.height!==h)this.canvas.setDimensions({width:w,height:h});
    const inset=this.container.classList.contains('studio-artboard-editor')?0:36;
    const scale=Math.max(.001,Math.min((w-inset)/this.width,(h-inset)/this.height))*this.zoom/100;
    this.canvas.setViewportTransform([scale,0,0,scale,(w-this.width*scale)/2,(h-this.height*scale)/2]);
    this.canvas.calcOffset();this.canvas.requestRenderAll();
  }
  objects(){return this.canvas.getObjects().filter(o=>o!==this.board);}
  selected(){const object=this.canvas.getActiveObject();return object===this.board?null:object;}
  hasContent(){return this.objects().length>0;}
  updateClip(){this.canvas.clipPath=new Rect({originX:'left',originY:'top',left:0,top:0,width:this.width,height:this.height,absolutePositioned:true});}
  setSize(width,height) {
    if(this.width===width&&this.height===height)return;
    const sx=width/this.width,sy=height/this.height,factor=Math.min(sx,sy);
    for(const o of this.objects()){o.set({left:o.left*sx,top:o.top*sy,scaleX:o.scaleX*factor,scaleY:o.scaleY*factor});o.setCoords();}
    this.width=width;this.height=height;this.board.set({width,height});this.updateClip();this.art=null;this.fit();
  }
  setZoom(value){this.zoom=value;this.fit();}
  setPanMode(active){this.panMode=active;this.canvas.skipTargetFind=active;this.canvas.defaultCursor=active?'grab':'default';if(!active)this.panStart=null;}
  setUniform(value){this.uniform=value;this.canvas.uniformScaling=value;for(const o of this.objects())o.setControlsVisibility({ml:!value,mr:!value,mt:!value,mb:!value});this.canvas.requestRenderAll();}
  setBackground(fill){this.board.set('fill',fill==='transparent'?'rgba(0,0,0,0)':fill);this.changed();}
  serialize(){return {width:this.width,height:this.height,objects:this.objects().map(o=>o.toObject(properties)),selected:this.selected()?.studioId,meta:this.callbacks.getMeta()};}
  snapshot(){return structuredClone(this.serialize());}
  push(snapshot){if(this.hydrating)return;this.history.push(snapshot);if(this.history.length>30)this.history.shift();this.future=[];}
  record(){this.push(this.snapshot());}
  changed(){if(this.hydrating)return;this.art=null;this.canvas.requestRenderAll();this.callbacks.change(true);this.callbacks.selection();}
  decorate(object,name,id=crypto.randomUUID()) {
    object.set({...colors,studioId:id,studioName:name,originX:'center',originY:'center',lockScalingFlip:true,minScaleLimit:.01});
    object.setControlsVisibility({ml:!this.uniform,mr:!this.uniform,mt:!this.uniform,mb:!this.uniform});
    return object;
  }
  add(object,name) {
    this.record();this.decorate(object,name);object.set({left:this.width/2,top:this.height/2});
    this.canvas.add(object);this.canvas.setActiveObject(object);this.changed();return object;
  }
  async addImage(blob,name='صورة') {
    const id=crypto.randomUUID(),url=URL.createObjectURL(blob);
    const object=await FabricImage.fromURL(url);
    this.assets.set(id,{id,blob,name,url});
    const scale=Math.min(this.width/object.width,this.height/object.height)*.85;
    object.set({scaleX:scale,scaleY:scale,studioBaseScale:scale,studioAsset:id});return this.add(object,name);
  }
  addText(){return this.add(new IText('من غير فلتر',{fontFamily:'Rubik',fontSize:100,fill:'#252629',direction:'rtl',textAlign:'right'}),'نص جديد');}
  addShape(type) {
    const common={fill:'#f9ed37',width:350,height:350};
    const object=type==='circle'?new Circle({...common,radius:175}):type==='triangle'?new Triangle(common):new Rect({...common,rx:15,ry:15});
    return this.add(object,type==='circle'?'دائرة':type==='triangle'?'مثلث':'مربع');
  }
  inspector() {
    const o=this.selected();if(!o)return null;
    return {id:o.studioId,name:o.studioName,type:o.type,width:Math.round(o.getScaledWidth()),height:Math.round(o.getScaledHeight()),
      scale:Math.round(o.scaleX/(o.studioBaseScale||1)*100),rotation:Math.round(o.angle),opacity:Math.round(o.opacity*100),
      text:o.text||'',fill:typeof o.fill==='string'&&/^#[0-9a-f]{6}$/i.test(o.fill)?o.fill:'#252629',locked:o.lockMovementX,pattern:o.studioPattern?.mode||'none'};
  }
  update(field,value) {
    const o=this.selected();if(!o||this.readonly)return;
    const n=Number(value),limits={width:[1,20000],height:[1,20000],scale:[1,1000],rotation:[-360,360],opacity:[0,100]};
    if(limits[field]&&(!Number.isFinite(n)||n<limits[field][0]||n>limits[field][1]))throw Error('راجع مقاس العنصر أو قيمة التعديل.');
    this.record();
    if(field==='width'&&n>0){const ratio=n/o.getScaledWidth();o.set('scaleX',o.scaleX*ratio);if(this.uniform)o.set('scaleY',o.scaleY*ratio);}
    else if(field==='height'&&n>0){const ratio=n/o.getScaledHeight();o.set('scaleY',o.scaleY*ratio);if(this.uniform)o.set('scaleX',o.scaleX*ratio);}
    else if(field==='scale'&&n>0){const scale=(o.studioBaseScale||1)*n/100,ratio=scale/o.scaleX;o.set('scaleX',scale);if(this.uniform)o.set('scaleY',o.scaleY*ratio);}
    else if(field==='rotation')o.set('angle',n);
    else if(field==='opacity')o.set('opacity',n/100);
    else if(field==='text'&&'text'in o)o.set('text',String(value).slice(0,500));
    else if(field==='fill'&&typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value))o.set('fill',value);
    else if(field==='flip')o.set('flipX',!o.flipX);
    else if(field==='center')o.set({left:this.width/2,top:this.height/2});
    else if(field==='fit'){const scale=Math.min(this.width/o.width,this.height/o.height);o.set({scaleX:scale,scaleY:scale,left:this.width/2,top:this.height/2});}
    o.setCoords();this.changed();
  }
  align(direction){
    const object=this.selected();
    if(!object||this.readonly||object.lockMovementX||object.lockMovementY)return;
    const bounds=object.getBoundingRect();
    const positions={left:-bounds.left,'middle-x':(this.width-bounds.width)/2-bounds.left,right:this.width-bounds.width-bounds.left,
      top:-bounds.top,'middle-y':(this.height-bounds.height)/2-bounds.top,bottom:this.height-bounds.height-bounds.top};
    const delta=positions[direction];if(!Number.isFinite(delta)||Math.abs(delta)<.0001)return;
    const axis=['left','middle-x','right'].includes(direction)?'left':'top';
    this.record();object.set(axis,object[axis]+delta);object.setCoords();this.changed();
  }
  select(id){const o=this.objects().find(o=>o.studioId===id);if(o)this.canvas.setActiveObject(o);this.canvas.requestRenderAll();this.callbacks.selection();}
  reorder(id,targetId){
    if(this.readonly||id===targetId)return;
    const items=this.canvas.getObjects(),object=items.find(item=>item.studioId===id),target=items.find(item=>item.studioId===targetId);
    if(!object||!target)return;
    this.record();this.canvas.moveObjectTo(object,items.indexOf(target));this.changed();
  }
  async command(action,id) {
    const o=id?this.objects().find(o=>o.studioId===id):this.selected();if(!o||this.readonly)return;
    this.record();
    if(action==='delete'){this.canvas.remove(o);this.canvas.discardActiveObject();}
    if(action==='duplicate'){const copy=await o.clone(properties);this.decorate(copy,o.studioName+' · نسخة');copy.set({left:o.left+25,top:o.top+25});this.canvas.add(copy);this.canvas.setActiveObject(copy);}
    if(action==='up')this.canvas.bringObjectForward(o);
    if(action==='down'){this.canvas.sendObjectBackwards(o);this.canvas.sendObjectToBack(this.board);}
    if(action==='visible')o.set('visible',!o.visible);
    if(action==='lock'){const lock=!o.lockMovementX;o.set({lockMovementX:lock,lockMovementY:lock,lockScalingX:lock,lockScalingY:lock,lockRotation:lock});}
    this.changed();
  }
  async repeat(mode,size=160,gap=12) {
    const object=this.selected();if(!object||this.readonly)return;
    const original=object.studioPattern?.original||object.toObject(properties),id=object.studioId,name=object.studioName;
    if(mode==='none') {
      if(!object.studioPattern)return;
      this.record();const restored=await this.enliven([original]);this.canvas.remove(object);this.canvas.add(restored[0]);this.canvas.setActiveObject(restored[0]);this.changed();return;
    }
    // Keep the unpatterned object so changing repeats never repeats an existing grid.
    const originalObject=(await this.enliven([original]))[0];
    const source=originalObject.toCanvasElement({multiplier:Math.min(1,512/Math.max(originalObject.getScaledWidth(),originalObject.getScaledHeight()))});
    const step=Math.max(20,Math.round(size+gap)),tile=document.createElement('canvas');
    tile.width=tile.height=mode==='border'?Math.max(this.width,this.height):step*2;
    const ctx=tile.getContext('2d'),ratio=Math.min(size/source.width,size/source.height),w=source.width*ratio,h=source.height*ratio;
    function stamp(x,y,angle=0,flipX=false,flipY=false){ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(flipX?-1:1,flipY?-1:1);ctx.drawImage(source,-w/2,-h/2,w,h);ctx.restore();}
    if(mode==='border') {
      for(let x=step/2;x<this.width;x+=step){stamp(x,step/2);stamp(x,this.height-step/2);}
      for(let y=step*1.5;y<this.height-step;y+=step){stamp(step/2,y);stamp(this.width-step/2,y);}
    } else for(let row=-1;row<3;row++)for(let col=-1;col<3;col++) {
      const shiftX=mode==='brick'&&(row&1)?step/2:0,shiftY=mode==='half-drop'&&(col&1)?step/2:0;
      const angle=mode==='diamond'?Math.PI/4:mode==='tossed'?((row*13+col*7)%9-4)*.16:0;
      stamp((col+.5)*step+shiftX,(row+.5)*step+shiftY,angle,mode==='mirror'&&Boolean(col&1),mode==='mirror'&&Boolean(row&1));
    }
    this.record();
    const patterned=new Rect({left:this.width/2,top:this.height/2,width:this.width,height:this.height,
      fill:new Pattern({source:tile,repeat:'repeat',offsetX:0,offsetY:0}),studioPattern:{mode,size,gap,original}});
    this.decorate(patterned,name,id);this.canvas.remove(object);this.canvas.add(patterned);this.canvas.setActiveObject(patterned);this.changed();
  }
  async enliven(objects) {
    const {util}=await import('fabric');
    return util.enlivenObjects(objects);
  }
  artCanvas() {
    if(this.art)return this.art;
    const old=this.canvas.viewportTransform;
    try{this.board.visible=false;this.canvas.viewportTransform=[1,0,0,1,0,0];this.art=this.canvas.toCanvasElement(1,{left:0,top:0,width:this.width,height:this.height});}
    finally{this.board.visible=true;this.canvas.viewportTransform=old;this.canvas.calcViewportBoundaries();this.canvas.renderAll();}
    return this.art;
  }
  async restore(scene,assets=[]) {
    this.hydrating=true;
    try {
      for(const asset of assets)if(!this.assets.has(asset.id))this.assets.set(asset.id,{...asset,url:URL.createObjectURL(asset.blob)});
      const json=structuredClone(scene);
      function replace(value,map){if(!value||typeof value!=='object')return;if(value.studioAsset&&map.has(value.studioAsset))value.src=map.get(value.studioAsset).url;Object.values(value).forEach(v=>replace(v,map));}
      replace(json,this.assets);
      await this.canvas.loadFromJSON({objects:json.objects||[]});
      this.width=json.width||this.width;this.height=json.height||this.height;
      this.board=new Rect({originX:'left',originY:'top',left:0,top:0,width:this.width,height:this.height,fill:'transparent',selectable:false,evented:false,excludeFromExport:true});
      this.canvas.insertAt(0,this.board);this.updateClip();
      for(const o of this.objects()){o.set(colors);o.setControlsVisibility({ml:!this.uniform,mr:!this.uniform,mt:!this.uniform,mb:!this.uniform});}
      if(json.meta)this.callbacks.setMeta(json.meta);
      this.board.set('fill',this.callbacks.getMeta().printBackground||'transparent');
      this.art=null;this.select(json.selected);this.fit();
    } finally {this.hydrating=false;}
    this.changed();
  }
  async undo(){if(!this.history.length)return;const item=this.history.pop();this.future.push(this.snapshot());await this.restore(item);}
  async redo(){if(!this.future.length)return;const item=this.future.pop();this.history.push(this.snapshot());await this.restore(item);}
  export(){return {scene:this.serialize(),assets:[...this.assets.values()].map(({id,blob,name})=>({id,blob,name}))};}
  async clear(){this.record();for(const o of this.objects())this.canvas.remove(o);this.changed();}
  dispose(){this.observer.disconnect();for(const asset of this.assets.values())URL.revokeObjectURL(asset.url);this.canvas.dispose();}
}
