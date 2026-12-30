import {electives,offers} from './model.mjs';
import {answers,borrowedNotes} from './answers.mjs';
import {trials} from './trials.mjs';
import {loadKit} from '../engine/algebra/kit.js';
import {RuleParser} from '../engine/fs/metarule.js';
import {ASTParser} from '../engine/tt/astparser.js';
import {typeDefinitionName} from '../solutions/continuous-type.mjs';

const parser=new ASTParser();

// Assemble the same independent proof printed in the walkthrough. Demos
// and alternative derivations are not prerequisites of the exercise.
export async function optionalPlan(line,permissions){
    const q=electives.find(item=>item.sourceLine===line);
    const answer=q&&(answers[q.id]??trials[q.id]);
    if(!answer)throw Error('找不到所选题目的攻略。');
    const plan={q,formal:!q.kind.startsWith('t'),tools:answer.tools};
    const prefix=(answer.prior??[]).flatMap(part=>part.blocks);
    if(!plan.formal){
        const rows=[...prefix,q.setup,...borrowedNotes(answer).map(part=>part.rows),...answer.blocks].flat();
        plan.units=rows.map(command=>({command,name:typeDefinitionName(parser.parse(command))}));
        return plan;
    }
    let blocks=[...prefix,...answer.blocks];
    if(q.option==='algebra'){
        const kit=offers.find(o=>!o.poly&&q.requires.includes(o.id)),names=permissions.kit;
        if(!kit||!names)throw Error('请先取得本题所需的运算律包。');
        // A previously occupied name is disambiguated by addKit. Rewrite
        // just the rule references, including inside compound metarules.
        // Reconstruct it from the same published proof, never from a save.
        const used=new Set(),rules=new RuleParser();
        function rewrite(tree){
            if(tree.length>1)tree.slice(1).forEach(rewrite);
            else if(Object.hasOwn(names,tree[0])){
                used.add(tree[0]);
                tree[0]=names[tree[0]];
            }
        }
        blocks=blocks.map(block=>block.map(command=>command.replace(/^d (\S+)/,(_,name)=>{
            const tree=rules.parse(name);
            rewrite(tree);
            return 'd '+rules.stringify(tree);
        })));
        const records=await loadKit(kit.domain,used);
        plan.kit=new Map();
        for(const law of used){
            const name=names[law];
            if(!records[law]||!permissions.rules.includes(name))throw Error('找不到运算律「'+law+'」。');
            plan.kit.set(name,records[law]);
        }
    }
    plan.units=blocks.map(commands=>({sheet:{commands}}));
    return plan;
}
