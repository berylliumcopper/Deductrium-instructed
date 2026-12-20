import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {theoremPacks,packsFor} from '../../guided/course/pack-access.mjs';
import {walkthroughPacksFor} from '../../guided/content/logic/theorem-packs.mjs';
import {account,tolls,shortcuts,buyToll} from '../../guided/course/economy.mjs';
import {unlocksAfter} from '../../guided/course/proof-unlocks.mjs';
import {toolsFor} from '../fixtures/proof-fixture-tools.mjs';
import {Unlocks} from '../../guided/engine/unlocks.js';
import {context, replay} from '../fixtures/fs-fixtures.mjs';

const load = async name => JSON.parse(await readFile(new URL('../../guided/data/' + name + '.json', import.meta.url), 'utf8'));
const [catalog, rewards] = await Promise.all([load('catalog'), load('rewards')]);
const index = rows => new Map(rows.flatMap(row=>[[row.id,row],[row.hash,row]]));
const byId = index(catalog), rewardsById = index(rewards);
const byLine = new Map(catalog.map(q=>[q.sourceLine,q]));
const ids = theoremPacks.map(pack => pack.id);
const expectedRoutes={'.prop':[326,371,418,678,682,684,686,687,689],'.1st':[363,385,402,390,391,392,393,397,398],'.zfc':[460,494],'kit+*':[722,757,763]};
assert.deepEqual(new Set(rewards.filter(r => r.title.includes('礼包')).map(r => r.id)), new Set(ids));

for (const q of catalog) {
    const tools = toolsFor(q);
    assert(!ids.some(id => tools.includes(id)), 'Selecting a task supplied a pack: ' + q.id);
    assert(walkthroughPacksFor(q).every(id => ids.includes(id)));
}

const opening = byId.get('aa');
assert(!unlocksAfter(opening,new Set([opening.sourceLine])).some(tool=>ids.includes(tool)));
function verifyPurchase(gate,flags){
    const global=[[...flags],gate.cost,0,0];
    const short=[[...flags],gate.cost-1,0,0];
    assert.throws(()=>buyToll(short,'survival',gate.id,rewardsById,byId),/不足/);
    assert.deepEqual(short,[[...flags],gate.cost-1,0,0]);
    assert(buyToll(global,'survival',gate.id,rewardsById,byId));
    const state=account(global,rewardsById,byId);
    assert.deepEqual([state.amount,state.spent,global[3]],[0,gate.cost,1]);
    assert(state.paidTolls.includes(gate.id));
    assert(!buyToll(global,'survival',gate.id,rewardsById,byId));
}
for (const pack of theoremPacks) {
    assert.equal(rewards.find(r => r.name === pack.id)?.sourceLine, pack.sourceLine);
    assert.deepEqual(pack.lines,expectedRoutes[pack.id]);
    assert.equal(pack.line,pack.id==='.1st'?397:pack.id==='.prop'?687:pack.lines[0]);
    const gate=tolls.find(g=>g.grants.includes(pack.id));
    const shortcut=shortcuts.find(g=>g.grants.includes(pack.id));
    assert.equal(pack.fee,gate);
    assert.equal(pack.shortcut,shortcut);
    for(const line of pack.lines){
        const q=byLine.get(line);
        assert.deepEqual(packsFor(q),[pack]);
        assert(!unlocksAfter(q,new Set()).includes(pack.id));
        assert.equal(unlocksAfter(q,new Set([line])).includes(pack.id),!gate&&!pack.route);
    }
    if(gate){
        assert(['.zfc','kit+*'].includes(pack.id));
        assert.equal(pack.title,gate.title);
        assert.equal(gate.cost,5000);
        assert.deepEqual(gate.after,pack.lines.slice(0,1));
        assert.deepEqual(gate.afterAny??[],pack.lines.slice(1));
        const unqualified=[[byLine.get(761).id],5000,0,0];
        assert.throws(()=>buyToll(unqualified,'survival',gate.id,rewardsById,byId),/前置/);
        assert.deepEqual(unqualified,[[byLine.get(761).id],5000,0,0]);
        for(const line of pack.lines)verifyPurchase(gate,[byLine.get(line).hash]);
    }else{
        const [line,tool]=pack.id==='.prop'?[272,undefined]:[401,'1st'];
        assert.equal(shortcut.sourceLine,line);
        assert.equal(shortcut.requires,tool);
        if(tool){
            const unqualified=[[],shortcut.cost,0,0];
            assert.throws(()=>buyToll(unqualified,'survival',shortcut.id,rewardsById,byId),/请先取得/);
            assert.deepEqual(unqualified,[[],shortcut.cost,0,0]);
        }
        for(const path of pack.id==='.1st'?[[363,385],[363,402]]:[[]])
            verifyPurchase(shortcut,[...(tool?[rewardsById.get(tool).hash]:[]),...path.map(n=>byLine.get(n).id)]);
    }
    const gui = context(opening);
    const u = new Unlocks();
    Object.assign(u, {fsGui:gui, rewards:[]});
    const axiomIds = Object.values(pack.requires);
    for (const axiom of axiomIds) { u.rewards.push(axiom); u.grant(axiom); }
    const before = new Set(gui.deductions);
    u.rewards.push(pack.id);
    u.grant(pack.id);
    const gained = gui.deductions.filter(rule => !before.has(rule));
    assert.deepEqual(new Set(gained), new Set(pack.rules));
    for (const rule of pack.rules) assert(gui.getDeduction(rule), rule);
}

