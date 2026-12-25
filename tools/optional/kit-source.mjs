// Source proofs. These tables are consumed only by kit-build.mjs, never by a player’s notebook.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { guide } from '../fixtures/continuous-guide.mjs';

export const tables = new Map();
function add(commands) {
    const end = commands.at(-1);
    assert(end.startsWith('m '));
    tables.set(end.slice(2), commands);
}
function record(name, ...lines) {
    add([...lines, 'm ' + name]);
}
for (const id of guide.order) {
    for (const {commands} of guide.records[id]?.sections ?? []) {
        if (commands.at(-1)?.startsWith('m ')) add(commands);
    }
}
// Prove (u+v)-r = u+(v-r) for cuts, then take v=0r.
for (const block of readFileSync(new URL('kit-shift.proof', import.meta.url),'utf8').trim().split(/\r?\n\r?\n+/))
    add(block.split(/\r?\n/));

// The walkthrough establishes several integer identities together with order facts.
// Keep the coordinate argument, closing its witnesses before introducing order.
function selectRows(source, rows, ...last) {
    const commands = tables.get(source);
    const map = new Map(rows.map((row,i) => [row,i]));
    const remap = command => command.replace(/ (\d+)(?= |$)/g, (_,n) => {
        assert(map.has(+n), command);
        return ' ' + map.get(+n);
    });
    const out = rows.map(row => remap(commands[row]));
    for (const [id,command] of last) {
        out.push(remap(command));
        map.set(id,out.length-1);
    }
    add(out);
}
const range = (a,b) => Array.from({length:b-a+1},(_,i) => a+i);
selectRows('bSumZGiven', [0,...range(5,52),54,55,57,58,60,61,62,67,69,71,...range(123,147)],
    [149,'d vc:vcbCloseWitness,bCloseWitness 147 43 33'],
    [150,'d bCloseWitness 149 16'],
    [151,'m bCleanZsumGiven']);
record('bCleanZassoc','d bZpairAddForAllABCD','d ubLift2 0 a b c','d :vvv>bCleanZsumGiven,vvvbSplit3 1');
selectRows('bDiffZGiven', [0,1,...range(3,38),...range(44,52),...range(61,70)],
    [80,'d vcvc.& 70 52'],
    [82,'d :vcbCloseWitness,bCloseWitness 80 26 13'],
    [83,'m bCleanZdiffGiven']);
record('bCleanZsub','d bDiffEqForAllACBD','d bDiffRestoreZForAllABCD','d bZpairSubForAllABCD',
    'd bLift2 0 a b','d bLift2 1 a b','d bLift2 2 a b','d :vv>bCleanZdiffGiven,vv.&m1 3 4 5');
record('bZcommute','d vv.Z+s a b a b');

// Convert bound variable names to x,y,z. Rename in two passes to avoid capture.
function closed(target, proof, bounds = '') {
    const lines = ['d ' + proof];
    if (bounds && !'xyz'.startsWith(bounds)) {
        for (const vars of ['ijk','xyz']) for (let i=0; i<bounds.length; i++)
            lines.push('d ' + 'v'.repeat(i) + '.Vcn ' + (lines.length-1) + ' ' + vars[i]);
    }
    record(target,...lines);
}

for (const [law,proof,bounds] of [
    ['Zero','.+0@Z'], ['One','.+1@Z'], ['Add','bZaddForAllAB','ab'],
    ['Mul','bZmulForAllAB','ab'], ['AddComm','bZcommute','ab'],
    ['MulComm','bZcommForAllAB','ab'], ['AddAssoc','bCleanZassoc','abc'],
    ['MulAssoc','bZassocForAllABC','abc'], ['Dist','bZdistForAllABC','abc'],
    ['ZeroAdd','bZzeroAddForAllA','a'], ['ZeroMul','bZzeroMulForAllA','a'],
    ['OneMul','bZoneMulForAllA','a']
]) closed('kZ'+law, proof, bounds);

