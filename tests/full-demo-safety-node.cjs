/* Safety gate test using an explicit DOM/IndexedDB-memory mock; no browser download is claimed. */
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'..'),deep=v=>JSON.parse(JSON.stringify(v));
let downloads=0,replaces=0,activeDialog=null,allow=false;
class Element{
 constructor(name){this.name=name;this.children=[];this.listeners={};this.checked=false;this.disabled=false;this.value='';this.textContent='';this.className='';this.hidden=true;this.type='';}
 addEventListener(type,fn){this.listeners[type]=fn;}
 appendChild(c){this.children.push(c);c.parent=this;return c;}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);if(this===activeDialog)activeDialog=null;}
 setAttribute(){}focus(){}
 click(){if(this.name==='a')downloads++;if(this.listeners.click)this.listeners.click.call(this,{target:this});}
 change(){if(this.listeners.change)this.listeners.change.call(this,{target:this});}
}
const elements=new Map(),get=id=>{if(!elements.has(id))elements.set(id,new Element(id));return elements.get(id);};
const body=new Element('body'),append=body.appendChild.bind(body);body.appendChild=e=>{if(e.className==='backup-safety-overlay')activeDialog=e;return append(e);};
const document={getElementById:get,createElement:name=>new Element(name),body};
let stored={app_meta:[{key:'application',name:'existing'}],settings:[{key:'planning_defaults',latePenaltyWeight:9}],products:[{id:'existing-prod',name:'DO NOT DELETE BEFORE CONFIRM'}],machines:[],materials:[],orders:[],material_receipts:[],finished_goods_opening_stock:[],product_machine_options:[],machine_capacity_overrides:[],production_runs:[{id:'saved-plan-1'}]};
const original=deep(stored);
const storage={databaseVersion:4,getAll:async name=>deep(stored[name]||[]),get:async(name,key)=>(stored[name]||[]).find(x=>x.key===key)||null,replaceAll:async next=>{replaces++;stored=deep(next);},initialize:async()=>{}};
const manager={refresh:async()=>{},validate:async()=>({errors:[],warnings:[],passed:true}),showValidation(){}};
const ctx={window:null,console,Date,Math,Promise,Array,Object,String,Number,Boolean,RegExp,Error,JSON,TextEncoder,Blob,document,FDISStorage:storage,FDISDataManager:manager,URL:{createObjectURL:()=> 'blob:dummy',revokeObjectURL:()=>{}},setTimeout,clearTimeout,confirm:()=>allow,alert(){}};ctx.window=ctx;vm.createContext(ctx);
for(const f of ['assets/js/full-demo-factory.js','assets/js/data-tools.js'])vm.runInContext(fs.readFileSync(path.join(dir,f),'utf8'),ctx,{filename:f});
function walk(e,type){if(e.name===type)return e;for(const c of e.children){let o=walk(c,type);if(o)return o;}return null;}
function buttons(e){return e.children.reduce((a,c)=>a.concat(c.name==='button'?[c]:[],buttons(c)),[]);}
(async()=>{
 allow=false;assert.equal(await ctx.FDISDataTools.loadFullDemoData(),false);assert.deepEqual(stored,original);assert.equal(replaces,0);
 allow=true;let operation=ctx.FDISDataTools.loadFullDemoData();await new Promise(r=>setTimeout(r,20));
 assert.equal(downloads,1);assert.equal(replaces,0);assert(activeDialog,'Backup acknowledgement is required');
 let cancel=buttons(activeDialog).find(x=>x.textContent.includes('إلغاء'));cancel.click();assert.equal(await operation,false);assert.equal(replaces,0);assert.deepEqual(stored,original);
 operation=ctx.FDISDataTools.loadFullDemoData();await new Promise(r=>setTimeout(r,20));
 assert.equal(downloads,2);assert.equal(replaces,0);
 let proceed=buttons(activeDialog).find(x=>x.textContent.includes('استبدال'));proceed.click();assert.equal(replaces,0,'click without acknowledgement must do nothing');
 const checkbox=walk(activeDialog,'input');checkbox.checked=true;checkbox.change();assert.equal(proceed.disabled,false);proceed.click();
 assert.equal(await operation,true);assert.equal(replaces,1);
 assert.equal(stored.products.length,8);assert.equal(stored.machines.length,5);assert.equal(stored.materials.length,6);assert.equal(stored.orders.length,12);assert.equal(stored.production_runs.length,0);
 assert.equal(stored.app_meta.find(x=>x.key==='full_demo_marker').enabled,true);assert.equal(stored.settings.find(x=>x.key==='planning_defaults').planningHorizonDays,14);
 assert.equal(storage.databaseVersion,4);
 const backup=ctx.FDISDataTools.buildBackup(stored),verified=ctx.FDISDataTools.validateBackup(backup);assert.equal(verified.valid,true);assert.equal(verified.counts.products,8);
 console.log('PASS: initial rejection, backup offered, cancel preserved data, disabled proceed, checkbox confirmation, full dataset replacement, backup integrity, no saved plans, V4 unchanged.');process.exit(0);
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
