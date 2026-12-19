/* Read-only reports. Cloud liquidity and the device's fleet snapshot are separate sources. */
(() => {
  'use strict';
  const cash = 'liquidity-report', fleet = 'fleet-readiness';
  const $ = id => document.getElementById(id);
  const ar = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });
  const two = new Intl.NumberFormat('en-US', { minimumIntegerDigits: 2, maximumFractionDigits: 0 });
  const cmp = new Intl.Collator('ar');
  const day = n => new Date(n * 86400000).toISOString().slice(0, 10);
  const string = x => typeof x === 'string' ? x.trim() : '';
  const clean = x => string(x) || 'غير محدد';
  const has = id => Boolean(getActiveSessionUser() && canUserAccessSection(id));
  const identity = p => JSON.stringify([p?.id, p?.role, p?.allowedBranch]);
  const money = n => `${n < 0n ? '−' : ''}${ar.format((n < 0n ? -n : n) / 100n)}٫${two.format((n < 0n ? -n : n) % 100n)} ر.س`;
  function cents(x) {
    if (x === null || x === undefined || !/^-?\d+(\.\d{1,2})?$/.test(String(x))) throw Error('amount');
    const s = String(x), [a,b=''] = s.replace(/^-/, '').split('.');
    return (s.startsWith('-') ? -1n : 1n) * (BigInt(a) * 100n + BigInt(b.padEnd(2, '0')));
  }
  const ord = s => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s || '')) return NaN;
    const n = Date.parse(`${s}T00:00:00Z`) / 86400000;
    return Number.isInteger(n) && day(n) === s ? n : NaN;
  };
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone:'Asia/Riyadh', year:'numeric', month:'2-digit', day:'2-digit' }).format(new Date());
  const node = (tag, text, cls) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  };
  const button = (text, fn) => {
    const b = node('button',text,'mr-button'); b.type = 'button'; b.addEventListener('click',fn); return b;
  };
  function pair(a,b) {
    const x = ord(a), y = ord(b), days = y-x+1;
    if (!Number.isInteger(days) || days < 1 || days > 31 || y >= ord(today())) return null;
    return { a:x, b:y, p:x-days, days };
  }
  function bucket() { return { recv:0n, paid:0n, count:0, days:new Set() }; }
  function add(t,rec) { t.recv += rec.recv; t.paid += rec.paid; t.count++; t.days.add(rec.date); }
  function digest(raw, range) {
    const before = bucket(), active = bucket(), byKey = new Map(), daily = new Map();
    for (const r of raw) {
      const n = ord(r.sheet_date);
      if (!Number.isInteger(n) || n < range.p || n > range.b) throw Error('date');
      const entry = { date:r.sheet_date, branch:clean(r.branch_name), method:clean(r.payment_method), voucher:string(r.voucher_no), recv:cents(r.inflow), paid:cents(r.outflow) };
      const isNow = n >= range.a;
      const key = JSON.stringify([entry.branch,entry.method]);
      if (!byKey.has(key)) byKey.set(key,{ branch:entry.branch, method:entry.method, now:bucket(), prior:bucket(), entries:[] });
      if (!daily.has(entry.date)) daily.set(entry.date,bucket());
      const g = byKey.get(key);
      add(daily.get(entry.date),entry); add(isNow ? active : before,entry); add(isNow ? g.now : g.prior,entry);
      g.entries.push(entry);
    }
    const rows = [...byKey.values()];
    rows.sort((a,b) => cmp.compare(a.branch,b.branch) || cmp.compare(a.method,b.method));
    return { active,before,rows,daily };
  }
  function checkReference(data, ref) {
    if (!Array.isArray(ref) || ref.length !== data.daily.size) throw Error('coverage');
    const seen = new Set();
    for (const r of ref) {
      const d = data.daily.get(r.sheet_date);
      if (seen.has(r.sheet_date) || !d || r.invalid_amounts !== false || String(d.count) !== r.movement_count || String(d.recv) !== r.received_cents || String(d.paid) !== r.paid_cents) throw Error('mismatch');
      seen.add(r.sheet_date);
    }
  }
  const states = { rented:'مؤجرة', available:'متاحة وغير مؤجرة', unavailable:'غير جاهزة', unknown:'غير مؤكدة' };
  function readyState(car) {
    const raw = string(car.readinessStatus ?? car.fleetStatus);
    if (car.readinessStatus === undefined && raw === 'متاحة للإيجار') return 'unknown'; // older imports filled missing statuses with this value
    const s = typeof normalizeFleetArabic === 'function' ? normalizeFleetArabic(raw) : raw.toLowerCase();
    if (/غير متاح|غير جاهز|not available|unavailable|صيان|ورشه|حجز|محجوز|محول|غير مستلم|حادث|خدم|maintenance|repair|reserved|transit|service|out of service/.test(s)) return 'unavailable';
    if (/غير موجر|غير ماجور|not rented/.test(s)) return 'unknown';
    if (/^(متاح|متاحه|متاح للايجار|متاحه للايجار|جاهز|جاهزه|جاهز للايجار|جاهزه للايجار|available|available for rent)$/.test(s)) return 'available';
    if (/^(موجره?|ماجوره?|موجره? حاليا|rented|on rent)$/.test(s)) return 'rented';
    return 'unknown';
  }
  function fleetRows(list, profile) {
    const limited = profile.role === 'operations';
    const branch = string(profile.allowedBranch);
    if (limited && !branch) return [];
    const listByPlate = new Map();
    for (const car of list || []) {
      const plate = string(car.plate);
      const norm = typeof normalizePlate === 'function' ? normalizePlate(plate) : plate;
      if (!norm || listByPlate.has(norm)) continue;
      const explicitBranch = car.readinessBranch;
      // The older importer assigned a default branch when no branch was supplied.
      const place = explicitBranch === undefined && car.branch !== 'الفرع الرئيسي' ? string(car.branch) : string(explicitBranch);
      if (limited && place !== branch) continue;
      listByPlate.set(norm,{plate,branch:clean(place),category:clean(car.category),status:readyState(car)});
    }
    return [...listByPlate.values()].sort((a,b)=>cmp.compare(a.branch,b.branch)||cmp.compare(a.plate,b.plate));
  }
  let seq = 0, branchSeq=0, renderedProfile = '', cashData = null;
  function clear() {
    seq++; branchSeq++; cashData = null; renderedProfile = '';
    if($('mr-branch-run')) $('mr-branch-run').disabled=false;
    if($('mr-branch-status')) $('mr-branch-status').textContent='اختر الشهر ثم اضغط عرض أداء الفروع.';
    for (const id of ['mr-cash-result','mr-cash-detail','mr-fleet-result','mr-fleet-filters','mr-branch-result']) $(id)?.replaceChildren();
    if ($('mr-cash-run')) $('mr-cash-run').disabled = false;
    if ($('mr-cash-status')) $('mr-cash-status').textContent = 'اختر الفترة ثم اضغط عرض التقرير.';
    if ($('mr-fleet-status')) $('mr-fleet-status').textContent = '';
  }
  function table(caption, labels, rows) {
    const wrap = node('div',undefined,'mr-table-wrap'); wrap.tabIndex = 0;
    wrap.setAttribute('role','region'); wrap.setAttribute('aria-label',caption);
    const tbl = node('table'); tbl.setAttribute('role','table'); tbl.append(node('caption',caption));
    const head = tbl.createTHead().insertRow(); head.setAttribute('role','row');
    labels.forEach(s=>{const th=node('th',s);th.scope='col';th.setAttribute('role','columnheader');head.append(th);});
    const b = tbl.createTBody();
    rows.forEach(items=>{const r=b.insertRow(); r.setAttribute('role','row'); items.forEach((x,i)=>{const td=r.insertCell();td.setAttribute('role','cell'); const label=node('span',labels[i],'mr-cell-label');label.setAttribute('aria-hidden','true'); const v=node('span',undefined,'mr-cell-value');typeof x==='string'?v.textContent=x:v.append(x);td.append(label,v);});});
    wrap.append(tbl); return wrap;
  }
  function cards(pairs) {
    const grid = node('div',undefined,'mr-cards');
    for (const [k,v] of pairs) { const cell = node('div'); cell.append(node('span',k),node('b',v)); grid.append(cell); }
    return grid;
  }
  function paginate(parent,caption,labels,rows,map,size=40) {
    const block=node('div'); parent.append(block);
    function draw(page) {
      const max=Math.max(1,Math.ceil(rows.length/size));
      const controls=node('div',undefined,'mr-controls');
      const prev=button('السابق',()=>draw(page-1)), next=button('التالي',()=>draw(page+1));
      prev.disabled=page===1; next.disabled=page===max;
      controls.append(prev,node('span',`${ar.format(page)} / ${ar.format(max)}`),next);
      block.replaceChildren(table(caption,labels,rows.slice((page-1)*size,page*size).map(map)));
      if(max>1) block.append(controls);
    }
    draw(1);
  }
  function renderCash(data,r) {
    const out=$('mr-cash-result'), detail=$('mr-cash-detail');
    const iso = n => '\u2066'+day(n)+'\u2069';
    const spans=`${iso(r.a)} إلى ${iso(r.b)} | السابقة: ${iso(r.p)} إلى ${iso(r.a-1)}`;
    const comparable = data.active.days.size===r.days && data.before.days.size===r.days;
    const indicator = `أيام ظهرت بها سجلات: ${ar.format(data.active.days.size)} من ${ar.format(r.days)} | السابقة: ${ar.format(data.before.days.size)} من ${ar.format(r.days)}.`;
    $('mr-cash-status').textContent = `${spans}. ${indicator} وجود سجلات لا يثبت اكتمال اليوم.`;
    if (!data.active.count && !data.before.count) {out.append(node('p','لا توجد سجلات في الفترتين. هذا لا يعني أن المبالغ صفر.')); return;}
    const val = (b,k) => b.count ? money(k==='net' ? b.recv-b.paid : b[k]) : 'غير متاح';
    out.append(cards([['المقبوضات المسجلة',val(data.active,'recv')],['المدفوعات المسجلة',val(data.active,'paid')],['صافي الحركة المسجلة',val(data.active,'net')],['فرق المقبوضات عن السابقة',comparable ? money(data.active.recv-data.before.recv) : 'تغطية غير كافية']]));
    const compare = node('p', comparable ? 'الفرق مبني على السجلات المتاحة في الفترتين.' : 'فرق الفترتين غير معروض؛ توجد أيام بلا سجلات.');
    out.append(compare);
    paginate(out,'حسب الفرع ووسيلة الدفع',['الفرع','وسيلة الدفع','المقبوضات','المدفوعات','صافي الحركة','مقبوضات السابقة','فرق المقبوضات','السندات'],data.rows,g=>[g.branch,g.method,val(g.now,'recv'),val(g.now,'paid'),val(g.now,'net'),val(g.prior,'recv'),comparable && g.now.count && g.prior.count ? money(g.now.recv-g.prior.recv) : 'غير متاح',button('عرض السندات',()=>{
      if (!has(cash) || cashData !== data || renderedProfile !== identity(getActiveSessionUser())) return;
      detail.replaceChildren(node('h3',`${g.branch} | ${g.method}`));
      const entries=g.entries.slice().sort((a,b)=>b.date.localeCompare(a.date));
      paginate(detail,'حركات الفترتين',['الفترة','تاريخ الشيت','السند','مقبوضات','مدفوعات'],entries,e=>[ord(e.date)>=r.a?'الحالية':'السابقة',e.date,e.voucher||'غير محدد',money(e.recv),money(e.paid)]);
      detail.focus(); detail.scrollIntoView({block:'start'});
    })]);
  }
  async function runCash(event) {
    event?.preventDefault();
    if (!has(cash) || typeof supabaseClient === 'undefined' || !supabaseClient) return;
    const owner = identity(getActiveSessionUser()), ticket=++seq;
    const still=()=>ticket===seq && renderedProfile===owner && identity(getActiveSessionUser())===owner && has(cash);
    cashData=null; $('mr-cash-result').replaceChildren(); $('mr-cash-detail').replaceChildren();
    const r = pair($('mr-from').value,$('mr-to').value);
    const tell = t => { if(still()) $('mr-cash-status').textContent=t; };
    if (!r) { $('mr-cash-run').disabled=false; tell('اختر من يوم إلى ٣١ يومًا، حتى أمس بتوقيت الرياض.'); return; }
    $('mr-cash-run').disabled=true;
    tell('جارٍ تحميل التقرير من الأرشيف السحابي…');
    try {
      const raw=[];
      for(let cursor=null;;) {
        let q=supabaseClient.from('financial_transactions').select('id,sheet_date,branch_name,payment_method,voucher_no,inflow,outflow').gte('sheet_date',day(r.p)).lte('sheet_date',day(r.b)).order('id',{ascending:true}).limit(1000);
        if(cursor!==null) q=q.gt('id',cursor);
        const response=await q;
        if(!still()) return;
        if(response.error || !Array.isArray(response.data)) throw Error('read');
        const p=response.data;
        if (!p.length) break;
        if (p.at(-1).id == null || (cursor !== null && BigInt(p.at(-1).id) <= BigInt(cursor))) throw Error('cursor');
        raw.push(...p); cursor=p.at(-1).id;
        if (raw.length>25000) {tell('هذه الفترة كبيرة للعرض الكامل. اختر فترة أقصر.');return;}

      }
      const ref=await supabaseClient.rpc('analytics_compare_sheet_days',{p_from:day(r.p),p_to:day(r.b),p_branches:null});
      if (!still()) return;
      if (ref.error) throw Error('reference');
      const d=digest(raw,r); checkReference(d,ref.data);
      cashData=d; renderCash(d,r);
    } catch (_) { if (still()) { cashData=null; $('mr-cash-result').replaceChildren(); $('mr-cash-detail').replaceChildren(); tell('تعذر التحقق من التقرير كاملًا. حاول مرة أخرى أو اختر فترة أقصر.'); } }
    finally { if(still()) $('mr-cash-run').disabled=false; }
  }
  function selector(label,entries) {
    const el=node('label',label), sel=node('select');
    entries.forEach(([key,name])=>{const opt=node('option',name);opt.value=key;sel.append(opt);});
    el.append(sel); return {el,sel};
  }
  function renderFleet() {
    if (!has(fleet) || currentActiveTab !== fleet) return;
    const p=getActiveSessionUser(), owner=identity(p), source = fleetRows(window.companyFleet,p);
    let imported='غير مسجل';
    try {
      const st=JSON.parse(localStorage.getItem('fa_fleet_filter_stats')||'null');
      if (st?.acceptedTotal === window.companyFleet?.length && Number.isFinite(Date.parse(st.updatedAt))) imported=new Intl.DateTimeFormat('ar-SA-u-nu-latn',{timeZone:'Asia/Riyadh',calendar:'gregory',dateStyle:'medium',timeStyle:'short'}).format(new Date(st.updatedAt));
    } catch (_) {}
    const status=$('mr-fleet-status'), ctl=$('mr-fleet-filters'), out=$('mr-fleet-result');
    ctl.replaceChildren(); out.replaceChildren();
    if (!source.length) {status.textContent='لا توجد لقطة أسطول متاحة على هذا الجهاز لنطاق حسابك.';return;}
    status.textContent=`نسخة ملف الأسطول على هذا الجهاز، ليست بثًا مباشرًا. وقت الاستيراد بتوقيت الرياض: ${imported}. وقت الاستيراد ليس تاريخ حالة السيارة.`;
    const options=(k,n)=>[['',n],...[...new Set(source.map(row=>row[k]))].sort(cmp.compare).map(x=>[x,x])];
    const b=selector('الفرع',options('branch','كل الفروع')), c=selector('الفئة',options('category','كل الفئات')), s=selector('الحالة',[['','كل الحالات'],...Object.entries(states)]);
    ctl.append(b.el,c.el,s.el);
    function draw() {
      if (!has(fleet) || identity(getActiveSessionUser())!==owner || currentActiveTab!==fleet) return;
      const scoped=source.filter(x=>(!b.sel.value||x.branch===b.sel.value)&&(!c.sel.value||x.category===c.sel.value));
      const visible=scoped.filter(x=>!s.sel.value||x.status===s.sel.value);
      const counts={rented:0,available:0,unavailable:0,unknown:0}; scoped.forEach(x=>counts[x.status]++);
      out.replaceChildren(cards(Object.entries(states).map(([k,label])=>[label,ar.format(counts[k])])));
      out.append(node('p',`سيارات نطاق الفرع والفئة: ${ar.format(scoped.length)}. المؤجرة من إجمالي سيارات النطاق: ${scoped.length&&counts.unknown===0 ? new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:1}).format(counts.rented / scoped.length) : 'غير متاح'}. الحالات غير المؤكدة ليست سيارات جاهزة.`));
      if(visible.length) paginate(out,'السيارات في لقطة الأسطول',['اللوحة','الفرع','الفئة','الحالة'],visible,x=>[x.plate,x.branch,x.category,states[x.status]]);
      else out.append(node('p','لا توجد سيارات تطابق الاختيار.'));
    }
    [b,c,s].forEach(x=>x.sel.addEventListener('change',draw)); draw();
  }
  const branchReport='branch-performance';
  function months(month) {
    const start=ord(month+'-01'), y=ord(today())-1;
    if (!Number.isInteger(start) || start>y) return null;
    const d=new Date(start*86400000), current=d.getUTCMonth();
    const prev=Date.UTC(d.getUTCFullYear(),current-1,1)/86400000;
    const next=Date.UTC(d.getUTCFullYear(),current+1,1)/86400000;
    const days=Math.min(start-prev,next-start,y-start+1);
    return {a:start,b:start+days-1,p:prev,q:prev+days-1,days};
  }
  function branchBucket() {return {inflow:0n,outflow:0n,discount:0n,discountRows:0,unknownDiscount:0,open:0,close:0,extend:0,missingId:0,days:new Set(),count:0};}
  function branchSummaries(days, counts, r) {
    const by=new Map(), daily=new Map();
    const get=name=>{if(!by.has(name))by.set(name,{name,active:branchBucket(),prior:branchBucket()});return by.get(name);};
    const count=x=>{if(typeof x!=='string'||!/^\d+$/.test(x)||!Number.isSafeInteger(Number(x)))throw Error('count');return Number(x);};
    const int=x=>{if(typeof x!=='string'||! /^-?\d+$/.test(x))throw Error('amount');return BigInt(x);};
    for(const x of days.flat()) {
      const n=ord(x.sheet_date);
      if(!Number.isInteger(n)||!(n>=r.p&&n<=r.q||n>=r.a&&n<=r.b)||x.invalid_amounts!==false)throw Error('date');
      const key=clean(x.branch_name),a=get(key),b=n>=r.a?a.active:a.prior;
      if(b.days.has(x.sheet_date))throw Error('duplicate group');
      const recv=int(x.received_cents),paid=int(x.paid_cents),total=count(x.movement_count);
      if(total<=0)throw Error('count');
      b.inflow+=recv;b.outflow+=paid;b.count+=total;b.days.add(x.sheet_date);
      b.discount+=int(x.positive_discount_cents);b.discountRows+=count(x.positive_discount_rows);
      b.unknownDiscount+=count(x.unclear_discount_rows);b.missingId+=count(x.missing_contract_ids);
      if(!daily.has(x.sheet_date))daily.set(x.sheet_date,{count:0,recv:0n,paid:0n});
      const d=daily.get(x.sheet_date);d.count+=total;d.recv+=recv;d.paid+=paid;
    }
    counts.forEach((one,i)=>{const seen=new Set();for(const x of one){
      const k=clean(x.branch_name),a=by.get(k),b=i===0?a?.prior:a?.active;
      if(!b?.count||seen.has(k))throw Error('contract groups');seen.add(k);
      b.open=count(x.opened);b.close=count(x.closed);b.extend=count(x.extended);
    }});
    const branches=[...by.values()].sort((x,y)=>cmp.compare(x.name,y.name));
    for(const b of branches){const {active:a,prior:p}=b;b.comparable=a.days.size===r.days&&p.days.size===r.days&&p.inflow>0n;
      b.downCash=b.comparable&&a.inflow<p.inflow;
      b.downOpen=b.comparable&&!a.missingId&&!p.missingId&&p.open>0&&a.open<p.open;
    }
    return {branches,daily};
  }
  function rankText(rows,getter,format) {
    let top=null,leaders=[];
    for(const r of rows){const v=getter(r);if(v==null||v<=0)continue;if(top===null||v>top){top=v;leaders=[r.name];}else if(v===top)leaders.push(r.name);}
    return top===null?'غير متاح':`${leaders.join('، ')} (${format(top)})`;
  }
  const pct=new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
  function renderBranch(data,r) {
    const out=$('mr-branch-result'), {branches}=data;
    const dates=[r.a,r.b,r.p,r.q].map(n=>'\u2066'+day(n)+'\u2069');
    $('mr-branch-status').textContent=`${dates[0]} إلى ${dates[1]} | السابقة: ${dates[2]} إلى ${dates[3]}. الأيام بلا سجلات ليست صفراً.`;
    if(!branches.length){out.append(node('p','لا توجد سجلات في الفترتين.'));return;}
    const observed=branches.filter(x=>x.name!=='غير محدد'&&x.active.count);
    out.append(cards([['الأكثر فتحًا / مقدمات العقود المسجلة',rankText(observed,x=>x.active.open,n=>ar.format(n))],['الأكثر إغلاقًا',rankText(observed,x=>x.active.close,n=>ar.format(n))],['الأكثر تمديدًا',rankText(observed,x=>x.active.extend,n=>ar.format(n))],['أعلى خصومات موجبة مسجلة',rankText(observed,x=>x.active.discount,money)]]));
    out.append(node('p','الترتيب على السجلات المتاحة؛ العقود تُعدّ مرة لكل فرع ونوع حركة. سندات الفتح تشمل «مقدم عقد» ولا تثبت تاريخ إنشاء العقد. مبلغ الخصومات مجموع القيم الموجبة المسجلة فقط.'));
    out.append(node('p','نسبة التشغيل الشهرية غير متاحة من هذا الأرشيف؛ يلزم سجل يومي موثّق لحالة السيارات بكل فرع. لقطة الأسطول على الجهاز لا تمثل الشهر.'));
    if(has(fleet)) {
      const byBranch=new Map();
      for(const c of fleetRows(window.companyFleet,getActiveSessionUser())) {
        if(c.branch==='غير محدد')continue;
        if(!byBranch.has(c.branch))byBranch.set(c.branch,{name:c.branch,total:0,rented:0,unknown:0});
        const b=byBranch.get(c.branch);b.total++;if(c.status==='rented')b.rented++;if(c.status==='unknown')b.unknown++;
      }
      const options=[...byBranch.values()].filter(x=>!x.unknown).sort((a,b)=>b.rented*a.total-a.rented*b.total);
      if(options.length>1) {
        const label=x=>`${options.filter(y=>y.rented*x.total===x.rented*y.total).map(y=>y.name).join('، ')} (${new Intl.NumberFormat('en-US',{style:'percent',maximumFractionDigits:1}).format(x.rented/x.total)})`;
        out.append(node('p','أعلى وأقل تشغيل في لقطة الجهاز فقط، من الفروع التي حالاتها معلومة بالكامل في اللقطة:'));
        out.append(cards([['الأعلى في اللقطة',label(options[0])],['الأقل في اللقطة',label(options.at(-1))]]));
      }else out.append(node('p','ترتيب التشغيل في لقطة الجهاز غير متاح: نحتاج فرعين على الأقل بحالات مؤكدة في اللقطة.'));
    }
    const total=(b,k)=>b.count?money(b[k]):'غير متاح';
    paginate(out,'مقارنة الفروع',['الفرع','أيام بسجلات: الحالية / السابقة','المقبوضات','مقبوضات السابقة','نمو المقبوضات','فتح / إغلاق / تمديد','خصومات مسجلة','إشارة للمراجعة'],branches,x=>{
      const {active:a,prior:p}=x;
      const notes=[];
      if (a.days.size!==r.days||p.days.size!==r.days) notes.push('راجع تغطية البيانات، لا حكم على الأداء');
      else if(!x.comparable) notes.push('لا يوجد أساس موجب للنمو');
      else if(x.downCash&&x.downOpen) notes.push('مرشح لمراجعة الدعم: انخفض التحصيل وفتح العقود المسجل');
      else if(x.downCash) notes.push('راجع انخفاض المقبوضات');
      if(a.missingId)notes.push(`${ar.format(a.missingId)} حركة عقد بلا رقم`);
      if(a.unknownDiscount)notes.push(`${ar.format(a.unknownDiscount)} حركة خصم بلا مبلغ موجب مسجل`);
      return [x.name,`الحالية ${ar.format(a.days.size)} من ${ar.format(r.days)}؛ السابقة ${ar.format(p.days.size)} من ${ar.format(r.days)}`,total(a,'inflow'),total(p,'inflow'),x.comparable?pct.format(Number((a.inflow-p.inflow)*1000000n/p.inflow)/1000000):'غير متاح',a.count?`فتح ${ar.format(a.open)}؛ إغلاق ${ar.format(a.close)}؛ تمديد ${ar.format(a.extend)}`:'غير متاح',a.discountRows?money(a.discount):'لا مبالغ موجبة مسجلة',notes.join('؛ ')||'لا إشارة حسب القواعد المعروضة'];
    });
  }
  async function runBranch(e) {
    e.preventDefault();
    if(!has(branchReport)||typeof supabaseClient==='undefined'||!supabaseClient)return;
    const owner=identity(getActiveSessionUser()), ticket=++branchSeq;
    const still=()=>branchSeq===ticket&&identity(getActiveSessionUser())===owner&&has(branchReport);
    const status=$('mr-branch-status'), btn=$('mr-branch-run');
    const tell=t=>{if(still())status.textContent=t;};
    $('mr-branch-result').replaceChildren();
    const r=months($('mr-branch-month').value);
    if(!r){btn.disabled=false;tell('اختر شهرًا فيه يوم منقضٍ واحد على الأقل.');return;}
    tell('جارٍ التحقق من سجلات الفترتين في السحابة…');btn.disabled=true;
    try {
      const windows=[[r.p,r.q],[r.a,r.b]];
      const call=async(name,convert=x=>x)=>Promise.all(windows.map(async([a,b])=>{
        const resp=await supabaseClient.rpc(name,convert({p_from:day(a),p_to:day(b)}));
        if(resp.error||!Array.isArray(resp.data))throw Error('read');return resp.data;
      }));
      const [days,counts,refs]=await Promise.all([call('analytics_branch_sheet_days'),call('analytics_branch_contract_counts'),call('analytics_compare_sheet_days',x=>({...x,p_branches:null}))]);
      if(!still())return;
      const summaries=branchSummaries(days,counts,r);
      checkReference(summaries,refs.flat());renderBranch(summaries,r);
    } catch(_){if(still()){$('mr-branch-result').replaceChildren();tell('تعذر التحقق من التقرير كاملًا. حاول مرة أخرى أو اختر شهرًا آخر.');}}
    finally {if(still())btn.disabled=false;}
  }
  function open(id) {
    if (!has(id)) return;
    const key=identity(getActiveSessionUser());
    if (renderedProfile!==key) {clear();renderedProfile=key;}
    if (id===fleet) renderFleet();
    if (id===branchReport && !$('mr-branch-month').value) $('mr-branch-month').value=day(ord(today())-1).slice(0,7);
    if (id===cash && !$('mr-from').value) {
      const n=ord(today()); $('mr-from').value=day(n-7); $('mr-to').value=day(n-1);
    }
  }
  document.addEventListener('DOMContentLoaded',()=>{
    $('mr-branch-form')?.addEventListener('submit',runBranch);
    $('mr-branch-month')?.addEventListener('input',()=>{branchSeq++;$('mr-branch-result').replaceChildren();$('mr-branch-run').disabled=false;$('mr-branch-status').textContent='اضغط عرض أداء الفروع لتحديث الشهر.';});
    $('mr-cash-form')?.addEventListener('submit',runCash);
    ['mr-from','mr-to'].forEach(id=>$(id)?.addEventListener('input',()=>{
      seq++; cashData=null; $('mr-cash-result').replaceChildren(); $('mr-cash-detail').replaceChildren();
      $('mr-cash-run').disabled=false; $('mr-cash-status').textContent='اضغط عرض التقرير لتحديث الفترة.';
    }));
  });
  function homeFleetSnapshot(list=window.companyFleet) {
    if(!has(fleet))return null;
    const rows=fleetRows(list,getActiveSessionUser());
    const counts={rented:0,available:0,unavailable:0,unknown:0};
    rows.forEach(x=>counts[x.status]++);
    return rows.length?counts:null;
  }
  window.ManagementReports={clear,open,renderFleet,homeFleetSnapshot};
})();
