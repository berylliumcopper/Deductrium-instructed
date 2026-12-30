import {loadKit,kitRules} from './kit.js';
import {SavesParser} from '../fs/savesparser.js';
import {RuleParser} from '../fs/metarule.js';
import {previewSystem,publishRules} from '../fs/proof-scope.js';
import {domains} from '../../optional/model.mjs';
import {RuleTree,filterShelf,restoreShelf} from '../library/rule-tree.mjs';
import {guidedRealRules as guidedOnly} from '../number-definitions.js';
import {macroDependencies,propagate} from '../macro-dependencies.js';

const kits=new Map(),results=new Map(),codec=new SavesParser(),parser=new RuleParser();
const validName=s=>typeof s==='string'&&/^(?:k[NZQR]|Poly[NZQR])[A-Za-z0-9_]*$/.test(s);
// The worker records the name only after checking the last line. The proof
// itself uses canonical kit names, never its own label. Check the label on
// every lookup, but store just one proof when the player renames a result.
function proofKey({name,domain,equation,numeric}){
    if(!validName(name)||!name.startsWith('Poly'+domain)||typeof numeric!=='boolean'||
       typeof equation!=='string'||equation.length>512)throw Error('化简记录无效或输入超过 512 字符。');
    return JSON.stringify([domain,equation,numeric]);
}
export async function prepareKit(domain){
    if(!Object.hasOwn(domains,domain))throw Error('请选择数系。');
    if(!kits.has(domain))kits.set(domain,await loadKit(domain));
    return kits.get(domain);
}
let current;
export function cancelAlgebra(){current?.()}
async function prove(request){
    const id=proofKey(request);
    if(results.has(id))return results.get(id);
    const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
    let timer;
    try{
        const {body,result}=await new Promise((resolve,reject)=>{
            current=()=>reject(Error('已停止化简，证明表没有改动。'));
            timer=setTimeout(()=>reject(Error('化简超过 45 秒。请先单独化简括号内的一部分。')),45000);
            worker.onerror=e=>reject(Error(e.message||'无法启动化简器。'));
            worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
            worker.postMessage(request);
        });
        const proof={body,target:result.target,steps:result.steps};
        results.set(id,proof);
        return proof;
    }finally{clearTimeout(timer);current=null;worker.terminate()}
}

function renamedSteps(body,aliases){
    return aliases.size?[body[0],body[1],body[2].map(([id,...args])=>[parser.rename(id,aliases),...args]),...body.slice(3)]:body;
}
function fresh(name,occupied){
    let id=name,index=1;
    while(occupied(id))id=name+'_'+(++index);
    return id;
}
export function describe(data){
    return {version:1,kits:{...data?.kits},polys:[...data?.polys||[]],templates:{...data?.templates}};
}
function bodies(data){
    const out=new Map();
    for(const [domain,names] of Object.entries(data.kits)){
        const dictionary=kits.get(domain);
        if(!dictionary)throw Error('未加载运算律证明。');
        // These aliases are applied to every step of reconstructed poly
        // proofs. Only the supplied kit entries can have a local alias.
        if(!names||typeof names!=='object'||Array.isArray(names)||
           Object.keys(names).some(name=>!Object.hasOwn(dictionary,name)))
            throw Error('运算律名称记录损坏，请保留原件。');
        for(const [name,body] of Object.entries(dictionary)){
            const alias=names[name];
            if(!validName(alias)||out.has(alias)||!(alias===name||alias.startsWith(name+'_')))throw Error('运算律名称损坏或重复。');
            const {portable}=kitRules(domain).find(r=>r.name===name);
            out.set(alias,{body,domain,original:name,portable});
        }
    }
    const unavailable=new Set([...out].filter(([,v])=>v.portable===false).map(([n])=>n));
    for(const record of data.polys){
        const {body,target}=results.get(proofKey(record))||{};
        const names=data.kits[record.domain];
        if(!names||!body||record.target!==target||out.has(record.name))throw Error('不能重建保存的化简结果。');
        const aliases=new Map(Object.entries(names).filter(([a,b])=>a!==b));
        const rule=renamedSteps(body,aliases);
        const portable=record.domain!=='R'||!rule[2].some(([name])=>dependency(name,unavailable));
        out.set(record.name,{body:rule,domain:record.domain,portable});
    }
    for(const [name,source] of Object.entries(data.templates||{})){
        if(!/^GivenPolyR[_0-9]*$/.test(name)||out.has(name)||out.get(source)?.portable!==false)
            throw Error('无法识别带条件的实数化简模板。');
        out.set(name,{body:conditional(out.get(source).body,out),domain:'R'});
    }
    return out;
}

