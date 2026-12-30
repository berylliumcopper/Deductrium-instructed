import {ASTParser} from './astparser.js';
import {courseSyntax} from './notebook-judge.js';

// Parse an editor-local copy. In particular, Lx, Px, (x:T)->... and X have
// their 1.0 meanings here, even though the colour palette uses the 2.0 lexer.
class RangedParser extends ASTParser {
    tokenise(text){
        super.tokenise(text);
        // Parsing nested [] may split a closing token in place.
        this.words=this.tokens.slice();
    }
    typeTerm3(){
        const first=this.cursor-1;
        const term=super.typeTerm3();
        // Parentheses widen the term, but retain the position of the atom.
        term.atom??=first;
        term.first=first;
        term.end=this.cursor-1;
        return term;
    }
}

// The parser removes spaces and normalises aliases. Keep its token boundaries
// in the original UTF-16 coordinates used by selectionStart and DOM ranges.
function locate(text,words,offset){
    const tokens=[];
    let start,left=0,brackets=0;
    for(const {0:char,index} of text.matchAll(/===|==|[^ \r\n\t]/gu)){
        if(char==='[')brackets++;
        if(char===']')brackets--;
        if(!left){
            start=offset+index;
            left=words[tokens.length].length;
        }
        if(char==='→'||char==='≃')left-=2;
        else if(char==='≡')left-=3;
        else left-=offset?char.length:courseSyntax(char).length;
        if(!left)tokens.push({start,end:offset+index+char.length});
    }
    // 1.0 may accept a single unfinished [... while the user is typing.
    if(brackets||left||tokens.length!==words.length)throw Error('Unmapped token');
    return tokens;
}

export function expressionRanges(source,tactic=false){
    try{
        const parser=new RangedParser();
        // A tactic's argument starts after the command name. The assistant
        // parses it directly, without the notebook's extra symbol aliases.
        const offset=tactic?(source.match(/^\s*\S+\s+/)?.[0].length??source.length):0;
        const text=source.slice(offset);
        if(!text)return [];
        const root=parser.parse(tactic?text:courseSyntax(text.replace(/[\r\n\t]+/g,' ')));
        const tokens=locate(text,parser.words,offset),scope=new Map();
        // A flat application chain may contain thousands of nested nodes.
        // Enter the parameter's scope after its domain and leave after its body.
        const pending=[root],terms=[];
        while(pending.length){
            const term=pending.pop();
            if(typeof term==='function'){term();continue}
            terms.push(term);
            const [left,right]=term.nodes??[];
            if(!left||left.type==='var'&&left.first===undefined){
                // U, U0 and Uu are desugared into applications without
                // individual source tokens for their two children.
                const atom=tokens[term.atom],name=left?right.name:term.name;
                const group=left&&name.startsWith('@')?null:scope.get(name);
                if(group){
                    // Uu / 𝒰u: the prefix and the level may each have an
                    // alias with a different UTF-16 length than its parse.
                    const start=left?atom.start+(source.startsWith('𝒰',atom.start)?2:1):atom.start;
                    group.push({start,end:atom.end});
                    atom.group=group;
                }
            }else if(['L','P','S','W'].includes(term.type)){
                let i=term.atom+1;
                while(parser.words[i]==='(')i++;
                const name=tokens[i],prior=scope.get(term.name);
                const group=[{start:name.start,end:name.end}];
                name.group=tokens[term.atom].group=group;
                const enter=()=>scope.set(term.name,group);
                const leave=()=>prior?scope.set(term.name,prior):scope.delete(term.name);
                pending.push(leave,right,enter,left);
            }else{
                if(right)pending.push(right);
                pending.push(left);
            }
        }
        for(const term of terms.reverse()){
            const [left,right]=term.nodes??[];
            term.first??=left.first;
            term.end??=(right??left).end;
            // Each operator, comma and bracket owns the smallest expression
            // it constructs. Skip entire child ranges, even for long chains.
            const range={start:tokens[term.first].start,end:tokens[term.end-1].end};
            let i=term.first;
            for(const child of [left,right]){
                if(child?.first===undefined)continue;
                while(i<child.first)tokens[i++].range=range;
                i=child.end;
            }
            while(i<term.end)tokens[i++].range=range;
            if(term.type==='apply'&&right.first!==undefined)
                tokens[right.first].gap=range;
        }
        return tokens;
    }catch{
        // A partial edit still gets normal token colours and bracket checks.
        return [];
    }
}
