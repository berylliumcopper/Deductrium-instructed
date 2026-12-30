import {TypeParser, setTokenCategories} from '../v2/tt/parser.js';
import {fitBracketOverlay} from '../bracket-highlight.js';
import {attachExpressionHighlight} from './editor-highlight.js';

const parser = new TypeParser();
const kinds = {类型: 'type', 构造: 'ctor', 解构: 'ind', 定义: 'def'};

export function colorUnlockedRules(rules, unlocked) {
    const names = {type: [], ctor: [], ind: [], def: []};
    for (const rule of rules) {
        const kind = kinds[rule.postfix];
        const head = rule.ast.nodes?.[0];
        const name = head?.type === 'var' ? head.name : null;
        if (kind && name && unlocked.has(rule.id) && !unlocked.has('// ' + name)) names[kind].push(name);
    }
    setTokenCategories(names);
}

function syntaxTokens(source) {
    parser.tokens = parser.tokenize(source);
    return parser.getTokens().map(({start,end,type})=>({start,end,className:'tt-token-'+type}));
}

export function attachTypeInputHighlight(source){
    return attachExpressionHighlight(source,{overlayClass:'type-editor-colors',tokens:syntaxTokens,layout:fitBracketOverlay});
}

// Committing at the bottom can insert both a multiline preview and its
// inferred type below the fold. Nearby virtualized rows settle over the
// next few frames. Keep this Enter's feedback in view, never follow a
// background replay or a click that moved focus elsewhere.
function revealResult(source) {
    const row=source.parentElement, lane=row?.closest('.lane-scroll');
    if(!lane || !source.isConnected)return;
    const label=row.querySelector('.tt-row-feedback span');
    if(!label)return;
    let scroll=lane.scrollTop, remaining=5;
    function fit(){
        if(!label.isConnected || document.activeElement!==document.body ||
            Math.abs(lane.scrollTop-scroll)>1)return;
        const bottom=lane.getBoundingClientRect().bottom;
        const edge=label.getBoundingClientRect().bottom;
        if(edge>bottom-8){
            lane.scrollTop+=edge-bottom+8;
            scroll=lane.scrollTop;
        }
        if(--remaining)requestAnimationFrame(fit);
    }
    requestAnimationFrame(fit);
}

export function attachRowEditor(source) {
    source.className = 'type-source';
    source.rows = 1;
    source.spellcheck = false;
    source.wrap = 'soft';
    source.setAttribute('aria-label', '类型证明公式');
    let saved;
    const resize = () => {
        source.style.height = '0px';
        source.style.height = (source.scrollHeight + 2) + 'px';
    };
    attachExpressionHighlight(source,{overlayClass:'type-source-colors',tokens:syntaxTokens,layout:resize});
    source.addEventListener('focus', () => {saved=source.value;});
    source.addEventListener('keydown', event => {
        if (event.isComposing) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            source.value = saved ?? '';
            source.blur();
        } else if (event.key === 'Enter' && !event.shiftKey && !event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            source.blur();
            revealResult(source);
        }
    });
}

export function describeRow(output, status, detail) {
    output.className = 'tt-row-feedback ' + status;
    const labels = {ok: '✓ 已检查', error: '⚠ 检查失败', incomplete: '尚有待推断的项'};
    const label = document.createElement('span');
    label.textContent = labels[status];
    output.replaceChildren(label);
    if (detail) {
        const text = document.createElement('span');
        text.textContent = detail;
        output.append(text);
    }
}
