// Each row links a completed construction or proof to the tools it introduces.
const unlock = (line, names) => ({lines:[line], tools:names.split(' ')});
export const typeProofUnlocks = [
    // Functions, constructors and eliminators
    unlock(829,'ttsimplFn'), unlock(849,'ttnotFn ttactic1'), unlock(857,'ttEq'),
    unlock(872,'ttrfl ttNat'), unlock(875,'ttBool ttindTrue ttindFalse ttindBool'),
    unlock(907,'ttProd'), unlock(918,'ttSum'), unlock(929,'ttindProd ttindSum ttlazy'),
    unlock(934,'ttpr'), unlock(941,'ttindeq tteqv'), unlock(961,'ttindeq'),
    unlock(964,'ttelimeq'), unlock(965,'ttelimeq'), unlock(968,'ttinveq ttI'), unlock(977,'ttcompeq'),
    // Natural numbers, recursion and inductive families
    unlock(1008,'ttindnat'), unlock(1023,'ttdestruct ttsimpl ttList'), unlock(1026,'ttdbl ttadd'),
    unlock(1038,'ttrw'), unlock(1039,'ttpred ttEven'), unlock(1059,'ttW'), unlock(1064,'ttAleph'),
    unlock(1083,'ttsup ttord'), unlock(1089,'ttNW'),
    unlock(1662,'ttmul'), unlock(1590,'ttOption'),
    unlock(1672,'ttpow'), unlock(1682,'tt!'),
    // Identity, transport, equivalences and their higher paths
    unlock(1110,'ttsimplEq'), unlock(1113,'ttap'), unlock(1132,'ttS1'),
    unlock(1134,'ttap2 ttZ'), unlock(1136,'ttransC'), unlock(1139,'ttindS1'),
    unlock(1154,'tteqv'), unlock(1155,'tteqprop1'),
    unlock(1176,'ttacticFnext'), unlock(1187,'ttacticFnext'), unlock(1189,'ttpseudoeqv'),
    unlock(1385,'ttranseq'), unlock(1638,'ttransright'), unlock(1640,'ttransleft'), unlock(1642,'ttransleftright'),
    // Integers and the circle. Constructing an operation also earns its named form.
    unlock(1654,'ttsuccZ ttpredZ'), unlock(1655,'ttnat2Z'), unlock(1658,'ttnegZ'),
    unlock(1118,'pred_succZ'), unlock(1120,'succ_predZ'),
    unlock(1217,'ttaddZ'), unlock(1226,'ttabsZ'), unlock(1228,'ttleZ'), unlock(1242,'ttmulZ'),
    unlock(1257,'ttloop^'), unlock(1271,'ttcode_S1'),
    unlock(1425,'ttrecS1'), unlock(1419,'ttaploop'), unlock(1423,'ttua'), unlock(1473,'ttLiftU'),
    // Propositions, sets and higher inductive types
    unlock(1429,'ttisProp'), unlock(1432,'ttisContr'), unlock(1435,'ttisSet ttTrunc'),
    unlock(1364,'LEM'), unlock(1459,'ttSus'), unlock(1303,'ttS2'),
    unlock(1305,'ttpo'), unlock(1337,'ttrans2'), unlock(1339,'ttapd2'), unlock(1341,'ttindS2'),
    unlock(1344,'ttJoin'), unlock(1346,'ttWedge'), unlock(1350,'ttS3'),
];
