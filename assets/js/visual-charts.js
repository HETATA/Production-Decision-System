/* Offline, dependency-free SVG charts. All series derived from the audited HiGHS solution. */
(function(root){'use strict';
var C=Array.from({length:10},function(_,i){return 'var(--chart-'+(i+1)+')';});
var svgNS='http://www.w3.org/2000/svg'; // XML namespace identifier, not a network request.
function el(id){return document.getElementById(id);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function num(v){return Number.isFinite(v)?Number(v):0;}
function fmt(v){return num(v).toLocaleString('ar-EG',{maximumFractionDigits:2});}
function value(a,k){return num(a.values[k]);}
function svg(w,h,inner,label){return '<svg xmlns="'+svgNS+'" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+esc(label)+'">'+inner+'</svg>';}
function empty(id,message){var target=el(id);if(target)target.innerHTML='<p class="viz-hint">'+esc(message||'لا توجد بيانات لرسم هذا المؤشر.')+'</p>';}
function legend(names){return '<div class="viz-legend">'+names.map(function(x,i){return '<span><i class="viz-legend-dot" style="background:'+C[i%C.length]+'"></i>'+esc(x)+'</span>';}).join('')+'</div>';}
function bars(id,items,options){var target=el(id);if(!target)return;if(!items.length){empty(id);return;}
 var w=580,rowH=40,top=20,h=top+items.length*rowH+18,max=Number(options&&options.max)||Math.max(1,...items.map(function(x){return Math.abs(x.value);}));
 var left=145,plot=340,out='';
 items.forEach(function(x,i){var y=top+i*rowH,ratio=Math.min(1,Math.abs(x.value)/max),bar=ratio*plot;
  out+='<text x="'+(left-12)+'" y="'+(y+13)+'" text-anchor="end">'+esc(String(x.label).slice(0,23))+'</text>';
  out+='<rect x="'+left+'" y="'+y+'" width="'+plot+'" height="17" rx="8" fill="var(--chart-track)"/>';
  if(bar>0)out+='<rect class="viz-bar" x="'+left+'" y="'+y+'" width="'+bar+'" height="17" rx="8" fill="'+(x.color||C[i%C.length])+'"/>';
  out+='<text class="viz-value" x="'+(left+plot+8)+'" y="'+(y+13)+'">'+esc(fmt(x.value)+(x.suffix||''))+'</text>';
 });
 target.innerHTML=svg(w,h,out,options&&options.label||'مقارنة الأعمدة');
}
function lines(id,dates,series,label){var target=el(id);if(!target)return;
 if(!dates.length||!series.length){empty(id);return;}
 var w=650,h=255,l=53,r=15,t=22,b=45,pw=w-l-r,ph=h-t-b;
 var all=series.reduce(function(a,s){return a.concat(s.values);},[]).filter(Number.isFinite),max=Math.max(1,...all),min=Math.min(0,...all),range=max-min||1;
 var px=function(i){return l+(dates.length===1?pw/2:pw*i/(dates.length-1));};
 var py=function(v){return t+ph-(v-min)/range*ph;};
 var out='';
 for(var i=0;i<=4;i++){var y=t+i*ph/4,v=max-i*range/4;out+='<line class="viz-gridline" x1="'+l+'" y1="'+y+'" x2="'+(w-r)+'" y2="'+y+'"/><text x="'+(l-8)+'" y="'+(y+4)+'" text-anchor="end">'+esc(fmt(v))+'</text>';}
 var marks=[0,Math.floor((dates.length-1)/2),dates.length-1].filter(function(x,i,a){return a.indexOf(x)===i;});
 marks.forEach(function(i){out+='<text x="'+px(i)+'" y="'+(h-15)+'" text-anchor="middle">'+esc(dates[i].slice(5))+'</text>';});
 series.forEach(function(s,si){var path=s.values.map(function(v,i){return (i===0?'M':'L')+px(i).toFixed(3)+','+py(num(v)).toFixed(3);}).join(' ');
  var length=0;for(var j=1;j<s.values.length;j++){var dx=px(j)-px(j-1),dy=py(s.values[j])-py(s.values[j-1]);length+=Math.hypot(dx,dy);}
  out+='<path class="viz-line" d="'+path+'" stroke="'+C[si%C.length]+'" style="--viz-dash:'+Math.max(2,length+2).toFixed(2)+'"/>';
  s.values.forEach(function(v,i){if(i===0||i===s.values.length-1||dates.length<=6)out+='<circle class="viz-dot" cx="'+px(i)+'" cy="'+py(num(v))+'" r="3" fill="'+C[si%C.length]+'"><title>'+esc(s.name)+' '+esc(dates[i])+': '+esc(fmt(v))+'</title></circle>';});
 });
 target.innerHTML=svg(w,h,out,label)+legend(series.map(function(s){return s.name;}));
}
function production(input,model,audit){var d=input.config.days,v=audit.values,dates=[];for(var t=0;t<d;t++)dates.push(new Date(Date.parse(input.config.startDate+'T00:00:00Z')+t*86400000).toISOString().slice(0,10));
 var capacity=new Map();model.rows.forEach(function(row){if(!row.name.startsWith('capacity_'))return;var ids=row.name.split('_'),mi=Number(ids[1]);var used=Object.keys(row.coefs).reduce(function(sum,k){return sum+row.coefs[k]*num(v[k]);},0);var old=capacity.get(mi)||{used:0,available:0};old.used+=used;old.available+=row.rhs;capacity.set(mi,old);});
 bars('vizUtilization',input.machines.map(function(m,mi){var c=capacity.get(mi)||{used:0,available:0};return {label:m.name,value:c.available>0?100*c.used/c.available:0,suffix:'%',color:C[mi%C.length]};}),{max:100,label:'نسبة استغلال الماكينات حسب ساعات الطاقة المحسوبة'});
 var cumulative=[],sum=0;for(var t=0;t<d;t++){input.products.forEach(function(p,pi){input.machines.forEach(function(m,mi){sum+=num(v['x_'+pi+'_'+mi+'_'+t]);});});cumulative.push(sum);}
 lines('vizCumulative',dates,[{name:'إجمالي الإنتاج المتراكم',values:cumulative}],'تطور الإنتاج التراكمي يومًا بيوم');
 var groups={};input.materials.forEach(function(r,ri){var unit=r.unit||'وحدة غير محددة';if(!groups[unit])groups[unit]=[];groups[unit].push({name:r.name,values:dates.map(function(_,t){return num(v['s_'+ri+'_'+t]);})});});
 var materialsElement=el('vizMaterials'),units=Object.keys(groups);
 if(materialsElement){materialsElement.innerHTML=units.map(function(unit,i){return '<p class="viz-hint">الوحدة: '+esc(unit)+'</p><div class="viz-graph" id="vizMaterialUnit'+i+'"></div>';}).join('');units.forEach(function(unit,i){lines('vizMaterialUnit'+i,dates,groups[unit],'أرصدة الخامات بوحدة '+unit);});if(!units.length)empty('vizMaterials');}
 var ordered=input.orders.map(function(o,oi){var shipped=0;for(var t=0;t<d;t++)shipped+=num(v['q_'+oi+'_'+t]);return {name:o.orderNo||o.name||('طلب '+(oi+1)),required:num(o.quantity),delivered:shipped};});
 var ot=el('vizOrders');if(ot){var max=Math.max(1,...ordered.map(function(o){return o.required;})),w=580,h=28+ordered.length*53,out='';ordered.forEach(function(o,i){var y=14+i*53;out+='<text x="8" y="'+(y+14)+'">'+esc(String(o.name).slice(0,18))+'</text><rect class="viz-bar" x="135" y="'+y+'" width="'+(310*o.required/max)+'" height="14" rx="6" fill="'+C[0]+'"/><text class="viz-value" x="455" y="'+(y+12)+'">'+esc(fmt(o.required))+'</text><rect class="viz-bar" x="135" y="'+(y+18)+'" width="'+(310*o.delivered/max)+'" height="14" rx="6" fill="'+C[1]+'"/><text class="viz-value" x="455" y="'+(y+30)+'">'+esc(fmt(o.delivered))+'</text>';});ot.innerHTML=svg(w,h,out,'كمية كل طلب مقارنة بما تم تسليمه')+legend(['المطلوب','المسلّم']);}
 var f=audit.financials||{};bars('vizProfit',[
 {label:'الإيرادات',value:num(f.revenue),color:C[1]},
 {label:'تكلفة الماكينات',value:num(f.machine),color:C[0]},
 {label:'الخامات',value:num(f.materials),color:C[2]},
 {label:'تخزين المنتج',value:num(f.finishedHolding),color:C[3]},
 {label:'تخزين الخامات',value:num(f.materialHolding),color:C[4]},
 {label:'غرامة التأخير',value:num(f.late),color:C[5]},
 {label:'غرامة العجز',value:num(f.shortage),color:C[6]},
 {label:'صافي الربح',value:num(f.actualProfit),color:num(f.actualProfit)<0?'var(--danger)':'var(--success)'}
 ],{label:'إيرادات، تكاليف، غرامات وصافي الربح؛ القيم كلها بنفس عملة المصنع'});
 var tb=el('planBindingTable');if(tb){tb.querySelectorAll('tbody tr').forEach(function(row){row.classList.toggle('viz-binding',!!row.lastElementChild&&row.lastElementChild.textContent.indexOf('Binding')===0);});}
}
function scenario(a,b){var target=el('scenarioVisual');if(!target)return;
 var k=[['الربح الحقيقي','profit'],['قيمة الهدف الموزونة','weighted'],['الإنتاج','produced'],['التسليم','delivered'],['العجز','shortage'],['التأخير (وحدة × يوم)','lateUnitDays']];
 var w=640,h=k.length*72+25,out='';
 k.forEach(function(row,i){var x=num(a[row[1]]),y=num(b[row[1]]),max=Math.max(1,Math.abs(x),Math.abs(y)),top=12+i*72,barX=200,width=275;
  out+='<text x="5" y="'+(top+19)+'">'+esc(row[0])+'</text>';
  out+='<rect x="'+barX+'" y="'+top+'" width="'+width+'" height="13" rx="6" fill="var(--chart-track)"/>';
  out+='<rect class="viz-bar" x="'+barX+'" y="'+top+'" width="'+(width*Math.abs(x)/max)+'" height="13" rx="6" fill="'+C[0]+'"/>';
  out+='<text class="viz-value" x="'+(barX+width+8)+'" y="'+(top+11)+'">'+esc(fmt(x))+'</text>';
  out+='<rect x="'+barX+'" y="'+(top+19)+'" width="'+width+'" height="13" rx="6" fill="var(--chart-track)"/>';
  out+='<rect class="viz-bar" x="'+barX+'" y="'+(top+19)+'" width="'+(width*Math.abs(y)/max)+'" height="13" rx="6" fill="'+C[1]+'"/>';
  out+='<text class="viz-value" x="'+(barX+width+8)+'" y="'+(top+31)+'">'+esc(fmt(y))+'</text>';
  out+='<text x="'+barX+'" y="'+(top+47)+'">'+esc('الفرق: '+fmt(y-x)+(x<0||y<0?' | الإشارة موضحة في الأرقام':''))+'</text>';
 });
 target.innerHTML=svg(w,h,out,'مقارنة ستة مؤشرات بين خطتي الأساس والسيناريو، مقياس مستقل لكل مؤشر')+legend(['الخطة الأساسية','السيناريو'])+'<p class="viz-hint">أطوال الأعمدة تمثل مقدار القيمة المطلقة؛ راجع الإشارة والفروق الرقمية، خاصة عند وجود ربح سالب.</p>';
}
function countMetrics(target,metrics){if(!target||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 var nodes=target.querySelectorAll('.plan-metric strong');
 nodes.forEach(function(node,i){var value=metrics[i]&&metrics[i][1];if(!value||/[^0-9\-.,٬٫٠-٩]/.test(String(value)))return;
  var en=String(value).replace(/[٠-٩]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d);}).replace(/٬/g,'').replace(/٫/g,'.').replace(/,/g,'');var goal=Number(en);if(!Number.isFinite(goal)||Math.abs(goal)>1e12)return;
  var start=null,original=node.textContent;function tick(time){if(!node.isConnected)return;if(start===null)start=time;var progress=Math.min(1,(time-start)/700),ease=1-Math.pow(1-progress,3);node.textContent=fmt(goal*ease);if(progress<1)requestAnimationFrame(tick);else node.textContent=original;}requestAnimationFrame(tick);
 });
}
root.FDISVisualCharts={production:production,scenario:scenario,countMetrics:countMetrics};
})(window);
