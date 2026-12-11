const test=require('node:test'), assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const js=fs.readFileSync(new URL('file:'+__dirname+'/../public/period-comparison.js'),'utf8');
const get=()=>{
 const controls=Object.fromEntries(['cloud-range-from','cloud-range-to','gf-search','sheet-comparison-grid','sheet-comparison-status','sheet-comparison-run',...['received','paid','net','count'].flatMap(m=>['now','prior','delta'].map(x=>`sheet-comp-${m}-${x}`))].map(k=>[k,{value:'',textContent:'',addEventListener(){}}]));
 let profile={id:'fake',role:'admin',allowedBranch:null}, filters={}, data=[], queryError=null, queried=[], interruption=null;
 async function rpc(name,args){ queried.push({name,args});const grouped=new Map();for(const row of data){if(row.sheet_date<args.p_from||row.sheet_date>args.p_to||(args.p_branches&&!args.p_branches.includes(row.branch_name)))continue;const r=grouped.get(row.sheet_date)||{sheet_date:row.sheet_date,count:0,recv:0,paid:0};r.count++;r.recv+=Math.round(Number(row.inflow)*100);r.paid+=Math.round(Number(row.outflow)*100);grouped.set(row.sheet_date,r);} if(interruption)interruption();return {error:queryError,data:[...grouped.values()].map(r=>({sheet_date:r.sheet_date,movement_count:String(r.count),received_cents:String(r.recv),paid_cents:String(r.paid),invalid_amounts:false}))};}

 const DateOrig=Date; class DateMock extends DateOrig {constructor(...args){super(...(args.length?args:[DateOrig.parse('2026-12-11T01:00:00Z')]));}}
 const env={Date:DateMock, window:{},document:{getElementById:id=>controls[id],querySelectorAll:()=>Object.keys(controls).filter(k=>k.startsWith('sheet-comp-')).map(k=>controls[k]),addEventListener(){}},getActiveSessionUser:()=>profile,get msFilterState(){return filters;},supabaseClient:{rpc}};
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
test('actual decimal aggregates, signed-in scope, exact deltas, and restricted comparison',async()=>{
 const c=get(); c.configure({profile:{id:'viewer',role:'viewer',allowedBranch:'Allowed'},data:[...fixture(),{...fixture()[0],id:7,branch_name:'Other',inflow:'999'}]});
 await c.runSheetComparison();assert.equal(c.controls['sheet-comparison-grid'].hidden,false); assert.equal(c.controls['sheet-comp-received-delta'].textContent,'+105.0%');
 assert.equal(c.controls['sheet-comp-net-delta'].textContent,'غير متاح'); assert.equal(c.controls['sheet-comp-count-delta'].textContent,'0.0%');
 assert.equal(c.queried.length,1);assert.deepEqual(JSON.parse(JSON.stringify(c.queried[0])),{name:'analytics_compare_sheet_days',args:{p_from:'2026-12-07',p_to:'2026-12-10',p_branches:['Allowed']}});
 assert.match(c.controls['sheet-comparison-status'].textContent,/2026-12-07/);assert.match(c.controls['sheet-comparison-status'].textContent,/استُبعد/);
 c.configure({filters:{branch:['Other']}});await c.runSheetComparison();assert.equal(c.queried.length,1);assert.equal(c.controls['sheet-comparison-grid'].hidden,true);
});
test('missing days, request failures and unsupported filters withhold the table',async()=>{
 const c=get();c.configure({data:fixture().slice(1)});await c.runSheetComparison();assert.match(c.controls['sheet-comparison-status'].textContent,/ليست صفرًا/);assert(c.controls['sheet-comparison-grid'].hidden);
 c.configure({queryError:'fail'});await c.runSheetComparison();assert.match(c.controls['sheet-comparison-status'].textContent,/تعذر تحميل/);assert(c.controls['sheet-comparison-grid'].hidden);
 c.configure({filters:{employee:['someone']}});await c.runSheetComparison();assert.match(c.controls['sheet-comparison-status'].textContent,/أزل فلاتر/);assert(c.controls['sheet-comparison-grid'].hidden);
});
test('logout on an in-flight request cannot repopulate sensitive content',async()=>{
 const c=get();c.configure({data:fixture(),interruption:()=>{c.configure({profile:null}); c.clearSheetComparison();}});await c.runSheetComparison();assert(c.controls['sheet-comparison-grid'].hidden);assert.equal(c.controls['sheet-comp-received-now'].textContent,'');
});
