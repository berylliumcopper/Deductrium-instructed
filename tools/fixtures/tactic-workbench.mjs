import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const guided=new URL('../../guided/',import.meta.url);

// Exercise the workbench's own prove button, tactic input, qed and checker.
export async function tacticWorkbench(){
    const read=name=>readFileSync(new URL(name,guided),'utf8');
    const markup=read('workbench.html').replace('<script type="module" src="engine/bridge.js"></script>','');
    const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
    const browser=await chromium.launch({args:['--js-flags=--max-old-space-size=7168']});
    const page=await browser.newPage();
    await page.route('http://localhost/**',async route=>{
        const name=new URL(route.request().url()).pathname.slice(1);
        if(!name)return route.fulfill({body:markup,contentType:'text/html;charset=utf-8'});
        if(!name.endsWith('.js')&&!name.endsWith('.mjs'))return route.fulfill({status:404,body:''});
        return route.fulfill({path:fileURLToPath(new URL(name,guided)),contentType:'text/javascript;charset=utf-8'});
    });
    await page.goto('http://localhost/');
    await page.evaluate(async()=>{
        const {TTGui}=await import('/engine/tt/gui.js'),{Unlocks}=await import('/engine/unlocks.js');
        const {Assist}=await import('/engine/tt/assist.js'),{ASTParser}=await import('/engine/tt/astparser.js');
        const template=document.body.cloneNode(true),parser=new ASTParser();
        function show(t){
            const raw=parser.stringify(t,true);
            const text=raw.startsWith('(')&&raw.endsWith(')')&&t.type!=='apply'?raw.slice(1,-1):raw;
            return text.replace(/([→=+×≃▪])/g,' $1 ').replace(/([,:])/g,'$1 ');
        }
        let gui,gate;
        window.replay=({tools,q,rows,cmd,target,commands,keep})=>{
            if(!keep||!gui){
                document.body.replaceWith(template.cloneNode(true));
                Assist.disableMultipleApply=Assist.disableDestructConds=Assist.disableDestructEq=true;
                gui=new TTGui(false,true);
                gate=new Unlocks();
                gate.ttGui=gui;
                gate.rewards=[];
            }
            const grants=tools.filter(id=>!gate.rewards.includes(id));
            gate.rewards.push(...grants);
            for(const id of grants)if(/^(tt|ttrans|pred_succ|succ_pred|LEM|disable)/.test(id))gate.grant(id);
            gui.updateTypeList(gui.unlockedTypes);
            function assertValid(input){
                if(!input.verifiedAst||input.dataset.schematic||input.parentElement.classList.contains('infering'))
                    throw Error(input.value.slice(0,65)+' '+input.parentElement.textContent.slice(-270));
            }
            function add(value){
                gui.updateInhabitList();
                const input=gui.getInhabitatArray().at(-1);
                input.value=value;
                input.onblur({batch:true});
                assertValid(input);
                return input;
            }
            let replaced=0,generated;
            const trace=[];
            try{
                for(const row of rows){
                    if(row!==cmd){add(row);continue;}
                    replaced++;
                    const input=add(target);
                    input.parentElement.querySelector('[data-action="prove"]').click();
                    if(!Array.isArray(gui.mode))throw Error(document.getElementById('tactic-hint').textContent);
                    for(const command of commands){
                        const goals=gui.mode[0].goal;
                        trace.push({
                            context:(goals[0]?.context??[]).map(([key,t])=>key+' : '+show(t)).reverse(),
                            goals:goals.map(g=>show(g.type))
                        });
                        const box=document.getElementById('tactic-input');
                        box.value=command;
                        box.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
                        const error=document.getElementById('tactic-errmsg').textContent;
                        if(error||box.value)throw Error(command+' '+error);
                    }
                    if(gui.mode)throw Error('未完成');
                    const out=gui.getInhabitatArray().at(-1);
                    assertValid(out);
                    const name=cmd.match(/^(\w+)\s*:=/)?.[1];
                    if(name){
                        out.value=name+' := '+out.value;
                        out.onblur({batch:true});
                        assertValid(out);
                    }
                    generated=out.value;
                }
                if(cmd&&replaced!==1)throw Error('未替换唯一一行');
                if(!q&&!cmd)return {trace}; // Standalone post-proof example rows.
                if(q.checkTarget){
                    const test=gui.typeQuery(q.checkTarget,{preferLast:true,constructive:q.id==='opt.poly.give',recheck:true});
                    if(!test.rows.length||!test.matches(test.rows[0]))throw Error('助手给出的证明未通过本题验算');
                }else if(!(q.kind==='t:='?gui.queryDefPuzzle(q.name.slice(2)):gui.queryType(q.target,true)))throw Error('题目验关失败');
            }catch(e){return {error:String(e),trace};}
            return {trace,generated};
        };
    });
    return {browser,page};
}
