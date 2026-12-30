import {RuleParser} from './fs/metarule.js';

// Index a single saved notebook. An edge goes from a rule to every
// recording that calls it, including through a fast metarule.
export function link(users,rule,caller){
    if(!users.has(rule))users.set(rule,new Set());
    users.get(rule).add(caller);
}

// Set iteration visits newly appended callers once, even in a cycle.
export function propagate(ids,users){
    for(const id of ids)for(const caller of users.get(id)??[])ids.add(caller);
    return ids;
}

export function macroDependencies(macros){
    const parser=new RuleParser(),cache=new Map(),users=new Map();
    function references(rule){
        if(!rule||rule.startsWith('< f >'))return [];
        if(!cache.has(rule)){
            // An old malformed name can still be preserved literally.
            // This index never decides whether a proof is valid.
            try{cache.set(rule,parser.atoms(rule))}catch{cache.set(rule,[rule])}
        }
        return cache.get(rule);
    }
    for(const [name,body] of Object.entries(macros)){
        for(const [rule] of body[2]??[])for(const atom of references(rule))link(users,atom,name);
    }
    return {references,users};
}
