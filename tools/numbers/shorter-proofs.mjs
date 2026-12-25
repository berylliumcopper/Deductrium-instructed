import {ASTParser} from '../../guided/engine/fs/astparser.js';
import {initFormalSystem} from '../../guided/engine/fs/initial.js';
import {RuleParser} from '../../guided/engine/fs/metarule.js';
import {Unlocks} from '../../guided/engine/unlocks.js';
import {FSGui} from '../../guided/engine/fs/gui.js';
import {shortForms} from '../../guided/solutions/number-short-forms.mjs';
import {worksheetReadings} from './worksheet-readings.mjs';

// The closed worksheets use full, previously proved theorems as inputs of
// ...Given. Keep these signatures (and the order of all the binders) intact.
// A helper has its own ordinary worksheet, inserted just before its first use.
const parser=new ASTParser(),rules=new RuleParser();
const tight=ast=>parser.stringifyTight(ast);
const needed=['hyp','macro','1st','midt','mvt','mcvt','mct','mcmt','.prop','.1st','dE'];
const count=['','','两','三','四','','六'];

function prepare(){
    const {fs,arrD}=initFormalSystem(false);
    const gui=Object.assign(Object.create(FSGui.prototype),{
        formalSystem:fs,deductions:arrD,metarules:[],skipRendering:true,cmd:{}
    });
    const unlock=Object.assign(new Unlocks(),{fsGui:gui,rewards:needed});
    for(const tool of needed)unlock.grant(tool);

    const helpers=new Map();
    function record(name,title,why,hyps,steps){
        fs.propositions=[];
        const commands=[],results=[];
        for(const hyp of hyps){
            fs.addHypothese(parser.parse(hyp));
            const value=tight(fs.propositions.at(-1).value);
            commands.push('hyp '+value);
            results.push(value);
        }
        for(const [id,refs,...terms] of steps){
            if(!gui.getDeduction(id))throw Error('未解锁 '+id);
            const index=fs.deduct({deductionIdx:id,conditionIdxs:refs,replaceValues:terms.map(x=>parser.parse(x))});
            commands.push(['d',id,...refs,...terms].join(' '));
            results.push(tight(fs.propositions[index].value));
        }
        fs.addMacro(name,'录制*');
        gui.addToDeductions(name);
        const statement=tight(fs.deductions[name].value);
        commands.push('m '+name);
        results.push('录得 '+statement);
        helpers.set(name,{title,why,statement,commands,results});
    }

    for(const n of [2,3,4]){
        const vars=['$x1','$x2','$x3','$x4'].slice(0,n),terms=['$a','$b','$c','$d'].slice(0,n);
        // An early argument must stay free of every remaining binder.
        // The kernel still checks #rp for capture *inside* the body.
        const guard=(arg,i)=>i===n-1?arg:'#nf('+[arg,...vars.slice(i+1)].join(',')+')';
        const all=vars.map((v,i)=>'V'+guard(v,i)+':').join('')+'$P';
        record('bAt'+n,'依次代入'+count[n]+'个变量',
            '把 '+terms.join('、')+' 依次代入 '+vars.join('、')+'。例如从 ∀x∀y 的式子出发，若要给 x 代入含自由变量 y 的项，先用 v.Vcn 给内层的 y 换名，否则 y 会被这个量词约束。',
            [all],terms.map((arg,i)=>['<a4',[i],guard(arg,i)]));

        const hs=['$A','$B','$C','$D'].slice(0,n);
        record('bUse'+n,'用'+count[n]+'个前提推出结论',
            '第一行给出连写的蕴涵。先用 $A 消去最外层的箭头，余下的式子以 $B 为前件。按 '+hs.join('、')+' 的顺序逐次用 mp，最后得到 $Z。',
            [[...hs,'$Z'].join('>'),...hs],hs.map((_,i)=>['mp',[i?n+i:0,i+1]]));
    }
    record('bIn1','从成员证明读出代入项',
        '例如已知每个有理数 x 都满足 P(x)，又有 a+b∈Q。第二行同时给出代入项 a+b 和它属于 Q 的证明。先代入，再用 mp 得到 P(a+b)。',
        ['V$x:(($x@#nf($S,$x))>$P)','$a@#nf($S,$x)'],
        [['<a4',[0],'$a'],['mp',[2,1]]]);
    record('bIn2','用同一数集里的两个元素代入',
        '给定 a∈Q 和 b∈Q，可以把有理数加法的封闭性用于 a、b，得到 a+b∈Q。两行成员证明的顺序决定谁代入 x、谁代入 y。#nf 要求集合不依赖 x、y，且代入 x 的项没有自由的 y。',
        ['V#nf($x,$y):V$y:((#nf($x,$y)@#nf($S,$x,$y))>(($y@#nf($S,$x,$y))>$P))',
            '#nf($a,$y)@#nf($S,$x,$y)','$b@#nf($S,$x,$y)'],
        [['<a4',[0],'#nf($a,$y)'],['<a4',[3],'$b'],['mp',[4,1]],['mp',[5,2]]]);
    record('bLift2','在两个全称量词下引用引理',
        '设 $P 已经成立，且 i、j 都不在其中自由出现。<a6 先加内层的 ∀j，u 再加外层的 ∀i。录好后按外到内的顺序输入 i、j 就能得到 ∀i∀j $P。',
        ['#nf($P,$i,$j)'],[['u<a6',[0],'$j','$i']]);
    for(const n of [4,6]){
        const xs=['$i','$j','$k','$l','$m','$n'].slice(0,n);
        record('bLift'+n,'在'+count[n]+'个全称量词下引用引理',
            '把已证引理 $P 带到 '+xs.join('、')+' 的全称量词下。先加最外面的两个量词，再用 vv 在它们里面补上其余量词。#nf 要求这些变量都不在 $P 中自由出现。',
            ['#nf($P,'+xs.join(',')+')'],[['bLift2',[0],...xs.slice(0,2)],['vvbLift'+(n-2),[1],...xs.slice(2)]]);
    }
    for(const n of [3,4]){
        const xs=['$x1','$x2','$x3','$x4'].slice(0,n);
        const guard=(v,rest)=>rest.length?'#nf('+[v,...rest].join(',')+')':v;
        const terms=['$a','$b','$c','$d'].slice(0,n).map((v,i)=>guard(v,xs.slice(i+1)));
        const vars=xs.map((x,i)=>guard(x,xs.slice(i+1)));
        const member=v=>'('+v+'@'+guard('$S',xs)+')';
        const all=vars.map(v=>'V'+v+':').join('')+'('+[...xs.map((v,i)=>member(guard(v,xs.filter(x=>x!==v)))),'$P'].join('>')+')';
        record('bIn'+n,'用同一数集里的'+count[n]+'个元素代入',
            (n===3?'例如加法结合律要用到 a、b、c 都是有理数。':'例如比较两对整数坐标，要先知道四个坐标都是自然数。')+
            '每条成员证明同时给出一个代入项和它所属的集合。用 bAt'+n+' 按顺序代入，再用 bUse'+n+' 提供成员证明。若前面的项含有后面将绑定的自由变量，先给量词换名。',
            [all,...terms.map(member)],[['bAt'+n,[0],...terms],['bUse'+n,[n+1,...terms.map((_,i)=>i+1)]]]);
    }
    record('bOpenWitness','从存在式读出见证的条件',
        '已有 ∃x P(x)，接下来要对任意满足 P 的 x 做推理。用 v.i 写出 ∀x(P(x)→P(x))。这里的存在式只用来读出 x 和 P，真正用它得出结论要等到 bCloseWitness。后面的 vc 前缀表示在这个量词和条件内推理。',
        ['E$x:$P'],[['v.i',[],'$x','$P']]);
    record('bWithWitness','在见证的条件下引用已知事实',
        '第一行给出 ∀x(P(x)→P(x))，所以不用重抄 P。第二行给出已证的 B。只要 x 不在 B 中自由出现，u<a1 就能推出 ∀x(P(x)→B)。例如取分数代表时，分数属于 Q 这件事与选哪一个代表无关。',
        ['V$x:($P>$P)','#nf($B,$x)'],[['u<a1',[1],'$x','$P']]);
    record('bCloseWitness','消去不再出现在结论里的见证',
        '已经证明 ∀x(P(x)→B)，还有 ∃x P(x)。先用一阶定理包的 .Emp 得到 ∃x B。检查 x 在 B 中没有自由出现后，用 .Ee 得到 B。两层见证就从最里面那一层开始收回。',
        ['V$x:($P>#nf($B,$x))','E$x:$P'],[['.Emp',[0,1]],['.Ee',[2]]]);
    record('bAssuming','在同一假设下引用已知事实',
        '第一行的 P→P 标出了要保留的假设。已知 B 时，<a1 给出 P→B。把 P→P 的行号和 B 的行号交给这条规则，就不必再输入一次 P。',
        ['$P>$P','$B'],[['<a1',[1],'$P']]);
    for(const name of ['mdt','met','a7','a8','dZop'])unlock.grant(name);
    for(const type of ['Z','Q']){
        const integer=type==='Z',left=integer?'N':'Z',right=integer?'N':'Z\\{+0}';
        const set=left+'X('+right+')';
        const name='bRead'+type;
        record(name,integer?'读出整数代表的两个坐标':'读出分数代表的分子和分母',
            (integer?'已知 t 是自然数对，Z(t)=a。':'已知 t 的第一项是整数，第二项是非零整数，Q(t)=a。')+
            '由 .X 得 t=(Pr1(t),Pr2(t))。在 '+type+'(t) 中换回这对坐标，得到 '+type+'((Pr1(t),Pr2(t)))=a。把等式和两个坐标的成员条件一起保存，换一个代表时就能直接取用。',
            ['$t@('+set+')&'+type+'($t)=$a'],[
                ['.X',[],'$t',left,right],['.&1',[0]],['<<.<>1',[1,2]],['.&1',[3]],
                ['a7',[],type+'($t)'],['<<a8',[4,5],'-1'],['.=s',[6]],['.&2',[0]],['.=t',[7,8]],
                ['.&2',[3]],['.&',[9,10]]
            ]);
    }
    return {helpers,arities:new Map(Object.entries(fs.deductions).map(([k,d])=>[k,d.conditions.length]))};
}