for (const [law,proof,bounds] of [
    ['Zero','bQzeroImplies'], ['One','bQoneImplies'], ['Add','bQaddForAllXY'],
    ['Mul','bQmulForAllXY'], ['AddComm','bQaddCommForAllAB','ab'],
    ['MulComm','bQmulCommForAllXY'], ['AddAssoc','bRatAssocForAllABC','abc'],
    ['MulAssoc','bQmulAssocForAllXYZ'], ['Dist','bQdistForAllXYZ'],
    ['ZeroAdd','bQzeroAddForAllA','a'], ['ZeroMul','bQzeroMulForAllX'],
    ['Cancel','bRatCancelForAllYUV','yuv']
]) closed('kQ'+law,proof,bounds);
closed('bZsubBoth','bCleanZsub','ab');
for (const [D,proof] of [['Z','bZsubBoth'],['Q','bRatRestoreForAllXY']]) {
    record('k'+D+'Sub','d '+proof,'d vvcc.&1 0');
    record('k'+D+'Restore','d '+proof,'d vvcc.&2 0');
}

for (const [law,proof] of [
    ['Zero','bRzeroImplies'], ['One',':bDivOneRealImplies,.&1'],
    ['Add','bRaddForAllXY'], ['Sub','bRsubForAllXY'], ['Mul','bRmulForAllXY'],
    ['AddComm','bRaddCommForAllXY'], ['MulComm','bRmulCommForAllXY'],
    ['AddAssoc','bRaddAssocForAllXYZ'], ['MulAssoc','bRmulAssocForAllXYZ'],
    ['Dist','bRdistForAllXYZ'], ['ZeroAdd','bRzeroAddForAllX'],
    ['Neg','bRaddNegForAllX'], ['SubNeg','bShiftSubForAllXY'], ['Self','bShiftSelfForAllX']
]) closed('kR'+law,proof);

// j+(i-j) = j+(i+(0r-j)) = (j+i)+(0r-j) = (i+j)+(0r-j) = i.
record('bRestoreRGiven',
    'hyp Vx:Vy:(x@R>y@R>x-y=x+(0r-y))',
    'hyp Vx:Vy:(x@R>y@R>(x+y)+(0r-y)=x)',
    'hyp Vx:Vy:(x@R>y@R>x+y=y+x)',
    'hyp Vx:Vy:Vz:(x@R>y@R>z@R>(x+y)+z=x+(y+z))',
    'hyp Vx:Vy:(x@R>y@R>(x-y)@R)',
    'hyp 0r@R','hyp i@R&j@R',
    'd .&1 6','d .&2 6','d bIn2 0 7 8','d bIn2 1 7 8','d bIn2 2 8 7',
    'd bIn2 4 5 8','d bIn3 3 8 7 12','d .=s 13','d a7 j','d .=r+ 15 9',
    'd .=t 16 14','d a7 0r-j','d .=r+ 11 18','d .=t 17 19','d .=t 20 10');
record('kRRestore',
    'd kRSubNeg','d bRcancelPairForAllXY','d kRAddComm','d kRAddAssoc','d kRSub','d kRZero',
    ...range(0,5).map(i=>'d bLift2 '+i+' i j'),
    'd :vv>bRestoreRGiven,vv.&m1 6 7 8 9 10 11','d .Vcn 12 x','d v.Vcn 13 y');
record('bRsubBoth','d kRSub','d kRRestore','d vvcc.& 0 1');
for (const [D,zero] of [['Z','+0'],['R','0r']]) {
    const prefix = 'b'+D+'KitCancel';
    add(tables.get('bRatCancelGiven').map(c=>c.replaceAll('0q',zero).replaceAll('@Q','@'+D).replace('bRatCancel',prefix)));
    record(prefix+'All','d k'+D+'Zero','d b'+D+'subBoth',
        'd k'+D+'AddComm','d .Vcn 2 a','d v.Vcn 3 b',
        'd k'+D+'AddAssoc','d .Vcn 5 a','d v.Vcn 6 b','d vv.Vcn 7 c',
        'd k'+D+'ZeroAdd','d .Vcn 9 a',
        ...[0,1,4,8,10].map(i=>'d ubLift2 '+i+' y u v'),
        'd :vvv>'+prefix+'Given,vvvbSplit4 11 12 13 14 15');
    closed('k'+D+'Cancel',prefix+'All','yuv');
}

