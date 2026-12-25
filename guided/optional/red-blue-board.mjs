// One local position per mount. No workbench state, storage or document listeners.
const styles = `
:host {display:block;min-width:0;max-width:880px;margin:1rem auto;container-type:inline-size}
* {box-sizing:border-box}
section {
    --b:var(--blue,#1261ac);--r:var(--danger,#b52940);--surface:var(--paper,#fff);
    --muted:var(--soft,#4c645c);--accent:var(--green,#14604c);--edge:var(--line,#cad9cf);
    color:var(--ink,#183734);background:var(--wash,#f1f6f1);border:1px solid var(--edge);
    padding:clamp(8px,2.6cqw,18px);border-radius:10px;text-align:left;white-space:normal;
    font: .94rem/1.55 var(--sans,system-ui,"Microsoft YaHei",sans-serif);
}
h3 {font:600 1.15rem/1.45 var(--serif,serif);margin:0}
p {margin:.35rem 0;color:var(--muted)}
button {
    font:inherit;line-height:1.25;background:var(--surface);color:inherit;cursor:pointer;
    min-height:36px;min-width:34px;padding:5px 8px;touch-action:manipulation;
    border:1px solid var(--edge);border-radius:6px;white-space:nowrap;
}
button:disabled {opacity:.55;cursor:default}
button:hover:not(:disabled) {border-color:currentColor}
button:focus-visible {outline:3px solid var(--amber,#ac630c);outline-offset:2px}
[aria-pressed=true],.moves button:is(:hover,:focus-visible) {
    background:var(--tint,var(--accent));border-color:transparent;color:var(--surface)
}
[data-start=b],[data-side=b] {--tint:var(--b)}
[data-start=r],[data-side=r] {--tint:var(--r)}
.row,.spread,.moves {display:flex;align-items:center;flex-wrap:wrap;gap:5px}
.spread {justify-content:space-between;gap:7px}
.modes {margin-top:.7rem}
.modes button {font:1rem/1.2 Georgia,serif;flex:auto;white-space:normal}
.controls {margin:.6rem 0}
.controls i {font:italic 1.2rem Georgia,serif;margin-right:4px}
.bar {border-top:1px solid var(--edge);padding:.5rem 0}
[data-current] {color:var(--tint)}
.grid {display:grid;gap:8px;grid-template-columns:repeat(2,minmax(0,1fr))}
.tree {
    display:grid;grid-template-rows:auto 1fr auto;gap:4px;padding:8px;
    background:var(--surface);border:1px solid var(--edge);border-radius:8px;
}
.caption {color:var(--muted);font-size:.84rem}
.formula {font:italic 1.22rem/1.2 Georgia,serif;color:var(--ink,#183734);white-space:nowrap}
svg {display:block;align-self:center;justify-self:center;width:100%;max-width:286px;height:auto;touch-action:manipulation}
svg [data-cut] {cursor:pointer}
svg [data-cut]:hover .glow,svg [data-cut].hot .glow {opacity:.22}
.moves {justify-content:center;font-size:.85rem;color:var(--muted);min-height:36px}
.moves button {color:var(--tint);border-color:currentColor;padding:4px 6px}
.result:not(:empty) {margin-top:.55rem;border-left:3px solid var(--accent);padding:.25em .65em;background:var(--surface)}
.note,.explain {font-size:.86rem}
.note {margin-bottom:0}
@container (min-width:670px) {
    .grid.compare {grid-template-columns:repeat(3,minmax(0,1fr))}
}
@container (max-width:669px) {
    [data-tree=B] {grid-column:1/-1;grid-template-columns:1fr 24% 1fr;grid-template-rows:auto;align-items:center}
    [data-tree=B] svg {max-width:108px}
    [data-tree=B] .caption {justify-content:center}
}
@container (min-width:436px) and (max-width:669px) {
    [data-tree=Tnext] {grid-column:1/-1;grid-template-columns:1fr 42% 1fr;grid-template-rows:auto;align-items:center}
    [data-tree=Tnext] .caption {justify-content:center}
}
@container (max-width:435px) {
    .grid {grid-template-columns:minmax(0,1fr)}
    .tree:not([data-tree=B]) {grid-template-columns:minmax(0,1fr) min(40%,124px);grid-template-rows:auto 1fr}
    .tree:not([data-tree=B]) .caption {grid-column:1/-1}
    .tree:not([data-tree=B]) svg {max-width:197px}
    .moves,.row {gap:4px}
    [data-index] {min-width:30px;padding-inline:4px}
    .controls .row:last-child {margin-left:auto}
    .moves button {padding-inline:4px}
}
@container (max-width:294px) {
    .tree:not([data-tree=B]) {grid-template-columns:1fr;grid-template-rows:auto auto auto}
    .tree:not([data-tree=B]) svg {max-width:163px}
    .controls .row:first-child {width:100%;display:grid;grid-template-columns:auto repeat(6,minmax(0,1fr))}
    [data-index] {min-width:0}
}
`;

