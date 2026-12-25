// Slice the ancestors of one closed theorem out of a shared proof DAG. The
// original save format uses negative offsets for references to earlier steps.
export function standalone(steps, root) {
    const needed = new Uint8Array(root + 1);
    const offsets = new Int32Array(root + 1);
    const out = [];
    needed[root] = 1;
    for (let i = root; i >= 0; i--) {
        if (needed[i]) for (const j of steps[i][1]) needed[j] = 1;
    }
    for (let i = 0; i <= root; i++) {
        if (!needed[i]) continue;
        const [rule, inputs, values] = steps[i];
        offsets[i] = out.length;
        out.push([rule, inputs.map(j => offsets[j] - out.length), values.slice()]);
    }
    return out;
}
