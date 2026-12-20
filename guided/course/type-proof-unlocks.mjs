import {grouped} from './conditions.mjs';
// Each row links a completed construction or proof to the tools it introduces.
const unlock = (line, names) => ({lines:[line], tools:names.split(' ')});
export const typeProofUnlocks = [
    // Functions, constructors and eliminators
    unlock(829,'ttsimplFn'), unlock(849,'ttnotFn ttactic1'), unlock(857,'ttEq'),
    grouped('ttrfl ttNat',862,867,872), unlock(875,'ttBool ttindTrue ttindFalse ttindBool'),
    unlock(907,'ttProd'), unlock(918,'ttSum'), unlock(929,'ttindProd ttindSum ttlazy'),
    unlock(934,'ttpr'),
    // (934 & 941) | (956 & 961). Crossing from one path to the other
    // mid-way is impossible. The fee after 956 only replaces 961.
    grouped('ttindeq',929,[934,956],[934,961],[941,956],[941,961]),
    grouped('tteqv',1110,1112,1113,1124,1154),
    unlock(964,'ttelimeq'), unlock(965,'ttelimeq'), unlock(968,'ttinveq'), unlock(977,'ttcompeq'),
    // Natural numbers, recursion and inductive families
    unlock(1008,'ttindnat'), grouped('ttdestruct ttsimpl',1020,1021,1022,1023), grouped('ttdbl ttadd',1023,1026),
    grouped('ttrw',1030,1034,1035,1038), unlock(1039,'ttpred ttEven'),
    // Either prove the equivalence, or follow the odd-sum branch to its end.
    grouped('ttW',...[1058,1067,1068,1069,1070,1071,1072].map(n=>[1075,n])),
    grouped('ttAleph',1030,1034,1035,...[1058,1059,1060,1061,1062,1063,1064].map(n=>[1077,n])),
    grouped('ttsup ttord',1082,1083), unlock(1089,'ttNW'),
    unlock(1662,'ttmul'), grouped('ttList',1669,...[1110,1686,1684,1682,1672,1671].map(n=>[1668,n])), grouped('ttOption',1587,1588,[1590,1595]),
    grouped('ttpow',1672,...[1668,1669,1671].flatMap(a=>[1110,1686,1684,1682].map(b=>[a,b]))), unlock(1682,'tt!'),
    // Identity, transport, equivalences and their higher paths
    unlock(1110,'ttsimplEq'), grouped('ttap',1110,1112,1113), grouped('ttS1',[1124,1116],[1124,1117],1132),
    grouped('ttap2 ttZ',[1124,1116],[1124,1117],1134), unlock(1136,'ttransC'), grouped('ttindS1',1136,1138,1139),
    grouped('tteqprop1',1124,1154,1155),
    grouped('ttacticFnext',1161,1162,[1163,1422],[1176,1187]), grouped('ttpseudoeqv',1161,1162,[1163,1422],[1176,1189]),
    grouped('ttranseq',[1385,1388]), unlock(1638,'ttransright'), unlock(1640,'ttransleft'), unlock(1642,'ttransleftright'),
    // Integers and the circle. Constructing an operation also earns its named form.
    unlock(1654,'ttsuccZ ttpredZ'), unlock(1655,'ttnat2Z'), unlock(1658,'ttnegZ'),
    unlock(1118,'pred_succZ'), unlock(1120,'succ_predZ'),
    grouped('ttaddZ',1118,1217), unlock(1226,'ttabsZ'), unlock(1228,'ttleZ'), grouped('ttmulZ',[1121,1240],[1121,1120],1242),
    grouped('ttloop^',1121,1257), unlock(1271,'ttcode_S1'),
    unlock(1425,'ttrecS1'), grouped('ttaploop',1417,1419), grouped('ttua',1124,1154,1161,1162,[1163,1422],[1423,1473]), grouped('ttLiftU',1161,1162,[1163,1422]),
    // Propositions, sets and higher inductive types
    grouped('ttisProp',1161,1162,1422,1429), grouped('ttisContr',1429,[1430,1435],[1432,1431],[1430,1432]), grouped('ttisSet',1429,1435),
    grouped('ttTrunc',[1512,1511],[1512,1514],1515),
    unlock(1364,'LEM'), unlock(1459,'ttSus'), unlock(1303,'ttS2'),
    // From the circle use its induction rule and 1303, or reach the
    // interval from the nontriviality of loop. 1144 is an exploration.
    grouped('ttI',1110,1112,1113,...[1136,1138,1139,1303].flatMap(a=>[1143,1145,1150].map(b=>[a,b]))),
    unlock(1305,'ttpo'), grouped('ttrans2',[1337,1305]), unlock(1339,'ttapd2'), unlock(1341,'ttindS2'),
    unlock(1344,'ttJoin'), unlock(1346,'ttWedge'), unlock(1350,'ttS3'),
];
