import {ASTParser} from './astparser.js';
import {Core,assignContext,wrapApply,wrapVar} from './core.js';
import {TR} from '../lang.js';
import {definitionExamples} from './definition-checks.js';

const parser=new ASTParser();

export const courseSyntax=text=>text.replace(/≡|(?<!=)==(?!=)/g,"===")
    .replaceAll("ℕ","nat").replaceAll("ℤ","Z").replaceAll("𝒰","U").replaceAll("𝖶","W");

// A missing argument may disappear by beta reduction, e.g. a constant
// function applied to a hole. A surviving hole cannot serve as an answer.
export function hasComputedBody(core,name,unresolved){
    try{
        const body=Core.clone(core.state.userDefs[name]);
        const reduced=core.checkType({type:'whnf',name:'',nodes:[body,wrapVar('_')]},[],true);
        return !!reduced && ![...Core.getFreeVars(reduced)].some(key=>
            key==='_'||key.startsWith('?')||unresolved.has(key));
    }catch{return false;}
}

// A failed kernel check leaves the assertion in state.root. Report that
// assertion, not the student's entire (possibly very large) definition.
export function definitionResult(core,name){
    if(!Object.hasOwn(core.state.userDefs,name))return {passed:false,reason:'请在类型笔记中先定义 '+name+'。'};
    const previous=core.state.root;
    if(checkDefinitionPuzzle(core,name))return {passed:true,reason:''};
    const goal=core.state.root;
    if(goal===previous||![':','==='].includes(goal?.type))return {passed:false,reason:name+' 没有对应的具名练习。'};
    if(core.state.errormsg?.some(item=>item.msg===TR('类型推断超时'))){
        return {passed:false,reason:TR('类型推断超时')};
    }
    const expected=parser.stringify(goal.nodes[1]);
    if(goal.type===':')return {passed:false,reason:name+' 的类型应为 '+expected+'。'};
    return {passed:false,reason:'请检查 '+name+' 的定义。'+parser.stringify(goal.nodes[0])+' 应算得 '+expected+'。'};
}

