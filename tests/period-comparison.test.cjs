const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const js=fs.readFileSync(new URL('file:'+__dirname+'/../public/period-comparison.js'),'utf8');
const get=()=>{
 const controls=Object.fromEntries(['cloud-range-from','cloud-range-to','gf-search','sheet-comparison-grid','sheet-comparison-status','sheet-comparison-run',...['received','paid','net','count'].flatMap(m=>['now','prior','delta'].map(x=>`sheet-comp-${m}-${x}`))].map(k=>[k,{value:'',textContent:'',addEventListener(){}}]));
 let profile={id:'fake',role:'admin',allowedBranch:null}, filters={}, data=[], queryError=null, queried=[], interruption=null;
 function makeQ(){const log=[]; const out={then(done){queried.push(log);let rows=data.filter(d=>log.every(([fn,k,v])=>fn==='gte'?d[k]>=v:fn==='lte'?d[k]<=v:fn==='gt'?d[k]>v:fn==='eq'?d[k]===v:fn==='in'?v.includes(d[k]):true)); if(interruption) interruption();return Promise.resolve(done({data:rows.slice(0,2),error:queryError}));}};for(const action of ['select','gte','lte','gt','eq','in','order','limit'])out[action]=(...args)=>(log.push([action,...args]),out);return out;}
 const DateOrig=Date; class DateMock extends DateOrig {constructor(...args){super(...(args.length?args:[DateOrig.parse('2026-12-11T01:00:00Z')]));}}
 const env={Date:DateMock, window:{},document:{getElementById:id=>controls[id],querySelectorAll:()=>Object.keys(controls).filter(k=>k.startsWith('sheet-comp-')).map(k=>controls[k]),addEventListener(){}},getActiveSessionUser:()=>profile,get msFilterState(){return filters;},supabaseClient:{from:()=>makeQ()}};
 vm.createContext(env);vm.runInContext(js,env);
 controls['cloud-range-from'].value='2026-12-09';controls['cloud-range-to'].value='2026-12-11';
 return {controls,configure:o=>{({profile,filters,data,queryError,interruption}={profile,filters,data,queryError,interruption,...o});},queried,...env.window};
};
const fixture=()=> ['07','08','09','10'].map((d,i)=>({id:i+1,sheet_date:'2026-12-'+d,branch_name:'Allowed',inflow:['1.23','0.77','2.05','2.05'][i],outflow:['1.00','1.00','0.00','0.00'][i]}));
test('planning uses the prior equally long dates and excludes today; rejects invalid dates and oversized spans',()=>{
 const {plan}=get().SheetComparisonMath;
 const p=plan('2026-12-09','2026-12-11','2026-12-11');assert(p.partial);assert.equal(p.days,2);assert.equal(p.a-p.priorA,2);assert.equal(p.b-p.priorB,2);
 assert.equal(plan('2026-02-31','2026-12-11','2026-12-11'),null);assert.equal(plan('2026-12-11','2026-12-12','2026-12-11'),null);
 assert.equal(plan('2026-11-01','2026-12-11','2026-12-11'),null);
});
test('actual decimal aggregates, pagination, signed-in scope, exact deltas, and restricted comparison',async()=>{
 const c=get(); c.configure({profile:{id:'viewer',role:'viewer',allowedBranch:'Allowed'},data:[...fixture(),{...fixture()[0],id:7,branch_name:'Other',inflow:'999'}]});
 await c.runSheetComparison();assert.equal(c.controls['sheet-comparison-grid'].hidden,false); assert.equal(c.controls['sheet-comp-received-delta'].textContent,'+105.0%');
 assert.equal(c.controls['sheet-comp-net-delta'].textContent,'غير متاح'); assert.equal(c.controls['sheet-comp-count-delta'].textContent,'0.0%');
 assert.equal(c.queried.length,3);assert(c.queried.every(q=>q.some(x=>JSON.stringify(x)===JSON.stringify(['eq','branch_name','Allowed']))));
 assert.match(c.controls['sheet-comparison-status'].textContent,/2026-12-07/);assert.match(c.controls['sheet-comparison-status'].textContent,/استُبعد/);
 c.configure({filters:{branch:['Other']}});await c.runSheetComparison();assert.equal(c.queried.length,3);assert.equal(c.controls['sheet-comparison-grid'].hidden,true);
});
test('missing days, request failures and unsupported filters withhold the table',async()=>{
 const c=get();c.configure({data:fixture().slice(1)});await c.runSheetComparison();assert.match(c.controls['sheet-comparison-status'].textContent,/ليست صفرًا/);assert(c.controls['sheet-comparison-grid'].hidden);
 c.configure({queryError:'fail'});await c.runSheetComparison();assert.match(c.controls['sheet-comparison-status'].textContent,/تعذر تحميل/);assert(c.controls['sheet-comparison-grid'].hidden);
 c.configure({filters:{employee:['someone']}});await c.runSheetComparison();assert.match(c.controls['sheet-comparison-status'].textContent,/أزل فلاتر/);assert(c.controls['sheet-comparison-grid'].hidden);
});
test('logout on an in-flight request cannot repopulate sensitive content',async()=>{
 const c=get();c.configure({data:fixture(),interruption:()=>{c.configure({profile:null}); c.clearSheetComparison();}});await c.runSheetComparison();assert(c.controls['sheet-comparison-grid'].hidden);assert.equal(c.controls['sheet-comp-received-now'].textContent,'');
});
