/* Only for sizing, temporary hypothetical values are NOT persisted in the shipped demo factory. */
const fs=require('fs'),path=require('path');
global.window=global;
global.FDISStorage={databaseName:'factory_decision_intelligence',databaseVersion:4};global.FDISDataManager=null;
require('../assets/js/data-tools.js');require('../assets/js/plan-preparation.js');require('../assets/js/production-model.js');require('../assets/js/run-history.js');
const highsLoader=require('/mnt/data/highs_pkg/package/build/highs.js');
(async()=>{
 const d=global.FDISDataTools.createDemoData(),settings={latePenaltyWeight:1,shortagePenaltyWeight:1};
 const startDate=d.orders.map(x=>x.orderDate).sort()[0],opts={startDate,days:25,objectiveMode:'profit',integerQuantitiesEnabled:false};
 const missing=global.FDISPlanPreparation.getMissing({...d,planningSettings:settings},{...settings,...opts},{});
 const sample=Object.fromEntries(missing.map(x=>[x.id,x.id.endsWith(':short')?1000:0]));
 const prepared=global.FDISPlanPreparation.prepare({...d,planningSettings:settings},opts,sample);
 if(prepared.errors.length||prepared.missing.length)throw Error('Fixture inputs incomplete');
 const model=global.FDISProductionModel.build(prepared.input);const highs=await highsLoader({output_flag:false});const result=highs.solve(model.lp,{output_flag:false});const audit=global.FDISProductionModel.audit(model,result,1e-5);
 if(!audit.feasible||result.Status!=='Optimal')throw Error('Solve failed');
 const saved=global.FDISRunHistory.pack(prepared.input,model,result,audit);
 const size=global.FDISRunHistory.size(saved);
 if (JSON.stringify(saved).includes('Subject To') || 'rows' in saved || 'lp' in saved)throw Error('model matrix leaked');
 console.log(JSON.stringify({status:result.Status,inputs:'test-only hypothetical zeros and penalties',missingUserValues:missing.length,variables:model.metadata.variables,constraints:model.metadata.constraints,savedBytes:size,savedKiB:size/1024,twentyRunsMiB:size*20/1048576,hasModelMatrix:false},null,2));
 fs.writeFileSync(path.join(__dirname,'phase5b-demo-size.json'),JSON.stringify({savedBytes:size,twentyRunsMiB:size*20/1048576,variables:model.metadata.variables,constraints:model.metadata.constraints},null,2));
})().catch(e=>{console.error(e.stack);process.exit(1)});
