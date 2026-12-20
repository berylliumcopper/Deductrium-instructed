export function editAnnotation(current) {
    return prompt('定理注释（留空可删除）', current ?? '')?.trim() ?? null;
}

export function createContextMenu(host, label, actions) {
    const menu = document.createElement('div');
    menu.className = 'rule-context-menu';
    menu.tabIndex = -1;
    menu.setAttribute('popover', 'auto');
    menu.setAttribute('aria-label', label);
    for (const action of actions) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = action;
        menu.append(button);
    }
    host.append(menu);
    return menu;
}

export function openContextMenu(menu, x, y) {
    if (!menu.matches(':popover-open')) menu.showPopover();
    menu.style.left = Math.max(0, Math.min(x, innerWidth - menu.offsetWidth)) + 'px';
    menu.style.top = Math.max(0, Math.min(y, innerHeight - menu.offsetHeight)) + 'px';
    (menu.querySelector('button:not(:disabled):not([hidden])') || menu).focus({preventScroll: true});
}
