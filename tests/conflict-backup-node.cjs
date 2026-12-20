const assert=require('assert/strict');global.window=global;global.FDISStorage={databaseName:'factory_decision_intelligence',databaseVersion:4};global.FDISDataManager=null;require('../assets/js/conflict-demo-factory.js');require('../assets/js/data-tools.js');
const demo=FDISConflictDemoFactory.create('2026-12-20');const stores={...demo,app_meta:[{key:'application',schemaVersion:4}],settings:[{key:'planning_defaults',latePenaltyWeight:1,shortagePenaltyWeight:1}],production_runs:[]};
const backup=FDISDataTools.buildBackup(stores);const result=FDISDataTools.validateBackup(backup);assert(result.valid,JSON.stringify(result.errors));
assert.equal(result.stores.products.length,2);assert.equal(result.stores.product_machine_options.length,4);
const legacy=JSON.parse(JSON.stringify(backup));for(const row of legacy.payload.stores.products)delete row.finishedStorageCapacity;for(const row of legacy.payload.stores.product_machine_options)delete row.setupTimeHours;
legacy.integrity.checksum=FDISDataTools.checksum(JSON.stringify(legacy.payload));assert(FDISDataTools.validateBackup(legacy).valid);
const invalid=JSON.parse(JSON.stringify(backup));invalid.payload.stores.product_machine_options[0].setupTimeHours=-5;invalid.integrity.checksum=FDISDataTools.checksum(JSON.stringify(invalid.payload));assert(!FDISDataTools.validateBackup(invalid).valid);
console.log('PASS: V4 new optional setup/capacity fields, old missing optional fields, invalid setup rejected; no schema bump.');
