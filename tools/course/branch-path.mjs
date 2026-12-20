import assert from 'node:assert/strict';
import {planGuideRoute} from '../../guided/solutions/proof-route.mjs';
import {allTolls,gateReady} from '../../guided/course/economy.mjs';

// Hold back the last proof on K or an interior step of L. The wallet
// must already cover 198, otherwise a rejection would be ambiguous.
export function branchPath({library,catalog,rewards,solutions},exit){
    const automatic=allTolls.find(g=>g.sourceLine===198);
    const last=exit===153?290:191;
    // All proceeds come from the opening and propositional chapter.
    // 49 and 80 replace the first two tolls. Leave 51 for a fresh test.
    const order=[57,37,38,40,49,45,82,86,80,111,208,219,84,246,250,253,252,255,
        257,262,226,229,237,241,242,243,232,233,260,264,
        116,120,117,129,287,288,289,
        ...(exit===153?[153]:[122,125,177,179,181,183,185,187,189,193,290])];
    const written=Object.fromEntries(order.map(n=>[n,solutions[n]]));
    const path=planGuideRoute({library,catalog,rewards,solutions:written,order});
    assert.deepEqual(path.blocked.map(b=>b.sourceLine),[],'命题章内筹款并通过前置练习');
    assert.deepEqual(new Set(path.state.done),new Set(order));
    assert.equal(path.steps.flatMap(s=>s.purchases).filter(g=>g.id==='shortcut:272').length,1);
    const pack=path.steps.find(s=>s.purchases.some(g=>g.id==='shortcut:272'));
    assert.deepEqual([pack.sourceLine,pack.balanceBefore,pack.balanceBeforeProof],[116,101,0]);
    assert(path.state.balance>=automatic.cost,'应在最后一题前付得起自动推理');
    assert(!path.state.tools.includes('mcpt'));
    const done=new Set(path.state.done);
    assert(!gateReady(automatic,done));
    done.add(last);
    assert(gateReady(automatic,done));
    return {...path,last,automatic};
}