// Special case of <a4 followed by mp. A membership fact determines
// the actual term, so the reader need only supply its row number.
function memberSource(rows,results,head,n){
    let source=head;
    for(let i=0;i<n;i++){
        source=rows[source.refs[0]];
        if(source.uses!==1||source.rule!=='<a4'||source.scope!==head.scope)return;
    }
    return sameDomain(source,results,n)?source:undefined;
}

function sameDomain(source,results,n){
    const input=source.refs[0];
    let body=parser.parse(results[input]);
    for(const frame of source.scope)body=body.nodes[1];
    const vars=[];
    for(let i=0;i<n;i++){
        if(body.name!=='V')return;
        vars.push(body.nodes[0].name);
        body=body.nodes[1];
    }
    let domain;
    for(const v of vars){
        if(body.name!=='>')return;
        const [premise,rest]=body.nodes;
        if(premise.name!=='@'||premise.nodes[0].name!==v)return;
        const set=premise.nodes[1].name;
        if(!/^[NZQR]$/.test(set)||domain&&domain!==set)return;
        domain=set;
        body=rest;
    }
    return true;
}

// A literal 0, 1 or 7 can also be a substitution term. Count the actual
// premises of a rule rather than rewriting numeric tokens indiscriminately.
function arity([op,...args],sizes){
    if(!args.length){
        if(op==='#')return 1;
        if(!sizes.has(op))throw Error('缺少推理规则 '+op);
        return sizes.get(op);
    }
    if(op===':')return args.reduce((n,arg)=>n+arity(arg,sizes),1-args.length);
    return arity(args[0],sizes)+(op==='<'?1:op==='>'?-1:0);
}