// Use the successor recursion in N. For fractions and cuts, first prove 1+1=2
// from their representations. No numerical evaluation command for Q or R is used.
record('bDoubleN','hyp x@N','d :apn1,<<.S* 0','d <.0* 0','d <<a8 2 1 0','d <.0+ 0',
    'd .=t 3 4','d ::d1,.=s,<<a8 5 0','d apn1','d <:apn2,<a4 7','d ::d1,.=s,<<a8 8 0',
    'd <<.S* 9 0','d <<a8 6 10 0','d ::d2,.=s,<<a8 11 0','d .=s 12');
record('kNDouble','d v>bDoubleN x');
record('bUnitSumQ','d .+1@Z','d bDenOneImplies','d bQpairAddForAllABCD',
    'd bAt4 2 +1 +1 +1 +1','d bUse4 3 0 1 0 1','d .+1*+1','d <<a8 5 4 0',
    'd .+1++1','d <<a8 7 6 0','d dQ1','d .=s 9','d <<a8 10 8 0','d dQ2','d .=s 12','d .=t 11 13');
record('bConvertOneR','hyp 1q@Q','d dQ2R','d bIn1 1 0','d .{@|}cn a x Q (a<=1q)&~(a=1q)',
    'd dR1','d .=s 4','d .=t 2 3','d .=t 6 5');
record('bUnitSumR','d bQoneImplies','d bConvertOneR 0','d bQ2RTwoImplies',
    'd bookNumber2832 0 0','d bUnitSumQ','d <<a8 1 3 0','d <<a8 4 5 0','d .=t 6 2');

for (const [D,one,two] of [['Z','+1','+2'],['Q','1q','2q'],['R','1r','2r']]) {
    const k = 'k'+D;
    function single(name,assumptions,steps) {
        const given = 'b'+D+name+'GivenKit';
        record(given,...assumptions.map(([_,stmt])=>'hyp '+stmt.replaceAll('@D','@'+D)), 'hyp t@'+D,...steps);
        const ids = assumptions.map((_,i)=>i);
        record(k+name,...assumptions.map(([proof])=>'d '+proof),
            ...ids.map(i=>'d <a6 '+i+' t'),'d v>'+given+' '+ids.map(i=>i+ids.length).join(' '),'d .Vcn '+(ids.length*2)+' x');
    }
    const comm = [k+'MulComm','Vx:Vy:(x@D>y@D>x*y=y*x)'];
    // t·0 + 0 = t·0 = t·0 + t·0. Reuse cancellation rather than lifting
    // the proof of distribution under another quantifier.
    if (D==='R') single('ZeroMul',[
        ['kRZero','0r@D'], ['kRZeroAdd','Vx:(x@D>0r+x=x)'],
        ['bRaddZeroForAllX','Vx:(x@D>x+0r=x)'],
        ['kRMul','Vx:Vy:(x@D>y@D>(x*y)@D)'],
        ['kRDist','Vx:Vy:Vz:(x@D>y@D>z@D>x*(y+z)=x*y+x*z)'],
        ['kRCancel','Vx:Vy:Vz:(x@D>y@D>z@D>x+y=x+z>y=z)'],comm
    ],['d bIn1 1 0','d bIn2 3 7 0','d bIn3 4 7 0 0','d <<a8 8 10 0',
        'd bIn1 2 9','d .=t 12 11','d bIn3 5 9 0 9','d mp 14 13',
        'd .=s 15','d bIn2 6 0 7','d .=t 17 16']);
    if (D!=='Z') single('OneMul',[[k+'One',one+'@D'],comm,['b'+D+'mulOneForAllX','Vx:(x@D>x*'+one+'=x)']],
        ['d bIn2 1 0 3','d bIn1 2 3','d .=t 4 5']);
    single('Double',[
        [k+'One',one+'@D'],[D==='Z'?'.+1++1':'bUnitSum'+D,one+'+'+one+'='+two],
        [k+'Add','Vx:Vy:(x@D>y@D>(x+y)@D)'],
        [k+'Dist','Vx:Vy:Vz:(x@D>y@D>z@D>x*(y+z)=x*y+x*z)'],
        comm,[k+'OneMul','Vx:(x@D>'+one+'*x=x)']
    ],['d bIn2 2 0 0','d <<a8 1 7 0','d bIn3 3 6 0 0','d <<a8 1 9 0','d bIn2 4 6 0','d bIn1 5 6',
        'd .=t 11 12','d <<a8 13 10 0','d .=s 14','d bIn2 4 6 8','d .=t 15 16']);
}
