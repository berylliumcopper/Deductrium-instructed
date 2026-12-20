import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../../guided/data/catalog.json' with {type:'json'};
import {nativeRewardGroups,nativeRewards} from '../../guided/data/economy-map.mjs';
import {collectReward,directRewardsFor,rewardFor} from '../../guided/course/economy.mjs';

const byLine = new Map(catalog.map(q=>[q.sourceLine,q]));
const directCoins = [...nativeRewards.values()].flat();
const coinAt = line => directCoins.find(coin=>coin.sourceLine===line);
const groupAt = line => nativeRewardGroups.find(group=>group.sourceLine===line);
const wallet = (entries=[],balance=0) => [[...entries],balance,0,0];
function pass(global,line,receipt='id') {
    const q=byLine.get(line);
    if (!global[0].includes(q[receipt])) global[0].push(q[receipt]);
    collectReward(global,q,false);
}
function permutations(items) {
    if (!items.length) return [[]];
    return items.flatMap((item,i)=>permutations(items.filter((_,j)=>i!==j))
        .map(rest=>[item,...rest]));
}

test('each native money tile occupies one primary binding and indexes every eligible proof',()=>{
    assert.equal(directCoins.length,265);
    assert.equal(new Set([...directCoins,...nativeRewardGroups].map(coin=>coin.id)).size,267);
    for (const [main,coins] of nativeRewards) for (const coin of coins) {
        assert.equal(coin.lines[0],main);
        assert.equal(new Set(coin.lines).size,coin.lines.length);
        for (const line of coin.lines) {
            assert(byLine.has(line));
            assert(directRewardsFor(line).includes(coin));
            assert(directRewardsFor(byLine.get(line)).includes(coin));
        }
    }
    assert.deepEqual(coinAt(39).lines,[38]);
    assert.deepEqual(coinAt(714).lines,[712,713]);
    assert.deepEqual(coinAt(760).lines,[757,733]);
    assert.deepEqual(coinAt(762).lines,[761,763]);
    assert.deepEqual(coinAt(1358).lines,[1356,1359]);
    assert.deepEqual(coinAt(593).lines,[575,594]);
    assert.deepEqual(coinAt(239).lines,[237]);
    assert.deepEqual(coinAt(936).lines,[934]);
    assert.deepEqual(coinAt(1142).lines,[1134]);
    assert.deepEqual(coinAt(1600).lines,[1599,1597]);
    assert.deepEqual(new Set(coinAt(1521).lines),new Set([1512,1520,1522,1523]));
    assert.deepEqual(coinAt(91).lines,[82]);
});

test('shared rewards pay once in either order and keep each exclusive reward',()=>{
    const shared=coinAt(1358);
    for (const order of [[1356,1359],[1359,1356]]) {
        const global=wallet();
        const [first,second]=order;
        assert.equal(rewardFor(byLine.get(first)).amount,8e6);
        pass(global,first);
        assert.equal(global[1],8e6);
        assert.equal(rewardFor(byLine.get(second),global[0]).amount,4e6);
        pass(global,second);
        for (const line of order) {
            pass(global,line);
            assert.equal(rewardFor(byLine.get(line),global[0]),null);
        }
        assert.equal(global[1],12e6);
        assert.equal(global[0].filter(id=>id===shared.id).length,1);
    }

    const imported=wallet([shared.id],17);
    pass(imported,1359);
    pass(imported,1356);
    assert.equal(imported[1],17+8e6);

    const named=directRewardsFor(229).find(coin=>coin.hash);
    assert(named?.hash);
    assert.equal(rewardFor(byLine.get(229),[named.hash]),null);
    const original=wallet([named.hash],17);
    pass(original,229);
    assert.equal(original[1],17);
});

test('all three keys include their approach proofs, paid once in every key order',()=>{
    const group=groupAt(695);
    assert.deepEqual(group.requirements.map(part=>part.lines),[[326],[371],[418,678],[682,684],[686],[687,689]]);
    for (const second of [418,678]) for (const third of [687,689]) {
        for (const order of permutations([371,second,third])) {
            const global=wallet([326,682,686].map(line=>byLine.get(line).id));
            let directTotal=0;
            for (const [i,line] of order.entries()) {
                directTotal+=rewardFor(byLine.get(line),global[0])?.amount??0;
                pass(global,line);
                assert.equal(global[1],directTotal+(i===2?1000:0),order.join(' -> '));
            }
            for (const line of group.lines) pass(global,line);
            assert.equal(global[0].filter(id=>id===group.id).length,1);
        }
    }
    const incomplete=wallet();
    for (const line of [418,678,687,689]) pass(incomplete,line);
    assert(!incomplete[0].includes(group.id));
});

test('legacy save flags and proof hashes can satisfy the same combination',()=>{
    const group=groupAt(695);
    const flags=['I1','I1','I2','I3','I3','I3'];
    assert.deepEqual(group.requirements.map(part=>part.legacyFlag.id),flags);
    const hashes=group.requirements.map(part=>part.legacyFlag.hash);
    assert(hashes.every(Boolean));
    for (const receipts of [flags,hashes]) {
        const global=wallet(receipts,17);
        collectReward(global,byLine.get(687),false);
        collectReward(global,byLine.get(418),false);
        assert.equal(global[1],17+group.amount+(rewardFor(687)?.amount??0)+(rewardFor(418)?.amount??0));
        assert.equal(global[0].filter(id=>id===group.id).length,1);
    }

    const mixed=wallet([hashes[0],...[418,684,686].map(n=>byLine.get(n).hash)],17);
    assert(!mixed[0].includes(group.id));
    pass(mixed,687,'hash');
    assert(mixed[0].includes(group.id));
    const claimed=wallet([...hashes,group.id],17);
    pass(claimed,687);
    assert.equal(claimed[1],17+(rewardFor(687)?.amount??0));
});

test('Peano combination still requires all five tasks or the original receipt',()=>{
    const group=groupAt(622);
    assert.deepEqual(group.lines,[542,609,613,616,618]);
    const global=wallet();
    for (const line of [618,609,542,616]) pass(global,line,'hash');
    assert(!global[0].includes(group.id));
    pass(global,613);
    assert(global[0].includes(group.id));

    const q=byLine.get(542);
    const original=wallet([group.legacyFlag.hash],17);
    collectReward(original,q,false);
    collectReward(original,q,false);
    assert.equal(original[1],17+(rewardFor(q)?.amount??0)+group.amount);
});