const markup = modes => `
<section aria-label="红蓝树试走">
  <h3>试着砍一刀</h3>
  <p>你来替双方轮流走。每回合任选一棵树，点一条己方颜色的边或对应的按钮。砍断后不再连着地面的枝条也会掉落。轮到自己时，若所有树上都找不到自己的边，就输了。</p>
  <div class="row modes" role="group" aria-label="选择局面">
    ${modes.map(mode => `<button type="button" data-mode="${mode}">${layouts[mode].label}</button>`).join('')}
  </div>
  <p class="explain"></p>
  <div class="spread controls">
    <div class="row" role="group" aria-label="选择下标 n"><i>n</i>
      ${[0,1,2,3,4,5].map(i => `<button type="button" data-index="${i}">${i}</button>`).join('')}
    </div>
    <div class="row" role="group" aria-label="选择先手">
      <button type="button" data-start="b">蓝先</button><button type="button" data-start="r">红先</button>
    </div>
  </div>
  <div class="spread bar">
    <strong data-current></strong>
    <div class="row"><button type="button" data-undo>撤回</button><button type="button" data-reset>复位</button></div>
  </div>
  <div class="grid" data-trees></div>
  <div class="result" role="status" aria-atomic="true"></div>
  <p class="note">蓝边是实线，红边有短纹。树名旁的箭头指向余局。图上的数字用来认出每片叶子，剪掉一片后其余叶片保留原编号。切换局面、下标或先手会重新摆树。</p>
</section>`;

const layouts = {
    plain:   {label:'Sₙ + Tₙ', order:['S','T'], flipped:[], text:'两棵树都保留原色。试着改变 n，看看每次多出来的是哪种颜色的边。'},
    forward: {label:'(Sₙ + Tₙ) − B', order:['S','T','B'], flipped:['B'], text:'减号右边的 B 换成红边。要证 Sₙ + Tₙ ≥ B，就看红方先走时，蓝方能否保证取胜。'},
    back:    {label:'B − (Sₙ + Tₙ)', order:['B','S','T'], flipped:['S','T'], text:'减号右边的 S 和 T 都换色，B 保留原色。要证 B ≥ Sₙ + Tₙ，仍要让红方先走，为蓝方找必胜策略。'},
    gain:    {label:'(Tₙ + Sₙ₊₁) − Tₙ₊₁', order:['T','Snext','Tnext'], flipped:['Tnext'],
        text:'右边的 Tₙ₊₁ 换色。左边的 Tₙ 和 Sₙ₊₁ 保留原色。'},
    gainBack:{label:'Tₙ₊₁ − (Tₙ + Sₙ₊₁)', order:['Tnext','T','Snext'], flipped:['T','Snext'],
        text:'右边的 Tₙ 和 Sₙ₊₁ 都要换色。左边的 Tₙ₊₁ 保留原色。'},
};
const player = side => side === 'b' ? '蓝方' : '红方';
const opposite = side => side === 'b' ? 'r' : 'b';
const size = t => Number(t.root) + Number(t.mid) + t.leaves.length;
const leaves = count => Array.from({length:count}, (_, i) => i + 1);
const subscript = '₀₁₂₃₄₅₆';

