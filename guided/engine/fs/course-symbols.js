// As for Prime and Rel, an application of a textbook symbol has a fixed
// grammatical role and arity. This gives no definition or proof to the user.
// The uppercase letter is reserved by the original meta c/f/prd commands.
// build-group-rules checks this list against every definition in both engines.
export const courseSymbols=new Map([
    ['Fn',        {predicate:true, arity:3}],
    ['At',        {predicate:false,arity:2}],
    ['Group',     {predicate:true, arity:3}],
    ['Ginv',      {predicate:false,arity:4}],
    ['Classes',   {predicate:true, arity:3}],
    ['Subgroup',  {predicate:true, arity:4}],
    ['Normal',    {predicate:true, arity:4}],
    ['RightStable',{predicate:true,arity:3}],
    ['Hom',       {predicate:true, arity:5}],
    ['OneToOne',  {predicate:true, arity:3}],
    ['Action',    {predicate:true, arity:5}]
]);
