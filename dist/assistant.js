import {finance,bounds,isLate,settlementSources} from "./model.js";

export const assistants = {
  marketing:{name:"الميديا باير",sub:"متابعة UTM وأداء الحملات",questions:["هل أقدر أحسب ROAS؟","إيه اللي أراجعه في الحملة؟","إيه الفرق بين الطلب والمبيعات المحصّلة؟"]},
  orders:{name:"مدير التشغيل",sub:"تأكيد الأوردرات ومواعيد الموردين",questions:["إيه الأوردرات اللي اتأخرت؟","إيه الجاهز للتنفيذ؟","إيه المرتجعات اللي جاهزة للفحص؟"]},
  inventory:{name:"مدير المخزون",sub:"المتاح عند كل مورد وحركة المرتجعات",questions:["أنهي منتج مخزونه قليل؟","أقدر أطلع إيه من المخزون؟","إيه المرتجعات اللي جاهزة للفحص؟"]},
  vendors:{name:"مدير الموردين",sub:"متابعة التوريد وحالة التنفيذ",questions:["مين عليه أوردرات متأخرة؟","كام مورد مسجّل؟","إيه طلبات المورد اللي مستنية تأكيد؟"]},
  finance:{name:"مدير الحسابات",sub:"السيولة والتحصيل والمصروفات",questions:["معايا كاش كام؟","بصرف في إيه أكتر حاجة؟","إيه اللي مستني تسوية؟"]},
  reports:{name:"مدير التقارير",sub:"المبيعات ونتائج الفترة",questions:["كام أوردر اتسلّم؟","نتيجة الفترة كام؟","إيه الفرق بين الإنشاء والتسليم؟"]}
};
const num=value=>new Intl.NumberFormat("ar-EG",{maximumFractionDigits:2}).format(value);
const money=value=>num(value/100)+" ج.م";
export function answer(section, question, data) {
  if(section==="marketing") {
    if(/ROAS|العائد|احسب/i.test(question)) return "محتاج قيمة مبيعات منسوبة للحملة وإنفاقها لنفس الفترة. الأرشيف التجريبي فيه UTM وحالة التحصيل؛ الإنفاق الفعلي بيتضاف بعد ربط Meta.";
    return "قارن عدد الطلبات بعدد الطلبات المحصّلة حسب UTM. راجع الإلغاءات والمرتجعات قبل مقارنة الحملات، وضم الإنفاق لكل حملة عند إضافة بيانات Meta.";
  }
  const query=question.trim().replace(/[اأإآ]/g,"ا").replace(/ة/g,"ه");
  const f=finance(data,...bounds(data.prefs.period));
  const late=data.orders.filter(o=>isLate(o));
  const ready=data.orders.filter(o=>o.status==="ready");
  const inspect=data.orders.filter(o=>["inspection","returned"].includes(o.status));
  const names=orders=>orders.map(o=>o.id+" · "+(o.vendor||o.product)).join("\n");
  if(/فحص|مرتجع/.test(query)) return inspect.length?"مرتجعات في انتظار الفحص:\n"+names(inspect):"مفيش مرتجعات منتظرة الفحص في السجل.";
  if(/تاخر|متاخر/.test(query)) return late.length?num(late.length)+" أوردر تجاوز موعد التنفيذ:\n"+names(late):"مفيش طلبات متأخرة عن موعد تنفيذها.";
  if(section==="orders"&&/جاهز|تنفيذ/.test(query)) return ready.length?"الأوردرات الجاهزة للتنفيذ:\n"+names(ready):"مفيش أوردرات جاهزة للتنفيذ حاليًا.";
  if(section==="inventory") {
    const counts=data.products.map(p=>[p.name,Object.values(p.stock).reduce((n,k)=>n+k,0)]);
    const result=counts.filter(([,n])=>/قليل|نقص/.test(query)?n<=1:n>0);
    if(/مخزون|منتج|متاح|اطلع/.test(query)) return result.length?result.map(([label,n])=>label+": "+num(n)+" قطعة").join("\n"):"مفيش منتجات تنطبق عليها الحالة دي.";
  }
  if(section==="vendors") {
    if(/مسجل|كام مورد/.test(query)) return "الدليل فيه "+num(data.suppliers.filter(s=>s.role==="مورد").length)+" مورد في سجل التشغيل.";
    if(/تاكيد|طلب/.test(query)) {
      const waiting=data.orders.filter(o=>o.status==="vendor");
      return waiting.length?"الطلبات اللي مستنية تأكيد المورد:\n"+names(waiting):"مفيش طلبات مستنية تأكيد.";
    }
  }
  if(section==="finance"||section==="reports") {
    if(/كاش|سيوله|رصيد/.test(query)) return "الكاش المتاح "+money(f.cash)+". والتحصيل المعلّق "+money(f.pending)+".";
    if(/تسويه|معلق|تحصيل/.test(query)) {
      const open=[...settlementSources(data)].map(([label,balance])=>label+": "+money(balance));
      return open.length?"المتاح للمطابقة حاليًا:\n"+open.join("\n")+"\nإجمالي المعلّق يشمل الرصيد الافتتاحي.":"مفيش سجلات مفتوحة للمطابقة. راجع الرصيد الافتتاحي في الحسابات.";
    }
    if(/بصرف|مصروف/.test(query)) {
      const [from,to]=bounds(data.prefs.period);
      const sums={};
      for(const entry of data.entries.filter(e=>e.kind==="expense"&&e.date>=from&&e.date<=to)) sums[entry.category]=(sums[entry.category]||0)+entry.amount;
      const ranked=Object.entries(sums).sort((a,b)=>b[1]-a[1]);
      return ranked.length?"أعلى مصروفات الفترة بالترتيب:\n"+ranked.map(([label,amount])=>label+": "+money(amount)).join("\n"):"مفيش مصروفات مسجّلة في الفترة.";
    }
    if(/الانشاء|الفرق/.test(query)) return "تاريخ الإنشاء يوم تسجيل الطلب. تاريخ التسليم يوم استلام العميل. فلتر التسليم يستبعد أي أوردر لسه ما اتسلّمش.";
    if(/اتسلم|عدد|كام اوردر/.test(query)) {
      const [from,to]=bounds(data.prefs.period);
      const count=data.orders.filter(o=>o.delivered&&o.delivered>=from&&o.delivered<=to).length;
      return "اتسلّم "+num(count)+" أوردر في الفترة المختارة.";
    }
    if(/نتيجه|ربح|مبيعات/.test(query)) return "مبيعات الفترة "+money(f.revenue)+". النتيجة بعد التكاليف والمصروفات المسجّلة "+money(f.contribution)+".";
  }
  return "أقدر أراجع المؤشرات المسجّلة في القسم. جرّب سؤال من الاقتراحات أو حدّد المؤشر اللي عايز تراجعه. الإجابات الحالية مبنية على قواعد وبيانات المعاينة.";
}
