export const permissionSections={
  home:"الرئيسية",orders:"الأوردرات",inventory:"المنتجات والمخزون",studio:"استوديو المنتجات",vendors:"الموردين",finance:"الحسابات",
  reports:"التقارير",marketing:"الإعلانات",notices:"الإشعارات",team:"محادثات الفريق",meetings:"الاجتماعات",settings:"الإعدادات"
};
export const permissionsReported=new Set(["orders","inventory","vendors","finance","reports","studio"]);

export function teamView(team,viewer,ui) {
  const {esc,icon,btn,can}=ui;
  const room=team.rooms.find(r=>r.id===team.room);
  const time=new Intl.DateTimeFormat("ar-EG",{timeZone:"Africa/Cairo",hour:"numeric",minute:"2-digit"});
  const participants=room?.people.map(address=>team.people.find(p=>p.email===address)?.name||"عضو فريق")||[];
  return `<div class="team-shell panel">
    <aside class="thread-list" aria-label="محادثاتك"><div class="section-head"><h2>المحادثات</h2>${can("team","edit")?btn("جديدة","add","new-room"):""}</div>
    ${team.rooms.map(r=>`<button class="thread ${r.id===team.room?"active":""}" data-act="room" data-value="${esc(r.id)}">${icon("chat")}<span><strong>${esc(r.title)}</strong><small>${r.people.length>2?"جروب":"محادثة فردية"}</small></span></button>`).join("")||'<p class="empty">مفيش محادثات لسه.</p>'}</aside>
    <section class="conversation">${room?
      `<header><h2>${esc(room.title)}</h2><small>${esc(participants.join(" · "))}</small></header>
      <div class="messages" aria-label="الرسائل" role="log">${team.messages.map(m=>`<article class="message ${m.author===viewer.email?"mine":""}"><div><strong>${esc(m.author===viewer.email?"أنت":m.name)}</strong><small>${time.format(new Date(m.sent))}</small></div><p>${esc(m.text)}</p></article>`).join("")||'<p class="empty">ابعت أول رسالة في المحادثة.</p>'}</div>
      ${can("team","edit")?`<form class="message-box" data-form="team-message"><textarea name="text" aria-label="اكتب رسالة للفريق" placeholder="اكتب رسالة للفريق..." rows="2" maxlength="2500" required></textarea><button class="primary" type="submit">${icon("send")}إرسال</button><p class="error" role="alert" hidden></p></form>`:""}`:
      '<div class="room-empty"><h2>ابدأ محادثة مع الفريق</h2><p class="hint">اختار عضو لمحادثة فردية أو أكتر من عضو لجروب. الرسائل بتظهر للمشاركين بس.</p></div>'}
    </section></div>`;
}
export function meetingView(team,{esc,icon,btn,can}) {
  const fmt=new Intl.DateTimeFormat("ar-EG",{timeZone:"Africa/Cairo",dateStyle:"full",timeStyle:"short"});
  const now=Date.now();
  return `<section class="panel meeting-panel"><div class="section-head"><div><h2>جدول الاجتماعات</h2><small>الأوقات بتوقيت القاهرة. الدعوات بتظهر للأعضاء المحددين.</small></div>
    ${can("meetings","edit")?btn("جدولة اجتماع","calendar","new-meeting","","primary"):""}</div>
    ${team.meetings.map(m=>`<article class="meeting-row"><div class="meeting-icon">${icon("calendar")}</div><div><h3>${esc(m.title)}</h3><p class="hint">${fmt.format(new Date(m.starts))} · ${m.duration} دقيقة</p>${m.note?`<p>${esc(m.note)}</p>`:""}</div>
    ${Date.parse(m.starts)+m.duration*60000>now?`<a class="join-button" href="${esc(m.href)}" rel="noopener noreferrer" target="_blank">انضم للاجتماع</a>`:'<span class="badge neutral">انتهى</span>'}</article>`).join("")||'<p class="empty">مفيش اجتماعات متسجلة.</p>'}</section>`;
}