export function checkDefinitionPuzzle(core,name){
    try{
        for(const row of definitionExamples(core,name))core.checkType(parser.parse(row),[],false);
    }catch{return false;}
    const def = core.state.userDefs[name];
    if (!def)
        return false;
    const defvar = wrapVar(name);
    try {
        if (name === "code_nat") {
            const True = wrapVar("True");
            const False = wrapVar("False");
            // Check the union of the original possible draws. No definition
            // can pass on one replay and fail on the next by chance.
            const equalAt = (a,b,want) => core.checkType({type:"===",name:"",
                nodes:[wrapApply(defvar,wrapVar(String(a)),wrapVar(String(b))),want]},[],false);
            for (const i of [0,1,5,6,7,8,9,10,11,12,13,14,15]) equalAt(i,i,True);
            equalAt(1,0,False);
            for (let i=5;i<=10;i++) {
                equalAt(0,i,False);
                equalAt(i,3,False);
                equalAt(i+5,16,False);
            }
        }
        else if (name === "what") {
            core.checkType({ type: "===", name: "", nodes: [wrapApply(defvar, wrapVar("0b")), wrapApply(defvar, wrapVar("1b"), wrapVar("True"))] }, [], false);
        }
        else if (name === "ftr") {
            core.checkType({ type: "===", name: "", nodes: [wrapApply(defvar, wrapVar("0")), wrapVar("True")] }, [], false);
            let k = "True";
            for (let i = 1; i < 5; i++) {
                k += "->True";
                core.checkType(parser.parse(`ftr ${i} === ` + k), [], false);
            }
        }
        else if (name === "fillList") {
            core.checkType(parser.parse("fillList Bool 0b 2 === cons 0b (cons 0b nil)"), [], false);
            core.checkType(parser.parse("fillList nat 33 3 === cons 33 (cons 33 (cons 33 nil))"), [], false);
            core.checkType(parser.parse("fillList True true 0 === nil"), [], false);
        }
        else if (name === "joinList") {
            core.checkType(parser.parse("joinList nat (cons 10 nil) (cons 2 nil) === cons 10 (cons 2 nil)"), [], false);
            core.checkType(parser.parse("joinList nat nil (cons 2 nil) === (cons 2 nil)"), [], false);
            core.checkType(parser.parse("joinList False nil nil === nil"), [], false);
            core.checkType(parser.parse("joinList True (cons true (cons true nil)) nil === (cons true (cons true nil))"), [], false);
            core.checkType(parser.parse("joinList Bool (cons 0b (cons 0b nil)) (cons 1b nil) === (cons 0b (cons 0b (cons 1b nil)))"), [], false);
        }
        else if (name === "lenList") {
            core.checkType(parser.parse("lenList Bool (cons 0b nil) === 1"), [], false);
            core.checkType(parser.parse("lenList nat (cons 33 (cons 0 (cons 1 nil)))=== 3"), [], false);
            core.checkType(parser.parse("lenList False nil === 0"), [], false);
        }
        else if (name === "sumList") {
            core.checkType(parser.parse("sumList (cons 14 nil) === 14"), [], false);
            core.checkType(parser.parse("sumList (cons 0 (cons 0 (cons 0 nil)))=== 0"), [], false);
            core.checkType(parser.parse("sumList (cons 3 (cons 6 (cons 8 nil)))=== 17"), [], false);
            core.checkType(parser.parse("sumList nil === 0"), [], false);
        }
        else if (name === "mapList") {
            core.checkType(parser.parse("mapList False nat (ind_False (Lx:False,nat)) nil === nil"), [], false);
            core.checkType(parser.parse("mapList nat nat succ (cons 0 (cons 1 (cons 2 nil))) === (cons 1 (cons 2 (cons 3 nil)))"), [], false);
            core.checkType(parser.parse("mapList nat (natXnat) (Lx:nat.(x,succ x)) (cons 3 (cons 2 nil)) === (cons (3,4) (cons (2,3) nil))"), [], false);
        }
        else if (name === "invList") {
            core.checkType(parser.parse("invList Bool (cons 0b nil) === cons 0b nil"), [], false);
            core.checkType(parser.parse("invList nat (cons 23 (cons 0 (cons 1 nil))) === (cons 1 (cons 0 (cons 23 nil)))"), [], false);
            core.checkType(parser.parse("invList True nil === nil"), [], false);
        }
        else if (name === "firstList") {
            core.checkType(parser.parse("firstList False nil === none"), [], false);
            core.checkType(parser.parse("firstList Bool (cons 0b nil) === some 0b"), [], false);
            core.checkType(parser.parse("firstList nat (cons 12 (cons 3 (cons 45 nil))) === some 45"), [], false);
        }
        else if (name === "lastList") {
            core.checkType(parser.parse("lastList False nil === none"), [], false);
            core.checkType(parser.parse("lastList Bool (cons 1b nil) === some 1b"), [], false);
            core.checkType(parser.parse("lastList nat (cons 45 (cons 0 (cons 20 nil))) === some 45"), [], false);
        }
        else if (name === "del_0") {
            core.checkType(parser.parse("del_0 nil === nil"), [], false);
            core.checkType(parser.parse("del_0 (cons 0 nil) === nil"), [], false);
            core.checkType(parser.parse("del_0 (cons 45 (cons 0 (cons 20 nil))) === cons 45 (cons 20 nil)"), [], false);
        }
        else if (name === "count_0") {
            core.checkType(parser.parse("count_0 nil === 0"), [], false);
            core.checkType(parser.parse("count_0 (cons 0 nil) === 1"), [], false);
            core.checkType(parser.parse("count_0 (cons 45 (cons 0 (cons 20 (cons 0 nil)))) === 2"), [], false);
            // } else if (name === "Aleph") {
            //     let k = wrapVar("nat");
            //     for (let i = 0; i < 5; i++) {
            //         core.checkType({
            //             type: "===", name: "", nodes: [
            //                 wrapApply(defvar, wrapVar(String(i))), k
            //             ]
            //         }, [], false);
            //         k = wrapLambda("->", "", k, wrapVar("Bool"));
            //     }
        }
        else if (name === "ftreq") {
            let p = "";
            let a = "";
            let ap = "";
            for (let i = 0; i < 5; i++) {
                core.checkType(parser.parse(`ftreq ${i} === Lx:ftr ${i},${p}eq (x ${a}) true`), [], false);
                p += `Pa${ap}:True,`;
                a += `a${ap} `;
                ap += "'";
            }
        }
        else if (name === "Fin") {
            core.checkType({ type: "===", name: "", nodes: [wrapApply(defvar, wrapVar("0")), wrapVar("False")] }, [], false);
            let k = "False";
            for (let i = 1; i < 5; i++) {
                k += "+True";
                core.checkType(parser.parse(`Fin ${i} === ` + k), [], false);
            }
        }
        else if (name === "factorial2") {
            const table = [1, 1, 2, 3, 8, 15, 48, 105, 384, 945, 3840, 10395, 46080, 135135, 645120, 2027025, 10321920, 34459425, 185794560, 654729075, 3715891200, 13749310575, 81749606400, 316234143225, 1961990553600, 7905853580625, 51011754393600, 213458046676875];
            for (let i=1;i<25;i++) {
                if (i%3===0) continue;
                core.checkType(parser.parse(`factorial2 ${i} === ` + table[i]), [], false);
            }
        }
        else if (name === "Combin") {
            const combin = (a, b) => {
                if (b === 0 || b === a)
                    return 1;
                let res = 1;
                for (let i = 1; i <= b; i++) {
                    res = res * (a - i + 1) / i;
                }
                return res;
            };
            for (let a=0;a<=8;a++) for (let b=0;b<=a;b++) {
                core.checkType(parser.parse(`Combin ${a} ${b} === ` + combin(a, b)), [], false);
            }
        }
        else
            return false;
    }
    catch (e) {
        return false;
    }
    return true;
}