// Rebuild from the request. Even native reimports must match the complete
// macro, including argument order and the hidden local variables.
export async function prepareAlgebra(raw,state){
    const data=raw?.hsTable?.algebra;
    if(!data)return;
    if(data.version!==1||!data.kits||!Array.isArray(data.polys))throw Error('无法识别数系工具记录。');
    for(const domain of Object.keys(data.kits)){
        if(!state.owned.includes('kit'+domain))throw Error('缺少'+domains[domain]+'运算律包购买记录。');
        await prepareKit(domain);
    }
    for(const p of data.polys){
        if(!state.owned.includes('poly'+p.domain)||!data.kits[p.domain]||
            p.numeric&&!state.creative&&!state.computers.includes(p.domain))throw Error('缺少化简器购买记录。');
        await prove({name:p.name,domain:p.domain,equation:p.equation,numeric:p.numeric});
    }
    const system=JSON.parse(raw.fs);
    const {moves,...review}=restoreMacros(raw.hsTable,system[4]);
    if(data.shelf)system[5]=restoreShelf(system[5],data.shelf,moves.size?n=>parser.rename(n,moves):null);
    // No native work on the temporary blank table: reopen the saved
    // guided table directly. Otherwise ClassicSheets keeps both tables.
    if(data.parked){
        const book=raw.hsTable.classic;
        if(!book||!book.sheets[book.index].rows.length)throw Error('找不到随档保留的实数推理表。');
        if(!system[6].length){
            system[6]=structuredClone(book.sheets[book.index].rows);
            if(moves.size)for(const [,step] of system[6])if(step)step[0]=parser.rename(step[0],moves);
        }
    }
    delete data.parked;delete data.held;delete data.shelf;
    // A plain real-number notebook can require the same protection even
    // when the student has never enabled optional content.
    if(!Object.keys(data.kits).length)delete raw.hsTable.algebra;
    raw.fs=JSON.stringify(system);
    return review;
}