function readRows(part,sizes){
    const rows=[];
    for(const [i,cmd] of part.commands.entries()){
        const [op,id,...args]=cmd.split(' ');
        const n=op==='d'&&args.some(s=>/^\d+$/.test(s))?arity(rules.parse(id),sizes):0;
        const refs=args.slice(0,n).map(Number);
        if(refs.length!==n||refs.some(j=>!rows[j]))throw Error(part.title+' / '+cmd);
        for(const j of refs)rows[j].uses++;
        const scope=id.match(/^[vc]*/)[0];
        rows.push({i,op,id,scope,rule:id.slice(scope.length),refs,terms:args.slice(n),uses:0});
    }
    return rows;
}

// Combine a chain only up to the first result also read by another step.
// Keep the final line at its original position, even for non-adjacent steps.
function shortenTable(part,sizes,insert){
    const rows=readRows(part,sizes);
    const removed=new Set();
    for(const tail of rows.toReversed()){
        if(removed.has(tail.i)||tail.op!=='d')continue;
        const {rule,scope}=tail;
        if(!['mp','<a4','<a6','<a1'].includes(rule))continue;
        const chain=[tail];
        let head=tail;
        while(chain.length<(rule==='<a6'?7:4)){
            const prev=rows[head.refs[0]];
            if(prev.uses!==1||prev.op!=='d')break;
            if(rule==='<a6'||rule==='<a1'){
                if(prev.rule!=='<a6'&&prev.rule!=='<a1')break;
                if(head.scope!==prev.scope+(prev.rule==='<a6'?'v':'c'))break;
                if(rule==='<a6'&&prev.rule!=='<a6')break;
                if(rule==='<a1'&&chain.length===2)break;
            }else if(prev.scope!==scope||prev.rule!==rule)break;
            head=prev;
            chain.unshift(prev);
        }
        const n=chain.length;
        const member=rule==='mp'&&n<=2&&memberSource(rows,part.results,head,n);
        if(n===1&&!member)continue;
        let name,helper;
        let terms=chain.flatMap(r=>r.terms);
        const refs=[head.refs[0]];
        if(rule==='mp'){
            name=helper=(member?'bIn':'bUse')+n;
            refs.push(...chain.map(r=>r.refs[1]));
            if(member){
                refs[0]=member.refs[0];
                if(n===2)chain.unshift(rows[head.refs[0]]);
                chain.unshift(member);
            }
        }else if(rule==='<a4'){
            name=helper='bAt'+n;
        }else if(rule==='<a1'){
            name=head.rule==='<a6'?'u<a1':':<a1,<a1';
        }else{
            helper='bLift'+(n-n%2);
            name=(n%2?'u':'')+helper;
        }
        const id=head.scope+name;
        if(['d',id,...refs,...terms].join(' ').length>96)continue;
        if(helper)insert(helper);
        for(const step of chain.slice(0,-1))removed.add(step.i);
        Object.assign(tail,{id,refs,terms});
    }
    if(!removed.size)return part;
    return writeRows(part,rows,removed);
}

