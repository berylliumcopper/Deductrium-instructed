// 2.0 uses cond, var and msbt at the conditional deduction, quantifier
// and replacement gates. Here a closed block must actually replay as a
// legacy macro. In particular c alone cannot discharge a hypothesis, and
// q can generalise an axiom but not a recorded proof. Simple equality
// replacement uses <<a8 directly, independent of biconditionals.
// Each inner list is a choice of equivalent receipts for one operation.
const inverse=['midt','mcpt'];
export const reasoningRequirements={
    tautology:[['mcpt']],
    rename:[['mnt'],['.1st'],['.prop'],['mcvt','mvt','met'],inverse,['mdt'],['mct','mcpt']],
    cond:[['hyp'],['macro'],['mdt']],
    var:[['macro'],['mcvt','mvt','met']],
    msbt:[['a8'],inverse],
    reverse:[['a8'],inverse,['.1st']],
    iff:[['mifft'],['.prop'],inverse],
    match:[['1st'],inverse]
};

// These enable command entry only. Every generated step, including any
// additional rule needed for a particular direction or binder, must still
// be checked in the active workspace. No new receipts are saved.
export function reasoningAccess(has){
    return Object.fromEntries(Object.entries(reasoningRequirements).map(([key,groups])=>
        [key,groups.every(group=>group.some(id=>has(id)))]));
}