// Reconcile the 1.0 macro dictionary against proofs already checked above.
// The imported table is still detached from the active workbench.
function restoreMacros(table,records){
    const data=table.algebra;
    const packaged=bodies(data);
    const moves=new Map(table.nativeRenames??[]);
    const shelf=data.shelf;
    if(shelf&&![shelf.native,shelf.guided,shelf.exported??[]].every(a=>Array.isArray(a)&&a.every(n=>typeof n==='string')))
        throw Error('数系规则库的顺序记录损坏。');
    // 1.0 can use a name that was never sent to it. Keep its new macro
    // and its active rows verbatim. Move only the guided copy, exactly as
    // when buying a kit in a notebook already containing a personal rule.
    // Older exports recorded only the shelves. For those, a missing name
    // is conclusive only if it was listed in the guided shelf to begin with.
    const omitted=new Set(shelf?.exported?packaged.keys():shelf?.guided);
    for(const name of shelf?.native??[])omitted.delete(name);
    for(const name of shelf?.exported??[])omitted.delete(name);
    const hidden=new Map(),reused=[];
    const kitMoves=new Map();
    // A 1.0 rename also updates every use of that law in exported poly
    // macros. Only substitute a new name after verifying the entire law.
    for(const [name,alias] of moves){
        const rule=packaged.get(name);
        if(rule?.original&&JSON.stringify(records[alias])===JSON.stringify(rule.body))
            kitMoves.set(name,alias);
    }
    const occupied=new Set([...packaged.keys(),...Object.keys(records),...Object.keys(data.held??{}),...moves.keys()]);
    function separate(name){
        const next=fresh(name,n=>occupied.has(n));
        occupied.add(next);
        hidden.set(name,next);
        return next;
    }
    const polys=new Map(data.polys.map(p=>[p.name,p])),verified=new Set();
    for(const [name,{body,domain,original}] of packaged){
        if(!Object.hasOwn(records,name))continue;
        const poly=polys.get(name);
        let next;
        if(omitted.has(name)&&(original||poly)&&records[name]?.[2]?.length){
            next=separate(name);
        }else{
            const expected=JSON.stringify(original?body:renamedSteps(body,kitMoves));
            if(JSON.stringify(records[name])===expected){
                verified.add(name);
                continue;
            }
            // 1.0 can rename the exported theorem, then record a new personal
            // macro under the vacated name. Require the entire generated proof
            // under the new name, not just its target.
            const alias=moves.get(name);
            if((original||poly)&&alias&&JSON.stringify(records[alias])===expected){
                const swap=poly&&polys.get(alias)?.domain===domain;
                next=swap?alias:fresh(original||'Poly'+domain,n=>occupied.has(n));
                if(swap)verified.add(alias);
                occupied.add(next);
            }else if((original||poly)&&shelf?.native.includes(name)&&records[name]?.[2]?.length){
                // 1.0 also allows del followed by m under the same name.
                // Only an entry on its shelf can be deleted. A replacement
                // must replay as a personal macro before the import commits.
                next=separate(name);
                reused.push(name);
            }else{
                throw Error('原版宏 '+name+' 已被改动，不能按原购买记录还原。请保留原件。');
            }
        }
        if(original)data.kits[domain][original]=next;
        else{
            poly.name=next;
            if(hidden.has(name))for(const [id,source] of Object.entries(data.templates??{}))
                if(source===name)data.templates[id]=next;
        }
    }
    // Defer removal until both ends of any name swap have been verified.
    for(const name of verified)delete records[name];
    const held=Object.entries(data.held??{});
    for(const [name,body] of held){
        if(!Array.isArray(body)||!body[2]?.length||packaged.has(name)||
           Object.hasOwn(records,name)&&!records[name]?.[2]?.length)
            throw Error('保存的宏不完整或重名 '+name+'。请保留两份存档。');
        if(Object.hasOwn(records,name))separate(name);
    }
    // Apply both sets of moves simultaneously. A native rename A → B can
    // coincide with an unrelated guided-only B → B_2.
    for(const [name,next] of hidden)moves.set(name,next);
    if(hidden.size)table.nativeRenames=[...moves];
    for(const [name,body] of held)records[hidden.get(name)??name]=renamedSteps(body,moves);
    return {moves,renamed:[...hidden],reused,verified,restored:held.map(([name])=>hidden.get(name)??name)};
}
// Long arithmetic proofs share many identical substitutions. Parse them
// only if the kernel needs to inspect that step (e.g. binder checking).
class Step {
    constructor([name,inputs,values]){
        this.deductionIdx=name;
        this.conditionIdxs=inputs;
        this.values=values;
    }
    get replaceValues(){
        return codec.deserializeDeductionStep([this.deductionIdx,this.conditionIdxs,this.values]).replaceValues;
    }
}
function publish(fs,name,body){
    if(fs.deductions[name])throw Error('规则名已占用 '+name);
    codec.deserializeDeduction(name,fs,[body[0],body[1],[],body[3]]);
    fs.deductions[name].steps=body[2].map(step=>new Step(step));
    Object.assign(fs.deductions[name],{packaged:true,from:'数系工具'});
}
export function installAlgebra(gui,data){
    if(!data)return;
    const trial=previewSystem(gui.formalSystem,[]);
    for(const [name,{body}] of bodies(data))if(!trial.deductions[name]?.packaged)publish(trial,name,body);
    publishRules(gui.formalSystem,trial);
}
// Follow the existing bookshelf. Survival notebooks can be completely flat,
// and a player may have dissolved or renamed the original folders.
function addToShelf(gui,domain,names){
    const fresh=names.filter(name=>!gui.deductions.includes(name));
    if(!fresh.length)return;
    const tree=new RuleTree([...gui.deductions,...fresh]);
    const numbers=tree.root.children.find(n=>n.children&&n.title==='#数系');
    const target=numbers?.children.find(n=>n.children&&n.title==='#'+domains[domain]);
    if(!target){gui.deductions.push(...fresh);return}
    const available=fresh.filter(name=>!target.children.some(n=>n.title===name));
    tree.move(available,target);
    gui.deductions.splice(0,gui.deductions.length,...tree.serialize());
}
export async function addKit(gui,original,domain){
    if(original?.kits[domain])return original;
    const data=describe(original);
    const dict=await prepareKit(domain);
    const names={};
    for(const name of Object.keys(dict))
        names[name]=fresh(name,n=>gui.formalSystem.deductions[n]||Object.values(names).includes(n));
    data.kits[domain]=names;
    installAlgebra(gui,data);
    addToShelf(gui,domain,Object.values(names));
    return data;
}
export async function generate(gui,original,domain,equation){
    const fs=gui.formalSystem;
    const numeric=domain==='N'?fs.fastmetarules.includes('#'):domain==='Z'&&fs.fastmetarules.includes('Z');
    // Learning to calculate coefficients adds one more proof strategy. A
    // proof already obtained from the laws alone still applies unchanged.
    const old=original.polys.find(p=>p.domain===domain&&p.equation===equation&&(!p.numeric||numeric));
    if(old){
        // A native rename may have left only the personal alias on the
        // shelf. Re-list the generated rule on an explicit request.
        addToShelf(gui,domain,[old.name]);
        return {data:original,record:old};
    }
    const request={domain,numeric,equation,name:fresh('Poly'+domain,n=>fs.deductions[n])};
    const {target,steps}=await prove(request);
    const record={...request,target,steps};
    const data=describe(original);
    data.polys.push(record);
    record.portable=bodies(data).get(record.name).portable;
    installAlgebra(gui,data);
    addToShelf(gui,domain,[record.name]);
    return {data,record};
}

