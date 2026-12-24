export function grip(label,disabled=false){
  return '<button type="button" class="reorder-grip" data-grip '+(disabled?'disabled ':'')+'aria-label="ترتيب '+label+'" title="اسحب لتغيير الترتيب، أو استخدم مفاتيح الاتجاه"><i aria-hidden="true"></i></button>';
}
export function enableReordering(root){
  let drag=null;
  const siblings=row=>[...row.parentElement.children].filter(el=>el.hasAttribute('data-sort-id'));
  function move(row,to){
    if(row===to||!to||row.parentElement!==to.parentElement)return;
    const list=row.parentElement,rows=siblings(row);
    if(rows.indexOf(row)<rows.indexOf(to))to.after(row);else to.before(row);
    list.dispatchEvent(new CustomEvent('list-reordered',{bubbles:true,detail:{id:row.dataset.sortId,target:to.dataset.sortId,order:siblings(row).map(r=>r.dataset.sortId)}}));
    list.querySelector('[data-sort-id="'+CSS.escape(row.dataset.sortId)+'"] [data-grip]')?.focus({preventScroll:true});
  }
  function updateTarget(){
    const hit=document.elementFromPoint(drag.x,drag.y)?.closest('[data-sort-id]');
    drag.target?.removeAttribute('data-sort-target');
    drag.target=hit&&hit.parentElement===drag.row.parentElement?hit:null;
    if(drag.target!==drag.row)drag.target?.setAttribute('data-sort-target','');
  }
  function scroll(){
    if(!drag)return;
    let el=drag.row.parentElement;
    while(el&&!(el.scrollHeight>el.clientHeight+1&&/auto|scroll/.test(getComputedStyle(el).overflowY)))el=el.parentElement;
    if(el){
      const b=el.getBoundingClientRect();
      if(drag.x>=b.left&&drag.x<=b.right&&drag.y>=b.top-12&&drag.y<=b.bottom+12){
        const speed=drag.y<b.top+32?-8:drag.y>b.bottom-32?8:0;
        if(speed){el.scrollTop+=speed;updateTarget();}
      }
    }
    drag.frame=requestAnimationFrame(scroll);
  }
  function finish(commit=false){
    if(!drag)return;
    const {row,target,frame,button,id}=drag;drag=null;cancelAnimationFrame(frame);
    target?.removeAttribute('data-sort-target');row.removeAttribute('data-sorting');
    if(button.hasPointerCapture(id))button.releasePointerCapture(id);
    if(commit)move(row,target);
  }
  root.addEventListener('pointerdown',e=>{
    const button=e.target.closest('[data-grip]'),row=button?.closest('[data-sort-id]');
    if(!row||button.disabled||e.button!==0||drag)return;
    e.preventDefault();button.focus({preventScroll:true});button.setPointerCapture(e.pointerId);
    drag={row,button,id:e.pointerId,x:e.clientX,y:e.clientY};row.setAttribute('data-sorting','');scroll();
  });
  root.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId){drag.x=e.clientX;drag.y=e.clientY;updateTarget();}});
  root.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId){drag.x=e.clientX;drag.y=e.clientY;updateTarget();finish(true);}});
  for(const event of ['pointercancel','lostpointercapture'])root.addEventListener(event,e=>{if(drag?.id===e.pointerId)finish();});
  root.addEventListener('keydown',e=>{
    if(drag&&e.key==='Escape'){e.preventDefault();finish();return;}
    const button=e.target.closest('[data-grip]'),row=button?.closest('[data-sort-id]');
    if(!row||button.disabled)return;
    const rows=siblings(row),i=rows.indexOf(row),index={ArrowUp:i-1,ArrowDown:i+1,Home:0,End:rows.length-1}[e.key];
    if(index===undefined)return;
    e.preventDefault();move(row,rows[index]);row.scrollIntoView({block:'nearest'});
  });
}
