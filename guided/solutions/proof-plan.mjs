import {RuleParser} from '../engine/fs/metarule.js';
import {ASTParser} from '../engine/tt/astparser.js';
import {Core} from '../engine/tt/core.js';
import {courseSyntax} from '../engine/tt/notebook-judge.js';
import {experiment} from '../engine/tools-for.mjs';
import {recordedRule} from './classic-commands.mjs';
import {typeDefinitionName} from './continuous-type.mjs';

const ruleParser=new RuleParser(),typeParser=new ASTParser();

// A sheet records a rule, a notebook row defines a constant. Neither needs
// the rest of the exercise that first introduced it.
export function proofPlans(guide){
    const rules=new Map(),definitions=new Map(),plans=new Map();
    let index=0;
    for(const line of guide.order){
        const recipe=guide.records[line],q=guide.library.byLine.get(line);
        if(!guide.stepByLine.has(line)&&!q?.option)continue;
        if(!q||!recipe.complete)continue;
        const formal=!q.kind.startsWith('t'),privateLab=experiment(q);
        const available=privateLab?new Map():formal?rules:definitions;
        const units=[],needed=new Set();
        function include(unit){
            if(!unit||needed.has(unit))return;
            needed.add(unit);
            for(const dep of unit.deps)include(dep);
        }
        function unitFor(data){
            const unit={index:index++,line,deps:new Set(),...data};
            units.push(unit);
            return unit;
        }
        function cite(unit,name){
            const origin=available.get(name);
            if(origin&&unit!==origin)unit.deps.add(origin);
        }
        for(const sheet of recipe.sections){
            if(formal){
                const unit=unitFor({sheet});
                for(const command of sheet.commands){
                    if(command.startsWith('d ')){
                        const visit=([op,...args])=>args.length?args.forEach(visit):cite(unit,op);
                        visit(ruleParser.parse(command.split(' ')[1]));
                    }
                    const name=recordedRule(command);
                    if(name)available.set(name,unit);
                }
            }else for(const command of sheet.commands){
                const ast=typeParser.parse(command),name=typeDefinitionName(ast);
                const unit=unitFor({command,name});
                for(const key of Core.getFreeVars(name?ast.nodes[1]:ast))cite(unit,key);
                if(name)available.set(name,unit);
            }
        }
        // Some definitions are used only by a gate's statement or tests.
        for(const ref of recipe.imports||[]){
            const source=available.get(ref.name);
            if(!source||source.line!==ref.line)throw Error('找不到攻略引理 '+ref.name);
            include(source);
        }
        for(const unit of units)include(unit);
        const tools=new Set();
        for(const unit of needed){
            const required=unit.sheet?.tools??guide.records[unit.line].tools??[];
            for(const id of required.flat(Infinity))tools.add(id);
        }
        plans.set(line,{q,formal,tools,units:[...needed].sort((a,b)=>a.index-b.index)});
    }
    return plans;
}

// Only a row checked in the current notebook can supply a proof. Compare
// parser trees, never whitespace-stripped source (tokens can merge). A
// failed draft cannot hide a valid binding, in either order.
export function missingRows(plan,existing){
    const known=new Set(),byName=new Map(),unfinished=new Set();
    const key=ast=>JSON.stringify(ast);
    for(const {text,verified} of existing){
        const source=courseSyntax(text.trim());
        if(!verified){
            const split=source.indexOf(':=');
            if(split<0)continue;
            try{
                const head=typeParser.parse(source.slice(0,split));
                if(head.type==='var')unfinished.add(head.name);
            }catch{/* No identifiable declaration. */}
            continue;
        }
        const ast=typeParser.parse(source),name=typeDefinitionName(ast);
        const signature=key(ast);
        known.add(signature);
        if(name)byName.set(name,signature);
    }
    if(!known.size&&!unfinished.size)return plan.units.map(unit=>unit.command);
    const rows=[];
    for(const {command,name} of plan.units){
        const signature=key(typeParser.parse(courseSyntax(command)));
        if(name&&byName.has(name)&&byName.get(name)!==signature)
            throw Error('笔记里已有另一份「'+name+'」定义。请先核对或改名，原有笔记已保留。');
        if(name&&!byName.has(name)&&unfinished.has(name))
            throw Error('笔记中的「'+name+'」尚未通过验算。请先检查这一行，原有笔记已保留。');
        if(!known.has(signature))rows.push(command);
    }
    return rows;
}
