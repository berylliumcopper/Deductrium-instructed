import {RuleParser} from '../engine/fs/metarule.js';

const parser=new RuleParser();
export const ruleNames=([name,...children])=>children.length?children.flatMap(ruleNames):[name];
export const calledRules=cmd=>cmd.startsWith('d ')?new Set(ruleNames(parser.parse(cmd.split(' ',2)[1]))):[];

// Both commands put a named rule on the shelf. Only m consumes the current
// propositions. Keep the formula in the identity of an mcpt proof.
export function recordedRule(command){
    return /^(?:m|mcpt \S+) (\S+)$/.exec(command)?.[1];
}
