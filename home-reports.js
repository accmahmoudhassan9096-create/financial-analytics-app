/* Compact executive home using existing authorized read paths only. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id), cash='liquidity-report', fleet='fleet-readiness';
  const profile=()=>typeof getActiveSessionUser==='function'?getActiveSessionUser():null;
  const key=p=>p?JSON.stringify([p.id,p.role,p.allowedBranch]):'';
  const can=route=>!!profile()&&canUserAccessSection(route);
  const count=new Intl.NumberFormat('en-US');
  const decimals=new Intl.NumberFormat('en-US',{minimumIntegerDigits:2,maximumFractionDigits:0,useGrouping:false});
  const amount=n=>`${n<0n?'−':''}${count.format((n<0n?-n:n)/100n)}.${decimals.format((n<0n?-n:n)%100n)} ر.س`;
  const iso=n=>new Date(n*86400000).toISOString().slice(0,10);
  const dateFmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Riyadh',year:'numeric',month:'2-digit',day:'2-digit'});
  const bar=s=>'\u2066'+s+'\u2069';
  const int=x=>{if(typeof x!=='string'||! /^-?\d+$/.test(x))throw Error('invalid amount');return BigInt(x);};
  let owner='',generation=0,fleetGeneration=0,loaded='',section='dashboard';
  function clear(){
    generation++;fleetGeneration++;owner='';loaded='';
    if(!$('analytics-home'))return;
    $('analytics-home').hidden=true;
    for(const id of ['ah-money-metrics','ah-fleet-metrics','ah-money','ah-fleet'])$(id).hidden=true;
    for(const id of ['ah-in','ah-out','ah-net','ah-rented','ah-available','ah-unavailable','ah-unknown','ah-money-status','ah-fleet-status','ah-range'])$(id).textContent='';
    $('ah-refresh').disabled=false;
  }
  function permissions(){
    const k=key(profile());
    if(owner!==k){clear();owner=k;}
    if(!$('analytics-home'))return;
    $('analytics-home').hidden=!k||section!=='dashboard'||!can('dashboard');
    $('ah-money').hidden=!can(cash);$('ah-fleet').hidden=!can(fleet);
    const links=[...document.querySelectorAll('[data-ah-route]')];
    links.forEach(b=>{b.hidden=!can(b.dataset.ahRoute);});
    $('ah-links').hidden=links.every(b=>b.hidden);
  }
  async function loadCash(force=false){
    if(!can(cash)||section!=='dashboard')return;
    const today=dateFmt.format(new Date());
    const from=today.slice(0,7)+'-01',to=today, k=key(profile()), current=k+today;
    if(!force&&loaded===current)return;
    const ticket=++generation;loaded=current;
    const still=()=>ticket===generation&&key(profile())===k&&can(cash);
    const status=$('ah-money-status'), metrics=$('ah-money-metrics'), refresh=$('ah-refresh');
    $('ah-range').textContent=`${bar(from)} إلى ${bar(to)} (الشهر الحالي) | حسب تاريخ الشيت بتوقيت الرياض`;
    metrics.hidden=true;
    for(const id of ['ah-in','ah-out','ah-net'])$(id).textContent='';
    status.textContent='جارٍ التحقق من سجلات الأرشيف…';refresh.disabled=true;
    try{
      if(typeof supabaseClient==='undefined'||!supabaseClient)throw Error('not available');
      const x=await supabaseClient.rpc('analytics_compare_sheet_days',{p_from:from,p_to:to,p_branches:null});
      if(!still())return;
      if(x.error||!Array.isArray(x.data)||x.data.length>31)throw Error('invalid response');
      const seen=new Set();let p=0n,m=0n;
      for(const r of x.data){
        const d=r.sheet_date;
        const ordinal=Date.parse(d+'T00:00:00Z')/86400000;
        if(typeof d!=='string'||!Number.isInteger(ordinal)||iso(ordinal)!==d||d<from||d>to||seen.has(d)||r.invalid_amounts!==false||int(r.movement_count)<=0n)throw Error('invalid response');
        seen.add(d);p+=int(r.received_cents);m+=int(r.paid_cents);
      }
      if(!seen.size){status.textContent='لا توجد سجلات في الفترة؛ المبالغ غير متاحة وليست صفرًا.';return;}
      $('ah-in').textContent=amount(p);$('ah-out').textContent=amount(m);$('ah-net').textContent=amount(p-m);
      const totalDays=Math.round((Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000)+1;
      status.textContent=`أيام بها سجلات: ${count.format(seen.size)} من ${count.format(totalDays)}. هذه حركة مسجلة فقط، وليست رصيدًا أو ربحًا.`;
      metrics.hidden=false;
    }catch(_){if(still()){loaded='';status.textContent='تعذر جلب الملخص. اضغط تحديث للمحاولة مرة أخرى.';}}
    finally{if(still())refresh.disabled=false;}
  }
  async function loadFleet(){
    if(!can(fleet)||section!=='dashboard')return;
    const ticket=++fleetGeneration, k=key(profile());
    const still=()=>ticket===fleetGeneration&&key(profile())===k&&can(fleet)&&section==='dashboard';
    const status=$('ah-fleet-status'), metrics=$('ah-fleet-metrics');
    metrics.hidden=true;
    for(const id of ['ah-rented','ah-available','ah-unavailable','ah-unknown'])$(id).textContent='';
    status.textContent='جارٍ التحقق من لقطة الجهاز…';
    try{
      let rows=window.companyFleet;
      if(!Array.isArray(rows)||!rows.length){
        try{rows=JSON.parse(localStorage.getItem('fa_company_fleet')||'null');}catch(_){}
        if((!Array.isArray(rows)||!rows.length)&&typeof loadFleetFromIndexedDB==='function') rows=await loadFleetFromIndexedDB();
      }
      if(!still())return;
      const snapshot=window.ManagementReports?.homeFleetSnapshot(Array.isArray(rows)?rows:[]);
      if(!snapshot){status.textContent='لا توجد لقطة متاحة على هذا الجهاز لنطاق حسابك.';return;}
      for(const [name,n] of Object.entries(snapshot))$('ah-'+name).textContent=count.format(n);
      metrics.hidden=false;status.textContent='';
    }catch(_){if(still())status.textContent='تعذرت قراءة لقطة الأسطول على هذا الجهاز.';}
  }
  function open(id){
    section=id;
    permissions();
    if(id==='dashboard'){void loadCash();void loadFleet();}
  }
  document.addEventListener('DOMContentLoaded',()=>{
    $('ah-refresh')?.addEventListener('click',()=>{void loadCash(true);});
    document.querySelectorAll('[data-ah-route]').forEach(b=>b.addEventListener('click',()=>{if(can(b.dataset.ahRoute))switchSection(b.dataset.ahRoute);}));
    document.querySelector('.ah-legacy')?.addEventListener('toggle',e=>{if(e.currentTarget.open&&typeof Chart!=='undefined')requestAnimationFrame(()=>{for(const c of Object.values(Chart.instances||{}))if(e.target.contains(c.canvas))c.resize();});});
  });
  window.AnalyticsHome={open,clear,permissions};
})();
