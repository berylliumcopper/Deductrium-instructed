// The older 1.0 lacks all six. Its December update has five, but still
// lacks dRising. Exports must open in either edition.
export const guidedRealRules=new Set(['dQ2R','dsqrt','dQsqrt2','dCauchy','dRising','dCauchy2R']);

// 1.0 stores d3.2 by name, without saying whether it meant Q or R.
// Preserve an earlier choice. Otherwise match the command box (R then Q),
// since the kernel's standalone macro expander tries Q first.
export const isDecimalName=name=>typeof name==='string'&&/^d[+-]?\d+\.\d*$/.test(name);
export function restoreDecimals(fs,saved=[],allowed=fs.fastmetarules){
    function load(name,kind){
        if(kind==='R')fs.generateRLiteralDef(name);
        else if(kind==='Q')fs.generateQLiteralDef(name);
    }
    for(const [name,kind] of saved){
        if(isDecimalName(name)&&allowed.includes(kind))load(name,kind);
    }
    const fallback=allowed.includes('R')?'R':allowed.includes('Q')?'Q':null;
    if(!fallback)return;
    const used=new Set();
    for(const rule of Object.values(fs.deductions)){
        if(!rule.from.endsWith('*'))continue;
        for(const step of rule.steps??[])if(step.deductionIdx.includes('.'))used.add(step.deductionIdx);
    }
    for(const name of used){
        const atoms=[];
        try{fs.getAtomDeductionTokens(name,atoms)}catch{continue}
        for(const atom of atoms)if(isDecimalName(atom)&&!fs.deductions[atom])load(atom,fallback);
    }
}

// 只替换课程定义。推理、替换、量词检查及录制规则均沿用工作台。
export function defineNumbers(rules,verbs){
    verbs.push("Rising");
    const formulas={
        "dQ2R": "⊢Vx:(x@Q>Q2R(x)={a@Q|a<=x&~a=x})",
        "dR*1": "⊢Vx:Vy:(x@R>y@R>x>=0r>y>=0r>x*y={z@Q|(~0q<=z|Em:En:(m@x&n@y&0q<=m&0q<=n&~m*n<=z))})",
        "dR/1": "⊢Vx:Vy:(x@R>y@R>0q@x>y/x=y*{z@Q|(z<=0q|Em:(m@Q\\x&~m<=0q&~z*m>=1q))})",
        "dR/2": "⊢Vx:Vy:(x@R>y@R>~y=0r>x/(0r-y)=0r-x/y)",
        "dRising": "⊢Vl:(Rising(l)<>(l<NXQ&Vu:Vv:Va:Vb:(((u,a)@l&(v,b)@l&u<=v)>a<=b)))",
        "dCauchy2R": "⊢Vl:((Cauchy(l)&Rising(l))>Cauchy2R(l)={q@Q|En:(n@N&Ey:(y@Q&(n,y)@l&~q>=y))})"
    };
    for(const [name,formula] of Object.entries(formulas)){
        rules[name]=[formula,"集合符号定义",null];
    }
}
