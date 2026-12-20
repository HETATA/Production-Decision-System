const path=require('path'),fs=require('fs');
require('../assets/js/production-model.js');require('./reference-fixtures.js');
const highsLoader=require('/mnt/data/highs_pkg/package/build/highs.js');
const targets={basic:19,shortage:-85,availability:21.7,integerLP:20,integerMILP:19};
(async()=>{ const highs=await highsLoader({output_flag:false});let all=[];
 for(const name of global.FDISReferenceFixtures.names){
  try{
   const model=global.FDISProductionModel.build(global.FDISReferenceFixtures.create(name));
   const res=highs.solve(model.lp,{output_flag:false});const audited=global.FDISProductionModel.audit(model,res,1e-5);
   let passed=res.Status==='Optimal'&&audited.feasible&&Math.abs(res.ObjectiveValue-targets[name])<=1e-5;
   let entry={name,expected:targets[name],actual:res.ObjectiveValue,status:res.Status,passed,feasible:audited.feasible,issues:audited.issues,metadata:model.metadata,variables:Object.fromEntries(Object.entries(audited.values).filter(([k,v])=>Math.abs(v)>1e-7))};
   all.push(entry); console.log(JSON.stringify(entry));
  }catch(e){all.push({name,passed:false,error:e.message}); console.error(name,e.stack);}
 }
 fs.writeFileSync(path.join(__dirname,'phase4b-results-node.json'),JSON.stringify({version:highs.version.string,tests:all},null,2));
 if(all.some(x=>!x.passed))process.exitCode=1;
})().catch(e=>{console.error(e.stack);process.exit(1)});
