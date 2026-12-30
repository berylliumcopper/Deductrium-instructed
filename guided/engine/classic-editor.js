import { FSGui } from './fs/gui.js';
import { Library } from './library/library.js';
import { SavesParser } from './fs/savesparser.js';
import { attachBracketHighlight, fitBracketOverlay } from './bracket-highlight.js';

const byId = id => document.getElementById(id);

export function createClassicGUI(creative) {
    const panel = byId('panel-1');
    return new FSGui(
        byId('prop-list'), byId('deduct-list'), byId('meta-list'), byId('sysfn-list'),
        byId('action-input'), byId('hint'), null, [...panel.querySelectorAll('[data-command]')],
        creative, true
    );
}

export function attachClassicEditor(gui, {favorites, ruleComments, changed, fsData, creative, onRuleUsed, inactiveSheets, proofDrafts}) {
    const panel = gui.propositionList.closest('#panel-1');
    const events = new AbortController();
    const listen = (node, type, callback, options = {}) =>
        node.addEventListener(type, callback, {...options, signal: events.signal});
    const notify = () => changed?.();
    const brackets = attachBracketHighlight(gui.actionInput,{
        overlayClass:'classic-bracket-colors',lineScoped:true,layout:fitBracketOverlay
    });
    // Commands, completions and sheet changes can set the textarea directly.
    listen(gui.actionInput, 'keydown', brackets.refresh);
    listen(panel, 'click', brackets.refresh);
    const library = new Library(gui, favorites, () => {
        if (favorites) {
            favorites.clear();
            for (const name of library.favorites) favorites.add(name);
        }
        notify();
    }, inactiveSheets, proofDrafts, ruleComments);

    gui.cmd.deleteFromLibrary = name => library.deleteItems([name]);
    gui.cmd.renameInLibrary = (name,title) => library.renameItem(library.tree.nodes.get(name),title);
    gui.cmd.libraryCheckpoint = () => library.commandCheckpoint();
    // A macro deleted in 1.0 can still occur in an inactive sheet or an
    // unfinished command. Never bind that reference to an unrelated proof
    // just because its number is free again. Scan once, after sheet restore.
    gui.missingScopeNames = () => {
        const missing = new Set();
        for (const [owner, slot] of library.storedRuleRefs()) {
            const name = owner[slot];
            if (typeof name !== 'string' || !name.includes('Hscope')) continue;
            const atoms = [];
            try { gui.formalSystem.getAtomDeductionTokens(name, atoms); }
            catch { continue; }
            for (const key of atoms) {
                if (/^Hscope[1-9]\d*$/.test(key) && !gui.formalSystem.deductions[key]) missing.add(key);
            }
        }
        return missing;
    };

    const updateRules = gui.updateDeductionList.bind(gui);
    gui.updateDeductionList = () => {
        if (gui.skipRendering) return;
        library.render();
        if (!refreshing) notify();
    };
    const previousChange = gui.onStateChange;
    gui.onStateChange = () => {
        if (!refreshing) notify();
    };

    const clickAst = gui.cmd.onClickSubAst.bind(gui.cmd);
    gui.cmd.onClickSubAst = (name, formula) => {
        gui.cmd.resetFailure();
        const isRule = gui.deductions.includes(name);
        if (isRule && gui.cmd.cmdBuffer.length === 1 && ['del','rename'].includes(gui.cmd.cmdBuffer[0])) {
            gui.cmd.submit(name);
            return;
        }
        if (isRule && (!gui.cmd.cmdBuffer.length ||
            (gui.cmd.cmdBuffer.length === 1 && gui.cmd.cmdBuffer[0] === 'd'))) {
            if (!gui.cmd.cmdBuffer.length) gui.cmd.cmdBuffer.push('d');
            gui.cmd.submit(name);
            onRuleUsed?.();
            return;
        }
        clickAst(name, formula);
    };

    const submit = key => gui.cmd.actionInputKeydown({key});
    listen(byId('classic-execute'), 'click', () => submit('Enter'));
    listen(byId('classic-cancel'), 'click', () => submit('Escape'));
    listen(gui.actionInput, 'blur', notify);
    listen(gui.actionInput, 'input', notify);

    const permissionControls = [
        ['hyp-btn', 'unlockedHyp'], ['macro-btns', 'unlockedMacro'], ['del-btn', 'unlockedMacro'],
        ['dir-btn', 'unlockedFolder'], ['rename-btn', 'unlockedRename'],
        ['sysrule-subpanel', 'unlockedSysRulePanel']
    ];
    let refreshing = false;
    function refresh() {
        refreshing = true;
        try {
            gui.refreshForwardInput?.();
            for (const [id, permission] of permissionControls) {
                byId(id).classList.toggle('hide', !gui[permission]);
            }
            byId('metarule-subpanel').classList.toggle('hide', !gui.metarules.length);
            const openTab = panel.querySelector('[data-shelf][aria-pressed=true]');
            if (openTab?.classList.contains('hide')) panel.querySelector('[data-shelf=rules]').click();
            gui.updateDeductionList();
            gui.updateMetaRuleList(true);
            gui.updateSysFnList();
            gui.updatePropositionList(true);
        } finally {
            refreshing = false;
        }
    }

    gui.skipRendering = false;
    refresh();
    if (typeof Worker !== 'undefined' && gui.deductions.length >= 100) {
        library.buildIndex(fsData || new SavesParser(creative).serialize(gui), creative);
    }
    return {
        refresh,
        get ruleComments() { return [...library.comments]; },
        closeOrganizer: () => library.setEditing(false),
        dispose() {
            events.abort();
            brackets.dispose();
            gui.proofFormulaObserver?.disconnect();
            library.dispose();
            gui.updateDeductionList = updateRules;
            gui.onStateChange = previousChange;
            gui.cmd.onClickSubAst = clickAst;
            delete gui.cmd.deleteFromLibrary;
            delete gui.cmd.renameInLibrary;
            delete gui.cmd.libraryCheckpoint;
            delete gui.missingScopeNames;
        }
    };
}
