// Sample each output pixel once. Canvas clipping each triangle separately
// antialiases shared edges and makes the underlying garment show through.
export function paintTriangle(output, source, points, uv) {
  const [[ax,ay],[bx,by],[cx,cy]]=points;
  const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
  if(Math.abs(det)<1e-8)return;
  const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(output.width-1,Math.floor(Math.max(ax,bx,cx)-.5));
  const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),y1=Math.min(output.height-1,Math.floor(Math.max(ay,by,cy)-.5));
  const [[u0,v0],[u1,v1],[u2,v2]]=uv, data=source.data,out=output.data;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const dx=x+.5-ax,dy=y+.5-ay,b=(dx*(cy-ay)-dy*(cx-ax))/det,c=((bx-ax)*dy-(by-ay)*dx)/det;
    if(b< -1e-8||c< -1e-8||b+c>1+1e-8)continue;
    const sx=Math.min(source.width-1,Math.max(0,u0+b*(u1-u0)+c*(u2-u0)-.5));
    const sy=Math.min(source.height-1,Math.max(0,v0+b*(v1-v0)+c*(v2-v0)-.5));
    const ix=Math.floor(sx),iy=Math.floor(sy),fx=sx-ix,fy=sy-iy;
    const i=(iy*source.width+ix)*4,j=i+(ix<source.width-1?4:0);
    const stride=iy<source.height-1?source.width*4:0,k=i+stride,l=j+stride;
    const wa=data[i+3]*(1-fx)*(1-fy),wb=data[j+3]*fx*(1-fy),wc=data[k+3]*(1-fx)*fy,wd=data[l+3]*fx*fy;
    const alpha=wa+wb+wc+wd,index=(y*output.width+x)*4;
    out[index+3]=alpha;
    if(alpha)for(let channel=0;channel<3;channel++)out[index+channel]=(wa*data[i+channel]+wb*data[j+channel]+wc*data[k+channel]+wd*data[l+channel])/alpha;
  }
}
