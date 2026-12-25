import {Core,serializeDefType} from './core.js';
import {definitionResult} from './notebook-judge.js';

// A fresh snapshot for one submission. Never carry a successful check, or
// any of its inference state, from one search into another.
function background(gui, query, signal, progress) {
    const items=[];
    for(const [index,row] of query.rows.entries()){
        const item=query.candidate(row);
        if(item){
            const ast=item.ast.type===':='?item.ast.nodes[0]:item.ast;
            items.push({ast,budget:item.budget,index});
        }
    }
    if(!items.length)return false;
    return workerCheck(gui,{goal:query.ref,items,probe:query.probe},signal,progress);
}

// One calculation near the middle of a row can expand a large recursion.
// Keep the same checker for manual submission, replay and worker fallback.
export function checkNamedInput(gui,name,signal){
    return gui.definitionResult(name,async(core,key)=>{
        if(key==='Combin'&&gui.firstDeferredRow()<0){
            try{
                const job={definition:key,budget:Core.timeout,items:[]};
                return await workerCheck(gui,job,signal);
            }catch(error){
                if(signal.aborted)throw error;
                console.warn('后台验算不可用，改用当前工作台。',error);
            }
        }
        return definitionResult(core,key);
    });
}

function workerCheck(gui,job,signal,progress){
    signal.throwIfAborted();
    const worker=new Worker(new URL('./type-search-worker.js',import.meta.url),{type:'module'});
    let abort;
    return new Promise((resolve,reject)=>{
        abort=()=>reject(signal.reason);
        signal.addEventListener('abort',abort,{once:true});
        worker.onerror=e=>{e.preventDefault();reject(Error(e.message))};
        worker.onmessageerror=reject;
        const {sysTypes,sysDefs,userDefs,computeRules,disableSimpleFn,disableSimpleEq,defTypes}=gui.core.state;
        const state={sysTypes,sysDefs,userDefs,computeRules,disableSimpleFn,disableSimpleEq};
        // The registered signatures contain large trees of inference
        // contexts. Transfer the ones mentioned by the query first. Every
        // other registered name has a trapping getter in the worker.
        const names=new Set(),syntax=new Set();
        function collect(node){
            if(node.type==='var')names.add(node.name);
            else syntax.add(node.type);
            node.nodes?.forEach(collect);
        }
        if(job.definition)names.add(job.definition);
        else collect(job.goal);
        for(const {ast} of job.items)collect(ast);
        for(const name of [...names])if(defTypes[name]?.[0])collect(defTypes[name][0]);
        // Core.desugar inserts heads that need not occur as variables in
        // the input. Send their built-in signatures with the first packet.
        // This only changes packet membership. Local binders, overrides and
        // any unanticipated dependencies still use the normal kernel lookup.
        for(const [op,name] of [[',','pair'],['=','eq'],['*','compeq'],['~=','eqv'],
            ['+','@Sum'],['[[]]','@Trunc'],['[]','@ctorTrunc']]){
            if(syntax.has(op) && !(op==='=' && disableSimpleEq) &&
                Object.hasOwn(sysDefs,name) && !Object.hasOwn(userDefs,name))names.add(name);
        }
        const session=new Map();
        const send=names=>names.map(name=>[name,serializeDefType(defTypes[name],session)]);
        const keys=Object.keys(defTypes);
        const deferred=keys.filter(name=>!names.has(name));
        const types=send(keys.filter(name=>names.has(name)));
        worker.onmessage=({data})=>{
            if(data.done!=null)return progress(data.done);
            if(data.needTypes){
                try{worker.postMessage({types:send(deferred)})}catch(e){reject(e)}
                return;
            }
            if(job.definition){
                if(typeof data.result?.passed!=='boolean')reject(Error('未取得定义验算结果'));
                else resolve(data.result);
                return;
            }
            gui.lastQueryReason=data.lastQueryReason||'';
            resolve(data.found);
        };
        worker.postMessage({state,opaque:gui.core.opaque,types,deferred,...job});
    }).finally(()=>{
        signal.removeEventListener('abort',abort);
        worker.terminate();
    });
}

export async function searchNotebook(gui,query,signal,report){
    const {rows,matches}=query;
    signal.throwIfAborted();
    let done=0;
    const timer=setInterval(()=>report(done,rows.length),300);
    try{
        if(query.independent && rows.length>20){
            try{
                return await background(gui,query,signal,n=>{done=n});
            }catch(e){
                if(signal.aborted)throw e;
                // A failed worker or a non-transferable environment must not
                // decide a judgment. Start over on the local kernel.
                console.warn('后台验题不可用，改用当前工作台。',e);
                done=0;
            }
        }
        let last=performance.now();
        for(const row of rows){
            if(matches(row))return true;
            done++;
            if(performance.now()-last<24 || done===rows.length)continue;
            await new Promise(resolve=>setTimeout(resolve,0));
            signal.throwIfAborted();
            last=performance.now();
        }
        return false;
    }finally{clearInterval(timer)}
}
