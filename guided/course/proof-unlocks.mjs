import {sectionForLine} from '../content/curriculum.mjs';
import {explorationFor} from '../content/explorations.mjs';
import {revisits} from './revisits.mjs';
import {grouped,meetsGroups,proofPaths,preferredSources} from './conditions.mjs';
import {nativeRewardGroups} from '../data/economy-map.mjs';
import {typeProofUnlocks} from './type-proof-unlocks.mjs';
import {proofRoutesFromMap} from './course-tolls.mjs';
import {formalConstructions} from '../content/logic/formal-constructions.mjs';
import {ASTParser} from '../engine/fs/astparser.js';
import {ASTParser as TypeParser} from '../engine/tt/astparser.js';

// Fresh notebooks start with implication and the two workbench views.
export const initialTools=['progL','dL'];
// These native save flags record travel rather than a usable mathematical rule.
const travelFlags=new Set(['delgate','del<>','delK','delL','del-pn','delAl','I1','I2','I3','mnt']);
export const visibleTools=ids=>ids.filter(id=>!travelFlags.has(id));

// Some native rewards enable every operation of an earlier reward as well.
// Use this when checking a proof requirement, without editing the save's IDs.
const equivalentGrants={
    ttsimplEq:['ttap'],
    mct:['mcpt'],midt:['mcpt'],mcvt:['mvt','met'],mvt:['met']
};
export function hasProofTool(id,owns){
    return owns(id)||Boolean(equivalentGrants[id]?.some(other=>owns(other)));
}

// Each line identifies a catalogue exercise. A row with several exercises
// requires every one. Purchasable tools are recorded in course-tolls.
const formalRoutes=[
    [49,'macro'], [80,'neg delgate'], [82,'hyp'],
    [117,'del<> iff'],
    [208,'mct'],
    [373,'dE'], [373,'a7'], [359,'sysrule'], [356,'sysrule'], [363,'a8'], [678,'I2'],
    [393,'copygateD'], [403,'mnt'],
    [443,'aSep'], [460,'aUnion'],
    [530,'aReg'],
    [663,'aPow aInf'],
    [763,'dZop'], [522,'aChoice'], [509,'d{.}'],
    [[2787,2788],'dQn'], [2832,'dRn'], [2834,'dR<='], [[2852,2853],'dCauchy2R'],
    [2836,'dR*'],[2839,'dR/'],[2830,'dsqrt'],[2841,'dQsqrt2'],
    [[542,609,613,616,618],'del-pn d{@|}'], [653,'delAl']
];
// The rule and its one-time bonus share the same list of proof choices.
const replacement=nativeRewardGroups.find(g=>g.sourceLine===695);
export const proofSources=[
    ...formalRoutes.map(([line,names])=>({lines:[line].flat(),tools:names.split(' ')})),
    // The reading point can precede the gate that actually grants a symbol.
    ...formalConstructions.map(({line,lines,tools})=>({lines:lines||[line],
        tools:tools.filter(id=>!['d{@|}','d{}','aChoice','d{.}','dQn','dRn','dCauchy2R','dZ+','dZ<=','dfZ','dZ','ddiv'].includes(id))
    })).filter(r=>r.tools.length),
    grouped('I1',326,371), grouped('I3',[682,684],686,[687,689]),
    grouped('andor',[116,117],120),
    // From 385 or 402 either enter 392 via 390 or 391 and pick an
    // exit, or go through 390 and 393 to 397 without crossing 392.
    grouped('.1st',363,[385,402],[390,391],[390,392],[392,393],[392,397],[397,398]),
    grouped('dfZ dZ',564,565,566,567),
    grouped('dZ+',572,573,576),
    grouped('dZ<=',578,579),
    grouped('ddiv',739,741,743,745,747,749,751,753),
    ...typeProofUnlocks,...proofRoutesFromMap,
    {lines:replacement.lines,requirements:replacement.requirements,rewardGroup:replacement,tools:['mifft','.prop']}
];
// Planners consume independent paths. The book displays a single card per
// condition so it never lists the Cartesian product of equivalent options.
export const proofUnlocks=proofSources.flatMap(route=>proofPaths(route).map(lines=>({lines,tools:route.tools})));
export function meetsProof(route,passedLines,hasLegacy=()=>false){
    return route.requirements
        ?meetsGroups(route.requirements,passedLines,hasLegacy)
        :route.lines.every(n=>passedLines.has(n));
}
export function unlocksAfter(question,passedLines,hasLegacy){
    return proofSources.filter(route=>route.lines.includes(question.sourceLine)&&meetsProof(route,passedLines,hasLegacy))
        .flatMap(route=>route.tools);
}

