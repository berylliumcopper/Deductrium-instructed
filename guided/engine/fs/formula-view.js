// Only the two event maps survive a render. No reference to a proof term,
// parser, or inference cache is kept by a displayed formula.
function bindFormula(root, groups, partners, select) {
    function hover(event) {
        const active = event.type === 'mouseover';
        // One token can belong to both a syntactic layer and a binding.
        // Superscripts can also wrap a complete, clickable expression.
        for (let el = event.target; el && el !== root; el = el.parentNode) {
            const group = groups.get(el);
            if (group) for (const token of group) token.classList.toggle('highlighted', active);
            const linked = partners.get(el);
            if (linked) for (const token of linked) token.classList.toggle('highlighted', active);
        }
    }
    root.addEventListener('mouseover', hover);
    root.addEventListener('mouseout', hover);
    root.addEventListener('click', event => {
        for (let el = event.target; el && el !== root; el = el.parentNode) {
            if (!groups.has(el)) continue;
            // #nf can redirect an argument to the whole expression after
            // the argument itself has been rendered. Read its final value.
            event.stopPropagation();
            select(el.parentNode.getAttribute('ast-string'));
            return;
        }
    });
}

export class FormulaView {
    strings = new WeakMap();
    occurrences = new WeakMap();
    groups = new WeakMap();
    partners = new WeakMap();

    constructor(parser) {
        // ASTParser.stringify formats children through this.stringify.
        // Give just this traversal a memoizing receiver. The live parser and
        // the AST stay untouched, including when the same term is edited.
        this.format = parser.stringify;
    }

    stringify(ast) {
        if (!this.strings.has(ast)) this.strings.set(ast, this.format(ast));
        return this.strings.get(ast);
    }

    beginScope(binder) {
        // Distinct appearances of a shared subtree have distinct elements.
        const uses = [];
        this.occurrences.set(binder, uses);
        return uses;
    }

    recordOccurrence(binder, element) {
        element.setAttribute('ast-scope', this.stringify(binder));
        this.occurrences.get(binder)?.push(element);
    }

    linkScope(tokens, uses) {
        for (const element of uses) this.partners.set(element, tokens);
        this.partners.set(tokens[1], uses);
    }

    layer(element) {
        const group = [];
        for (const token of element.children) {
            if (token.getAttribute('ast-string')) continue;
            group.push(token);
            this.groups.set(token, group);
        }
    }

    attach(root, select) {
        bindFormula(root, this.groups, this.partners, select);
        return root;
    }
}
