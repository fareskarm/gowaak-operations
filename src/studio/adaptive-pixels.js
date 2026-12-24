import {Inflate} from 'pako';

const damaged=()=>Error('بيانات صورة ناقصة أو تالفة داخل القالب.');
const clamp=value=>Math.max(0,Math.min(255,Math.round(value)));
function sampleMap(source,target) {
  return Int32Array.from({length:target},(_,i)=>Math.min(source-1,Math.floor((i+.5)*source/target)));
}
function unpack(source,start,end,row) {
  let p=start,x=0;
  while(p<end&&x<row.length) {
    const count=source[p++];
    if(count<128) {
      const n=count+1;if(p+n>end||x+n>row.length)throw damaged();
      row.set(source.subarray(p,p+n),x);p+=n;x+=n;
    } else if(count>128) {
      const n=257-count;if(p>=end||x+n>row.length)throw damaged();
      row.fill(source[p++],x,x+n);x+=n;
    }
  }
  if(x!==row.length)throw damaged();
}

// Decode at most one source row at a time. Unsampled RLE rows are skipped.
function rows(channel,width,height,depth,large,wanted,consume) {
  const data=channel.data,rowBytes=depth===1?Math.ceil(width/8):width*(depth/8);
  if(!data?.length)return;
  if(channel.compression===0) {
    if(data.length<rowBytes*height)throw damaged();
    for(let y=0;y<height;y++)if(wanted(y))consume(data.subarray(y*rowBytes,(y+1)*rowBytes),y,false);
    return;
  }
  if(channel.compression===1) {
    const unit=large?4:2,table=channel.lengths||data;
    const view=new DataView(table.buffer,table.byteOffset,table.byteLength);
    if(table.length<height*unit)throw damaged();
    let position=channel.lengths?0:height*unit;
    const row=new Uint8Array(rowBytes);
    for(let y=0;y<height;y++) {
      const length=large?view.getUint32(y*unit):view.getUint16(y*unit);
      if(position+length>data.length)throw damaged();
      if(wanted(y)){unpack(data,position,position+length,row);consume(row,y,false);}
      position+=length;
    }
    return;
  }
  if(channel.compression!==2&&channel.compression!==3)throw Error('ضغط الصورة داخل القالب غير مدعوم.');
  const row=new Uint8Array(rowBytes);let used=0,y=0,total=0;
  const expected=rowBytes*height;
  const inflater=new Inflate({chunkSize:65536});
  inflater.onData=chunk=>{
    total+=chunk.length;if(total>expected)throw damaged();
    let offset=0;
    while(offset<chunk.length) {
      const count=Math.min(rowBytes-used,chunk.length-offset);
      // Retain only rows which contribute pixels to the smaller preview.
      if(wanted(y))row.set(chunk.subarray(offset,offset+count),used);
      used+=count;offset+=count;
      if(used===rowBytes){if(wanted(y))consume(row,y,channel.compression===3);used=0;y++;}
    }
  };
  // Avoid pako's default collector retaining the decompressed image.
  inflater.onEnd=status=>{inflater.err=status;};
  for(let p=0;p<data.length;p+=65536) {
    inflater.push(data.subarray(p,p+65536),p+65536>=data.length);
    if(inflater.err)throw damaged();
  }
  if(total!==expected||used)throw damaged();
}
function decodeRow(row,width,depth,predicted,xs,out,offset,linear=false) {
  if(predicted) {
    if(depth===16) {
      let previous=0;
      for(let p=0;p<row.length;p+=2){previous=(previous+row[p]*256+row[p+1])&65535;row[p]=previous>>>8;row[p+1]=previous&255;}
    } else {
      for(let p=1;p<row.length;p++)row[p]=(row[p]+row[p-1])&255;
    }
  }
  const view=new DataView(row.buffer,row.byteOffset,row.byteLength),scratch=new DataView(new ArrayBuffer(4));
  for(let dx=0;dx<xs.length;dx++) {
    const x=xs[dx];let value;
    if(depth===1)value=(row[x>>3]&(128>>(x&7)))?0:255;
    else if(depth===8)value=row[x];
    else if(depth===16)value=view.getUint16(x*2)/257;
    else if(depth===32) {
      if(predicted){for(let b=0;b<4;b++)scratch.setUint8(b,row[x+b*width]);value=scratch.getFloat32(0);}
      else value=view.getFloat32(x*4);
      value=Math.max(0,Number.isFinite(value)?value:0);
      value=(linear?value:value<=.0031308?12.92*value:1.055*value**(1/2.4)-.055)*255;
    } else throw Error('عمق ألوان الصورة غير مدعوم.');
    out[offset+dx]=clamp(value);
  }
}
function plane(channel,width,height,depth,large,tw,th,linear=false) {
  const xs=sampleMap(width,tw),ys=sampleMap(height,th),result=new Uint8Array(tw*th);
  let next=0;
  rows(channel,width,height,depth,large,y=>next<th&&ys[next]===y,(row,y,predicted)=>{
    decodeRow(row,width,depth,predicted,xs,result,next*tw,linear);next++;
  });
  return result;
}
function srgb(value) {return 255*(value<=.0031308?12.92*value:1.055*Math.max(0,value)**(1/2.4)-.055);}
function labToRgb(l,a,b) {
  const fy=(l/255*100+16)/116,fx=fy+(a-128)/500,fz=fy-(b-128)/200;
  const inv=t=>t**3>.008856?t**3:(t-16/116)/7.787;
  const x=inv(fx)*.96422,y=inv(fy),z=inv(fz)*.82521;
  // D50 Lab to linear sRGB, including D50 to D65 adaptation.
  return [srgb(3.1338561*x-1.6168667*y-.4906146*z),srgb(-.9787684*x+1.9161415*y+.033454*z),srgb(.0719453*x-.2289914*y+1.4052427*z)];
}
function rgba(planes,width,height,mode,palette,transparency=-1,removeMatte=false) {
  const data=new Uint8ClampedArray(width*height*4),colorCount=mode===4?4:mode===3||mode===9?3:1;
  for(let p=0;p<width*height;p++) {
    const v=planes[0]?.[p]??0,a=planes[colorCount]?.[p]??255;let color;
    if(mode===4){const k=(planes[3]?.[p]??255)/255;color=[v*k,(planes[1]?.[p]??255)*k,(planes[2]?.[p]??255)*k];}
    else if(mode===9)color=labToRgb(v,planes[1]?.[p]??128,planes[2]?.[p]??128);
    else if(mode===2){const c=palette?.[v];color=c?[c.r,c.g,c.b]:[v,v,v];}
    else if(mode===3)color=[v,planes[1]?.[p]??v,planes[2]?.[p]??v];
    else color=[v,v,v];
    for(let c=0;c<3;c++)data[p*4+c]=removeMatte&&a>0&&a<255?(color[c]-255+a)*255/a:color[c];
    data[p*4+3]=mode===2&&v===transparency?0:a;
  }
  return {width,height,data};
}
export function decodeLayer(layer,scale,mode,mask=false,palette) {
  const rect=mask?layer.mask:layer,raw=layer.rawData;
  if(!raw||!rect)return null;
  const width=Math.max(0,(rect.right||0)-(rect.left||0)),height=Math.max(0,(rect.bottom||0)-(rect.top||0));
  if(!width||!height)return null;
  const tw=Math.max(1,Math.ceil(width*scale)),th=Math.max(1,Math.ceil(height*scale));
  const colors=mode===4?4:mode===3||mode===9?3:1,planes=[];
  for(const channel of raw.channels) {
    if(!mask&&channel.id>=colors)continue;
    const index=mask?(channel.id===-2?0:-1):channel.id===-1?colors:channel.id;
    if(index<0||index>colors||!channel.data||(mask&&channel.id!==-2))continue;
    planes[index]=plane(channel,width,height,raw.bitsPerChannel,raw.large,tw,th,mask||channel.id===-1);
  }
  if(!planes.some(Boolean))return null;
  return rgba(planes,tw,th,mask?1:mode,palette);
}
export function decodeComposite(psd,scale,mode) {
  const bytes=psd.rawCompositeData;
  if(!bytes?.length)return null;
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),compression=view.getUint16(0);
  const width=psd.width,height=psd.height,depth=psd.bitsPerChannel||8,large=psd.rawCompositeDataInfo?.large;
  const tw=Math.max(1,Math.ceil(width*scale)),th=Math.max(1,Math.ceil(height*scale));
  const colors=mode===4?4:mode===3||mode===9?3:1,channels=psd.channels||colors;
  const names=psd.imageResources?.alphaChannelNames||[];
  const alpha=psd.rawCompositeDataInfo?.globalAlpha||(channels-colors)>names.length||names[0]==='Transparency';
  const count=Math.min(channels,colors+(alpha?1:0)),planes=[];
  if(compression===0) {
    const length=(depth===1?Math.ceil(width/8):width*depth/8)*height;
    for(let c=0;c<count;c++)planes[c]=plane({compression:0,data:bytes.subarray(2+c*length,2+(c+1)*length)},width,height,depth,large,tw,th,c===colors);
  } else if(compression===1) {
    const unit=large?4:2,tableBytes=channels*height*unit;let position=2+tableBytes;
    if(position>bytes.length)throw damaged();
    for(let c=0;c<count;c++) {
      let length=0;for(let y=0;y<height;y++)length+=large?view.getUint32(2+(c*height+y)*unit):view.getUint16(2+(c*height+y)*unit);
      planes[c]=plane({compression:1,data:bytes.subarray(position,position+length),lengths:bytes.subarray(2+c*height*unit,2+(c+1)*height*unit)},width,height,depth,large,tw,th,c===colors);
      position+=length;
    }
  } else {
    const xs=sampleMap(width,tw),ys=sampleMap(height,th);let next=0,channel=0;
    for(let c=0;c<count;c++)planes[c]=new Uint8Array(tw*th);
    rows({compression,data:bytes.subarray(2)},width,height*channels,depth,large,y=>{
      channel=Math.floor(y/height);if(y%height===0)next=0;
      return channel<count&&next<th&&ys[next]===y%height;
    },(row,y,predicted)=>{decodeRow(row,width,depth,predicted,xs,planes[channel],next*tw,channel===colors);next++;});
  }
  return rgba(planes,tw,th,mode,psd.palette,psd.imageResources?.transparencyIndex??-1,Boolean(psd.rawCompositeDataInfo?.globalAlpha));
}