// A fee may be mandatory for an exercise or the sole source of a tool.
// When a proof grants the same tool, the shop's own prerequisites belong
// on its purchase card, not in the book's list of key exercises.
export function courseRequirements(proofTools,fees,routes=proofUnlocks){
    const used=new Set(proofTools),neededFees=new Set();
    const availableByProof=new Set(routes.flatMap(route=>route.tools));
    let changed;
    do{
        changed=false;
        for(const gate of fees){
            if(neededFees.has(gate))continue;
            if(!gate.lines.length&&!gate.grants.some(id=>used.has(id)&&!availableByProof.has(id)))continue;
            neededFees.add(gate);
            if(gate.requires&&!used.has(gate.requires)){used.add(gate.requires);changed=true;}
        }
    }while(changed);
    const order=new Map([...sectionForLine.keys()].map((n,i)=>[n,i]));
    const preferred=preferredSources(routes,order,n=>explorationFor({sourceLine:n}),n=>revisits.has(n));
    const proofs=new Set([...used].flatMap(tool=>preferred.get(tool)?.lines||[]));
    for(const gate of neededFees)for(const n of gate.after||[])proofs.add(n);
    return {proofs,fees:[...neededFees]};
}

// Only named constructions that the corresponding exercise actually uses.
// Operators overloaded between nat and Z need their exercise context.
const typeDefinitions=new Map(Object.entries({
    nat:'ttNat',succ:'ttNat',Bool:'ttBool','0b':'ttBool','1b':'ttBool',not:'ttnotFn',
    eq:'ttEq',refl:'ttEq',rfl:'ttrfl',ind_Bool:'ttindBool',ind_nat:'ttindnat',
    inl:'ttSum',inr:'ttSum',ind_Sum:'ttindSum',pair:'ttProd',pr0:'ttpr',pr1:'ttpr',prd1:'ttpr',
    add:'ttadd',mul:'ttmul',pow:'ttpow',double:'ttdbl',pred:'ttpred',even0:'ttEven',
    Z:'ttZ','0Z':'ttZ',pos:'ttZ',neg:'ttZ',NW:'ttNW',Ord:'ttord',
    I:'ttI','0I':'ttI','1I':'ttI',S1:'ttS1',base:'ttS1',loop:'ttS1',S2:'ttS2',base2:'ttS2',surf:'ttS2',S3:'ttS3',
    ap:'ttap',apd:'ttap2',trans:'ttap2',trans2:'ttrans2',inveq:'ttinveq',naiveqv:'ttpseudoeqv',
    happly:'ttfnext',fnext:'ttfnext',LiftU:'ttLiftU',isSet:'ttisSet',isContr:'ttisContr',isProp:'ttisProp',
    trunc:'ttTrunc',nil:'ttList',cons:'ttList',some:'ttOption',none:'ttOption',
    mulZ:'ttmulZ',addZ:'ttaddZ',absZ:'ttabsZ',leZ:'ttleZ',loop_pow:'ttloop^',code_S1:'ttcode_S1',
    rec_S1:'ttrecS1',ind_S1:'ttindS1',ind_S2:'ttindS2',transconst:'ttransC',
    leftinveq:'tteqprop1',rightinveq:'tteqprop1',
    nat2Z:'ttnat2Z',predZ:'ttpredZ',succZ:'ttsuccZ',negZ:'ttnegZ',
    Even:'ttEven',List:'ttList',Option:'ttOption',factorial:'tt!',Aleph:'ttAleph',
    Pushout:'ttpo',Join:'ttJoin',Wedge:'ttWedge',Sus:'ttSus'
}));
const typeOperators=new Map(Object.entries({
    '+':'ttSum',X:'ttProd',S:'ttProd',',':'ttProd',W:'ttW','~=':'tteqv',
    '=':'ttsimplEq','*':'ttcompeq','[]':'ttTrunc','[[]]':'ttTrunc'
}));
const typeParser=new TypeParser(),typeCache=new Map();
function typeTools(q){
    const cacheKey=q.sourceLine+' '+q.target;
    if(typeCache.has(cacheKey))return typeCache.get(cacheKey);
    const tools=new Set();
    // A projection cannot be cited while constructing the first projection.
    if(q.sourceLine===934)tools.add('ttindProd');
    if(q.sourceLine===1039)tools.add('ttrw');
    if([1116,1124,1134,1132,1587,1588].includes(q.sourceLine))tools.add('ttap');
    if([964,965,968,977].includes(q.sourceLine))tools.add('ttindeq');
    const addName=name=>{
        const tool=/^\d+$/.test(name)?'ttNat':typeDefinitions.get(name);
        if(tool)tools.add(tool);
    };
    if(q.kind==='t:='){
        // These 17 targets include prose and examples, unlike a type expression.
        for(const word of (q.statement||q.target).match(/[a-zA-Z0-9_]+/g)||[])addName(word);
        // Fin (succ n) must compute to the coproduct Fin n + True.
        if(q.sourceLine===1569)tools.add('ttSum');
    }else{
        function visit(node,bound){
            if(node.type==='var'&&!bound.includes(node.name))addName(node.name);
            const tool=typeOperators.get(node.type);
            if(tool)tools.add(tool);
            if(!node.nodes)return;
            visit(node.nodes[0],bound);
            if(node.nodes[1])visit(node.nodes[1],['P','S','L','W'].includes(node.type)?[...bound,node.name]:bound);
        }
        visit(typeParser.parse(q.target),[]);
    }
    typeCache.set(cacheKey,[...tools]);
    return typeCache.get(cacheKey);
}
const parser=new ASTParser(),formalCache=new Map();
const symbolTools=new Map(Object.entries({
    'I':'dI','U':'dU','X':'dX','<':'d<','{|':'d{@|}','|}':'d{|@}',
    '\\':'dsub','/|':'ddiv','V':'1st','E!':'dE!','E':'dE','<>':'iff','&':'andor','|':'andor','~':'neg',
    '+':'add-mul','*':'add-mul','<=':'d<=','>=':'d<='
}));
const functionTools=new Map(Object.entries({'(':'d()',Pr1:'d()pr',Pr2:'d()pr',Z:'dfZ',S:'peano',Union:'dU',Pow:'dPow',
    Rel:'dRel',WellOrder:'dOrder',Order:'dOrder',Equiv:'dEquiv',Prime:'dPrime'}));
