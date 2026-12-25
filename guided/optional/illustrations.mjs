import {redBlueBoard} from './red-blue-board.mjs';

function make(tag,text,cls){
    const node=document.createElement(tag);
    if(text!=null)node.textContent=text;
    if(cls)node.className=cls;
    return node;
}

// This finite example is independent of the proof for arbitrary n.
function staircase(folded){
    const box=make(folded?'details':'figure',null,'stair-example');
    const title=make(folded?'summary':'figcaption','在杨辉三角里找这条斜线');
    const height=make('select'),label=make('label','楼梯高度　');
    const table=make('table'),value=make('output'),last=make('p');
    const sum=make('code'),fib=make('code'),comparison=make('div',null,'stair-comparison');
    comparison.setAttribute('aria-live','polite');
    comparison.append(make('span','按跨两级的次数'),sum,make('span','按最后一步'),fib);
    table.setAttribute('aria-label','每个格子给出从 m 步中选 k 步跨两级的选法数');
    label.append(height);
    const head=table.createTHead().insertRow(),body=table.createTBody(),cells=[];
    head.append(make('th','m／k'));
    for(let m=0;m<=6;m++){
        height.append(new Option(m+' 级',m));
        head.append(make('th',m));
        const row=body.insertRow();
        row.append(make('th',m));
        cells[m]=[];
        for(let k=0;k<=6;k++){
            const count=k===0?1:m===0?0:cells[m-1][k-1].count+cells[m-1][k].count;
            const cell=make('td',count);
            cells[m].push({cell,count});
            row.append(cell);
        }
    }
    const steps=[1,1];
    for(let n=2;n<=6;n++)steps[n]=steps[n-2]+steps[n-1];
    function draw(){
        const n=Number(height.value),terms=[];
        for(const [m,row] of cells.entries())for(const [k,{cell,count}] of row.entries()){
            cell.classList.toggle('on-slant',m+k===n);
            if(m+k===n)terms[k]=count;
        }
        const total=terms.reduce((a,b)=>a+b);
        value.textContent=terms.join(' + ')+' = '+total+' 种走法';
        sum.textContent='diagSum Combin '+n+' = '+total;
        fib.textContent='fib '+(n+1)+' = '+steps[n];
        last.textContent=n===0?'留在起点也算一种走法。':n===1?'只有一步，跨一级。':
            '按最后一步分，跨两级的有 '+steps[n-2]+' 种，跨一级的有 '+steps[n-1]+' 种，合计 '+steps[n]+' 种。';
    }
    height.value='5';
    height.onchange=draw;
    draw();
    box.append(title,label,make('p','行号 m 是总步数，列号 k 是跨两级的次数。从左下往右上读出 m+k=n 的格子。'),table,value,last,comparison);
    return box;
}

const examples=new Map([
    ['opt.stairs','试算楼梯'],
    ['opt.rb.lower','试砍红蓝树'],
    ['opt.rb.gain','试砍红蓝树']
]);
export function pageIllustration(id){
    if(id==='opt.rb.upper')id='opt.rb.lower';
    const title=examples.get(id);
    if(title)return {id,title};
}

// The two directions of the first comparison share one board in the text.
// The statement and the solutions open the exact comparison being asked.
export function illustration(id,location){
    const folded=location==='statement';
    const example=pageIllustration(id);
    if(!example||location==='page'&&example.id!==id)return;
    if(id==='opt.stairs')return staircase(folded);
    const board=redBlueBoard(id.split('.').at(-1));
    if(!folded)return board;
    const details=make('details');
    details.append(make('summary','试着砍一刀 · 选择局面和先手'),board);
    details.open=id==='opt.rb.lower';
    return details;
}

// A re-render must not reset the selected diagonal or undo history. These
// small, local views live only for the current reading session.
export function illustrationShelf(){
    const views=new Map();
    return {
        append(host,id,location){
            const key=location+'/'+id;
            const view=views.get(key)??illustration(id,location);
            if(!view)return;
            if(location==='page')view.dataset.illustration=id;
            views.set(key,view);
            host.append(view);
        },
        clear(){views.clear()}
    };
}
