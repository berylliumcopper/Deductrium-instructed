// Hypotheses for replaying the recorded example proofs in a prepared workspace.
// Individual unlock names are the upstream save format's reward keys.
const words = s => s.trim().split(/\s+/).filter(Boolean);
const logic = 'macro hyp neg iff andor mct mdt midt mcmt mcpt';
const first = logic + ' 1st a7 a8 dE dE! sysrule mcvt mvt met mifft ifft-EU';
const setBase = 'aExt aSep d< aPair d{..} d{.} d{} aReg aUnion dU aPow dPow dI';
const arithmetic = 'peano add-mul';
const integer = 'aInf dw d() dX d()pr d{@|} d{|@} dfZ dZ dZ+ dZ<= dZ* dZn natop peano add-mul';
const introTT = 'type ttsimplFn ttactic1 ttEq ttNat ttBool ttindTrue ttindFalse ttindBool ttindnat ttrfl ttProd ttSum ttindProd ttindSum ttpr ttacticLR ttacticEx tthyp ttindeq ttelimeq ttelimcond ttapply2 ttinveq ttcompeq ttlazy ttadd ttdbl ttpred ttsimplEq ttsimpl ttdestruct ttrw ttap ttnotFn';
const paths = 'ttap2 ttacticeq tteqv tteqprop1 ttransC ttransleft ttransright ttransleftright ttranseq';
const circle = 'ttS1 ttindS1 ttrecS1 ttaploop ttZ ttsuccZ ttpredZ ttnat2Z ttnegZ pred_succZ succ_predZ ttaddZ';
const higher = 'ttua ttfnext ttacticFnext ttisProp ttisSet ttisContr ttTrunc ttLiftU';
const TT_WORDS = [
  [/\bZ\b|0Z|negZ|pos |neg |mulZ|addZ|leZ|succZ|predZ|loop_pow/,circle],
  [/mulZ|leZ|absZ/,'ttmul ttaddZ ttmulZ ttleZ ttabsZ'],
  [/\bW[x (:]|\bNW\b/,'ttW ttsup ttNW ttord ttOption ttSum ttindSum ttList'],
  [/\bEven\b|even0|evenss/,'ttEven ttdbl ttpred'],
  [/\bList\b|\bOption\b|\bnil\b/,'ttList ttOption ttadd'],
  [/\bOrd\b/,'ttord'], [/\bAleph\b/,'ttAleph'],
  [/\bmul\b|\bpow\b|factorial|Combin/,'ttmul ttpow tt!'],
  [/S1|\bbase\b|\bloop\b/,circle], [/loop_pow/,'ttloop^'], [/code_S1/,'ttcode_S1'],
  [/S2|surf|base2|S3|\bSus\b|Pushout|Join|Wedge/,'ttI ttSus ttS2 ttrans2 ttapd2 ttindS2 ttpo ttJoin ttWedge ttS3'],
  [/0I|1I|\bI\b/,'ttI'], [/\[\[|\bisSet|\bisContr|\bisProp/,'ttTrunc ttisSet ttisProp ttisContr'],
  [/naiveqv/,'ttpseudoeqv'], [/LiftU/,'ttLiftU'], [/\sfnext|happly/,'ttfnext ttacticFnext'],
];
export function toolsFor(q) {
  const n=q.sourceLine, t=q.target;
  const out=new Set(words('dL progL delgate renameD mkdir copygateD'));
  const add=s=>words(s).forEach(x=>out.add(x));
  if (q.kind==='p'||q.kind==='d') {
    if (q.kind==='d'||n>=78) add('macro hyp');
    if (n>=78||t.includes('~')) add('neg');
    if (n>=114 && n<294) {
      if (n>=118 || /&|\||<>/.test(t)) add('iff andor');
      if (n>=208) add('mct');
      if (n>=219) add('mdt midt mcmt');
    }
    if(n>=294) add(logic);
    if(n>=294 && n<441) {
      add('1st sysrule');
      if(n>=375||t.includes('=')) add('a7 a8');
      if(n>=388||t.includes('E')) add('dE');
      // Both first-order pack entrances lift existing rules under a quantifier.
      if(n===397||n===398) add('mcvt');
      if(n>=423) add('mcvt mvt');
    }
    if(n>=441) add(first);
    if(n>=441 && n<=675 || n>=1702){
      add('aExt aSep d< dE! d{}');
      if(n>=501) add(setBase);
      if(n>=525) add('aChoice aRepl aInf d{@|} d{|@} d() dX d()pr dw mc mf dsub');
      if(n>=541 && n<644) add(arithmetic+' natop d<=');
      if(n>=568 && n<605) add('dfZ dZ');
      if(n>=578 && n<605) add('dZ+ dZ<= dZn');
      if(n>=644 || n>=1702) add('dEquiv dRel dOrder');
    }
    if(n>=703 && n<797){
      add(arithmetic);
      if(n>=736) add('d<=');
      if(n>=751) add('ddiv');
      if(n>=760) add('natop');
      if(n>=769) add('dPrime mprd');
      if(n===763) add(setBase+' '+integer);
      if(n>=787) add('aExt aSep');
    }
  } else {
    add('type');
    if(n<=1010){
      const milestones=[
        [818,'ttsimplFn'],[852,'ttactic1 ttnotFn'],[869,'ttEq ttrfl'],
        [875,'ttNat ttBool'],[903,'ttindTrue'],[910,'ttProd ttacticEx tthyp'],
        [922,'ttSum ttacticLR'],[934,'ttindProd ttpr'],[949,'ttindSum'],
        [958,'ttindeq ttelimeq ttelimcond ttapply2 ttinveq ttcompeq'],
        [970,'ttlazy'],[984,'ttindFalse ttindBool ttindnat ttdestruct'],
      ];
      for (const [line,s] of milestones) if(n>=line) add(s);
      if(t.includes('eq ')||t.includes('refl')) add('ttEq ttrfl');
      if(/\bBool\b|[01]b/.test(t)) add('ttBool');
      if(t.includes('False') && n>920) add('ttindFalse');
      if(t.includes('->')) add('ttsimplFn');
      if(t.includes('not')) add('ttnotFn');
      if(t.includes(' X ')||t.includes('X')||/S[a-z]:/.test(t)) add('ttProd ttacticEx');
      if(t.includes('+')) add('ttSum ttacticLR');
      if(t.includes('nat')) add('ttNat');
      if(n===911) add('ttindProd ttpr');
      if(n===929) add('ttindBool');
    } else {
      add(introTT);
      for(const [match,s] of TT_WORDS) if(match.test(t)) add(s);
      if(t.includes('~=')) add('tteqv');
      if(n>=1078) add(paths);
      // Comparing the child functions after encoding and decoding a W-tree.
      if([1097,1100,1103,1106].includes(n)) add('ttfnext ttacticFnext');
      if(n>=1150 && n<1653) add('ttfnext ttacticFnext');
      if(n>=1200 && n<1653) add(higher);
      if(n>=1254 && n<=1287) add(circle+' ttua');
      if(n>=1260 && n<=1287) add('ttloop^');
      if(n>=1278 && n<=1287) add('ttcode_S1');
      if(n>=1296 && n<1360) add(circle+' ttI ttSus ttS2 ttrans2 ttapd2 ttindS2 ttpo ttJoin ttWedge ttS3');
      if(n>=1362 && n<=1546) add(circle);
      if([1381,1383,1431,1558,1561,1562,1563].includes(n)) add('LEM');
      if(n>=1550 && n<1585) add('ttEven ttpow tt! ttmul ttAleph');
    }
  }
  // These rewards supply the very lemma the learner is currently deriving.
  for(const id of rewardsAfter(q))out.delete(id);
  return [...out];
}
const earned=new Map([
 [37,['macro']], [82,['hyp']], [208,['mct']], [763,['dZop']],
 [1118,['pred_succZ']], [1120,['succ_predZ']], [1136,['ttransC']],
 [1139,['ttindS1']], [1155,['tteqprop1']], [1255,['ttloop^']],
 [1271,['ttcode_S1']], [1337,['ttrans2']], [1339,['ttapd2']],
 [1341,['ttindS2']], [1426,[]], [1638,['ttransright']], [1640,['ttransleft']],
 [1642,['ttransleftright']]
]);
export const rewardsAfter=q=>earned.get(q.sourceLine)||[];

// At the integer construction the previously taught product laws become reusable
// named lemmas. All three are original proved macros with native proof bodies.
export function supportRules(q){
    // Product and both projection exercises are explicit prerequisites here.
    if(q.id==='opt.symmetry.ext')return ['.X'];
    return (q.sourceLine>=572 && q.sourceLine<=598 || q.sourceLine===763)
        ? ['.X','.Xi','.Pr1','.Pr2'] : [];
}

