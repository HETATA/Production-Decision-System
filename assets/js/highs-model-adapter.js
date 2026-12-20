/* Appends a narrowly scoped message protocol to the verified HiGHS 1.16.1 classic Blob Worker source. */
(function(root){'use strict';
  var needle='__listen(function(message) {\n    if (!message || message.type !== "runAll") return;';
  var replacement='__listen(function(message) {\n'+
    '    if (message && message.type === "solveProductionLP") {\n'+
    '      try {\n'+
    '        var result = highs.solve(message.lp, { output_flag: false, time_limit: message.timeLimit || 30 });\n'+
    '        __send({type:"productionSolved",id:message.id,result:result});\n'+
    '      } catch(e) { __send({type:"productionError",id:message.id,message:e.message,stack:e.stack||""}); }\n'+
    '      return;\n'+
    '    }\n'+
    '    if (!message || message.type !== "runAll") return;';
  function source(){
    if(!root.HighsWorkerBundle) throw Error('حزمة HiGHS غير موجودة');
    var s=root.HighsWorkerBundle.getWorkerSource();
    if(s.indexOf(needle)<0) throw Error('بروتوكول Worker مختلف عن الإصدار المعتمد؛ لم يتم الحقن');
    return s.replace(needle,replacement);
  }
  function createWorker(){
    if(typeof Worker==='undefined'||typeof Blob==='undefined'||!URL.createObjectURL)throw Error('Blob Worker غير مدعوم');
    var url=URL.createObjectURL(new Blob([source()],{type:'text/javascript'}));
    var w=new Worker(url),terminate=w.terminate.bind(w);
    w.terminate=function(){try{terminate();}finally{URL.revokeObjectURL(url);}};
    return w;
  }
  root.FDISHighsAdapter={source:source,createWorker:createWorker};
})(typeof window!=='undefined'?window:globalThis);
