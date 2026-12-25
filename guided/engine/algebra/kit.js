import { kitCatalog } from './kit-catalog.js';
import { standalone } from './kit-steps.js';

// The first 23 natural-number rules already belong to the base game. A kit
// installs no second copy of those rules.
export function kitRules(domain) {
    if (!Object.hasOwn(kitCatalog,domain)) throw new Error('未知数系 ' + domain);
    return kitCatalog[domain];
}

export async function loadKit(domain, names) {
    const manifest = kitRules(domain);
    const wanted = names == null ? null : new Set(typeof names === 'string' ? [names] : names);
    const { ends, steps, locals } = await import(`./proofs/${domain}.js`);
    const records = {};
    for (const {name,formula,builtin} of manifest) {
        if (builtin || (wanted && !wanted.has(name))) continue;
        records[name] = [formula, '录制*', standalone(steps,ends[name])];
        if (locals?.[name]) records[name].push(locals[name].slice());
    }
    return records;
}
