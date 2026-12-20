import {shortenNumbers} from '../numbers/shorter-proofs.mjs';
import {withWorksheetReadings} from '../numbers/worksheet-readings.mjs';
// Generate individual worksheets with the student engine. No imported saves.
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {deepStrictEqual} from 'node:assert';
import {closeWorksheets} from '../numbers/close-worksheets.mjs';
import {RuleParser} from '../../guided/engine/fs/metarule.js';
import {Proof} from '../numbers/proof.mjs';
import {integers} from '../numbers/integers/integers.mjs';
import {integerOrder} from '../numbers/integers/integer-order.mjs';
import {prime} from '../numbers/integers/prime.mjs';
import {double} from '../numbers/integers/double.mjs';
import {fractions,expansion,compatible} from '../numbers/rationals/fractions.mjs';
import {twoSigns,operations,inverse} from '../numbers/rationals/operations.mjs';
import {irrational} from '../numbers/rationals/irrational.mjs';
import {nonnegativeProof} from '../numbers/rationals/nonnegative.mjs';
import {order,reciprocal} from '../numbers/rationals/order.mjs';
import {sums} from '../numbers/rationals/sums.mjs';
import {density} from '../numbers/rationals/density.mjs';
import {cuts} from '../numbers/reals/cuts.mjs';
import {product} from '../numbers/reals/product.mjs';
import {unionProof} from '../numbers/reals/unions.mjs';
import {bounds} from '../numbers/sequences/bounds.mjs';
import {differences} from '../numbers/sequences/differences.mjs';
import {sequences} from '../numbers/sequences/sequences.mjs';
import {grid} from '../numbers/sequences/grid.mjs';
import {limits} from '../numbers/sequences/limits.mjs';

import * as rationalExercises from '../numbers/rationals/exercises.mjs';
import * as powers from '../numbers/rationals/powers.mjs';
import * as additive from '../numbers/reals/additive.mjs';
import * as distribution from '../numbers/reals/distribute.mjs';
import * as signed from '../numbers/reals/signed.mjs';
import * as roots from '../numbers/reals/roots.mjs';
import * as embedding from '../numbers/reals/embedding-product.mjs';
import * as quadratic from '../numbers/reals/quadratic.mjs';
import {rootTwo} from '../numbers/reals/root-two.mjs';
import {groupProducts} from '../numbers/reals/group-products.mjs';
import {division} from '../numbers/reals/division.mjs';
import {ring} from '../numbers/rationals/ring.mjs';

const extensions=new Map([rationalExercises,powers,additive,distribution,signed,roots,embedding,quadratic]
    .flatMap(mod=>Object.entries(mod).filter(([key])=>/^exercise\d+$/.test(key)).map(([key,fn])=>[Number(key.slice(8)),fn])));

// At these two checkpoints the operation on fractions is addition only.
function beforeMultiplication(p,line){
    const keep=new Set(('bQpairAdd bOrdNonneg bOrdBaseMul bOrdSquare bSumZ bSumGrow bSumLike '+(line===2794?
        'bQin bQclosedAdd bQadd bOrdRep bDenOne bQzero bZzeroAdd bQzeroAdd bQaddComm bAssocCommon bAssocThree bRatAssoc '+
        'bDenseTwo bDenseDouble bDenseHalf bDiffEq bZpairSub bQpairSub bDiffTurn bDiffRestoreZ bDiffMirror bDiffSwapZ bDiffZ':'bOrdCompare bSumCompare bSumCommon bSumThree bSumQ bQaddShift')).split(' '));
    const register=p.lemma;
    p.lemma=(name,...args)=>keep.has(name)?register.call(p,name,...args):undefined;
    try{
        operations(p);order(p);sums(p,{additionOnly:line===2794});
        if(line===2794){density(p);differences(p);}
    }finally{p.lemma=register;}
}

function extend(p,line){
    if(line===2790)return;
    integerOrder(p);
    if([2794,2803].includes(line))return beforeMultiplication(p,line);
    operations(p);
    if(line===2846)inverse(p);
    if([2812,2813,2846].includes(line)){prime(p);irrational(p);}
    if([2812,2813].includes(line))return;
    order(p);
    if([2800,2807].includes(line))return;
    sums(p);density(p);
    if(line===2809||line===2838)return;
    if([2830,2841,2844,2845,2846,2848].includes(line))bounds(p);
    differences(p);
    if([2839,2844,2845,2846,2848].includes(line))rationalExercises.reverseOrder(p);
    if([2806,2819,2821,2832,2834].includes(line))return;
    if([2830,2841,2844,2845,2846,2848].includes(line))grid(p);
    if(line!==2843)product(p);
    if([2839,2844,2845,2846,2848].includes(line))ring(p);
    if([2844,2845,2846].includes(line)){
        additive.embeddingAddition(p);
        signed.signedProducts(p);
        rootTwo(p);
        signed.realDistribution(p);
        if(line!==2844)embedding.embeddingProduct(p);
        groupProducts(p);
        if(line===2846)division(p);
    }
}

const parser=new RuleParser();
const file=new URL('../../guided/content/classic-walkthroughs.json',import.meta.url);
const temporary=new URL('../../tmp/number-worksheets/',import.meta.url);
const catalog=JSON.parse(await readFile(new URL('../../guided/data/catalog.json',import.meta.url),'utf8'));
const solvers=new Map([
    [2785,double],[2787,twoSigns],[2788,expansion],[2791,compatible],[2796,compatible],
    [2802,nonnegativeProof],[2804,inverse],[2808,reciprocal],
    [2810,irrational],[2814,irrational],[2816,cuts],[2836,product],
    [2849,unionProof],[2850,unionProof],[2852,sequences],[2853,sequences],[2855,limits],...extensions
]);

