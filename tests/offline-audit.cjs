const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const scripts=[...html.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map(x=>x[1]);const css=[...html.matchAll(/<link\b[^>]*href="([^"]+)"/g)].map(x=>x[1]);
const errors=[];for(const rel of [...scripts,...css]){if(/^https?:\/\//i.test(rel))errors.push('external asset '+rel);if(!fs.existsSync(path.join(root,rel)))errors.push('missing local file '+rel)}
for(const rel of scripts){const content=fs.readFileSync(path.join(root,rel),'utf8');if(/(^|\n)\s*(?:import\s+|export\s+(?:default|\{|const|function|class))/.test(content))errors.push('ES Modules syntax '+rel);if(/\bfetch\s*\(/.test(content))errors.push('fetch API in loaded script '+rel);}
if(/<script[^>]*\btype\s*=\s*["']module/.test(html))errors.push('module script in html');
const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]));for(const id of ['benchSize','benchKind','benchRun','benchCancel','benchStatus','benchRows','planCancel','scenarioCancel'])if(!ids.has(id))errors.push('missing UI id '+id);
const report={status:errors.length?'FAIL':'PASS',scripts:scripts.length,stylesheets:css.length,allAssetsLocal:!errors.length,errors};fs.writeFileSync(path.join(__dirname,'offline-audit-results.json'),JSON.stringify(report,null,2));console.log(report);if(errors.length)process.exitCode=1;
