// Independently compares two explicitly scoped, equal-length cloud sheet-date windows.
(() => {
  const DAY = 86400000;
  const day = n => new Date(n * DAY).toISOString().slice(0,10);
  const ordinal = value => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return NaN;
    const n = Date.parse(value+'T00:00:00Z') / DAY;
    return Number.isInteger(n) && day(n) === value ? n : NaN;
  };
  const riyadhDate = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  function plan(from,to,today) {
    const a=ordinal(from), end=ordinal(to), limit=ordinal(today)-1;
    if (![a,end,limit].every(Number.isInteger)) return null;
    const b=Math.min(end,limit), days=b-a+1;
    if(end-a>=31) return null;
    if (days<1 || days>31) return null;
    return {a,b,priorA:a-days,priorB:a-1,days,partial:b!==end};
  }
  function cents(value) {
    const m=/^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(String(value??''));
    if (!m) throw Error('Invalid archived amount');
    return (m[1] ? -1n : 1n) * (BigInt(m[2])*100n+BigInt((m[3]||'').padEnd(2,'0')));
  }
  function totals(rows,slice) {
    const now={days:new Set(), received:0n, paid:0n, count:0n};
    const prior={days:new Set(), received:0n, paid:0n, count:0n};
    for(const r of rows) {
      const d=ordinal(r.sheet_date);
      if (!Number.isInteger(d) || d<slice.priorA || d>slice.b) throw Error('Unexpected archive date');
      const t=d>=slice.a?now:prior;
      t.days.add(d); t.received+=cents(r.inflow); t.paid+=cents(r.outflow); t.count++;
    }
    return {now,prior,coverage:now.days.size===slice.days&&prior.days.size===slice.days};
  }
  function percent(a,b) {
    if(b<=0n) return null;
    const v=(a-b)*1000n, abs=v<0n ? -v : v;
    const tenths=(abs+b/2n)/b;
    return (tenths===0n?'':v<0n?'-':'+')+String(tenths/10n)+'.'+String(tenths%10n)+'%';
  }
  const fmt = new Intl.NumberFormat('ar-SA',{maximumFractionDigits:0});
  const money = v => (v<0n?'−':'')+fmt.format((v<0n?-v:v)/100n)+'٫'+new Intl.NumberFormat('ar-SA',{minimumIntegerDigits:2}).format((v<0n?-v:v)%100n)+' ر.س';
  let generation=0;
  const get = id => document.getElementById(id);
  function wipe(message) {
    generation++;
    const grid=get('sheet-comparison-grid'); if(grid) grid.hidden=true;
    if(get('sheet-comparison-status')) get('sheet-comparison-status').textContent=message||'اختر «قارن الفترتين» لتحميل مقارنة مباشرة من السحابة.';
    if(get('sheet-comparison-run')) get('sheet-comparison-run').disabled=false;
    for(const x of document.querySelectorAll('#sheet-comparison-grid td')) x.textContent='';
  }
  function branchScope(profile) {
    const filters=(typeof msFilterState==='undefined'?[]:msFilterState.branch||[]).map(String).filter(Boolean);
    const selected=[...new Set(filters)].sort();
    const allowed=['viewer','operations'].includes(profile.role)?profile.allowedBranch:null;
    if (['viewer','operations'].includes(profile.role)&&!allowed) throw Error('Invalid role scope');
    if (allowed) return {selected:[allowed], conflicts:selected.length>0&&!selected.includes(allowed)};
    return {selected,conflicts:false};
  }
  function incompatibleFilters() {
    const f=typeof msFilterState==='undefined'?{}:msFilterState;
    return ['day','month','action','payment','employee'].some(k=>f[k]?.length) || Boolean(get('gf-search')?.value?.trim());
  }
  async function compare() {
    wipe();
    const seq=generation, p=getActiveSessionUser(), status=get('sheet-comparison-status'), btn=get('sheet-comparison-run');
    if(!p || !supabaseClient || !status || !btn) return;
    if(incompatibleFilters()) { status.textContent='أزل فلاتر الأيام أو الشهور أو نوع الحركة أو الدفع أو الموظف أو البحث. المقارنة تستخدم نطاق تواريخ الأرشيف وفلتر الفرع فقط.'; return; }
    const textFrom=get('cloud-range-from')?.value, textTo=get('cloud-range-to')?.value;
    const dates=plan(textFrom,textTo,riyadhDate());
    if(!dates) { status.textContent='اختر نطاقًا صالحًا من ١ إلى ٣١ يومًا مكتملًا بتوقيت الرياض.'; return; }
    let scope;
    try { scope=branchScope(p); } catch (_) { status.textContent='تعذر التحقق من نطاق الفروع لهذا الحساب.'; return; }
    if(scope.conflicts) { status.textContent='الفرع المختار خارج صلاحيات هذا الحساب.'; return; }
    const still=()=>seq===generation&&getActiveSessionUser()?.id===p.id&&getActiveSessionUser()?.role===p.role&&getActiveSessionUser()?.allowedBranch===p.allowedBranch&&get('cloud-range-from')?.value===textFrom&&get('cloud-range-to')?.value===textTo;
    const label=`${day(dates.a)} إلى ${day(dates.b)} مقابل ${day(dates.priorA)} إلى ${day(dates.priorB)} | ${scope.selected.length?scope.selected.join('، '):'كل الفروع المسموح بها'}${dates.partial?' | استُبعد اليوم الحالي وما بعده.':''}`;
    btn.disabled=true; status.textContent='جاري التحقق من بيانات الفترتين في السحابة...';
    try {
      const rows=[];
      let cursor=null;
      for(let page=0;;page++) {
        if(!still()) return;
        if(page>=80) throw Error('Comparison window too large');
        let q=supabaseClient.from('financial_transactions').select('id,sheet_date,branch_name,inflow,outflow')
          .gte('sheet_date',day(dates.priorA)).lte('sheet_date',day(dates.b)).order('id',{ascending:true}).limit(1000);
        if(scope.selected.length===1) q=q.eq('branch_name',scope.selected[0]);
        else if(scope.selected.length>1) q=q.in('branch_name',scope.selected);
        if(cursor!==null) q=q.gt('id',cursor);
        const {data,error}=await q;
        if(error || !Array.isArray(data)) throw Error('Comparison read failed');
        for(const r of data) {
          if(!Number.isSafeInteger(Number(r.id))||(cursor!==null&&Number(r.id)<=cursor)||(scope.selected.length&&!scope.selected.includes(r.branch_name))) throw Error('Unexpected comparison row');
          cursor=Number(r.id); rows.push(r);
        }
        if(data.length===0) break;
      }
      if(!still()) return;
      const pair=totals(rows,dates);
      if(!pair.coverage) {
        status.textContent=`${label} | أيام بها سجلات: ${pair.now.days.size} من ${dates.days} مقابل ${pair.prior.days.size} من ${dates.days}. لا توجد تغطية كافية لعرض مقارنة؛ الأيام الناقصة ليست صفرًا.`;
        return;
      }
      const measures=[['received','received',money],['paid','paid',money],['net','net',money],['count','count',v=>fmt.format(v)]];
      pair.now.net=pair.now.received-pair.now.paid; pair.prior.net=pair.prior.received-pair.prior.paid;
      for (const [id,key,format] of measures) {
        const a=pair.now[key], b=pair.prior[key];
        get(`sheet-comp-${id}-now`).textContent=format(a); get(`sheet-comp-${id}-prior`).textContent=format(b);
        get(`sheet-comp-${id}-delta`).textContent=percent(a,b)||'غير متاح';
      }
      get('sheet-comparison-grid').hidden=false;
      status.textContent=`${label} | ${dates.days} يومًا بها سجلات في كل فترة. وجود سجلات لا يثبت اكتمال التسجيل.`;
    } catch (_) {
      if(still()) status.textContent=`${label} | تعذر تحميل المقارنة كاملة. جرّب نطاقًا أقصر أو فرعًا واحدًا.`;
    } finally { if(seq===generation) btn.disabled=false; }
  }
  window.clearSheetComparison=wipe;
  window.runSheetComparison=compare;
  window.SheetComparisonMath={plan,totals,percent};
  document.addEventListener('DOMContentLoaded',()=>{
    for(const id of ['cloud-range-from','cloud-range-to','gf-search']) get(id)?.addEventListener('input',()=>wipe());
  });
})();
