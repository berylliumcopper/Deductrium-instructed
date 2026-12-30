import {SavesParser} from './fs/savesparser.js';
import {lessonRecords,reusableLemma} from './course-rules.js';

let worker;
const codec=new SavesParser();
const cancelled=()=>Error('已取消，工作区没有变动。');
export function prepareSolution(q,fs,tt,signal,report,available,kit){
    const formal=!q.kind.startsWith('t');
    const message={line:q.sourceLine,available};
    if(formal)message.permissions={rules:fs.deductions,meta:fs.metarules,
        prefixes:fs.formalSystem.fastmetarules,macro:fs.unlockedMacro,hyp:fs.unlockedHyp,
        language:Object.fromEntries(['consts','fns','verbs'].map(key=>[key,[...fs.formalSystem[key]]]))};
    else message.existing=tt.getInhabitatArray().map(input=>({
        text:input.value,
        verified:!!input.verifiedAst&&input.checkedSource===input.value
    }));
    if(q.fsSetup)message.permissions.lesson=lessonRecords(q);
    if(kit){
        for(const name of Object.values(kit)){
            if(!fs.formalSystem.deductions[name]?.packaged||!fs.deductions.includes(name))
                throw Error('请先恢复运算律包中的「'+name+'」。');
        }
        message.permissions.kit=kit;
    }
    return new Promise((resolve,reject)=>{
        worker??=new Worker(new URL('./solution-worker.js',import.meta.url),{type:'module'});
        function stop(reason){
            worker.terminate();worker=null;
            signal.removeEventListener('abort',abort);
            reject(reason);
        }
        function abort(){stop(cancelled())}
        signal.addEventListener('abort',abort,{once:true});
        worker.onerror=worker.onmessageerror=()=>stop(Error('攻略后台读取失败。请刷新后重试。'));
        worker.onmessage=({data})=>{
            if(data.at){report('正在核对推理表 '+data.at+' / '+data.total);return}
            signal.removeEventListener('abort',abort);
            worker.onmessage=worker.onerror=worker.onmessageerror=null;
            if(data.error)reject(Error(data.error));
            else resolve(data.result);
        };
        worker.postMessage(message);
    });
}

// Store intermediary tables as their actual recorded rules. Put the final
// calculation in a new tab, leaving unfinished work and folders untouched.
export async function installSheets({rules,sheets},title,gui,table,editor,signal,lesson){
    const system=gui.formalSystem;
    const additions=[];
    for(const [name,record] of rules){
        const prior=system.deductions[name];
        if(!prior){additions.push([name,record]);continue}
        if(lesson&&gui.deductions.includes(name)&&reusableLemma(system,name,record))continue;
        const copy=codec.serializeDeduction(prior);
        if(JSON.stringify(copy)!==JSON.stringify(record)||!gui.deductions.includes(name))
            throw Error('规则库中已有不同的「'+name+'」。请先核对或改名，原有规则已保留。');
    }
    let last=performance.now();
    for(const [name,record] of additions){
        if(performance.now()-last>16){
            await new Promise(r=>setTimeout(r,0));
            if(signal.aborted)throw cancelled();
            last=performance.now();
        }
        codec.deserializeDeduction(name,system,record);
        gui.deductions.push(name);
    }
    const evidence=sheets.at(-1);
    const current=table.capture();
    const same=table.sheets.findIndex(sheet=>sheet.name===title&&!sheet.input&&!sheet.pending&&
        !table.invalid.has(sheet)&&JSON.stringify(sheet.rows)===JSON.stringify(evidence.rows));
    if(same>=0)table.activate(same);
    else{
        if(current.rows.length||current.pending||current.input||current.userNamed||current.originalCommands||current.lastDeduction)table.add();
        Object.assign(table.sheets[table.current],evidence,{name:title,userNamed:true});
        table.activate(table.current);
    }
    editor.refresh();
    return additions.length;
}

export async function waitForNotebook(gui,replay,signal,report){
    const pending=()=>gui.inhabitList.querySelectorAll('.wrapper.pending').length;
    let left=pending();
    const total=left;
    while(left){
        if(signal.aborted)throw cancelled();
        report('正在检查类型笔记 '+(total-left+1)+' / '+total);
        await new Promise(r=>setTimeout(r,65));
        left=pending();
        if(left&&!replay.run&&!replay.retry.hidden)throw Error('类型笔记验算中断，请先重试未完成的行。');
    }
    if(signal.aborted)throw cancelled();
}

export async function installRows({rows},gui,replay,signal,report){
    const start=gui.getInhabitatArray().length;
    if(rows.length){
        let last=performance.now();
        for(const source of rows){
            if(performance.now()-last>16){
                await new Promise(r=>setTimeout(r,0));
                if(signal.aborted)throw cancelled();
                last=performance.now();
            }
            gui.updateInhabitList(undefined,undefined,{focus:false});
            gui.getInhabitatArray().at(-1).value=source;
        }
        replay.invalidate(start);
        await waitForNotebook(gui,replay,signal,report);
        const inputs=gui.getInhabitatArray().slice(start);
        const bad=inputs.find(input=>!input.verifiedAst);
        if(bad)throw Error('新增笔记的第 '+(inputs.indexOf(bad)+1)+' 行未通过验算。'+
            (bad.parentElement.querySelector('.feedback')?.textContent||'请先核对已有的定义和公理环境。'));
        inputs.at(-1).scrollIntoView({block:'center'});
    }
    return rows.length;
}