// The slot identifies the physical tree throughout a game. Two T trees
// can have the same shape after a cut, but never share their mutable state.
function initialTree(slot, n) {
    if (slot === 'B') return {label:'B', root:true, mid:false, leaves:[]};
    const index = slot.endsWith('next') ? n + 1 : n;
    const family = slot[0], label = family + subscript[index];
    if (family === 'S') return {label, index, root:true, mid:false, leaves:leaves(index)};
    return {label, index, root:index > 0, mid:index > 0, leaves:leaves(Math.max(0,index - 1))};
}

// Leaf numbers stay with the physical edges. The subscript counts the leaves still attached.
function caption(t, flipped) {
    const sign = flipped ? '−' : '';
    const start = sign + t.label;
    if (t.label === 'B') return start + (t.root ? '' : ' → 0');
    const name = t.label[0], n = t.index;
    if (n === 0 && name === 'T') return start + ' = 0';
    if (!t.root) return start + ' → 0';
    if (!t.mid && !t.leaves.length) return start + (n ? ' → ' : ' = ') + sign + 'B';
    const current = t.leaves.length + Number(t.mid);
    return start + (n === current ? '' : ' → ' + sign + name + subscript[current]);
}

function edgesFor(tree, flipped) {
    const edges = [];
    if (!tree.root) return edges;
    function add(id, kind, original, y, endX, endY) {
        const side = flipped ? opposite(original) : original;
        edges.push({id, side, label:player(side)[0] + kind, y, endX, endY});
    }
    const branch = tree.mid ? 91 : 109;
    add('root', '根', 'b', 183, 140, tree.mid ? 137 : branch);
    if (tree.mid) add('mid', '边', 'r', 137, 140, branch);
    const spacing = tree.leaves.length > 5 ? 44 : 55;
    tree.leaves.forEach((number, i) => {
        const offset = i - (tree.leaves.length - 1) / 2;
        add(String(number), '叶' + number, tree.mid ? 'b' : 'r', branch, 140 + spacing * offset, 30 + 6 * Math.abs(offset));
    });
    return edges;
}

function picture(name, tree, flipped, turn) {
    const edges = edgesFor(tree, flipped);
    const moves = edges.filter(e => e.side === turn);
    const lines = edges.map(e => {
        const active = e.side === turn;
        const line = `x1="140" y1="${e.y}" x2="${e.endX}" y2="${e.endY}"`;
        return `<g stroke="var(--${e.side})" stroke-linecap="round" ${active ? `data-cut="${name}-${e.id}"` : ''}>
            <title>${e.label}</title>
            ${active ? `<line class="glow" opacity="0" stroke-width="25" ${line}/>` : ''}
            <line stroke-width="8" ${line}/>
            ${e.side === 'r' ? `<line stroke="var(--surface)" stroke-width="2.5" stroke-dasharray="5 7" ${line}/>` : ''}
        </g>`;
    });
    const tips = edges.map(e => `<g fill="var(--${e.side})">
        <circle cx="${e.endX}" cy="${e.endY}" r="5"/>
        ${Number(e.id) ? `<text x="${e.endX}" y="${e.endY-10}" text-anchor="middle" font-size="21">${e.id}</text>` : ''}
    </g>`);
    const buttons = moves.map(e => `<button type="button" data-cut="${name}-${e.id}" aria-label="砍 ${tree.label} 上的${e.label}">${e.label}</button>`);
    const description = edges.length ? edges.map(e => e.label).join('、') : '空局';
    return `<div class="tree" data-tree="${name}">
        <div class="spread caption"><span class="formula">${caption(tree, flipped)}</span><span>剩 ${size(tree)} 条边</span></div>
        <svg viewBox="0 0 280 203" role="img" aria-label="${tree.label}，${description}">
            <path d="M28 184 H252" stroke="var(--muted)" stroke-width="3" stroke-linecap="round"/>
            <path d="M105 185 l-7 8 M118 185 l-7 8 M131 185 l-7 8 M144 185 l-7 8 M157 185 l-7 8 M170 185 l-7 8 M183 185 l-7 8" stroke="var(--muted)" stroke-width="2"/>
            ${lines.join('')}<g pointer-events="none">${tips.join('')}</g>
            ${tree.root ? '' : '<text x="140" y="109" text-anchor="middle" fill="var(--muted)" font-size="21">空局</text>'}
        </svg>
        <div class="moves" data-side="${turn}">${buttons.join('') || (edges.length ? '无边可砍' : '空局')}</div>
    </div>`;
}

