// Read the same records as the guide, after cross-question reuse.
// Lengths are editorial review signals, never pass/fail thresholds.
import {readFile} from 'node:fs/promises';
import {sections as formal,lessonFor as formalLesson} from '../../guided/content/logic/fs.mjs';
import {sections as types,lessonFor as typeLesson} from '../../guided/content/types/tt.mjs';
import {buildLibrary} from '../../guided/course/library.mjs';
import {assembleSolutions,typeSolutionFiles} from '../../guided/solutions/catalog.mjs';
import {buildContinuousGuide} from '../../guided/solutions/continuous-guide.mjs';
import {passages} from '../../guided/solutions/passages/index.mjs';

const root=new URL('../../guided/',import.meta.url);
const json=path=>readFile(new URL(path+'.json',root),'utf8').then(JSON.parse);
const [questions,rewards,raw,partials,...typeFiles]=await Promise.all([
    'data/catalog','data/rewards','content/classic-walkthroughs','solutions/types/type-partials',
    ...typeSolutionFiles.map(name=>'solutions/types/'+name)
].map(json));
const library=buildLibrary(questions,[...formal,...types],formalLesson,typeLesson);
const guide=buildContinuousGuide(library,rewards,assembleSolutions(typeFiles,partials,raw));
const byLine=new Map([...library.byId.values()].map(q=>[q.sourceLine,q]));
const length=list=>Math.max(0,...list.map(s=>s.length));
const long=list=>list.filter(s=>s.length>=300).length;
function review(line){
    const q=byLine.get(line);
    const tables=guide.records[line].sections??[];
    const commands=tables.flatMap(t=>t.commands);
    const results=tables.flatMap(t=>t.results||[]);
    // Do not count the printed conclusion of a recorded rule twice.
    const derived=results.filter(t=>!t.startsWith('录得 '));
    const spans=tables.flatMap((t,i)=>{
        const notes=passages(line,i,t);
        const starts=[...new Set([0,...notes.map(g=>g.start)])];
        return starts.map((x,k)=>(starts[k+1]??t.commands.length)-x);
    });
    return {
        line,title:q.title,group:q.kind.startsWith('t')?'类型层':line>=2785?'数系':'推理层前段',
        tables:tables.length,commands:commands.length,maxInput:length(commands),longInputs:long(commands),
        maxResult:length(derived),longResults:long(derived),maxSpan:Math.max(0,...spans)
    };
}
const all=guide.order.map(review);
if(process.argv.includes('--json'))console.log(JSON.stringify(all));
else{
    const sum=(rows,k)=>rows.reduce((n,row)=>n+row[k],0);
    for(const group of new Set(all.map(r=>r.group))){
        const rows=all.filter(r=>r.group===group&&r.tables);
        console.log(group,rows.length,'份',sum(rows,'tables'),'表',sum(rows,'commands'),'条命令',
            sum(rows,'longInputs'),'条输入和',sum(rows,'longResults'),'条推导结果达到 300 字符');
        const ranked=key=>rows.filter(r=>r[key]>0).sort((a,b)=>b[key]-a[key]).slice(0,5)
            .map(r=>r.title+'('+r[key]+')').join('、');
        console.log('最长输入',ranked('maxInput'));
        if(group!=='类型层')console.log('长推导结果最多',ranked('longResults'));
        console.log('最长连续段',ranked('maxSpan'));
    }
    console.log('没有可执行表的题目',all.filter(r=>!r.tables).map(r=>r.title).join('、'));
}
