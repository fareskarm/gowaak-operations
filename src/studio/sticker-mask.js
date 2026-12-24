// Linear-time silhouette offsets: Euclidean for round joins, square for sharp.
function transform(f,n,d,v,z){let k=0;v[0]=0;z[0]=-Infinity;z[1]=Infinity;for(let q=1;q<n;q++){let s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*(q-v[k]));while(k>0&&s<=z[k]){k--;s=((f[q]+q*q)-(f[v[k]]+v[k]*v[k]))/(2*(q-v[k]));}v[++k]=q;z[k]=s;z[k+1]=Infinity;}k=0;for(let q=0;q<n;q++){while(z[k+1]<q)k++;d[q]=(q-v[k])**2+f[v[k]];}}
export function outlineMask(alpha,w,h,r,rounded=true){
 if(alpha.length!==w*h||w<1||h<1)throw Error('أبعاد قناع الاستيكر غير صالحة.');
 if(r<=0)return new Uint8ClampedArray(alpha);
 if(!rounded){const radius=Math.ceil(r),out=new Uint8ClampedArray(alpha.length),tmp=new Uint8ClampedArray(alpha.length),queue=new Int32Array(Math.max(w,h));
  function pass(input,output,n,lines,vertical){for(let line=0;line<lines;line++){let head=0,tail=0,next=0;const idx=q=>vertical?q*w+line:line*w+q;for(let q=0;q<n;q++){while(next<n&&next<=q+radius){while(tail>head&&input[idx(queue[tail-1])]<=input[idx(next)])tail--;queue[tail++]=next++;}while(tail>head&&queue[head]<q-radius)head++;output[idx(q)]=input[idx(queue[head])];}}}
  pass(alpha,tmp,w,h,false);pass(tmp,out,h,w,true);return out;
 }
 const field=new Float32Array(alpha.length),n=Math.max(w,h),f=new Float64Array(n),d=new Float64Array(n),v=new Int32Array(n),z=new Float64Array(n+1),out=new Uint8ClampedArray(alpha.length);
 for(let x=0;x<w;x++){for(let y=0;y<h;y++)f[y]=alpha[y*w+x]>8?0:1e12;transform(f,h,d,v,z);for(let y=0;y<h;y++)field[y*w+x]=d[y];}
 for(let y=0;y<h;y++){for(let x=0;x<w;x++)f[x]=field[y*w+x];transform(f,w,d,v,z);for(let x=0;x<w;x++){const i=y*w+x;out[i]=Math.max(alpha[i],Math.max(0,Math.min(255,(r+.5-Math.sqrt(d[x]))*255)));}}return out;
}
export function alphaBounds(data,w,h){let left=w,top=h,right=-1,bottom=-1;for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(data[(y*w+x)*4+3]>8){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);}return right<left?null:{left,top,width:right-left+1,height:bottom-top+1};}
export function stickerSize(widthCm,aspect,borderCm,dpi=300,shape='custom'){
 if(!Number.isFinite(widthCm)||widthCm<1||widthCm>30||!Number.isFinite(borderCm)||borderCm<0||borderCm>2||![150,300].includes(dpi)||!Number.isFinite(aspect)||aspect<=0)throw Error('العرض من 1 إلى 30 سم، والحافة من 0 إلى 2 سم.');
 const width=Math.round(widthCm*dpi/2.54),border=Math.round(borderCm*dpi/2.54);if(border*2>=width)throw Error('سمك الحافة لازم يكون أقل من نصف عرض الاستيكر.');
 const height=['circle','square'].includes(shape)?width:Math.round((width-2*border)/aspect+2*border);
 if(width*height>16000000||height>8000)throw Error('المقاس كبير جدًا. قلّل العرض أو اختار جودة 150 DPI.');return {width,height,border,widthCm,heightCm:height*2.54/dpi,dpi};
}