export function redBlueBoard(lesson) {
    const board = document.createElement('div');
    board.className = 'red-blue-board';
    const root = board.attachShadow({mode:'open'});
    const modes = lesson === 'gain' ? ['gain','gainBack'] : ['plain','forward','back'];
    root.innerHTML = `<style>${styles}</style>${markup(modes)}`;
    const find = selector => root.querySelector(selector);
    const history = [];
    let mode = lesson === 'lower' ? 'forward' : lesson === 'upper' ? 'back' : modes[0];
    let n = 3, first = mode === 'plain' ? 'b' : 'r', turn, trees;

    function render(note) {
        const {order, flipped, text} = layouts[mode];
        for (const [key, value] of Object.entries({mode, index:n, start:first})) {
            for (const b of root.querySelectorAll(`[data-${key}]`)) {
                b.setAttribute('aria-pressed', String(b.dataset[key] === String(value)));
            }
        }
        find('.explain').textContent = text + (lesson === 'gain'
            ? (n === 0 ? 'T₀ 是空局。换色前，T₁ 是新长出的一整条蓝底红顶的链，和 S₁ 形状相同。'
                : '换色前，Tₙ₊₁ 比 Tₙ 多一片蓝叶。要比较增加的分量和 Sₙ₊₁，试试两个方向都让红方先走。')
            : '');
        find('[data-undo]').disabled = !history.length;
        const grid = find('[data-trees]');
        grid.classList.toggle('compare', mode !== 'plain');
        grid.innerHTML = order.map(name => picture(name, trees[name], flipped.includes(name), turn)).join('');
        const canPlay = Boolean(grid.querySelector('button[data-cut]'));
        const current = find('[data-current]');
        current.dataset.side = turn;
        current.textContent = canPlay ? '轮到' + player(turn) : player(turn) + '无棋可走';
        find('.result').textContent = !note && canPlay ? '' :
            note + current.textContent + (canPlay ? '。' : '，' + player(opposite(turn)) + '获胜。');
    }

    function reset() {
        trees = Object.fromEntries(layouts[mode].order.map(name => [name, initialTree(name,n)]));
        turn = first;
        history.length = 0;
        render('');
    }

    function cut(code) {
        const [name, id] = code.split('-');
        const tree = trees[name];
        const layout = layouts[mode];
        if (!layout.order.includes(name)) return;
        const edge = edgesFor(tree, layout.flipped.includes(name)).find(e => e.id === id && e.side === turn);
        if (!edge) return;
        history.push({name, tree, turn});
        const next = {...tree};
        if (id === 'root') next.root = false;
        if (id === 'root' || id === 'mid') {
            next.mid = false;
            next.leaves = [];
        } else {
            next.leaves = tree.leaves.filter(k => k !== Number(id));
        }
        trees[name] = next;
        const lost = size(tree) - size(next) - 1;
        const note = `${player(turn)}砍掉了 ${tree.label} 上的${edge.label}` + (lost ? `，另有 ${lost} 条边掉了下来。` : '。');
        turn = opposite(turn);
        render(note);
    }

    root.addEventListener('click', event => {
        const button = event.target.closest('button,[data-cut]');
        if (!button) return;
        const d = button.dataset;
        if ('cut' in d) {
            cut(d.cut);
            if (event.detail === 0) (find('.moves button') || find('[data-undo]')).focus();
        } else if ('undo' in d && history.length) {
            const prev = history.pop();
            trees[prev.name] = prev.tree;
            turn = prev.turn;
            render('已撤回上一刀。');
        } else if ('mode' in d) {
            mode = d.mode;
            first = mode === 'plain' ? 'b' : 'r';
            reset();
        } else if ('index' in d) {
            n = Number(d.index);
            reset();
        } else if ('start' in d) {
            first = d.start;
            reset();
        } else if ('reset' in d) reset();
    });

    function highlight(event) {
        const button = event.target.closest('button[data-cut]');
        if (!button) return;
        const line = find(`svg [data-cut="${button.dataset.cut}"]`);
        line?.classList.toggle('hot', event.type === 'pointerover' || event.type === 'focusin');
    }
    for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) root.addEventListener(type, highlight);
    reset();
    return board;
}