// Read earlier exports that already contain GivenPolyR rules. New exports
// keep the original proof intact and never create conditional variants.
// The remaining deductions are unchanged. Rebase every relative row number
// because all occurrences of each lifted hypothesis now refer to one input.
function conditional(body,all){
    const seen=new Map(),rows=[],position=[];
    for(const [i,[rule,inputs,values]] of body[2].entries()){
        if(all.get(rule)?.portable===false){
            if(inputs.length||values.length)throw Error('不是闭合的实数运算律。');
            if(!seen.has(rule))seen.set(rule,seen.size);
            position.push({input:seen.get(rule)});
            continue;
        }
        const refs=inputs.map(n=>{
            const p=position[i+n];
            if(!p||n>=0)throw Error('化简宏引用了不存在的行。');
            return p.input??(p.index-rows.length);
        });
        position.push({index:rows.length});
        rows.push([rule,refs,values]);
    }
    if(!seen.size||position.at(-1)?.index!==rows.length-1)throw Error('无法分离此证明缺少的前提。');
    const conditions=[...seen.keys()].map(n=>all.get(n).body[0].slice(1));
    return [conditions.join(',')+body[0],'录制*',rows,...body.slice(3)];
}
function dependency(rule,names){
    if(!rule||rule.startsWith('< f >'))return false;
    try{return parser.atoms(rule).some(n=>names.has(n))}catch{return names.has(rule)}
}
// A proof that reads the guided definition of a real constant or product
// cannot silently use the original game's definition on the other side.
export const changedDefinition=name=>name==='dR*1'||name==='dR/1'||name==='dR/2'||
    /^d(?:R[+-]?\d+r?|[+-]?\d+r)$/.test(name);
