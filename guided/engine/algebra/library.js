import {loadKit,kitRules} from './kit.js';
import {SavesParser} from '../fs/savesparser.js';
import {RuleParser} from '../fs/metarule.js';
import {previewSystem,publishRules} from '../fs/proof-scope.js';
import {domains} from '../../optional/model.mjs';
import {RuleTree,isFolder} from '../library/rule-tree.mjs';

const kits=new Map(),results=new Map(),codec=new SavesParser(),parser=new RuleParser();
const key=r=>JSON.stringify([r.domain,r.equation,r.numeric,r.name]);
const validName=s=>typeof s==='string'&&/^(?:k[NZQR]|Poly[NZQR])[A-Za-z0-9_]*$/.test(s);
export async function prepareKit(domain){
    if(!Object.hasOwn(domains,domain))throw Error('请选择数系。');
    if(!kits.has(domain))kits.set(domain,await loadKit(domain));
    return kits.get(domain);
}
let current;
export function cancelAlgebra(){current?.()}
async function prove(request){
    const id=key(request);
    if(results.has(id))return results.get(id);
    if(!validName(request.name)||!request.name.startsWith('Poly'+request.domain)||typeof request.numeric!=='boolean'||
       typeof request.equation!=='string'||request.equation.length>512)throw Error('化简记录无效或输入超过 512 字符。');
    const worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'});
    let timer;
    try{
        const answer=await new Promise((resolve,reject)=>{
            current=()=>reject(Error('已停止化简，证明表没有改动。'));
            timer=setTimeout(()=>reject(Error('化简超过 45 秒。请先单独化简括号内的一部分。')),45000);
            worker.onerror=e=>reject(Error(e.message||'无法启动化简器。'));
            worker.onmessage=({data})=>data.error?reject(Error(data.error)):resolve(data);
            worker.postMessage(request);
        });
        results.set(id,answer);
        return answer;
    }finally{clearTimeout(timer);current=null;worker.terminate()}
}

function rewrite(name,aliases){
    const visit=token=>{
        if(token.length===1)token[0]=aliases.get(token[0])??token[0];
        else token.slice(1).forEach(visit);
        return token;
    };
    return parser.stringify(visit(parser.parse(name)));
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
        const {body,result}=results.get(key(record))||{};
        const names=data.kits[record.domain];
        if(!names||!body||record.target!==result.target||out.has(record.name))throw Error('不能重建保存的化简结果。');
        const aliases=new Map(Object.entries(names).filter(([a,b])=>a!==b));
        const rule=aliases.size?[body[0],body[1],body[2].map(([id,...args])=>[rewrite(id,aliases),...args]),...body.slice(3)]:body;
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
    const records=system[4];
    for(const [name,{body}] of bodies(data)){
        if(Object.hasOwn(records,name)){
            if(JSON.stringify(records[name])!==JSON.stringify(body))
                throw Error('原版宏 '+name+' 已被改动，不能按原购买记录还原。请保留原件。');
            delete records[name];
        }
    }
    for(const [name,body] of Object.entries(data.held||{})){
        if(Object.hasOwn(records,name)||!Array.isArray(body)||!body[2]?.length)
            throw Error('与原版新录的宏重名或保存的宏不完整 '+name+'。请保留两份存档。');
        records[name]=body;
    }
    const shelf=data.shelf;
    if(shelf){
        if(![shelf.native,shelf.guided].every(a=>Array.isArray(a)&&a.every(n=>typeof n==='string')))
            throw Error('数系规则库的顺序记录损坏。');
        // An edited native shelf can still contain the original folders
        // under new names. Use their stable IDs, not their titles.
        if(JSON.stringify(shelf.native)===JSON.stringify(system[5]))system[5]=shelf.guided;
        else {
            const prior=new RuleTree(shelf.guided);
            const omitted=shelf.guided.filter(n=>!isFolder(n)&&!shelf.native.includes(n)&&!system[5].includes(n));
            const tree=new RuleTree([...system[5],...omitted]);
            for(const name of omitted){
                const path=prior.path(prior.nodes.get(name).parent);
                const parent=path.reverse().map(n=>tree.nodes.get(n.key)).find(n=>n?.children);
                if(parent&&parent!==tree.root&&!parent.children.some(n=>n.title===name))tree.move([name],parent);
            }
            system[5]=tree.serialize();
        }
    }
    // No native work on the temporary blank table: reopen the saved
    // guided table directly. Otherwise ClassicSheets keeps both tables.
    if(data.parked){
        const book=raw.hsTable.classic;
        if(!book||!book.sheets[book.index].rows.length)throw Error('找不到随档保留的实数推理表。');
        if(!system[6].length)system[6]=book.sheets[book.index].rows;
    }
    delete data.parked;delete data.held;delete data.shelf;
    // A plain real-number notebook can require the same protection even
    // when the student has never enabled optional content.
    if(!Object.keys(data.kits).length)delete raw.hsTable.algebra;
    raw.fs=JSON.stringify(system);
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
    for(const {name,builtin} of kitRules('N'))if(builtin&&data.kits.N&&trial.deductions[name])
        trial.deductions[name]={...trial.deductions[name],packaged:true};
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
    const old=original.polys.find(p=>p.domain===domain&&p.numeric===numeric&&p.equation===equation);
    if(old)return {data:original,record:old};
    const request={domain,numeric,equation,name:fresh('Poly'+domain,n=>fs.deductions[n])};
    const {result}=await prove(request);
    const record={...request,target:result.target,steps:result.steps};
    const data=describe(original);
    data.polys.push(record);
    record.portable=bodies(data).get(record.name).portable;
    installAlgebra(gui,data);
    addToShelf(gui,domain,[record.name]);
    return {data,record};
}

