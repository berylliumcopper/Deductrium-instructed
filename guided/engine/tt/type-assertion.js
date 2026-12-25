import {Core} from './core.js';

// A type annotation has two obligations. The stated type must be
// definitionally equal to the target, and the term must inhabit the target.
// Both the UI and the search worker run the same kernel assertions.
export function matchesType(core, ast, goal, budget, feedback, certified = false) {
    let matchesTarget = false;
    const previous = Core.timeout;
    try {
        Core.timeout = budget;
        if (ast.type === ':') {
            // As with an explicit === notebook row, protect the two input
            // types. Delta reduction may otherwise overwrite their checked
            // universes before the kernel compares those universes.
            if (!core.checkType(Core.clone({name:'',type:'===',nodes:[ast.nodes[1],goal]}),[],false))
                return false;
            matchesTarget = true;
        }
        const term = matchesTarget || ast.type === ':=' ? ast.nodes[0] : ast;
        return (matchesTarget && certified) ||
            !!core.checkType(Core.clone({name:'',type:':',nodes:[term,goal]}),[],true);
    } catch (e) {
        if (/超时|timed?\s*out/i.test(String(e))) feedback.lastQueryReason = '本次验算超时，可以增加验算时间后重试。';
        else if (matchesTarget && !feedback.lastQueryReason)
            feedback.lastQueryReason = '这行的类型标注与目标相符，但证明项没有通过验算。' + String(e);
        return false;
    } finally {
        Core.timeout = previous;
    }
}