export function judgeNotebookRow(core,source,{reserved,isIncomplete,register}){
    let ast,duplicateName,definition,judged=false,incomplete=false,error='';
    const checkInfer = (ast) => {
        const _checkInfer = (ast, context, expandConsts, checkType) => {
            // if (checkType && ast.checked && !_checkInfer(ast.checked, context, expandConsts, false)) return false;
            if (ast.type === "var") {
                if (ast.name[0] === "?" || ast.name === "_") {
                    if (!ast.checked)
                        return false;
                    // ast.checked can be ttt or xxx : ttt
                    const t = ast.checked.type === ":" ? ast.checked.nodes[1] : ast.checked;
                    if (t.name === "U@")
                        return true;
                    // A type itself is evidence when the goal is a universe.
                    // An unconstrained type hole is not a completed term.
                    // if ttt is not Universe or level number, we check xxx recursively
                    return ast.checked.type === ":" ? _checkInfer(ast.checked.nodes[0], context, expandConsts, checkType) : false;
                }
                if (!context.find(e => e[0] === ast.name)) {
                    // if this is a constant, check its value recursively
                    if (isIncomplete(ast.name)) {
                        // Expansion can erase an annotation. A later alias
                        // must not turn a draft with an unknown type into
                        // evidence at a new, incompatible instantiation.
                        // A self-contained template (e.g. refl ?x) can still
                        // have all of its own parameters filled by this use.
                        const declared=core.state.defTypes[ast.name]?.[0];
                        if(declared&&[...Core.getFreeVars(declared)].some(isIncomplete))incomplete=true;
                        expandConsts.add(ast.name);
                    }
                }
            }
            if (ast.nodes) {
                if (ast.type === "apply" && ast.nodes[0].name === "U" && ast.nodes[0].type === "var")
                    return true;
                if (!_checkInfer(ast.nodes[0], context, expandConsts, checkType))
                    return false;
                if (ast.type === "P" || ast.type === "L" || ast.type === "W" || ast.type === "S") {
                    context = assignContext([ast.name, ast.nodes[0], 0], context);
                }
                if (ast.nodes[1] && !_checkInfer(ast.nodes[1], context, expandConsts, checkType))
                    return false;
            }
            return true;
        };
        let nast = ast;
        let expandConsts = new Set;
        while (true) {
            if (!_checkInfer(nast, [], expandConsts, true)) {
                incomplete = true;
                return;
            }
            if (!expandConsts.size)
                return;
            if (nast === ast) {
                nast = Core.clone(ast);
            }
            core.expandDef(nast, [], expandConsts);
            core.checkType(nast, [], false);
            expandConsts = new Set;
        }
    };
    try{
        ast=parser.parse(source);
        if(!ast)return {ast:null,status:'error',error:'空表达式'};
        if(ast.type===':='){
            if(ast.nodes[0].type!=='var')throw TR(':=符号左侧仅允许出现自定义常量');
            const name=ast.nodes[0].name,content=ast.nodes[1];
            if(core.checkConst(name,[])){
                if(Object.hasOwn(core.state.userDefs,name))duplicateName=name;
                throw name+TR('的定义重复');
            }
            if(reserved.has(name))throw name+TR('由系统保留');
            const dependencies=[...Core.getFreeVars(content)].filter(key=>Object.hasOwn(core.state.userDefs,key));
            core.checkType(ast,[],false);
            const filled=Core.clone(core.registConstType(name,content));
            function clearBondId(node){
                node.bondVarId=null;
                node.nodes?.forEach(clearBondId);
            }
            clearBondId(filled);
            const body=core.desugar(content.type===':'?filled.nodes[0]:filled,true);
            definition={name,body,type:core.state.defTypes[name],dependencies};
        }else{
            core.checkType(ast,[],false);
            judged=true;
        }
        checkInfer(ast);
        if(ast.type===':='&&ast.nodes[1].type===':'){
            checkInfer(ast.nodes[1].nodes[1]);
            const check = (ast) => {
                if (ast.type === "var" && ast.name[0] === "?" || ast.name === "_") {
                    return (ast.checked && ast.checked.type === ":" && check(ast.checked.nodes[0]));
                }
                if (!ast.nodes?.length)
                    return true;
                for (const n of ast.nodes) {
                    if (!check(n))
                        return false;
                }
                return true;
            };
            if(!check(ast.nodes[1].nodes[0]))incomplete=true;
        }
        // Do not let the next row use a definition that failed during
        // expansion of an earlier template or the named computation tests.
        if(definition)register({...definition,incomplete});
    }catch(e){
        if(definition){
            delete core.state.defTypes[definition.name];
            delete core.state.userDefs[definition.name];
        }
        error=String(e);
    }
    return {ast,status:error?'error':incomplete?'incomplete':'ok',error,judged,duplicateName};
}
