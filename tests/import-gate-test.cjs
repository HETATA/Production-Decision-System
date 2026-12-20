/* Node DOM stub for the import acknowledgement gate: no real file download is claimed. */
const fs=require('fs'),vm=require('vm'),path=require('path'),assert=require('node:assert/strict');
const dir=path.resolve(__dirname,'..');
const deep=v=>JSON.parse(JSON.stringify(v));
let downloads=0,replaces=0,activeDialog=null;
class Element{
 constructor(name){this.name=name;this.children=[];this.listeners={};this.type='';this.checked=false;this.disabled=false;this.value='';this.files=null;this.textContent='';this.className='';this.href='';this.download='';}
 addEventListener(name,fn){this.listeners[name]=fn;}
 appendChild(c){this.children.push(c);c.parent=this;return c;}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);if(this===activeDialog)activeDialog=null;}
 setAttribute(){}
 focus(){}
 click(){if(this.name==='a')downloads++;if(this.listeners.click)this.listeners.click.call(this,{target:this});}
 change(){if(this.listeners.change)this.listeners.change.call(this,{target:this});}
}
const registry=new Map();const el=id=>{if(!registry.has(id))registry.set(id,new Element(id));return registry.get(id);};
const body=new Element('body');const oldAppend=body.appendChild.bind(body);body.appendChild=v=>{if(v.className==='backup-safety-overlay')activeDialog=v;return oldAppend(v);};
const document={getElementById:el,createElement:n=>new Element(n),body};
const current={app_meta:[{key:'application',name:'Factory Decision Intelligence'}],settings:[{key:'planning_defaults',currencyCode:'EGP'}],products:[],machines:[],materials:[],orders:[],material_receipts:[],finished_goods_opening_stock:[],product_machine_options:[],machine_capacity_overrides:[],production_runs:[]};
let stored=deep(current);let fileText='';
const storage={databaseName:'factory_decision_intelligence',databaseVersion:4,getAll:async n=>deep(stored[n]||[]),replaceAll:async v=>{replaces++;stored=deep(v);},initialize:async()=>{}};
const manager={refresh:async()=>{},showValidation(){}};
class FileReader{readAsText(file){setTimeout(()=>{this.result=file.text;this.onload();},0);}}
const ctx={window:null,console,Date,Math,Promise,Array,Object,String,Number,Boolean,RegExp,Error,JSON,TextEncoder,Blob,FileReader,document,FDISStorage:storage,FDISDataManager:manager,URL:{createObjectURL:()=> 'blob:dummy',revokeObjectURL:()=>{}},setTimeout,clearTimeout,confirm:()=>true,alert:(m)=>console.log('ALERT:',m)};
ctx.window=ctx;vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(dir,'assets/js/data-tools.js'),'utf8'),ctx);
const changed=deep(current);changed.settings[0].currencyCode='USD';const backup=ctx.FDISDataTools.buildBackup(changed);fileText=JSON.stringify(backup);
const input=el('importBackupInput');
async function importClick(){input.files=[{text:fileText}];input.change();await new Promise(r=>setTimeout(r,30));assert(activeDialog,'safety dialog expected');}
function nested(e,name){if(e.name===name)return e;for(const c of e.children){const r=nested(c,name);if(r)return r;}return null;}
function buttons(e,acc=[]){if(e.name==='button')acc.push(e);for(const c of e.children)buttons(c,acc);return acc;}
(async()=>{
 await importClick();assert.equal(replaces,0,'no replacement before acknowledgement');assert.equal(downloads,1,'download offered first');
 let bs=buttons(activeDialog);let proceed=bs.find(b=>b.textContent.includes('استبدال'));
 assert.equal(proceed.disabled,true);proceed.click();assert.equal(replaces,0,'click without checkbox rejected');
 bs.find(b=>b.textContent.includes('إلغاء')).click();assert.equal(replaces,0,'cancel does not replace');
 await importClick();assert.equal(downloads,2);
 bs=buttons(activeDialog);proceed=bs.find(b=>b.textContent.includes('استبدال'));
 const check=nested(activeDialog,'input');assert(check&&check.type==='checkbox');check.checked=true;check.change();assert.equal(proceed.disabled,false);
 proceed.click();await new Promise(r=>setTimeout(r,20));
 assert.equal(replaces,1,'replacement only after explicit checkbox');assert.equal(stored.settings[0].currencyCode,'USD');
 console.log(JSON.stringify({status:'PASS',backupInitiations:downloads,replacements:replaces,tests:['backup-before-import','blocked-before-check','cancel-safe','checkbox-confirmed-import']}));
 process.exit(0);
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
