'use strict';
/* Tests chart rendering with real HiGHS results and a minimal DOM, not a browser claim. */
const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
require('../assets/js/production-model.js');require('./reference-fixtures.js');
const highsLoader=require('/mnt/data/highs_pkg/package/build/highs.js');
const nodes=new Map();
const document={getElementById(id){if(!nodes.has(id))nodes.set(id,{innerHTML:'',querySelectorAll(){return []}});return nodes.get(id)}};
const sandbox={window:{},document,matchMedia(){return {matches:true}},Number,Math,Date,String,Object};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../assets/js/visual-charts.js'),'utf8'),sandbox,{filename:'visual-charts.js'});
(async()=>{
 const highs=await highsLoader({output_flag:false});let count=0;
 for(const name of global.FDISReferenceFixtures.names){
   const input=global.FDISReferenceFixtures.create(name),model=global.FDISProductionModel.build(input),result=highs.solve(model.lp,{output_flag:false}),audit=global.FDISProductionModel.audit(model,result,1e-5);
   assert(audit.feasible);sandbox.window.FDISVisualCharts.production(input,model,audit);
   ['vizUtilization','vizCumulative','vizOrders','vizProfit'].forEach(id=>{assert(nodes.get(id).innerHTML.includes('<svg'),id+' '+name);assert(!nodes.get(id).innerHTML.includes('NaN'),id+' NaN');});
   assert(nodes.get('vizMaterials').innerHTML.includes('vizMaterialUnit0'));
   assert(nodes.get('vizMaterialUnit0').innerHTML.includes('<svg'));
   // financial graphic must contain the exact solver-audited profit (not constant).
   assert(nodes.get('vizProfit').innerHTML.includes(Math.abs(audit.financials.actualProfit).toLocaleString('ar-EG',{maximumFractionDigits:2})),name+' profit');
   count++;
 }
 const base=global.FDISReferenceFixtures.create('basic'),mod=global.FDISReferenceFixtures.create('shortage');
 const ma=global.FDISProductionModel.build(base),mb=global.FDISProductionModel.build(mod);
 const ra=global.FDISProductionModel.audit(ma,highs.solve(ma.lp,{output_flag:false}),1e-5);
 const rb=global.FDISProductionModel.audit(mb,highs.solve(mb.lp,{output_flag:false}),1e-5);
 sandbox.window.FDISVisualCharts.scenario({profit:ra.financials.actualProfit,weighted:ra.financials.weightedValue,produced:4,delivered:4,shortage:0,lateUnitDays:1},{profit:rb.financials.actualProfit,weighted:rb.financials.weightedValue,produced:3,delivered:3,shortage:1,lateUnitDays:0});
 assert(nodes.get('scenarioVisual').innerHTML.includes('<svg'));
 assert(nodes.get('scenarioVisual').innerHTML.includes('الفرق'));
 console.log(JSON.stringify({referenceCharts:count,scenarioChart:true,engine:highs.version.string,svgIds:Array.from(nodes.keys()),status:'passed'}));
})().catch(e=>{console.error(e);process.exitCode=1});