export function nativeAlgebra(table,system){
    const macros=system[4],shelf=system[5];
    if(!table.algebra){
        if(!table.classic||table.workspaces?.primary)return '';
        if(!table.reconciledPacks?.includes('dR')&&!shelf.some(n=>guidedOnly.has(n)||changedDefinition(n)))return '';
    }
    const data=describe(table.algebra);
    const all=bodies(data),needed=new Set();
    const blocked=new Set([...all].filter(([,v])=>v.portable===false).map(([n])=>n));
    const {references,users}=macroDependencies(macros);
    const incompatible=n=>blocked.has(n)||guidedOnly.has(n)||changedDefinition(n);
    for(const name of users.keys())if(incompatible(name))blocked.add(name);
    propagate(blocked,users);
    const unavailable=rule=>references(rule).some(incompatible);
    const affected=rows=>rows.some(row=>unavailable(row[1]?.[0]));
    const holding=Object.keys(macros).filter(n=>blocked.has(n));
    const sheets=(table.classic?.sheets||[]).filter(s=>affected(s.rows));
    const unsupported=data.polys.filter(p=>blocked.has(p.name));
    const park=affected(system[6]);
    if(!table.algebra&&!holding.length&&!sheets.length&&!park&&!shelf.some(n=>guidedOnly.has(n)))return '';
    table.algebra=data;
    if(holding.length){
        data.held=Object.fromEntries(holding.map(name=>[name,macros[name]]));
        for(const name of holding)delete macros[name];
    }
    // Never change the premises of a saved proof. ClassicSheets already
    // retained the active table, so only clear the native copy of it.
    if(park){
        const book=table.classic;
        if(!book||JSON.stringify(book.sheets[book.index].rows)!==JSON.stringify(system[6]))
            throw Error('推理表未完整保存，请重新打开当前表后再导出。');
        data.parked=true;
        system[6]=[];
    }
    function include(id){
        for(const name of references(id)){
            if(!all.has(name)||needed.has(name))continue;
            const {body,original}=all.get(name);
            if(blocked.has(name))throw Error('原版缺少重放 '+name+' 所需的定义。请下载完整备份。');
            needed.add(name);
            // Each kit entry is self-contained. Only poly calls kit names.
            if(!original)for(const step of body[2])include(step[0]);
        }
    }
    // Generated theorems are personal results, even before first use.
    for(const {name} of data.polys)if(!blocked.has(name))include(name);
    for(const name of Object.keys(data.templates))include(name);
    for(const d of Object.values(macros))for(const step of d[2]||[])include(step[0]);
    for(const row of system[6])include(row[1]?.[0]);
    for(const sheet of table.classic?.sheets||[])for(const row of sheet.rows){
        const rule=row[1]?.[0];
        if(!unavailable(rule))include(rule);
    }
    for(const name of shelf)if(!all.has(name)&&!unavailable(name)&&/^[vuc<>:]/.test(name))include(name);
    const dict={};
    for(const [name,{body}] of all)if(needed.has(name))dict[name]=body;
    system[4]={...dict,...macros};
    // Keep an original builtin on the shelf under its native meaning.
    // Only derived uses of the different definition are guided-only.
    system[5]=filterShelf(shelf,n=>changedDefinition(n)||!unavailable(n)&&(!all.has(n)||needed.has(n)));
    // A renamed kit entry may exist only as a dependency, on neither
    // shelf. Record which generated proofs were actually sent to 1.0.
    data.shelf={guided:shelf,native:system[5],exported:[...needed]};
    const counts=[[unsupported.length,'条化简结果'],[holding.length,'条个人宏'],[sheets.length,'张推理表']];
    const retained=counts.filter(([n])=>n).map(pair=>pair.join(' ')).join('、');
    return (needed.size?'原版可查看 '+needed.size+' 条数系宏的完整推导。':'')+
        (retained?'两版实数定义不同。'+retained+' 随档保存，回到导学版后恢复。':'购买记录随档保留。');
}
