import {Assist} from "./tt/assist.js";
import {numberMacros} from "./number-macros.js";
// Original mathematical tool unlocks, without spatial rewards.
export class Unlocks {
    constructor(readBuiltins) {
        this.readBuiltins = readBuiltins;
    }
    // FSGui.addToDeductions also moves existing rules. Unlocks only add
    // missing entries, preserving a learner's folders and their counts.
    addRule(name, after) {
        if (this.fsGui.deductions.includes(name)) return;
        // Deletion removes the proof as well as its shelf entry. A later
        // grant must restore only that built-in, as a fresh load would.
        const rules = this.fsGui.formalSystem?.deductions;
        if (rules && !Object.hasOwn(rules, name) && this.readBuiltins) {
            const builtin = this.readBuiltins();
            if (!Object.hasOwn(builtin, name)) return;
            rules[name] = builtin[name];
        }
        this.fsGui.addToDeductions(name, after);
    }
    hasReward(id) {
        return this.rewards.includes(id) || this.rewards.includes(this.rewardTiles?.get(id)?.hash);
    }
    grant(id) {
        switch(id) {
                case "delgate": return;
                case "macro":
                    this.fsGui.unlockedMacro = true;
                    return;
                case "hyp":
                    this.fsGui.unlockedHyp = true;
                    return;
                case "mkdir":
                    this.fsGui.unlockedFolder = true;
                    return;
                case "renameD":
                    this.fsGui.unlockedRename = true;
                    return;
                case "neg":
                    this.addRule("a3", "a2");
                    return;
                case "sysrule":
                    this.fsGui.unlockedSysRulePanel = true;
                    this.fsGui.updateSysFnList();
                    return;
                case ".prop":
                    [
                        '.i', '.t', '.ne', '.ni', '.cs', '.a30', '.a31', '.a32', '.m', '.mn', '.m1', '.m2', '.m&', '.m&1', '.m&2',
                        '.<>', '.<>1', '.<>2', '.<>i', '.<>s', '.<>t', '.<>&', '.<>r>', '.<>rn', '.<>r<>', '.<>r&', '.<>r|',
                        '.&', '.&1', '.&2', '.&n1', '.&n2', '.&s', '.&a', '.&m1', '.&m2',
                        '.|i', '.|1', '.|2', '.|n', '.|n1', '.|n2', '.|s', '.|a', '.|m',
                        '.n|&', '.n&|', '.nn|&', '.nn&|', '.|nn&', '.&nn|',
                        '.n', '.a3<>', '.a31<>', '.a32<>', '.>TF', '.>FU', '.>|', '.<>TT', '.<>FF', '.<>TF', '.<>FT',
                    ].forEach(s => this.addRule(s));
                    return;
                case "kit+*":
                    [
                        ".=Se", ".=Si", ".=S", ".=r+", ".=r*", ".0+", ".S+", ".+@N", ".pred", ".+s", ".+a", ".+e", ".+=0", ".0*", ".*@N", ".S*", ".*s", ".*+d", ".+*d", ".*a", ".*=0", ".*n=0", ".*e",
                    ].forEach(s => this.addRule(s));
                    return;
                case ".1st":
                    [
                        ".nEVn", ".nVEn", ".nVVn", ".nEn", ".Ve", ".Vs", ".V&1", ".V&2", ".V&", ".Ee", ".Ei", ".Eirp", ".Erp", ".Es", ".EV", ".E|1", ".E|2", ".E|",
                        ".Vnf", ".Vnf>", ".V>nf", ".Vnf|", ".V|nf", ".Vnf&", ".V&nf", ".Enf", ".Enf>", ".E>nf", ".Enf|", ".E|nf", ".Enf&", ".E&nf",
                        ".Emp", ".Vcn", ".Ecn", ".Vcn<>", ".Ecn<>",
                        ".=s", ".=t", ".=r=", ".=r@",
                    ].forEach(s => this.addRule(s));
                    this.addRule(".<>rV", ".<>r|");
                    this.addRule(".<>rE", ".<>rV");
                    return;
                case "copygateD":
                    return;
                case "1st":
                    this.addRule("a4", "a3");
                    this.addRule("a5", "a4");
                    this.addRule("a6", "a5");
                    return this.unlockMetarule("q");
                case "iff":
                    this.addRule("d<>1");
                    this.addRule("d<>2");
                    return;
                case "a7":
                    this.addRule("a7", "a6");
                    return;
                case "a8":
                    this.addRule("a8", "a7");
                    return;
                case "dE":
                    this.addRule("dE", "a6");
                    return;
                case "dE!":
                    this.addRule("dE!", "dE");
                    return;
                case "d{}":
                    this.addRule("d{}");
                    return;
                case "d{.}":
                    this.addRule("d{.}");
                    return;
                case "d{..}":
                    this.addRule("d{..}");
                    return;
                case "d{@|}":
                    this.addRule("d{@|}");
                    return;
                case "d{|@}":
                    this.addRule("d{|@}");
                    return;
                case "dX":
                    this.addRule("dX");
                    return;
                case "d()pr":
                    this.addRule("d()pr");
                    return;
                case "d<=":
                    this.addRule("d<=");
                    this.addRule("d>=");
                    return;
                case "dsub":
                    this.addRule("d\\");
                    return;
                case "ddiv":
                    this.addRule("d/|");
                    return;
                case "dfZ":
                    this.addRule("dfZ");
                    return;
                case "dZ":
                    this.addRule("dZ");
                    return;
                case "dZ+":
                    this.addRule("dZ+");
                    this.addRule("dZ-");
                    return;
                case "dPow":
                    this.addRule("dPow");
                    return;
                case "dZ*":
                    this.addRule("dZ*");
                    return;
                case "dZ<=":
                    this.addRule("dZ<=");
                    return;
                case "d<>":
                    this.addRule("d<>");
                    return;
                case "d<":
                    this.addRule("d<");
                    return;
                case "dw":
                    this.addRule("domega");
                    return;
                case "dSd0":
                    this.addRule("d0");
                    this.addRule("dS");
                    this.addRule("dN");
                    return;
                case "dOrder":
                    this.addRule("dOrder");
                    this.addRule("dWOrder");
                    return;
                case "dRel":
                    this.addRule("dRel");
                    return;
                case "dEquiv":
                    this.addRule("dEquiv");
                    return;
                case "andor":
                    this.addRule("d&");
                    this.addRule("d|");
                    return;
                case "aExt":
                    this.addRule("aExt");
                    if (this.hasReward(".zfc")) {
                        this.addRule(".aext");
                    }
                    return;
                case "aPair":
                    this.addRule("aPair");
                    if (this.hasReward(".zfc")) {
                        this.addRule(".apair");
                    }
                    return;
                case "aReg":
                    this.addRule("aReg");
                    if (this.hasReward(".zfc")) {
                        this.addRule(".areg");
                    }
                    return;
                case "aSep":
                    this.addRule("aSep");
                    if (this.hasReward(".zfc")) {
                        this.addRule(".asep");
                    }
                    return;
                case "aUnion":
                    this.addRule("aUnion");
                    if (this.hasReward(".zfc")) {
                        this.addRule(".aunion");
                    }
                    return;
                case "aPow":
                    this.addRule("aPow");
                    if (this.hasReward(".zfc")) {
                        this.addRule(".apow");
                    }
                    return;
                case "aRepl":
                    this.addRule("aRepl");
                    if (this.hasReward(".zfc")) {
                        this.addRule(".arepl");
                    }
                    return;
                case "aInf":
                    this.addRule("aInf");
                    if (this.hasReward(".zfc")) {
                        this.addRule(".ainf");
                    }
                    return;
                case "aChoice":
                    this.addRule("aChoice");
                    if (this.hasReward(".zfc")) {
                        this.addRule(".achoice");
                    }
                    return;
                case ".zfc":
                    if (this.fsGui.deductions.includes("aExt"))
                        this.addRule(".aext", "aExt");
                    if (this.fsGui.deductions.includes("aPair"))
                        this.addRule(".apair", "aPair");
                    if (this.fsGui.deductions.includes("aReg"))
                        this.addRule(".areg", "aReg");
                    if (this.fsGui.deductions.includes("aSep"))
                        this.addRule(".asep", "aSep");
                    if (this.fsGui.deductions.includes("aUnion"))
                        this.addRule(".aunion", "aUnion");
                    if (this.fsGui.deductions.includes("aPow"))
                        this.addRule(".apow", "aPow");
                    if (this.fsGui.deductions.includes("aRepl"))
                        this.addRule(".arepl", "aRepl");
                    if (this.fsGui.deductions.includes("aInf"))
                        this.addRule(".ainf", "aInf");
                    if (this.fsGui.deductions.includes("aChoice"))
                        this.addRule(".achoice", "aChoice");
                    return;
                case "mct": return this.unlockMetarule("cdt");
                case "mdt": return this.unlockMetarule("dt");
                case "mcpt":
                    this.unlockMetarule("cdt");
                    this.unlockMetarule("idt");
                    return this.unlockMetarule("cpt");
                case "mprd": return this.unlockMetarule("prd");
                case "mc": return this.unlockMetarule("c");
                case "mf": return this.unlockMetarule("f");
                case "mcmt": return this.unlockMetarule("cmt");
                case "midt": return this.unlockMetarule("idt");
                case "mifft": return this.unlockMetarule("ifft");
                case "ifft-EU":
                    this.fsGui.enableMIFFT_RP = true;
                    return;
                case "met":
                    this.unlockMetarule("et");
                case "mvt":
                    this.unlockMetarule("cvt");
                    this.unlockMetarule("vt");
                    return;
                case "mcvt": return this.unlockMetarule("cvt");
                case "peano":
                    for (let i = 1; i <= 5; i++)
                        this.addRule("apn" + i);
                    for (let i = 1; i <= 10; i++)
                        this.addRule("d" + i);
                    return;
                case "add-mul":
                    this.addRule("d+1", "d10");
                    this.addRule("d+2", "d+1");
                    this.addRule("d*1", "d+2");
                    this.addRule("d*2", "d*1");
                    return;
                case "dU":
                    this.addRule("dUnion");
                    return this.addRule("dU");
                case "dI":
                    return this.addRule("dI");
                case "d()":
                    return this.addRule("d()");
                case "d()pr":
                    return this.addRule("d()pr");
                case ".filter":
                    return this.addRule(".filter");
                case "dPrime":
                    this.addRule("dPrime", "d*2");
                    return;
                case "natop":
                    return this.fsGui.formalSystem.fastmetarules += "#";
                case "dZn":
                    return this.fsGui.formalSystem.fastmetarules += "z";
                case 'dQn': return this.fsGui.formalSystem.fastmetarules += 'Q';
                case 'dRn': return this.fsGui.formalSystem.fastmetarules += 'R';
                case 'dQ': return ['dfQ','dQ'].forEach(rule=>this.addRule(rule));
                case 'dQop1': return ['dQ+','dQ-'].forEach(rule=>this.addRule(rule));
                case 'dR': return ['ddkCut','dR'].forEach(rule=>this.addRule(rule));
                case 'dR*': case 'dR/': return [1,2].forEach(part=>this.addRule(id+part));
                case 'dQsqrt2': this.addRule('dQ2R'); return this.addRule(id);
                case 'dQ<=': case 'dQ*': case 'dQ/': case 'dQ2R':
                case 'dR+': case 'dR-': case 'dR<=': case 'dsqrt':
                case 'dCauchy': return this.addRule(id);
                case 'dCauchy2R': this.addRule('dRising'); return this.addRule(id);
                case "dZop":
                    for (const name of numberMacros) this.addRule(name);
                    if(!this.fsGui.formalSystem.fastmetarules.includes("Z"))this.fsGui.formalSystem.fastmetarules += "Z";
                    return;
                case "apn5-err-out":
                    this.fsGui.cmd.addWrongDeduction("apn5x");
                    return;
                case "asep-err-out":
                    this.fsGui.cmd.addWrongDeduction("asepx");
                    return;
                case "omit-fn":
                    this.fsGui.onchangeOmitNF();
                    return;
                case "italic-item":
                    this.fsGui.onchangeOmitNF();
                    return;
                case "ttsimplFn":
                    this.ttGui.disableSimpleFn = false;
                    document.getElementById("displayPi-label").classList.remove("hide");
                    return this.ttGui.updateAfterUnlock();
                case "ttsimplEq":
                    this.ttGui.disableSimpleEq = false;
                    this.ttGui.unlock("eq.=");
                    return this.ttGui.updateAfterUnlock();
                case "ttnotFn": return this.ttGui.unlock("False.not", true);
                case "ttEq":
                    this.ttGui.unlock("eq");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttactic1":
                    document.getElementById("tactic-div").classList.remove("hide");
                    this.ttGui.unlockedTactics.add("expand");
                    this.ttGui.unlockedTactics.add("intro");
                    this.ttGui.unlockedTactics.add("exact");
                    this.ttGui.unlockedTactics.add("apply");
                    return;
                case "ttNat":
                    this.ttGui.unlock("nat");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttBool":
                    this.ttGui.unlock("Bool");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttrfl":
                    this.ttGui.unlock("eq.rfl", true);
                    document.getElementById("tactic-div").classList.remove("hide");
                    this.ttGui.unlockedTactics.add("rfl");
                    return;
                case "ttindTrue":
                    this.ttGui.unlock("True.ind");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttindFalse":
                    this.ttGui.unlock("False.ind");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttindBool":
                    this.ttGui.unlock("Bool.ind");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttindnat":
                    this.ttGui.unlock("nat.ind");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttProd":
                    this.ttGui.unlock("Prod");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttSum":
                    this.ttGui.unlock("Sum");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttindProd":
                    this.ttGui.unlock("Prod.ind");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttindSum":
                    this.ttGui.unlock("Sum.ind");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttindeq":
                    this.ttGui.unlock("eq.ind");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttpr":
                    this.ttGui.unlock("Prod.pr0");
                    this.ttGui.unlock("Prod.pr1");
                    this.ttGui.unlock("Prod.prd1");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttinveq":
                    this.ttGui.unlock("eq.inv");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttcompeq":
                    this.ttGui.unlock("eq.*");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttransC":
                    this.ttGui.unlock("eq.transconst");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttpred":
                    this.ttGui.unlock("nat.pred", true);
                    return;
                case "ttdbl":
                    this.ttGui.unlock("nat.double", true);
                    return;
                case "ttadd":
                    this.ttGui.unlock("nat.add", true);
                    return;
                case "ttmul":
                    this.ttGui.unlock("nat.mul", true);
                    return;
                case "ttpow":
                    this.ttGui.unlock("nat.pow", true);
                    return;
                case "tt!":
                    this.ttGui.unlock("nat.!", true);
                    return;
                case "LEM":
                    this.ttGui.unlock("LEM");
                    return;
                case "ttleZ":
                    this.ttGui.unlock("Z.le");
                    return;
                case "ttabsZ":
                    this.ttGui.unlock("Z.abs");
                    return;
                case "ttcode_S1":
                    this.ttGui.unlock("S1.code");
                    return;
                case "ttranseq":
                    this.ttGui.unlock("eq.transeq");
                    return;
                case "ttord":
                    this.ttGui.unlock("Ord");
                    this.ttGui.unlock("(Ord)");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttap":
                    this.ttGui.disableSimpleEq = false;
                    this.ttGui.unlock("eq.=");
                    this.ttGui.unlock("eq.ap");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttap2":
                    this.ttGui.unlock("eq.apd");
                    this.ttGui.unlock("eq.trans");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "tteqprop1":
                    this.ttGui.unlock("eq.rightrfl");
                    this.ttGui.unlock("eq.invinv");
                    this.ttGui.unlock("eq.rightinv");
                    this.ttGui.unlock("eq.leftinv");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttransleft":
                    this.ttGui.unlock("eq.transleft");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttransleftright":
                    this.ttGui.unlock("eq.rightrfl");
                    this.ttGui.unlock("eq.transleftright");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttransright":
                    this.ttGui.unlock("eq.rightrfl");
                    this.ttGui.unlock("eq.transright");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttS1":
                    this.ttGui.unlock("S1");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttindS1":
                    this.ttGui.unlock("S1.ind");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttrecS1":
                    this.ttGui.unlock("S1.rec");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttaploop":
                    this.ttGui.unlock("S1.ap_loop");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "tteqv":
                    this.ttGui.unlock("eqv");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttua":
                    this.ttGui.unlock("eqv.id2eqv");
                    this.ttGui.unlock("eqv.refl");
                    this.ttGui.unlock("ua");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttfnext":
                    this.ttGui.unlock("fnext");
                    this.ttGui.unlock("eq.happly");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttLiftU":
                    this.ttGui.unlock("LiftU");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttpseudoeqv":
                    this.ttGui.unlock("naiveqv");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttI":
                    this.ttGui.unlock("I");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttZ":
                    this.ttGui.unlock("Z");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttW":
                    this.ttGui.unlock("W");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttisProp":
                    this.ttGui.unlock("Prop");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttisSet":
                    this.ttGui.unlock("Set");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttisContr":
                    this.ttGui.unlock("Contr");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttTrunc":
                    this.ttGui.unlock("Trunc");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttnat2Z":
                    this.ttGui.unlock("Z.nat2");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttnegZ":
                    this.ttGui.unlock("Z.neg");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttsuccZ":
                    this.ttGui.unlock("Z.succ");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttpredZ":
                    this.ttGui.unlock("Z.pred");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "pred_succZ":
                    this.ttGui.unlock("Z.predsucc");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "succ_predZ":
                    this.ttGui.unlock("Z.succpred");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttaddZ":
                    this.ttGui.unlock("Z.add");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttmulZ":
                    this.ttGui.unlock("Z.mul");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttloop^":
                    this.ttGui.unlock("S1.loop_pow");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttSus":
                    this.ttGui.unlock("Sus");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttS2":
                    this.ttGui.unlock("S2");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttS3":
                    this.ttGui.unlock("S3");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttindS2":
                    this.ttGui.unlock("S2.ind");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttEven":
                    this.ttGui.unlock("Even");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttList":
                    this.ttGui.unlock("List");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttAleph":
                    this.ttGui.unlock("Aleph");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttOption":
                    this.ttGui.unlock("Option");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttrans2":
                    this.ttGui.unlock("eq.trans2");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttapd2":
                    this.ttGui.unlock("eq.apd2");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttpo":
                    this.ttGui.unlock("Pushout");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttJoin":
                    this.ttGui.unlock("Pushout.Join");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttWedge":
                    this.ttGui.unlock("Pushout.Wedge");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttNW":
                    this.ttGui.unlock("W.nat");
                    this.ttGui.updateAfterUnlock();
                    return;
                case "ttlazy":
                    this.ttGui.enablecopygate = true;
                    return;
                case "ttacticFnext":
                    this.ttGui.unlockedTactics.add("fnext");
                    return;
                case "ttsup":
                    this.ttGui.unlockedTactics.add("sup");
                    return;
                case "ttsimpl":
                    this.ttGui.unlockedTactics.add("simpl");
                    return;
                case "ttdestruct":
                    this.ttGui.unlockedTactics.add("destruct");
                    return;
                case "ttacticeq":
                    this.ttGui.unlockedTactics.add("eq");
                    return;
                case "ttelimeq":
                    Assist.disableDestructEq = false;
                    return;
                case "ttelimcond":
                    Assist.disableDestructConds = false;
                    return;
                case "ttapply2":
                    Assist.disableMultipleApply = false;
                    return;
                case "ttrw":
                    this.ttGui.unlockedTactics.add("rw");
                    this.ttGui.unlockedTactics.add("rwb");
                    return;
                case "ttacticEx":
                    this.ttGui.unlockedTactics.add("case");
                    this.ttGui.unlockedTactics.add("ex");
                    return;
                case "tthyp":
                    this.ttGui.unlockedTactics.add("hyp");
                    return;
                case "ttacticLR":
                    this.ttGui.unlockedTactics.add("left");
                    this.ttGui.unlockedTactics.add("right");
                    return;
                case "disableua":
                    this.ttGui.disableAxiom("ua", "ua_id2eqv", "id2eqv_ua");
                    return;
                case "enableua":
                    this.ttGui.enableAxiom("ua", "ua_id2eqv", "id2eqv_ua");
                    return;
                case "disablefnext":
                    this.ttGui.disableAxiom("fnext", "fnext_happly", "happly_fnext");
                    return;
                case "enablefnext":
                    this.ttGui.enableAxiom("fnext", "fnext_happly", "happly_fnext");
                    return;
                case "disableI":
                    this.ttGui.disableAxiom("I", "0I", "1I", "ind_I", "rec_I", "segI", "apd_segI", "ap_segI");
                    return;
                case "enableI":
                    this.ttGui.enableAxiom("I", "0I", "1I", "ind_I", "rec_I", "segI", "apd_segI", "ap_segI");
                    return;
        }
    }
    unlockMetarule(name) {
        if (this.fsGui.metarules.includes(name))
            return;
        this.fsGui.metarules.push(name);
        this.fsGui.formalSystem.fastmetarules += {
            "cdt": "c",
            "dt": ">",
            "idt": "<",
            "cvt": "v",
            "vt": "u",
            "et": "e",
            "cmt": ":",
            "q": "q",
        }[name] || "";
        this.fsGui.updateMetaRuleList(true);
    }
}