function writeRows(part,rows,removed){
    const oldRows=Array(rows.length).fill(null),commands=[],results=[];
    for(const {i,op,id,refs,terms} of rows){
        if(removed.has(i))continue;
        oldRows[i]=commands.length;
        const inputs=refs.map(j=>{
            if(oldRows[j]===null)throw Error('引用了已删行 '+j+' / '+part.title);
            return oldRows[j];
        });
        commands.push(op==='d'?['d',id,...inputs,...terms].join(' '):part.commands[i]);
        results.push(part.results[i]);
    }
    return {...part,commands,results,oldRows};
}


// Keep each witness local. A line of the form ∀x(P→P) carries both the
// binder and its condition. Only reuse it under exactly the same outer
// binders and assumptions. Compare the complete formulas, not variable names.
function useWitnessRules(part,sizes,insert){
    const rows=readRows(part,sizes),removed=new Set(),known=new Map();
    function find(i,scope,kind){
        const root=parser.parse(part.results[i]);
        let node=root;
        for(const op of scope){
            if(node.name!==(op==='v'?'V':'>'))return;
            node=node.nodes[1];
        }
        if(kind==='exists'){
            if(node.name!=='V'||node.nodes[1].name!=='>')return;
            node.name='E';
            node.nodes[1]=node.nodes[1].nodes[0];
        }else{
            if(kind==='witness'){
                if(node.name!=='V')return;
                node=node.nodes[1];
            }
            if(node.name!=='>')return;
            node.nodes[1]=node.nodes[0];
        }
        return known.get(tight(root));
    }
    for(const row of rows){
        const {i,scope,rule,refs,terms}=row;
        const use=(name,...inputs)=>{
            insert(name);
            Object.assign(row,{id:scope+name,refs:inputs,terms:[]});
        };
        if(rule==='bUse3'||rule==='bUse4'){
            const at=rows[refs[0]],n=refs.length-1;
            if(at.rule==='bAt'+n&&at.scope===scope&&at.uses===1&&sameDomain(at,part.results,n)){
                removed.add(at.i);
                use('bIn'+n,at.refs[0],...refs.slice(1));
            }
        }else if(rule==='.Ee'){
            const emp=rows[refs[0]];
            if(emp.rule==='.Emp'&&emp.scope===scope&&emp.uses===1){
                removed.add(emp.i);
                use('bCloseWitness',...emp.refs);
            }
        }else if(rule==='.i'&&scope.endsWith('v')){
            const outer=scope.slice(0,-1);
            const ex=find(i,outer,'exists');
            if(ex!==undefined){
                insert('bOpenWitness');
                Object.assign(row,{id:outer+'bOpenWitness',refs:[ex],terms:[]});
            }
        }else if(rule==='u<a1'){
            const condition=find(i,scope,'witness');
            if(condition!==undefined)use('bWithWitness',condition,refs[0]);
        }else if(rule==='<a1'&&scope.endsWith('v')){
            const lift=rows[refs[0]],outer=scope.slice(0,-1);
            if(lift.rule==='<a6'&&lift.scope===outer&&lift.uses===1){
                const condition=find(i,outer,'witness');
                if(condition!==undefined){
                    removed.add(lift.i);
                    insert('bWithWitness');
                    Object.assign(row,{id:outer+'bWithWitness',refs:[condition,...lift.refs],terms:[]});
                }
            }
        }
        if(row.id===scope+'<a1'&&terms[0].length>12){
            const condition=find(i,scope,'condition');
            if(condition!==undefined)use('bAssuming',condition,refs[0]);
        }
        known.set(part.results[i],i);
    }
    return writeRows(part,rows,removed);
}

