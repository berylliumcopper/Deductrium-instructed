import {Core,deserializeDefType} from './core.js';
import {computedFilter} from './type-filter.js';
import {matchesType} from './type-assertion.js';
import {definitionResult} from './notebook-judge.js';

self.window=self;
const core=new Core(), session=new Map(),feedback={lastQueryReason:''};
let query,probe,position=0,missing=false;
self.onmessage=({data})=>{
    if(!query){
        query=data;
        core.opaque=data.opaque;
        Object.assign(core.state,data.state);
        for(const name of data.deferred){
            Object.defineProperty(core.state.defTypes,name,{configurable:true,get(){
                missing=true;
                throw Error('signature needed');
            }});
        }
    }
    for(const [name,type] of data.types){
        Object.defineProperty(core.state.defTypes,name,{value:deserializeDefType(type,session),enumerable:true});
    }
    missing=false;
    if(query.definition){
        Core.timeout=query.budget;
        const result=definitionResult(core,query.definition);
        // A helper's signature may only be consulted during reduction.
        // Repeat the whole check once the remaining signatures arrive.
        self.postMessage(missing?{needTypes:true}:{result});
        return;
    }
    for(;position<query.items.length;position++){
        const {ast,budget,index}=query.items[position];
        const reason=feedback.lastQueryReason;
        let ok=false;
        try{
            if(query.probe)probe ??= computedFilter(core.state,query.goal);
            const incompatible=probe && probe(ast);
            if(!missing && !incompatible)ok=matchesType(core,ast,query.goal,budget,feedback);
        }catch(error){
            // A signature can also be read during the shape comparison,
            // before matchesType gets a chance to catch a failed lookup.
            if(!missing)throw error;
        }
        // No result (even a success) is usable after a missing read. Retry
        // this exact candidate with every remaining signature installed.
        if(missing){
            probe=undefined;
            feedback.lastQueryReason=reason;
            self.postMessage({needTypes:true});
            return;
        }
        if(ok){
            self.postMessage({found:true,index});
            return;
        }
        self.postMessage({done:index+1});
    }
    self.postMessage({found:false,...feedback});
};