function atoms(id){
    const list=[];
    const visit=t=>t.length===1?list.push(t[0]):t.slice(1).forEach(visit);
    visit(parser.parse(id));
    return list;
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
function filterShelf(list,keep){
    const selected=list.map(name=>name.startsWith('< f >')||keep(name));
    return list.flatMap((name,i)=>{
        if(!selected[i])return [];
        if(!name.startsWith('< f >'))return [name];
        const bits=name.split('::');
        bits[1]=String(selected.slice(i+1,i+1+Number(bits[1])).filter(Boolean).length);
        return [bits.join('::')];
    });
}
function dependency(rule,names){
    if(!rule||rule.startsWith('< f >'))return false;
    try{return atoms(rule).some(n=>names.has(n))}catch{return names.has(rule)}
}
// A proof that reads the guided definition of a real constant or product
// cannot silently use the original game's definition on the other side.
const guidedOnly=new Set(['dQ2R','dsqrt','dQsqrt2','dCauchy','dCauchy2R','dRising']);
const changedDefinition=name=>name==='dR*1'||name==='dR/1'||name==='dR/2'||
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
    // Follow consumers even when a rule occurs inside a fast metarule.
    // A workbench may contain thousands of steps but few distinct names.
    const uses=new Map(),consumers=new Map();
    function references(rule){
        if(!rule||rule.startsWith('< f >'))return [];
        if(!uses.has(rule)){
            try{uses.set(rule,atoms(rule))}catch{uses.set(rule,[rule])}
        }
        return uses.get(rule);
    }
    const incompatible=n=>blocked.has(n)||guidedOnly.has(n)||changedDefinition(n);
    for(const [name,body] of Object.entries(macros)){
        for(const [rule] of body[2]||[])for(const n of references(rule)){
            if(incompatible(n))blocked.add(name);
            if(!consumers.has(n))consumers.set(n,new Set());
            consumers.get(n).add(name);
        }
    }
    for(const n of blocked)for(const name of consumers.get(n)||[])blocked.add(name);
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
    data.shelf={guided:shelf,native:system[5]};
    const counts=[[unsupported.length,'条化简结果'],[holding.length,'条个人宏'],[sheets.length,'张推理表']];
    const retained=counts.filter(([n])=>n).map(pair=>pair.join(' ')).join('、');
    return (needed.size?'原版可查看 '+needed.size+' 条数系宏的完整推导。':'')+
        (retained?'两版实数定义不同。'+retained+' 随档保存，回到导学版后恢复。':'购买记录随档保留。');
}