const formalConstants=new Map(Object.entries({omega:'dw','{}':'d{}',Z:'dZ',N:'peano'}));
// These first-order exercises occur between set-theory tiles on the map.
const quantifierExercises=new Set([470,472,479,497]);
function formalTools(text){
    if(!formalCache.has(text)){
        const tools=new Set();
        function visit(node){
            let tool;
            if(node.type==='sym')tool=symbolTools.get(node.name);
            if(node.type==='fn')tool=node.name==='{'?(node.nodes.length===1?'d{.}':'d{..}'):functionTools.get(node.name);
            if(node.type==='replvar')tool=formalConstants.get(node.name);
            if(typeof tool==='string')tools.add(tool);
            node.nodes?.forEach(visit);
        }
        visit(parser.parse(text));
        formalCache.set(text,[...tools]);
    }
    return formalCache.get(text);
}
export function requiredProofTools(q){
    const text=q.statement||q.target;
    const needed=q.kind.startsWith('t')?[...typeTools(q)]:formalTools(text).map(tool=>{
        if(tool==='add-mul'&&[578,579].includes(q.sourceLine))return 'dZ+';
        if(tool==='add-mul'&&q.sourceLine===763)return 'dZ*';
        if(tool==='d<='&&q.sourceLine===581)return 'dZ<=';
        return tool;
    });
    if(q.kind.startsWith('t'))needed.unshift('type');
    else if(q.sourceLine===2782)needed.unshift('peano');
    else if((q.sourceLine>=441&&q.sourceLine<=675||q.sourceLine>=1700)&&!quantifierExercises.has(q.sourceLine))needed.unshift('aExt');
    else if(q.sourceLine>=703&&q.sourceLine<=794)needed.unshift('peano');
    // These goals state mathematical content beyond what their visible symbols express.
    if([504,505].includes(q.sourceLine))needed.push('aPair');
    if(q.sourceLine===555)needed.push('dU','dPow','aSep');
    if(q.sourceLine===663)needed.push('d{..}','aUnion','aSep');
    if(q.sourceLine===666)needed.push('aPow');
    if(q.sourceLine===1711)needed.push('aInf');
    if([522,616].includes(q.sourceLine))needed.push('aReg');
    if(q.sourceLine===657)needed.push('aChoice');
    if(q.sourceLine===646)needed.push('dSd0');
    if(q.sourceLine===763)needed.push('dZn');
    const line=q.sourceLine;
    if(line>=2785){
        needed.push('dZn','dZ+','dZ*','dZop');
        if(line>=2787)needed.push('dQ');
        if(line>=2790)needed.push('dQn');
        if(line>=2794&&line!==2796)needed.push('dQop1');
        if(line>=2802&&line!==2804)needed.push('dQ<=');
        if(line>=2800&&![2802,2803].includes(line))needed.push('dQ*');
        if([2800,2808].includes(line))needed.push('dQ/');
        if(line>=2816)needed.push('dR');
        if([2832,2838,2843,2844,2845,2846].includes(line))needed.push('dQ2R');
        if([2832,2834,2839,2844,2845,2846,2848].includes(line))needed.push('dR+');
        if([2830,2836,2839,2841,2843,2844,2845,2846,2848].includes(line))needed.push('dRn');
        if([2843,2844,2845,2846,2848].includes(line))needed.push('dR-');
        if([2830,2836,2839,2841,2849,2850].includes(line))needed.push('dR<=');
        if([2830,2839,2841,2843,2844,2845,2846,2848].includes(line))needed.push('dR*');
        if([2841,2844,2845,2846].includes(line))needed.push('dsqrt');
        if([2844,2845,2846].includes(line))needed.push('dQsqrt2');
        if(line===2846)needed.push('dR/');
        if(line>=2852)needed.push('dCauchy');
        if(line===2855)needed.push('dCauchy2R');
    }
    // The cover sends the generating loop to the successor equivalence of Z.
    if(q.sourceLine===1271)needed.push('ttua','ttrecS1','pred_succZ','succ_predZ');
    // dZ defines the set of integers as the image of N×N under the quotient map.
    // These goals start with arbitrary members of Z and must recover representatives.
    if([578,579,581].includes(q.sourceLine))needed.push('d{|@}');
    // Mentioning a tool in a route is not a waiver of that tool on
    // every intermediate exercise (for example, the power of a loop).
    return [...new Set(needed)];
}
