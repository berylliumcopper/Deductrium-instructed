import {initFormalSystem} from './fs/initial.js';
import {ASTParser} from './fs/astparser.js';
import {FSGui} from './fs/gui.js';
import {FSCmd} from './fs/cmd.js';
import {SavesParser} from './fs/savesparser.js';
import {ClassicSheets} from './classic-sheets.js';
import {experiment} from './tools-for.mjs';
import {recordedRule} from '../solutions/classic-commands.mjs';

const codec=new SavesParser(),parser=new ASTParser();

// Recompute every referenced macro from its source. Saved user macros are
// deliberately absent from this kernel. Compare them only at publication.
export function replaySheets({q,units,kit},permissions,progress=()=>{},cache){
    const {fs,arrD}=initFormalSystem(true);
    const gui=Object.assign(Object.create(FSGui.prototype),{
        formalSystem:fs,cmd:{astparser:parser},skipRendering:true,
        deductions:permissions?arrD.filter(id=>permissions.rules.includes(id)):arrD,
        metarules:permissions?.meta??Object.keys(fs.metaRules)
    });
    fs.fastmetarules=permissions?.prefixes??'cvuqe><:#zZQR';
    // Terms are judged in the current language. In particular an ordinary
    // letter may already denote a constant. The assertion system shares
    // these three Set instances with the formal system.
    if(permissions?.language){
        for(const key of ['consts','fns','verbs']){
            fs[key].clear();
            for(const id of permissions.language[key])fs[key].add(id);
        }
    }
    // Only cache worker-generated rule bodies, never a pass verdict or a
    // reader's notebook. A changed permission, lab or shelf starts fresh.
    const zone=experiment(q);
    if(cache){
        const key=JSON.stringify([zone,gui.deductions,gui.metarules,fs.fastmetarules,permissions?.macro,permissions?.hyp,permissions?.language]);
        if(cache.key!==key){cache.key=key;cache.entries=new WeakMap();}
    }
    if(zone)FSCmd.prototype.addWrongDeduction.call({gui,astparser:parser},zone+'x');
    // Prerequisites come from checked textbook recordings. Never use a
    // saved user macro as evidence in this independent walkthrough.
    for(const [name,record] of kit??permissions?.lesson??[]){
        if(!permissions?.rules.includes(name)||fs.deductions[name])throw Error('无法引用'+(kit?'运算律':'课程引理')+'「'+name+'」。');
        codec.deserializeDeduction(name,fs,record);
        gui.deductions.push(name);
    }
    const rules=[],sheets=[];
    for(const [i,{sheet}] of units.entries()){
        fs.propositions=[];
        progress(i+1,units.length);
        const reusable=cache&&!zone&&i<units.length-1&&recordedRule(sheet.commands.at(-1));
        const previous=reusable&&cache.entries.get(sheet);
        if(previous){
            for(const [name,body] of previous){
                codec.deserializeDeduction(name,fs,body);
                gui.deductions.push(name);
                rules.push([name,body]);
            }
            continue;
        }
        const firstRule=rules.length;
        let lastDeduction,rows;
        for(const [row,command] of sheet.commands.entries()){
            const [op,arg,...rest]=command.split(' ');
            const name=recordedRule(command);
            if(name){
                if(fs.deductions[name])throw Error('攻略重复录制「'+name+'」。');
                if(op==='mcpt'){
                    if(!gui.metarules.includes('cpt'))throw Error('需要先解锁完备性元定理 mcpt。');
                    fs.metaCompleteTheorem(parser.parse(arg),name,'元规则生成*');
                }else{
                    if(permissions&&!permissions.macro)throw Error('需要先解锁宏录制。');
                    fs.addMacro(name,'录制*');
                    rows=fs.propositions;
                    fs.propositions=[];
                }
                gui.deductions.push(name);
                rules.push([name,codec.serializeDeduction(fs.deductions[name])]);
                lastDeduction=name;
            }else if(op==='hyp'){
                if(permissions&&!permissions.hyp)throw Error('需要先解锁引入假设。');
                fs.addHypothese(parser.parse(arg));
            }else if(op==='d'){
                const rule=gui.getDeduction(arg);
                if(!rule)throw Error('请先解锁或恢复内置规则「'+arg+'」。');
                const n=rule.conditions.length;
                fs.deduct({deductionIdx:arg,conditionIdxs:rest.slice(0,n).map(Number),
                    replaceValues:rest.slice(n).map(v=>parser.parse(v))});
            }else throw Error('攻略有无法执行的步骤。');
            const result=name?'录得 '+parser.stringifyTight(fs.deductions[name].value):
                parser.stringifyTight(fs.propositions.at(-1).value);
            // Only the optional walkthroughs have command-only tables.
            // Always check the original walkthrough's expected row, and
            // always verify the final goal, regardless of the table format.
            if((!q.option||sheet.results!==undefined)&&result!==sheet.results?.[row])
                throw Error('第 '+(i+1)+' 表第 '+(row+1)+' 步的结论与攻略不符。');
        }
        if(reusable)cache.entries.set(sheet,rules.slice(firstRule));
        if(i===units.length-1){
            const evidence=fs.propositions.length?fs.propositions:rows||[];
            sheets.push({rows:evidence.map(r=>codec.serializeProposition(r)),lastDeduction});
        }
    }
    if(!ClassicSheets.prototype.check.call({gui,targets:new Map()},q))throw Error('攻略推导未得到本题要求的结论。');
    return {rules,sheets};
}
