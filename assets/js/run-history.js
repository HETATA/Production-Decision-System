/* Phase 5-B: archival snapshots only. Never save LP coefficients, matrix or wasm. */
(function(root){'use strict';
var storage=root.FDISStorage, LIMIT=20, MODEL_VERSION='4B.1', SOLVER_VERSION='1.16.1';
function clone(v){return JSON.parse(JSON.stringify(v));}
function size(v){return new TextEncoder().encode(JSON.stringify(v)).byteLength;}
function slacksFor(model,values){return model.rows.map(function(row){var lhs=Object.keys(row.coefs).reduce(function(sum,k){return sum+row.coefs[k]*Number(values[k]||0);},0);return {name:row.name,sense:row.sense,slack:row.sense==='>='?lhs-row.rhs:row.rhs-lhs};});}
function pack(input,model,raw,audit){if(!audit.feasible)throw Error('لا يمكن حفظ نتيجة تخالف قيود النموذج.');
 var record={id:'run-'+new Date().toISOString()+'-'+Math.random().toString(36).slice(2,10),createdAt:new Date().toISOString(),
 modelVersion:MODEL_VERSION,solverVersion:SOLVER_VERSION,planningInput:clone(input),
 solver:{status:String(raw.Status),objectiveValue:Number(raw.ObjectiveValue),bestBound:raw.BestBound==null?null:Number(raw.BestBound),mipGap:raw.MipGap==null?null:Number(raw.MipGap)},
 solution:{values:clone(audit.values),slacks:slacksFor(model,audit.values),financials:clone(audit.financials),maxViolation:audit.maxViolation,verified:true},approval:'unapproved'};
 return record;
}
function list(){return storage.getAll('production_runs').then(function(rows){return rows.sort(function(a,b){return String(b.createdAt).localeCompare(String(a.createdAt));});});}
function save(input,model,raw,audit){var row=pack(input,model,raw,audit);return list().then(function(rows){
 if(rows.length<LIMIT)return true;
 var ask=(root.FDISAsk||function(message){return Promise.resolve(root.confirm(message));});
 return ask('يوجد بالفعل '+LIMIT+' سجلًا. حفظ الخطة الجديدة سيحذف أقدم نتيجة محفوظة فقط. هل توافق؟');
}).then(function(ok){
 if(!ok)return null;
 return storage.saveProductionRun(row,LIMIT).then(function(){return row;});
});}
function remove(id){return storage.deleteRecord('production_runs',id);}
function clear(){return storage.clearProductionRuns();}
function restore(record){
 if(!record||record.modelVersion!==MODEL_VERSION)throw Error('إصدار نموذج السجل غير متوافق مع مولّد النموذج الموجود. لا يمكن إعادة فحص الخطة بهذا الإصدار.');
 var model=root.FDISProductionModel.build(clone(record.planningInput));var columns={};
 Object.keys(record.solution.values||{}).forEach(function(k){columns[k]={Primal:record.solution.values[k]};});
 var raw={Status:record.solver.status,ObjectiveValue:record.solver.objectiveValue,Columns:columns};
 var audit=root.FDISProductionModel.audit(model,raw,1e-5);
 if(!audit.feasible)throw Error('فشل التحقق من القيود للسجل المحفوظ: '+audit.issues.slice(0,3).join(' | '));
 var slacks=slacksFor(model,audit.values),saved=record.solution.slacks||[];
 if(slacks.length!==saved.length||slacks.some(function(x,i){return x.name!==saved[i].name||Math.abs(x.slack-saved[i].slack)>1e-5;}))throw Error('هوامش القيود المحفوظة لا تطابق إعادة توليد النموذج.');
 return {input:record.planningInput,model:model,raw:raw,audit:audit};
}
root.FDISRunHistory={limit:LIMIT,modelVersion:MODEL_VERSION,pack:pack,size:size,list:list,save:save,remove:remove,clear:clear,restore:restore};
})(window);