// Once a representative t is fixed we need only the two membership facts
// and the equality. Keep the entire surrounding witness scope in each row.
// Identify those outputs by formula, independently of the order in which
// the individual exercises evaluate the projections.
function readRepresentatives(part,sizes,insert){
    if(!part.commands.some(c=>/^d (vc)+\.X /.test(c)))return part;
    const rows=readRows(part,sizes),removed=new Set();
    const results=part.results.slice();
    for(const {i,scope,rule,terms} of rows){
        if(rule!=='.X'||!scope||rows[i-1]?.rule!=='bOpenWitness')continue;
        const [t,left,right]=terms.slice(-3);
        const type=left==='N'&&right==='N'?'Z':left==='Z'&&right==='Z\\{+0}'?'Q':null;
        if(!type)continue;
        const root=parser.parse(results[i-1]);
        let body=root;
        for(const ch of scope)body=body?.nodes?.[1];
        if(body?.name!=='&'||body.nodes[1].name!=='=')continue;
        const a=tight(body.nodes[1].nodes[1]);
        if(tight(body)!==tight(parser.parse(t+'@('+left+'X('+right+'))&'+type+'('+t+')=('+a+')')))continue;
        function under(formula){
            Object.assign(body,parser.parse(formula));
            return tight(root);
        }
        const equal=type+'((Pr1('+t+'),Pr2('+t+')))=('+a+')';
        const first='Pr1('+t+')@'+left,second='Pr2('+t+')@('+right+')';
        const pair='('+first+')&('+second+')';
        const fields=results.indexOf(under(pair),i);
        const one=results.indexOf(under(first),i),two=results.indexOf(under(second),i);
        const forward=results.indexOf(under(equal),i);
        const reverse=results.indexOf(under('('+a+')='+type+'((Pr1('+t+'),Pr2('+t+')))'),i);
        const eq=forward<0?reverse:reverse<0?forward:Math.min(forward,reverse);
        if(Math.min(one,two,fields,eq)<0)continue;
        if(fields>=Math.min(one,two)||rows[one].rule!=='.&1'||rows[two].rule!=='.&2'||
            rows[one].refs[0]!==fields||rows[two].refs[0]!==fields)continue;
        const end=Math.max(eq,one,two);
        if(rows.slice(i,end+1).some(row=>row.scope!==scope))continue;
        const keep=new Set([fields,one,two,eq]);
        // The new first row replaces .X and has a different conclusion.
        // Nothing outside the block may read that or any discarded row.
        if(keep.size!==4||keep.has(i)||eq===reverse&&(eq<=i+1||keep.has(eq-1)))continue;
        if(rows.slice(end+1).some(row=>row.refs.some(j=>j>=i&&j<=end&&!keep.has(j))))continue;
        keep.add(i);
        const name='bRead'+type;
        insert(name);
        const use=(j,id,ref)=>Object.assign(rows[j],{id:scope+id,terms:[],refs:[ref]});
        use(i,name,i-1);
        results[i]=under('('+equal+')&('+pair+')');
        use(fields,'.&2',i);
        if(eq===reverse){
            keep.add(eq-1);
            use(eq-1,'.&1',i);
            results[eq-1]=under(equal);
            use(eq,'.=s',eq-1);
        }else use(eq,'.&1',i);
        for(let j=i;j<=end;j++)if(!keep.has(j))removed.add(j);
    }
    return writeRows({...part,results},rows,removed);
}