// Verify both arrival orders in one save. Only the simplified form of each
// independently acquired axiom should appear, even when the pack came first.
const zfc = theoremPacks.find(p => p.id === '.zfc');
const gui = context(opening), u = new Unlocks();
const ledger = ['aExt'];
Object.assign(u, {fsGui:gui, rewards:ledger});
u.grant('aExt');
ledger.push(zfc.id);
u.grant(zfc.id);
assert.deepEqual(gui.deductions.filter(r => zfc.rules.includes(r)), ['.aext']);
for (const [rule, axiom] of Object.entries(zfc.requires)) {
    if (axiom === 'aExt') continue;
    assert(!gui.getDeduction(rule));
    ledger.push(axiom);
    u.grant(axiom);
    assert(gui.getDeduction(rule));
}
assert.equal(gui.deductions.filter(rule => zfc.rules.includes(rule)).length, 9);

// Collecting an overlapping pack must preserve the folder that already
// contains one of its rules. A stored native tile hash is also a valid receipt.
const organized = context(opening), incoming = new Unlocks();
const header = count => '< f >My rules::'+count+'::pack-test::+';
organized.deductions = [header(2),'.i','aPair','mp'];
const rewardTiles = new Map(rewards.map(tile => [tile.id,tile]));
Object.assign(incoming,{fsGui:organized,rewardTiles,rewards:[rewardTiles.get('.zfc').hash]});
incoming.grant('.prop');
assert.deepEqual(organized.deductions.slice(0,4),[header(2),'.i','aPair','mp']);
incoming.grant('.zfc');
assert.deepEqual(organized.deductions.slice(0,5),[header(3),'.i','aPair','.apair','mp']);
incoming.grant('aPow');
assert(organized.deductions.includes('.apow'));
const previous = [...organized.deductions];
for (const id of ['.prop','.zfc','aPow']) incoming.grant(id);
assert.deepEqual(organized.deductions,previous);

// Replay each proof before granting its pack, including both first-order routes.
const examples = await load('milestones');
replay(byLine.get(208),examples[208],[]);
const earlier=unlocksAfter(byLine.get(208),new Set([208])).filter(tool=>ids.includes(tool));
assert.deepEqual(earlier,[]);
const longPath=new Set([326,371,418,682,686,687]);
assert.deepEqual(unlocksAfter(byLine.get(687),longPath).filter(tool=>ids.includes(tool)),['.prop']);
for (const line of [397,398]) {
    const q=byLine.get(line);
    replay(q,examples[line],['.prop']);
    assert(!unlocksAfter(q,new Set([363,line])).includes('.1st'));
    assert.deepEqual(unlocksAfter(q,new Set([363,385,391,392,line])).filter(tool=>ids.includes(tool)),['.1st']);
}
console.log('Verified independent proof and purchase routes for four packs, native rule contents, and incremental ZFC unlocks.');