// Keep the complete derivation of every referenced macro, drop unrelated tables.
export function relevant(p){
    const needed=new Set();
    function collect(tree){
        if(tree.length===1)needed.add(tree[0]);
        else tree.slice(1).forEach(collect);
    }
    const out=[];
    for(const part of [...p.sections].reverse()){
        const recording=part.commands.at(-1).match(/^m (\S+)$/)?.[1];
        if(out.length&&recording&&!needed.has(recording))continue;
        for(const command of part.commands)if(command.startsWith('d '))collect(parser.parse(command.split(' ')[1]));
        out.unshift({...part,tools:[]});
    }
    out[0].tools=p.tools.map(name=>[name]);
    return out;
}
export async function numberGuide(line){
    const q=catalog.find(item=>item.sourceLine===line);
    const solve=solvers.get(line);
    if(!solve)throw Error('未指定数系题 '+line);
    if([unionProof,nonnegativeProof].includes(solve))return solve(q);
    const p=new Proof(q);
    // In the reciprocal exercise, no appeal to general rational transitivity
    // or the monotonicity of rational multiplication is needed.
    if(line===2808){
        const register=p.lemma.bind(p);
        const skip=new Set('bOrdPairTotal bQtotal bOrdPairAnti bQanti bOrdChain bQtrans bQonePos bOrdColumns bOrdProduct bOrdMultiply bQmono'.split(' '));
        p.lemma=(name,...args)=>skip.has(name)?undefined:register(name,...args);
    }
    if(process.argv.includes('--progress')){
        const run=p.lemma.bind(p);
        p.lemma=(name,...args)=>{console.log(new Date().toISOString(),line,name);return run(name,...args);};
    }
    integers(p);
    if(line>=2787)fractions(p);
    if(extensions.has(line))extend(p,line);
    else if(line>=2804){
        integerOrder(p);
        operations(p);
        if([2810,2814].includes(line))prime(p);
        else if(line>=2808&&line!==2852)order(p);
        if(line>=2816&&line!==2852){
            sums(p);
            density(p);
            if(line>=2852)bounds(p);
        }
        if(line>=2852)differences(p);
        if(line===2855)grid(p);
    }
    await solve(p);
    const raw=await closeWorksheets(q,relevant(p));
    const compact=shortenNumbers(line,raw);
    for(const part of compact)delete part.oldRows;
    return withWorksheetReadings(compact);
}
export async function updateNumbers(output,selected){
    for(const line of solvers.keys()){
        if(selected&&!selected.has(line))continue;
        const parts=await numberGuide(line);
        // Independent lemmas can be recorded in either order. Preserve the
        // order students replayed if the worksheets themselves are unchanged.
        const previous=output[line];
        if(previous?.length===parts.length){
            const byCommands=new Map(parts.map(s=>[JSON.stringify(s.commands),s]));
            const order=previous.map(s=>byCommands.get(JSON.stringify(s.commands)));
            if(byCommands.size===parts.length&&new Set(order).size===parts.length&&order.every(Boolean)){
                const tools=parts[0].tools;
                parts[0].tools=[];
                parts.splice(0,parts.length,...order);
                parts[0].tools=tools;
            }
        }
        output[line]=parts;
        console.log(line,parts.length,parts.reduce((n,s)=>n+s.commands.length,0));
        if(process.argv.includes('--stage')){
            await mkdir(temporary,{recursive:true});
            await writeFile(new URL(line+'.json',temporary),JSON.stringify(parts));
        }
    }
}
export function numberLabels(book){
    const labels={};
    for(const [line,parts] of Object.entries(book)){
        if(Number(line)<2785)continue;
        for(const sheet of parts){
            const last=sheet.commands.at(-1);
            if(last.startsWith('m '))labels[last.slice(2)]=sheet.title;
        }
    }
    return '// 引理名称与初次录制表的标题一致。\nexport const numberLabels='+JSON.stringify(labels,null,4)+';\n';
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
    const before=JSON.parse(await readFile(file,'utf8')),output={...before};
    const selected=process.argv.slice(2).filter(n=>/^\d+$/.test(n)).map(Number);
    if(process.argv.includes('--reading-records')){
        // Preserve local proof edits and worksheet order during parallel editing.
        const records={};
        for(const line of solvers.keys()){
            if(selected.length&&!selected.includes(line))continue;
            const parts=withWorksheetReadings(before[line]);
            if(parts.some((part,i)=>part!==before[line][i]))records[line]=parts;
        }
        await mkdir(new URL('../../tmp/',import.meta.url),{recursive:true});
        await writeFile(new URL('../../tmp/s9num.json',import.meta.url),JSON.stringify(records)+'\n');
        console.log('tmp/s9num.json',Object.keys(records).join(' '));
        process.exit(0);
    }
    await updateNumbers(output,selected.length?new Set(selected):null);
    if(process.argv.includes('--verify'))deepStrictEqual(output,before);
    else if(process.argv.includes('--records')){
        // Parallel chapter edits must never rewrite the shared walkthroughs.
        const records=Object.fromEntries([...solvers.keys()].filter(line=>!selected.length||selected.includes(line))
            .map(line=>[line,output[line]]));
        await mkdir(new URL('../../tmp/',import.meta.url),{recursive:true});
        await writeFile(new URL('../../tmp/num-new-records.json',import.meta.url),JSON.stringify(records)+'\n');
    }
    else if(!process.argv.includes('--stage')){
        await writeFile(file,JSON.stringify(output)+'\n');
        await writeFile(new URL('../../guided/solutions/number-labels.mjs',import.meta.url),numberLabels(output));
    }
}