// Fold the final deduction and the split of its local conditions into a
// single metarule. Leave the imported closed proofs and their bLift rows
// separate: applying v to a closed proof can expand its entire ancestry.
function combineSteps(part,sizes){
    const record=part.commands.at(-1).match(/^m (b\w+)$/)?.[1];
    if(!record||shortForms[record]||worksheetReadings[record]||/\bp\d+/.test(part.why))return part;
    const rows=readRows(part,sizes),removed=new Set();
    for(let i=1;i<rows.length;i++){
        const first=rows[i-1],row=rows[i];
        const {rule,scope,refs}=row;
        if(first.op!=='d'||row.op!=='d'||refs[0]!==first.i||first.uses!==1)continue;
        const prefix=first.scope;
        let id,terms;
        if(scope===prefix&&/^v+$/.test(scope)&&/^>b\w+Given$/.test(first.rule)&&
            /^(?:bSplit\d+|\.&m1)$/.test(rule)){
            id=':'+first.id+','+row.id;
            terms=first.terms;
        }else if(record.endsWith('Given')){
            // Apply five to seven antecedents, or bring a fact under a pair
            // of local assumptions. Only join adjacent, single-use rows.
            if(scope===prefix&&rule==='bUse4'&&/^(?:mp|bUse[23])$/.test(first.rule)){
                id=scope+':'+first.rule+',bUse4';
                terms=[];
            }else if(scope===prefix+'v'&&rule===':<a1,<a1'&&first.rule==='<a6'){
                id=prefix+'u:<a1,<a1';
                terms=[...first.terms,...row.terms];
            }else if(scope===prefix&&rule==='.=r@'&&first.rule==='a7'){
                id=scope+':a7,.=r@';
                // The premise of .=r@ already determines the outer scope.
                terms=first.terms.slice(-1);
            }else if(scope===prefix&&rule==='mp'&&first.rule==='.|m'){
                id=scope+'<.|m';
                terms=[];
            }else if(scope+'vc'===prefix&&rule==='bCloseWitness'&&first.rule==='bCloseWitness'){
                id=scope+':vcbCloseWitness,bCloseWitness';
                terms=[];
            }
        }
        if(!id)continue;
        const inputs=[...first.refs,...refs.slice(1)];
        if(['d',id,...inputs,...terms].join(' ').length>96)continue;
        removed.add(first.i);
        Object.assign(row,{id,refs:inputs,terms});
        i++; // Two consecutive witness eliminations are one pair, never a chain.
    }
    return removed.size?writeRows(part,rows,removed):part;
}

let kit;
export function shortenNumbers(line,parts){
    if(line<2785||!parts.some(p=>p.commands.at(-1).endsWith('Given')))return parts;
    const available=new Set(parts[0].tools?.flat());
    if(!needed.every(tool=>available.has(tool)))return parts;
    kit??=prepare();
    const sizes=new Map(kit.arities),out=[],added=new Set();
    function insert(name){
        if(added.has(name))return;
        if(name==='bLift6')insert('bLift4');
        if(name==='bLift4')insert('bLift2');
        added.add(name);
        out.push(structuredClone(kit.helpers.get(name)));
    }
    for(const part of parts){
        const next=shortenTable(part,sizes,insert);
        const scoped=useWitnessRules(next,sizes,insert);
        const local=readRepresentatives(scoped,sizes,insert);
        out.push(combineSteps(local,sizes));
        const last=part.commands.at(-1);
        if(last.startsWith('m '))sizes.set(last.slice(2),part.commands.filter(c=>c.startsWith('hyp ')).length);
    }
    return out;
}
