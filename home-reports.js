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
    const skeleton=$('ah-money-skeleton'), emptyState=$('ah-money-empty');
    $('ah-range').textContent=`${bar(from)} إلى ${bar(to)} (الشهر الحالي) | حسب تاريخ الشيت بتوقيت الرياض`;
    const prevPromise=fetchPreviousMonthTotals(from);
    const branchPromise=loadBranchRevenue(from,to,still);
    metrics.hidden=true;
    if(emptyState)emptyState.hidden=true;
    if(skeleton)skeleton.hidden=false;
    $('ah-branch-breakdown').hidden=true;
    for(const id of ['ah-in','ah-out','ah-net','ah-count'])$(id).textContent='';
    for(const id of ['ah-in-delta','ah-out-delta','ah-net-delta']){const el=$(id);if(el){el.textContent='';el.className='ah-delta';}}
    const spark=$('ah-spark');if(spark)spark.innerHTML='';
    status.textContent='جارٍ التحقق من سجلات الأرشيف…';refresh.disabled=true;
    try{
      if(typeof supabaseClient==='undefined'||!supabaseClient)throw Error('not available');
      const x=await supabaseClient.rpc('analytics_compare_sheet_days',{p_from:from,p_to:to,p_branches:null});
      if(!still())return;
      if(x.error||!Array.isArray(x.data)||x.data.length>31)throw Error('invalid response');
      const seen=new Set();let p=0n,m=0n,moves=0n;
      for(const r of x.data){
        const d=r.sheet_date;
        const ordinal=Date.parse(d+'T00:00:00Z')/86400000;
        if(typeof d!=='string'||!Number.isInteger(ordinal)||iso(ordinal)!==d||d<from||d>to||seen.has(d)||r.invalid_amounts!==false||int(r.movement_count)<=0n)throw Error('invalid response');
        seen.add(d);p+=int(r.received_cents);m+=int(r.paid_cents);moves+=int(r.movement_count);
      }
      renderSparkline(x.data);
      if(!seen.size){status.textContent='لا توجد سجلات في الفترة؛ المبالغ غير متاحة وليست صفرًا.';if(emptyState)emptyState.hidden=false;return;}
      $('ah-in').textContent=amount(p);$('ah-out').textContent=amount(m);$('ah-net').textContent=amount(p-m);$('ah-count').textContent=count.format(Number(moves));
      const totalDays=Math.round((Date.parse(to+'T00:00:00Z')-Date.parse(from+'T00:00:00Z'))/86400000)+1;
      status.textContent=`أيام بها سجلات: ${count.format(seen.size)} من ${count.format(totalDays)}. هذه حركة مسجلة فقط، وليست رصيدًا أو ربحًا.`;
      metrics.hidden=false;
      const prev=await prevPromise;
      if(still()&&prev){setDelta('ah-in-delta',p,prev.p);setDelta('ah-out-delta',m,prev.m);setDelta('ah-net-delta',p-m,prev.p-prev.m);}
      await branchPromise;
    }catch(_){if(still()){loaded='';status.textContent='تعذر جلب الملخص. اضغط تحديث للمحاولة مرة أخرى.';}}
    finally{if(still()){refresh.disabled=false;if(skeleton)skeleton.hidden=true;}}
  }
  function renderSparkline(days){
    const host=$('ah-spark');
    if(!host)return;
    const pts=(days||[]).slice().sort((a,b)=>String(a.sheet_date).localeCompare(String(b.sheet_date))).map(d=>Number(BigInt(d.received_cents)));
    if(pts.length<2){host.innerHTML='';return;}
    const w=110,h=30,pad=3;
    const min=Math.min(...pts),max=Math.max(...pts),span=(max-min)||1;
    const xy=pts.map((v,i)=>[(pad+i*(w-2*pad)/(pts.length-1)).toFixed(1),(h-pad-((v-min)/span)*(h-2*pad)).toFixed(1)]);
    host.innerHTML='<svg viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'" role="img" aria-label="اتجاه المقبوضات اليومية"><polyline fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="'+xy.map(p=>p.join(',')).join(' ')+'"/><circle cx="'+xy[xy.length-1][0]+'" cy="'+xy[xy.length-1][1]+'" r="2.5" fill="currentColor"/></svg>';
  }

  function setDelta(id,now,old){
    const el=$(id);
    if(!el)return;
    if(old===null||old===undefined){el.textContent='';el.className='ah-delta';return;}
    if(old===0n){el.textContent=now>0n?'جديد ▲':'';el.className='ah-delta up';return;}
    const pct=(Number(now-old)/Number(old))*100;
    el.textContent=(pct>=0?'▲ ':'▼ ')+Math.abs(pct).toFixed(1)+'% عن الشهر السابق';
    el.className='ah-delta '+(pct>=0?'up':'down');
  }

  async function fetchPreviousMonthTotals(from){
    if(typeof supabaseClient==='undefined'||!supabaseClient)return null;
    try{
      const startMs=Date.parse(from+'T00:00:00Z');
      if(!Number.isFinite(startMs))return null;
      const prevTo=new Date(startMs-86400000).toISOString().slice(0,10);
      const prevFrom=prevTo.slice(0,7)+'-01';
      const z=await supabaseClient.rpc('analytics_compare_sheet_days',{p_from:prevFrom,p_to:prevTo,p_branches:null});
      if(z.error||!Array.isArray(z.data))return null;
      let pp=0n,mm=0n;
      for(const r of z.data){ if(r.invalid_amounts!==false)return null; pp+=int(r.received_cents); mm+=int(r.paid_cents); }
      return {p:pp,m:mm};
    }catch(_){ return null; }
  }

  async function loadBranchRevenue(from,to,still){
    const box=$('ah-branch-breakdown');
    if(!box)return;
    box.hidden=true;
    try{
      if(typeof supabaseClient==='undefined'||!supabaseClient)return;
      const y=await supabaseClient.rpc('analytics_branch_sheet_days',{p_from:from,p_to:to});
      if(!still())return;
      if(y.error||!Array.isArray(y.data))return;
      const map=new Map();
      for(const r of y.data){
        if(!r||r.invalid_amounts!==false||typeof r.received_cents!=='string'||!/^-?\d+$/.test(r.received_cents))return;
        const name=(typeof r.branch_name==='string'&&r.branch_name.trim())?r.branch_name.trim():'غير محدد';
        map.set(name,(map.get(name)||0n)+BigInt(r.received_cents));
      }
      if(!map.size)return;
      const items=[...map.entries()].map(([name,cents])=>({name,cents})).sort((a,b)=>b.cents>a.cents?1:b.cents<a.cents?-1:0);
      const total=items.reduce((s,x)=>s+x.cents,0n);
      const totalEl=$('ah-rev-total'),topEl=$('ah-rev-top'),lowEl=$('ah-rev-low'),list=$('ah-branch-list');
      if(totalEl)totalEl.textContent=amount(total);
      if(topEl)topEl.textContent=items[0].name+' · '+amount(items[0].cents);
      if(lowEl)lowEl.textContent=items.length>1?items[items.length-1].name+' · '+amount(items[items.length-1].cents):'—';
      if(list){
        list.replaceChildren();
        const totalNum=Number(total)||0;
        for(const x of items){
          const pct=totalNum>0?(Number(x.cents)/totalNum)*100:0;
          const row=document.createElement('div');row.className='ah-branch-row';
          const name=document.createElement('span');name.className='ah-branch-name';name.textContent=x.name;
          const barWrap=document.createElement('div');barWrap.className='ah-branch-bar';
          const bar=document.createElement('div');bar.className='ah-branch-fill';bar.style.width=Math.max(pct,0.5)+'%';
          barWrap.appendChild(bar);
          const val=document.createElement('span');val.className='ah-branch-val';val.textContent=pct.toFixed(1)+'% · '+amount(x.cents);
          row.append(name,barWrap,val);
          list.appendChild(row);
        }
      }
      box.hidden=false;
    }catch(_){}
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
  const HOME_CARDS=[
    {id:'ah-money',label:'الحركة المالية'},
    {id:'ah-fleet',label:'تشغيل الأسطول'},
    {id:'ah-links',label:'التقارير السريعة'}
  ];
  const layoutKey=()=>{const p=profile();return 'fa_home_layout_'+(p&&p.id?p.id:'guest');};
  function getHomeLayout(){
    try{
      const raw=localStorage.getItem(layoutKey());
      const arr=raw?JSON.parse(raw):null;
      if(Array.isArray(arr)&&arr.length){
        const known=arr.filter(x=>x&&HOME_CARDS.some(c=>c.id===x.id)).map(x=>({id:x.id,visible:x.visible!==false}));
        HOME_CARDS.forEach(c=>{if(!known.some(x=>x.id===c.id))known.push({id:c.id,visible:true});});
        return known;
      }
    }catch(_){}
    return HOME_CARDS.map(c=>({id:c.id,visible:true}));
  }
  function applyHomeLayout(){
    const layout=getHomeLayout();
    layout.forEach((cfg,i)=>{
      const el=$(cfg.id);
      if(!el)return;
      el.style.display=cfg.visible?'':'none';
      el.style.order=String(i);
    });
  }
  function saveHomeLayout(layout){
    try{localStorage.setItem(layoutKey(),JSON.stringify(layout));}catch(_){}
    applyHomeLayout();
  }
  function renderHomeCustomize(){
    const host=$('ah-customize-list');
    if(!host)return;
    const layout=getHomeLayout();
    host.replaceChildren();
    layout.forEach((cfg,i)=>{
      const card=HOME_CARDS.find(c=>c.id===cfg.id)||{label:cfg.id};
      const row=document.createElement('div');row.className='ah-customize-row';
      const chk=document.createElement('input');chk.type='checkbox';chk.checked=cfg.visible!==false;chk.setAttribute('aria-label','إظهار '+card.label);
      chk.addEventListener('change',()=>{cfg.visible=chk.checked;saveHomeLayout(layout);});
      const label=document.createElement('span');label.className='ah-customize-label';label.textContent=card.label;
      const up=document.createElement('button');up.type='button';up.className='ah-textbtn';up.textContent='▲';up.title='تحريك لأعلى';up.disabled=i===0;
      up.addEventListener('click',()=>{const t=layout[i-1];layout[i-1]=layout[i];layout[i]=t;saveHomeLayout(layout);renderHomeCustomize();});
      const down=document.createElement('button');down.type='button';down.className='ah-textbtn';down.textContent='▼';down.title='تحريك لأسفل';down.disabled=i===layout.length-1;
      down.addEventListener('click',()=>{const t=layout[i+1];layout[i+1]=layout[i];layout[i]=t;saveHomeLayout(layout);renderHomeCustomize();});
      row.append(chk,label,up,down);
      host.appendChild(row);
    });
  }

  function open(id){
    section=id;
    permissions();
    if(id==='dashboard'){applyHomeLayout();void loadCash();void loadFleet();}
  }
  document.addEventListener('DOMContentLoaded',()=>{
    $('ah-refresh')?.addEventListener('click',()=>{void loadCash(true);});
    $('ah-customize-btn')?.addEventListener('click',()=>{const p=$('ah-customize-panel');if(!p)return;p.hidden=!p.hidden;if(!p.hidden)renderHomeCustomize();});
    $('ah-customize-reset')?.addEventListener('click',()=>{try{localStorage.removeItem(layoutKey());}catch(_){}applyHomeLayout();renderHomeCustomize();});
    applyHomeLayout();
    document.querySelectorAll('[data-ah-route]').forEach(b=>b.addEventListener('click',()=>{if(can(b.dataset.ahRoute))switchSection(b.dataset.ahRoute);}));
    document.querySelector('.ah-legacy')?.addEventListener('toggle',e=>{if(e.currentTarget.open&&typeof Chart!=='undefined')requestAnimationFrame(()=>{for(const c of Object.values(Chart.instances||{}))if(e.target.contains(c.canvas))c.resize();});});
  });
  window.AnalyticsHome={open,clear,permissions,_layout:{getHomeLayout,applyHomeLayout,saveHomeLayout}};
})();
