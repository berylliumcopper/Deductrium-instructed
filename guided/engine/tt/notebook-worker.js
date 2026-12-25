import {Core,cacheNotebookContexts,serializeDefType,deserializeDefType} from './core.js';
import {judgeNotebookRow,definitionResult} from './notebook-judge.js';

const core=new Core(),incomplete=new Set(),outbound=new Map();
// The original kernel reads two optional debug flags from window.
self.window=self;
let reserved,puzzles;
const inbound=new Map();
// Observe lookup misses too. A newly introduced name may shadow a literal
// or resolve a previous free variable. Never reuse a deferred constraint.
let reads;
core.state.userDefs=new Proxy(core.state.userDefs,{
    get(target,key){
        reads?.add(key);
        return target[key];
    },
    getOwnPropertyDescriptor(target,key){
        reads?.add(key);
        return Object.getOwnPropertyDescriptor(target,key);
    }
});
const load=core.loadConstTypeCache;
core.loadConstTypeCache=function(context,ast,table,...rest){
    if(table.defered.length)reads=null;
    return load.call(this,context,ast,table,...rest);
};
self.onmessage=({data})=>{
    if(data.signature){
        const {opaque,reserved:names,puzzles:tests,...state}=data.signature;
        reserved=names;puzzles=tests;core.opaque=opaque;
        Object.assign(core.state,state);
        for(const name of Object.keys(core.state.defTypes))core.state.defTypes[name]=deserializeDefType(core.state.defTypes[name]);
        for(const {name,body,type,infering} of data.prefix){
            core.state.userDefs[name]=body;
            core.state.defTypes[name]=cacheNotebookContexts(deserializeDefType(type,inbound));
            if(infering)incomplete.add(name);
        }
        return;
    }
    if(data.reuse){
        const {name,body,type}=data.reuse;
        core.state.userDefs[name]=body;
        core.state.defTypes[name]=cacheNotebookContexts(deserializeDefType(type,inbound));
        self.postMessage({reused:true});
        return;
    }
    reads=new Set();
    Core.timeout=data.budget;
    let definition;
    const result=judgeNotebookRow(core,data.source,{
        reserved,isIncomplete:name=>incomplete.has(name),
        register:def=>{
            core.state.userDefs[def.name]=def.body;
            if(!def.incomplete&&puzzles.has(def.name)){
                const check=definitionResult(core,def.name);
                if(!check.passed)throw check.reason;
            }
            cacheNotebookContexts(def.type);
            definition=def;
        }
    });
    if(definition&&result.status==='incomplete')incomplete.add(definition.name);
    const certificate=data.certify&&result.status==='ok'&&result.ast.type===':'
        ?[...Core.getFreeVars(result.ast)].filter(key=>Object.hasOwn(core.state.userDefs,key)):[];
    const lookups=definition && result.status==='ok' && !puzzles.has(definition.name) &&
        !definition.type[1].defered.length && reads ? [...reads] : null;
    reads=null;
    // Definition snapshots are read-only. No row can update an older one.
    if(definition)definition.type=serializeDefType(definition.type,outbound);
    self.postMessage({result,definition,certificate,lookups,updates:[]});
};
