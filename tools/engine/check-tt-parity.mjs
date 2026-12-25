// Compare the two shipped browser runtimes with identical unlocked rules.
import assert from 'node:assert/strict';
import {auditEdits} from './audit-edits.mjs';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root=new URL('../../',import.meta.url);
const read=path=>readFile(new URL(path,root),'utf8');
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PACKAGE||'playwright');
const bases=['original/deductrium-20261212/deductrium-main/js','guided/engine'];
// Start from the unmodified reference file. Each row
// pins a single reviewed change: first baseline line (1-based), lines removed,
// lines inserted, SHA-256 of JSON.stringify([removedLines, insertedLines]).
// Check both sides, including whitespace. All intervening lines and the tail
// must match verbatim. No function bodies are excluded from the comparison.
function auditCore(baseline,guided){
  const edits=[
    [10,0,3,'52d7f8163949e6054ea9db266ecc5489ffee65fef14c6708fed838aed55751cc'],
    [22,0,227,'7eb05f3c3b37b93615ac17946f2e57c291c7ae1f8a7323b567bf5a3faf07c675'],
    [29,0,1,'1b3ff93f7c48afa7f9116ccc3668103844667191f64e588ed07b707de1d08e35'],
    [30,2,7,'d09fa5aab51acbab348b8117b02011df9b74d0fdbee5ee1f407d1d166a61f4e1'],
    [34,1,3,'e7915df67983427d1656b4e89c6199e14263adc8d43b5d775fe8279afcaea6ab'],
    [42,1,3,'abaf36262ad91ecc614a0444eddefe45a4470a075f251c8fec4fe527cc035ac9'],
    [106,4,116,'a7a0f0f989037f85af9a951a8c11eab20edd291d4624a9611d997cc7aad01681'],
    [111,2,2,'deb50ce9d3ae794e6752d296db8ede65312197e8fda14daa026b7ecc02512723'],
    [124,1,6,'6cbe43bc887cdf9d731b829d03b27d287da1a2904f3a7b221cd614bd0e0b514e'],
    [130,3,6,'410f4dd8d38eca312a4a7759a5395e09b153d6ec11bd940900c8e57583863e4d'],
    [136,1,2,'d41d804c9bab4901045e6ec7ef193622620d058e4c879b7d0a221e3826e9d8f4'],
    [140,1,1,'fb02d5f082d7957a842af877ada16d8f9276c8c985ecc55a1bedaeba3d62c74e'],
    [143,1,1,'c2374e6133aba2cf295ef3cb09c4834e596e19e89a6ce26c4cb2216279bf3326'],
    [157,2,3,'6fc70702fb9717813a32724941caca01abc57c8a46c7ba2d94954d9718b8978c'],
    [160,3,3,'e2c7109401354558116208ce964f65e16f9e7d72a6bee23cd64c21b6fb01eed4'],
    [165,3,3,'342eeabebe679a6a616bba10bb50b8a7bafaae46c7b3290592b05842807f38ed'],
    [174,2,3,'741d9c9bf6be40f0bfd21603a49f94c4ded3dab24d7e0b240be38b4838c0a5ef'],
    [177,2,0,'cb4cbfe759e3cbf52c1d7edd6639a4ccbe65d5362ce6e66b19d1453b91f8f981'],
    [180,3,14,'f508e82ffcf51d89a2f1e8083623766eac48e7c1eef539a07318d964321df5bb'],
    [187,1,0,'1a2d66aa0dfb3cd474ecafe5ffa5b26375acc4a20df405155c256f653efb0c4c'],
    [192,0,286,'0871403645d4132c94cd6c4d6959e7d393e6895c4472250ab249b14efaaef269'],
    [240,1,3,'146f541be2e6aa698831fd49602f6f67158c0f770329e5eed0a270e358f74db5'],
    [252,1,1,'8065610cd000eeb61336501caec6a12cd1c1080f49c72f793219151b6e58aee0'],
    [319,0,2,'7ad238e9a4a5c15b2ee8435362bdd2e4f2f4580bc00d58c57919501bf62ee035'],
    [328,0,5,'a421fdc2187eddb28e23d43a505959eca4ae67125c9ebb0e84d7b24ec490a1f4'],
    [425,0,10,'c41ab35dad8b8bc64a864b5c276cc4ff4f3ad59b661af5d5ec60f6a2d11beebd'],
    [428,1,1,'4e11c4950896cfbf55e7bfcd134b100fa5c954047d398b89be5c4a8ca9bac146'],
    [443,14,4,'c5ff05c05c1fd88fc2d631b36cf548870e01c45524cf66fb589dc14e59db0673'],
    [460,1,1,'2de6581fce4d85c4f8f3354e8158859d5503203dfbe3533eb21e729b341676ea'],
    [464,1,1,'067f34d9c02a2b38cf09d447f736fc3eb63452afb5b30731a4be0451aa90a324'],
    [499,1,1,'232b7c78d95a3c94cff28f2dc7aafc4e368ba69450f36527ec589ba93df11345'],
    [506,0,3,'f300925c95361578daefe972972beb6faaf7c3cd686ca5ea922fdf5e8424c5fa'],
    [515,0,4,'4b49c5c5ae5ad4168d37b7068af7c97467a592d608f2aa4046460f6b4d937518'],
    [593,4,5,'59fe0670421d1faa1c569a268a46c3400bf5b3fb61f057f58b222180e71bc12e'],
    [669,0,12,'c9a6d2545ffd99038f5a9713b412e49bb5154469caedfb3028a97950c8400895'],
    [716,2,2,'7778c14acc565c6e89c8a1a5b3413909fb527f1bb1fecf0fdb0acf4522fbe3b8'],
    [728,2,2,'a3e4d751019c370b53dbbfa1d67717ade08ba9fe7afe7ccb4418248c7f36d8a3'],
    [732,1,1,'54d89841f503bf5633bf7025a5259a42654828ed0c008a213b8f04d86ae57317'],
    [770,1,1,'a555677f7afe8463d2926ce0616c0e373ab0c3b06fa69f434f3e97a77ffbad08'],
    [954,1,1,'52233e0d3f96db53fa2541dfd8131ed013589d14c05a6c1cbe2a28e95f12450f'],
    [977,0,5,'2171a35b50c8db96bb8e2cad36d01a1f5868702ddce11c3a276b4a1d47cbffee'],
    [984,1,1,'204ad1ebb6270a140bc5a8fa6a28ad951735702a0851bdd00cf2c289f991bf00'],
    [992,1,1,'2378567c89f383608008b5608009fc830ce101858edf5bc173e9e42c0aeba474'],
    [1016,1,1,'b4869a0696acc45fde96a38faef75ca67e6381578fbfccc279f841def1d80373'],
    [1033,1,1,'8c9fd8861d5a30e384a99e5fd3ad6c6e7947a02b2204debfa8f3f533a281beda'],
    [1049,1,1,'f554d9a675fac3dd8e04e537017478ba3705b5c2fdf965958f5b88338361eb19'],
    [1101,0,3,'809cb60620c094fb2d5088f6fc9d54dcb83260c9cbfa76d5482294c995bb91b3'],
    [1105,0,1,'c7ce9ebefe2cb14e70788ad3c54cdac4afbab082c191659acc981c857b891576'],
    [1115,0,1,'d70fcf11d3b79c1df8281c266a6939853dcf661ab35f5afba2309edccb72c7d8'],
    [1139,1,2,'c6b171418166e83144c936d95207725a015cc43af3a4970c779cd4ad61c2424b'],
    [1154,1,2,'65e4a7f0b84b8e06f110432cb0b447367f86164b1acf3de0607616a81d09bebc'],
    [1167,1,1,'bb7cae35963f9a5c41a7fe8ace6bca0e1d50055d1e6b63070962c2eab64bd3b6'],
    [1170,2,2,'fedff02ac15c98a0c1c5b8b3ba9524cbfbef519c5a6f40149c17c8813323a6ba'],
    [1209,0,5,'fd6bb1cb80b395f73f55e7243c2926a1c4afdc5f80bd09e83d99f7610ed99226'],
    [1302,2,9,'887134054b23899bf5bff10f998e776dda906e36025d53d540c0bbe0d9a8c30b'],
    [1307,1,1,'0607881091c07338b7a18fcf7b6745e543a8e952fcfceb03e512b3c894916504'],
    [1316,2,16,'b9ac268643569513b47a7c63fae2ee0bdf57aa3e5f0e9345aac1532a64b00a4e'],
    [1325,0,1,'7a819d09b1df8b246b1da3470086b5ae5a55186105f537c71ee814f37f04833e'],
    [1343,0,4,'9096f94a4a0404482a8bc1a7af7fce9a35824e1a72ffb0b079087f3bf9ec2116'],
    [1367,1,1,'e4c87b0f9115b29d9c96fd5300c398e4bdd70931f37c43ba0a3f47598b040fcc'],
    [1445,1,1,'ad956a21e7bf20f4aa6932b42df31fd7fdfcdfbb126077d84d71d8544ee44f8f'],
    [1462,0,13,'c8df264c4ff55ab0aaeee56b12439f0c040f9b6f87c01f707bc6685506c51f01'],
    [1465,1,2,'dfd8540ecc4bb99621a442901acdd17b3ee85b815fc061b3b52bcb92da1417e6'],
    [1467,1,1,'8cee61d4ab86fa227a2b72ec42f16882850bddc789b7ea4dd8558416494f68d6'],
    [1469,0,1,'a328e204d18e9a734b2890f03d8870036c7fea18a0c24aa5876a705432fee3a0'],
    [1472,1,1,'39ae3a3f4c826ed45af7c0249342fa33bb90401e77b4f3203e9bbccf62ac780a'],
    [1474,4,2,'2b56fb4722c96244a48b169f5e61e63c6b40f49cf1cf41a92d66779836e709a1'],
    [1485,0,1,'5547b1d1cd420d9e8e12d53d6c4689c69b3e9d2c0ea4fab6139d217ab60519b8'],
    [1491,1,1,'e4c141f7209d46c8792d9d692617a00529d377c209ec92814cf399b7d89ffe3c'],
    [1493,3,2,'606e999912ba73ced221157952239710d114098a7c444f8b62de09b9db2ec696'],
    [1504,1,1,'ef31ecb3477c6d0640719768449ff4f35d4a0c1a0338dd5f436f878b263d256c'],
    [1506,0,2,'815e101949f35d0f35266cc61c1872b56cd9111ad6d1a4e74c7bf951d7f628fd'],
    // Same substitutions and traversal order. Poll the deadline in batches
    // of at most 256 nodes, including both entry and return.
    [1513,20,35,'bc195af4921cc635a1fd9aa2afe609870704b17f1b8ddf520eb2272cd6eaa440'],
    [1539,1,1,'9de8831977884ea76df0badad59fca3d84b1560be7ac91d8a1a110d221799fd5'],
    [1625,1,1,'0a2f370478228c975e2493b245e7b6ce3fd4964de56598ab6d98f2418f4c52ce'],
    [1658,1,1,'4fd802ae300cd6806a8617e2ea827048beec58079e4ac5dda176315ff3f809ea'],
    [1662,1,1,'7eb0f3c553890ef04ad05242d2b28dc7c4f0864ed1e8ab359ecd3c81ec4427e1'],
    [1665,1,1,'0bf33f472289847ce222d5cde1d1a51cea36924bef1e5d5a3a9010b467e24ce0'],
    [1668,1,1,'79ddf6bc105c77a0ce15850819832e8c2005e6c2f75ee6128ddc2fc8257926f9'],
    [1678,1,1,'3ba58d813a2272384621b4e946d98384edcc47bd8ca95fa76839019e7890f6d1'],
    [1682,1,1,'03fa75d400f2ab76af59f3bda1d8ba23685a3cf9681e165bcc157d37c826dd80'],
    [1685,1,1,'0b4880f8d70b34f24c2245e1bc674a5e862f16c79268ea6998b3e0d1e2f33c01'],
    [1688,1,1,'c4147e676b537c647d3c10f6dc2fe9a0a4b4a1df0d286de1ee1cf43d0ff0782a'],
    [1708,1,1,'9ce5778beb7207b0dd8cf53e1a0ff9aad34dd8e55607d15574977c969f889ecb'],
    [1755,1,1,'93c770c2ad3b3a574804a598daaa78e0a51e5230877c6c0ab8faf3beb84641f7'],
    [1772,0,26,'ede336a1e5a00b7c2e3da3dbfa153c222c244fd9ed4198d22e5c307676893325'],
    [1778,2,2,'3aded4c0b27d11977c024c76d4a26b01078a2534dc84cf7f33a233093ccce4e6'],
    [1784,2,2,'3d90ae3b34142ca41c4418ed8d52d56584ba20801fbeff57e6de95525dd7473e'],
    [1792,1,3,'8c82fc9a1d1d8af5ff34191b7424c282f5d1de4b509179c3bce960b4870df823'],
    [1806,2,2,'b8c8b96e26cb2614e613fd6f65955b980fbeb1fff32b96ad72161c761b1249b6'],
    [1810,1,1,'0f5bbbc7ae4c0a0b2ca2d018e8bbc8f0967ff44b9a2ba936bfe9bd5f9ef9ab97'],
    [1814,1,1,'cdf28f91701d08aa9af43b6643c2edce029a71f3e220a32875bb3c476e7e856e'],
    [1825,7,11,'4ca07ef5b33af8b48625be9ad9e0458bccd1e312b54aa6ab1fca9559ab57dfb5'],
    [1833,2,3,'90d70e8f89ba105418166de269c28174c25595fec834f46444e06171a1240681'],
    [1836,1,9,'24f0ce445fd29d66f4c2d5d95974c4c372372e8aaee72c7d21e7c767af09bf3b'],
    [1888,0,2,'63f272cd620a71198acd75bd1ee3a84911b475c5c43591aef80298ed681742ac'],
    [1898,2,6,'edcd6c00accd76a2a6eaa2ca865edc9e67e534580f8f14d4fd6ee1da425250e8'],
    [1901,0,3,'2b5e914a521f19a80276b93f61924f6af952f458bc89232cef33334d6a86585f'],
    [1910,1,2,'10a80d7af64c2709f997a7351db0e009de69fa0493ed7a8ca71690c978ed5ff5'],
    [1914,0,2,'f8501e0f5258354fb19baae96c7145f2c9fc002410f966128e7909f642c8934c'],
    [1916,11,6,'2c4026ddb095dd057489b8cee3c0e665918e7b00d304dbf7c397bec943edadc3'],
    [1928,1,6,'f3daa9c6572fd322c7bf70d38efd4475494a08b37b3a829a2e2aefe61400c7ac'],
    [1931,2,2,'0224bc29767ddc202eedeeb12f45c1407f7bfbb821d103004a018d57ba40b66f'],
    [1949,1,1,'650a8a10a697fed43c06376b6596650811a7ee4afe2139ce53724e87ee65f747'],
    [1970,1,1,'026df78e70ab1121dd05519ba87439cd6b7e74de0405ae074d3c18962dff69b2'],
  ];
  auditEdits(baseline,guided,edits);
}
for(const file of ['astparser','initial','core','assist','savesparser']){
  const [original,guided]=await Promise.all(bases.map(async base=>{
    const source=await read(base+'/tt/'+file+'.js');
    return source.replaceAll('\r\n','\n').replace(/\/\/# sourceMappingURL=[^\n]+\s*$/,'').trimEnd();
  }));
  const expected=file==='astparser'?original.replace('                        return {\n                            type: token,',
    '                        if (this.tokens.length !== this.cursor - 1)\n                            throw TR("类型标注后还有多余的输入");\n                        return {\n                            type: token,'):original;
  if(file==='core')auditCore(expected,guided);
  else assert.equal(guided,expected,'类型论运行时代码已改变：'+file);
}
const catalog=JSON.parse(await read('guided/data/catalog.json'));
const targets=catalog.filter(q=>q.kind==='t').map(q=>q.target);
const proofs=JSON.parse(await read('guided/data/tt-proofs.json'));
const fixtures=Object.entries(proofs).map(([line,proof])=>{
  const q=catalog.find(item=>item.sourceLine===Number(line));
  return {line:q.sourceLine,proof,target:q.target,definition:q.kind==='t:='?q.name.slice(2):null};
});
// Use the real GUI for theorem and definition checks without launching the surrounding game.
const browser=await chromium.launch();
async function run(base){
  // The original TTGui installs a listener on #timeSelect. In the guided
  // edition that selector lives in the parent settings panel instead.
  const entry=base==='guided/engine'?'guided/workbench.html':base.slice(0,-3)+'/index.html';
  const html=(await read(entry)).replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
  const page=await browser.newPage();
  try{
    await page.route('http://tt-parity.test/**',async route=>{
      const path=new URL(route.request().url()).pathname;
      if(path==='/')return route.fulfill({body:html,contentType:'text/html;charset=utf-8'});
      if(!path.startsWith('/'+base+'/')||!path.endsWith('.js'))return route.fulfill({status:404,body:''});
      return route.fulfill({path:fileURLToPath(new URL('.'+path,root)),contentType:'text/javascript;charset=utf-8'});
    });
    await page.goto('http://tt-parity.test/');
    return await page.evaluate(async({base,fixtures,targets})=>{
      const directory='/'+base+'/';
      const {TTGui}=await import(directory+'tt/gui.js');
      const {ASTParser}=await import(directory+'tt/astparser.js');
      const {Assist}=await import(directory+'tt/assist.js');
      const {Core,InferTable,wrapVar}=await import(directory+'tt/core.js');
      const nativeLang=await import(directory+'lang.js');
      if(nativeLang.langMgr)nativeLang.langMgr.lang='zh';
      const parser=new ASTParser(), gui=new TTGui(true,true);
      // Install the entire native rule set and run the real survival puzzle checks.
      gui.updateTypeList(gui.unlockedTypes);
      gui.puzzleDefs=new Set(fixtures.map(f=>f.definition).filter(Boolean));
      // Three original definition puzzles sample random inputs. Supply the same
      // sequence in both isolated pages, without changing either runtime module.
      let seed=19;
      Math.random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32);
      function reset(){
        document.activeElement.blur();
        for(const input of gui.getInhabitatArray())input.parentElement.remove();
        gui.userDefinedConsts=[];
        gui.getHottDefCtxt(0);
      }
      function enter(source){
        gui.updateInhabitList();
        const input=gui.getInhabitatArray().at(-1);
        input.value=source;
        if(document.activeElement===input)input.blur();
        else input.onblur({});
        const classes=input.parentElement.classList;
        return !classes.contains('error')&&!classes.contains('infering');
      }
      function exercise(f){
        reset();
        if(f.line===1044)enter(fixtures.find(item=>item.line===1042).proof);
        const source=f.definition?f.proof:'('+f.proof+') : ('+f.target+')';
        const ast=parser.parse(source);
        const parsed=parser.stringify(ast);
        const type=gui.core.checkType(ast,[],true);
        const row=enter(source);
        const gate=f.definition?gui.queryDefPuzzle(f.definition):gui.queryType(f.target);
        if(!row||!gate)throw Error('示范未通过 '+f.line);
        return {line:f.line,parsed,elaborated:parser.stringify(ast),type:parser.stringify(type),gate};
      }
      const examples=fixtures.map(exercise);
      function rejected(source,target,definition=false){
        reset();
        const row=enter(source),gate=definition?gui.queryDefPuzzle(target):gui.queryType(target);
        if(row||gate)throw Error('无效证明被接受 '+source);
        return [source,row,gate];
      }
      const negatives=[rejected('0b : nat','nat'),rejected('rfl : (0=1)','0=1'),
        rejected('_ : False','False'),rejected('Fin := Ln:nat.True','Fin',true)];
      reset();
      // Record each intermediate tactic goal plus the final proof term.
      const assistant=new Assist(gui.core,'Pa:U,a->a');
      const goals=()=>assistant.goal.map(g=>parser.stringify(g.type));
      const steps=[goals()];
      for(const command of [['intro','A'],['intro','x'],['exact','x'],['qed']]){
        assistant[command[0]](...command.slice(1));
        steps.push(goals());
      }
      const term=parser.stringify(assistant.elem);
      if(!enter('('+term+') : (Pa:U,a->a)')||!gui.queryType('Pa:U,a->a'))throw Error('策略证明项未通过内核');
      const reductions=['(Lx:nat.x) 3','add 2 3','mul 3 4'].map(source=>{
        const ast=parser.parse(source);
        return parser.stringify(assistant.whnf(ast,[]));
      });
      reset();
      const checkRow=(source,accept)=>{
        if(enter(source)!==accept)throw Error(base+' 行判定不符 '+source);
      };
      for(const source of ['True : U','U : U1','U1 : U2','(Lx:U.x) True : U',
        '(Lf:(nat->nat).Lx:nat.f x) === (Lf:(nat->nat).f)',
        '@refl _ nat 0 : 0=0','tw := Lx:nat.succ (succ x)','tw 0 === 2','rfl : tw 0=2'])checkRow(source,true);
      for(const source of ['True : U1','U : U','U1 : U','(Lx:U.x) U : U',
        '(Lf:(nat->nat).Lx:nat.f (succ x)) === (Lf:(nat->nat).f)',
        '(Lp:(nat X nat).(pr0 p,pr1 p)) === (Lp:(nat X nat).p)',
        'tw 0 === 3','rfl : tw 0=3','ghost === ghost','0 nat === 0 nat'])checkRow(source,false);
      reset();
      enter('rflx := refl ?x');
      if(gui.queryType('3=3'))throw Error('含待定参数的模板直接通过了题目');
      checkRow('rflx : 3=3',true);
      checkRow('rflx : 0b=0b',true);
      checkRow('rflx : 0=1',false);
      if(!gui.queryType('3=3')||!gui.queryType('0b=0b')||gui.queryType('0=1'))throw Error('模板实例判定不符');
      reset();
      for(const row of ['missing := ?p : False','borrow := missing','borrow : False'])enter(row);
      if(gui.queryType('False'))throw Error('未填的证明空位被当成了 False 的证明');
      reset();
      checkRow('ib := 0b',true);checkRow('ib : Bool',true);
      const first=gui.getInhabitatArray()[0];
      first.value='ib := true';first.onblur({updateDefs:true});
      if(gui.queryType('Bool'))throw Error('修改前提后仍然沿用了失效的类型标注');
      reset();
      // Reuse one cache in a table with gaps, with outer and cached contexts.
      const cacheCore=new Core();
      cacheCore.clearState();
      const table=cacheCore.state.inferTable;
      for(const name of ['0','2','10','named'])table.list.set(name,[]);
      const cachedAst=parser.parse('Pa:?alpha,?beta');
      const cachedTable=new InferTable(cachedAst);
      cachedTable.list.get('beta').push(['a',parser.parse('?alpha'),1]);
      cachedTable.rel['?beta:']=parser.parse('?alpha');
      const cachedBonds=cacheCore.state.bondVarRel.clone();
      const context=[['outer',parser.parse('nat'),100]];
      const cacheLoads=[];
      for(let i=0;i<3;i++){
        if(i===2)table.list.delete('0');
        const ast=cacheCore.loadConstTypeCache(context,cachedAst,cachedTable,cachedBonds,2);
        cacheLoads.push(structuredClone({ast,list:[...table.list],rel:table.rel}));
      }
      // Compare actual representatives, path compression, map order and sizes,
      // not just the equivalence classes. Exercise both sides of worker cloning.
      const freshBonds=()=>{
        cacheCore.clearState();
        return cacheCore.state.bondVarRel;
      };
      const dump=ds=>[[...ds.parent],[...ds.size]];
      const source=freshBonds(),dest=freshBonds();
      for(const [x,y] of [[1,1023],[1024,1025],[1,1024],[7,9],[13,Infinity],[4096,2**32]]){
        source.union(x,y);
      }
      source.add(undefined);
      dest.union(8,14);
      dest.merge(source,7);
      dest.merge(source,7);
      const copy=dest.clone();
      copy.union(1032,16);
      const transported=structuredClone(copy);
      Object.setPrototypeOf(transported,Object.getPrototypeOf(dest));
      const bonds=[dump(source.clone()),dump(dest.clone()),dump(transported)];
      const savedParent=dest.parent,savedSize=dest.size;
      dest.merge(transported,4096);
      dest.union(8,16);
      if(savedParent!==dest.parent||savedSize!==dest.size)throw Error('绑定变量表引用失效');
      bonds.push(dump(dest),dump(copy),dump(transported));

      // Solving ?late inserts ?added during the type check. Substitution
      // removes ?self and makes the earlier ?out ready before ?other.
      cacheCore.clearState();
      const pending=cacheCore.state.inferTable;
      for(const [key,value] of [['?out','?late'],['?self','?self'],['?late','U@'],
          ['?late:','?added'],['?other','U@']])pending.rel[key]=wrapVar(value);
      cacheCore.solveInferRel();
      const order={solved:[...pending.solved],rel:Object.entries(pending.rel).map(([k,v])=>[k,v.name])};

      // Recheck a failed assertion between successful ones. Compare ordered
      // substitutions and solved keys even when the final type is the same.
      const inference=[];
      for(const [source,accept] of [['@refl _ nat 0 : 0=0',true],['rfl : 0=1',false],
          ['rfl : succ 3=4',true],['@refl _ nat 0 : 0=0',true]]){
        const ast=parser.parse(source);
        let type,error;
        try{type=parser.stringify(gui.core.checkType(ast,[],true));}
        catch(e){error=String(e);}
        if(Boolean(error)===accept)throw Error('推断判定不符 '+source);
        const it=gui.core.state.inferTable;
        inference.push({type,error,term:parser.stringify(ast),keys:[...it.list.keys()],
          solved:[...it.solved],rel:Object.entries(it.rel).map(([k,v])=>[k,parser.stringify(v)]),
          deferred:it.defered.map(([a,b])=>[parser.stringify(a),parser.stringify(b)])});
      }
      // The reference renames the source of a deferred equation. The corrected
      // kernel renames only the imported copies. Pin both exact outcomes.
      const isolated=base.startsWith('guided/');
      const deferredCases=[
        ['(Lx:_.a) 0','inl 0 : a',isolated],
        ['(Lx:_.a) 0','z := inl 0 : a',isolated],
        ['inl 0 : a','refl a',true],
        ['inl 0 : a','z := refl a',true],
        ['(Lx:_.a) 0','0 : a',false]
      ];
      const firstRow='a := (Lx:U.x) (_ + _)';
      function inspectDeferred(){
        const rows=gui.getInhabitatArray();
        const table=(gui.userDefinedConsts[0]?.[2]?.type??gui.core.state.defTypes.a)[1];
        const constraints=table.defered.map(([a,b])=>[parser.stringify(a),parser.stringify(b)]);
        return {accepted:!rows[2].parentElement.matches('.error,.pending'),
          incomplete:rows[2].parentElement.classList.contains('infering'),
          registered:Boolean(gui.userDefinedConsts[2]),constraints,pass:gui.queryType('a')};
      }
      const deferred=deferredCases.map(([middle,last,expected])=>{
        reset();
        for(const line of [firstRow,middle,last])enter(line);
        const result=inspectDeferred();
        if(result.accepted!==expected||result.pass!==(!isolated&&expected)||result.incomplete!==(isolated&&expected)||!result.constraints.length||
           result.registered!==(expected&&last.startsWith('z :=')))throw Error('延后约束的判定不符 '+last);
        return result;
      });
      if(base.startsWith('guided/')){
        const {NotebookReplay}=await import(directory+'tt/notebook-replay.js');
        for(const [i,[middle,last,expected]] of deferredCases.entries()){
          reset();
          let complete;
          const replay=new NotebookReplay(gui,{}, {},()=>complete?.());
          const rows=()=>gui.getInhabitatArray();
          const wait=fn=>new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(Error('后台复算没有结束')),10000);
            complete=()=>{clearTimeout(timer);resolve();};
            fn();replay.setActive(true);
          });
          const check=path=>{
            const actual=inspectDeferred();
            if(JSON.stringify(actual)!==JSON.stringify(deferred[i]))
              throw Error(path+' '+last+' '+JSON.stringify(actual)+' / '+JSON.stringify(deferred[i]));
          };
          const edit=(index,value)=>{
            const input=rows()[index];
            input.parentElement.querySelector('.inhabitat-div').click();
            input.value=value;input.blur();
          };
          const invalidate=gui.invalidateAfter;
          gui.invalidateAfter=row=>replay.invalidate(rows().indexOf(row));
          try{
            for(const source of [firstRow,middle,'0']){
              gui.updateInhabitList(null,undefined,{focus:false});
              rows().at(-1).value=source;
            }
            await wait(()=>replay.invalidate(0));
            await wait(()=>edit(2,last));check('修改末行');
            if(!expected){await wait(()=>replay.retryErrors());check('重试');}
            await wait(()=>replay.invalidate(0));check('全量复核');
            reset();
            for(const source of [firstRow,middle])enter(source);
            await wait(()=>edit(0,firstRow));enter(last);check('重验前两行后追加');
            // Submission and inspection must never commit a second edit.
            const input=rows()[1],blur=input.onblur;
            const context=()=>JSON.stringify(gui.userDefinedConsts[0][2].type[1].defered);
            const originalContext=context();
            input.classList.remove('hide');
            input.onblur=()=>{throw Error('提交触发了行编辑')};
            try{
              gui.getHottDefCtxt(input);
              gui.showReduction(parser.parse('(Lx:_.a) 0'));
              if(gui.queryType('False',true))throw Error('试算错误地得到了 False');
              if(gui.queryType('a',true))throw Error('末行优先改变了判定');
              check('只读试算和重复提交');
              if(context()!==originalContext)throw Error('查询写回了前文的约束');
            }finally{input.onblur=blur;input.classList.add('hide')}
            // Check that deleting the suffix restores the initial prefix.
            const confirm=window.confirm;
            try{
              window.confirm=()=>true;
              gui.folders.selection=new Set(rows().slice(1));
              gui.folders.render();
              const remove=[...gui.folders.dialog.querySelectorAll('button')].find(b=>b.textContent==='删除所选证明行');
              await wait(()=>remove.click());
              if(rows().length!==1)throw Error('目录删除后仍有多余的行');
            }finally{window.confirm=confirm;}
            enter(middle);enter(last);check('目录删除后重新输入');
            await wait(()=>edit(2,''));enter(last);check('单行删除后重新输入');
          }finally{replay.stop();gui.invalidateAfter=invalidate;}
        }
      }
      reset();
      gui.disableAxiom('ua','ua_id2eqv','id2eqv_ua','fnext','fnext_happly','happly_fnext');
      gui.updateTypeList(gui.unlockedTypes);
      for(const name of ['ua','@ua','fnext','@fnext','ua_id2eqv','fnext_happly'])checkRow(name,false);
      checkRow('0I : I',true);
      gui.enableAxiom('ua','ua_id2eqv','id2eqv_ua');
      gui.disableAxiom('I','0I','1I','ind_I','rec_I','segI','apd_segI','ap_segI');
      gui.updateTypeList(gui.unlockedTypes);
      checkRow('@ua',true);checkRow('0I : I',false);checkRow('segI',false);checkRow('@fnext',false);
      reset();
      const beginner=new TTGui(false,true);
      beginner.updateTypeList(beginner.unlockedTypes);
      for(const source of ['7','7 === 7','succ','0 : nat','refl true : true=true']){
        beginner.updateInhabitList();
        const row=beginner.getInhabitatArray().at(-1);
        row.value=source;
        if(document.activeElement===row)row.blur();else row.onblur({});
        if(!row.parentElement.matches('.error,.infering'))throw Error('提前使用未解锁规则 '+source);
      }
      // The GUI and background replay share the same calculation cases.
      // Compare those cases verbatim after normalizing indentation and receiver.
      // Reproduce the failures on the actually shipped 1.0 workbench as
      // well as checking that the guided workbench rejects the same input.
      const corrected=base.startsWith('guided/');
      const same='same := ind_nat (Lx:nat.nat->U) (ind_nat (Ly:nat.U) True (Ly:nat.Lz:U.False)) (Lx:nat.Lf:nat->U.ind_nat (Ly:nat.U) False (Ly:nat.Lz:U.f y))';
      const partial='code_nat := Lx:nat.Ly:nat.ind_nat (Lz:nat.U) (same x y) (Li:nat.Lt:U.False) (ind_nat (Lz:nat.nat) x (Li:nat.pred) 13)';
      const badProof=['a := _','b := (Lx:True.Ly:False.y) a a','b : False'];
      const openType=['a := (Lx:U.x) _','v := true : a'];
      const alias=[...openType,'w := v','w : False'];
      const unfilledFin=['Fin := ind_nat (Lx:nat.U) False (Lx:nat.Ly:U._)'];
      const shortSum=[
        'hd := ind_List (Ll:List nat.nat) 0 (Lx:nat.Ll:List nat.Ln:nat.x)',
        'tl := ind_List (Ll:List nat.List nat) nil (Lx:nat.Ll:List nat.Lr:List nat.l)',
        'sumList := Ll:List nat.add (hd l) (add (hd (tl l)) (hd (tl (tl l))))'
      ];
      const once=['del_0:=ind_List (Ll:List nat.List nat) nil (Lx:nat.Lxs:List nat.Lr:List nat.ind_nat (Ln:nat.List nat) xs (Ln:nat.Lz:List nat.cons x r) x)'];
      for(const [lines,passed] of [
        [openType,()=>gui.queryType('False')],[alias,()=>gui.queryType('False')],
        [['_ : U'],()=>gui.queryType('U')],[unfilledFin,()=>gui.queryDefPuzzle('Fin')],
        [once,()=>gui.queryDefPuzzle('del_0')],[shortSum,()=>gui.queryDefPuzzle('sumList')]
      ]){
        reset();lines.forEach(enter);
        if(passed()===corrected)throw Error('不完整解答的结果不符 '+base+' '+lines);
      }
      reset();enter(once[0].replace('nat) xs','nat) r'));
      if(!gui.queryDefPuzzle('del_0'))throw Error('正确的删除函数未通过');
      reset();enter('Fin := (Lu:False.ind_nat (Lx:nat.U) False (Lx:nat.La:U.a+True)) _');
      if(!gui.queryDefPuzzle('Fin'))throw Error('常量函数丢弃的参数不影响计算');
      reset();['a := (Lx:U.x) (nat+True)','inl 0 : a'].forEach(enter);
      if(!gui.queryType('a'))throw Error('已填满的和类型未通过');
      const guard=()=>{
        if(gui.queryType('False',true)===corrected || !!gui.userDefinedConsts[1]===corrected)
          throw Error('失败定义的登记与验题不符 '+base);
        if(corrected&&Object.hasOwn(gui.core.state.defTypes,'b'))throw Error('失败的 b 仍有类型缓存');
      };
      reset();badProof.forEach(enter);guard();
      reset();enter('what := _');
      if(gui.queryDefPuzzle('what')===corrected)throw Error('未完成的 what '+base);
      reset();enter('a := true : True : False');
      if(!!gui.userDefinedConsts[0]===corrected)throw Error('未检查标注的末尾 '+base);
      const originalRandom=Math.random;
      try{
        for(const v of [0.1,0.95]){
          Math.random=()=>v;
          reset();enter(same);enter(partial);
          if(gui.queryDefPuzzle('code_nat')!==(!corrected&&v===0.1))throw Error('抽样范围 '+base+' '+v);
          reset();enter(same);enter('code_nat := same');
          if(!gui.queryDefPuzzle('code_nat'))throw Error('合法的自然数比较未通过 '+base);
        }
      }finally{Math.random=originalRandom}
      if(corrected){
        const {NotebookReplay}=await import(directory+'tt/notebook-replay.js');
        const fixture=n=>fixtures.find(item=>item.line===n).proof;
        // These candidates agree with *every* former sample. Clipping k to n
        // leaves the old triangle intact, clipping Fin at 4 preserves 0..4,
        // and 0!! was outside all of the former random draws.
        const clip='clipB := ind_nat (Ln:nat.nat->nat) (Ln:nat.0) (Ln:nat.Lf:nat->nat.ind_nat (Lk:nat.nat) 0 (Lk:nat.Lr:nat.succ (f k)))';
        const variants=[
          {name:'Combin',expected:'Combin 0 1',lines:[clip,fixture(1678).replace('Combin','goodB'),'Combin := Ln:nat.Lk:nat.goodB n (clipB n k)']},
          {name:'Fin',expected:'Fin 5',lines:[clip,fixture(1569).replace('Fin','goodFin'),'Fin := Ln:nat.goodFin (clipB 4 n)']},
          {name:'factorial2',expected:'factorial2 0',lines:[fixture(1680).replace('factorial2','goodFact'),'factorial2 := ind_nat (Ln:nat.nat) 0 (Li:nat.Lr:nat.goodFact (succ i))']},
          {name:'Combin',expected:'类型',lines:['Combin := Lx:nat.0']}
        ];
        const rejectVariant=({name,expected})=>{
          const result=gui.definitionResult(name);
          if(result.passed||!result.reason.includes(expected)||Object.hasOwn(gui.core.state.defTypes,name)||
             Object.hasOwn(gui.core.state.userDefs,name))throw Error(name+' 核查结果不符 '+JSON.stringify(result));
        };
        for(const variant of variants){
          reset();
          for(const source of variant.lines.slice(0,-1))if(!enter(source))throw Error('辅助定义未通过 '+source);
          if(enter(variant.lines.at(-1)))throw Error('错误定义被接受 '+variant.name);
          rejectVariant(variant);
        }
        // Recurse over k first, via a user-chosen auxiliary definition.
        reset();
        if(!enter('chooseK := Ln:nat.Lk:nat.ind_nat (Lx:nat.nat->nat) (Lt:nat.1) (Lj:nat.Lg:nat->nat.ind_nat (Li:nat.nat) 0 (Li:nat.Ls:nat.add s (g i))) k n')||
           !enter('Combin := chooseK')||!gui.definitionResult('Combin').passed)throw Error('按 k 递归的组合数未通过');
        gui.getInhabitatArray()[0].value='chooseK := Lx:nat.Ly:nat.0';
        if(gui.definitionResult('Combin').passed)throw Error('修改辅助定义后仍接受旧计算');
        for(const lines of [badProof,alias,openType,unfilledFin,once,shortSum,['what := _'],['a := true : True : False'],[same,partial],...variants.map(v=>v.lines)]){
          reset();
          const replay=new NotebookReplay(gui,{}, {},()=>{});
          try{
            for(const line of lines){
              gui.updateInhabitList(null,undefined,{focus:false});
              gui.getInhabitatArray().at(-1).value=line;
            }
            await new Promise((resolve,reject)=>{
              const timer=setTimeout(()=>reject(Error('重放超时')),15000);
              replay.onDone=()=>{clearTimeout(timer);resolve()};
              replay.invalidate(0);replay.setActive(true);
            });
            if(lines===badProof)guard();
            const variant=variants.find(v=>v.lines===lines);
            if(variant)rejectVariant(variant);
            if(gui.queryType('False')||gui.queryDefPuzzle('Fin')||gui.queryDefPuzzle('del_0')||gui.queryDefPuzzle('sumList'))
              throw Error('重放通过未完成的定义或错误的分支 '+lines);
            if(gui.queryDefPuzzle('what')||gui.queryDefPuzzle('code_nat')||gui.userDefinedConsts[0]?.[0]==='a'&&lines.length===1)
              throw Error('重放意外通过 '+lines[0]);
          }finally{replay.stop()}
        }
        const {checkDefinitionPuzzle}=await import(directory+'tt/notebook-judge.js');
        // Count distinct comparisons, including longer and repeated list inputs.
        const counts={what:1,ftr:8,ftreq:8,code_nat:64,Fin:10,Combin:61,factorial2:26,
          fillList:8,joinList:9,lenList:11,sumList:11,mapList:11,invList:10,
          firstList:10,lastList:10,del_0:10,count_0:10};
        for(const [name,count] of Object.entries(counts)){
          const samples=new Set();
          const probe={state:{userDefs:{[name]:{}},sysDefs:gui.core.state.sysDefs},checkType:ast=>samples.add(parser.stringify(ast))};
          if(!checkDefinitionPuzzle(probe,name)||samples.size!==count)throw Error(name+' 样例数 '+samples.size);
          if(name==='Combin')for(const formula of ['Combin 0 1 === 0','Combin 8 9 === 0','Combin 13 2 === 78','Combin 5 2 === add (Combin 4 1) (Combin 4 2)'])
            if(!samples.has(parser.stringify(parser.parse(formula))))throw Error('漏掉组合数样例 '+formula);
        }
      }
      const checker=base.startsWith('guided/')?(await import(directory+'tt/notebook-judge.js')).checkDefinitionPuzzle:gui.queryDefPuzzle;
      const puzzleBody=checker.toString().replaceAll('this.core','core').split('const def = core.state.userDefs[name];')[1];
      if(!puzzleBody)throw Error('未找到定义题的计算检查');
      return {parsedTargets:targets.map(t=>parser.stringify(parser.parse(t))),
        // Compare all unchanged calculation tests. The three former random
        // ranges have their own exhaustive input check below.
        puzzleChecker:puzzleBody.replace(/if \(name === "code_nat"\)[^]+?(?=else if \(name === "what")/,'')
          .replace(/else if \(name === "factorial2"\)[^]+?(?=        else\s+return false;)/,'')
          .split(/\r?\n/).map(line=>line.trim()).join('\n'),
        examples,negatives,steps,term,reductions,cacheLoads,bonds,inference,order,deferred};
    },{base,fixtures,targets});
  }finally{await page.close()}
}
try{
  const original=await run(bases[0]);
  const guided=await run(bases[1]);
  const expectedDeferred=(ids,accepted,template=false)=>ids.map((pair,i)=>({
    accepted:accepted[i],incomplete:template&&accepted[i],registered:accepted[i]&&(i===1||i===3),pass:!template&&accepted[i],
    constraints:[['(@max ?'+pair[0]+' ?'+pair[1]+')','@0']]
  }));
  assert.deepEqual(original.deferred,expectedDeferred(['56','56','45','45','12'],[false,false,true,true,false]));
  const fixed=expectedDeferred(['01','01','01','01','01'],[true,true,true,true,false],true);
  assert.deepEqual(guided,{...original,deferred:fixed});
  assert.deepEqual(original.order.solved,['?late','?late:','?out','?out:','?other','?other:','?added','?added:']);
  assert(!original.order.rel.some(([key])=>key==='?self'));
  assert.deepEqual(original.inference[0],original.inference[3]);
  assert.deepEqual(original.reductions,['3','5','12']);
  assert.deepEqual(original.cacheLoads.map(({ast})=>ast.nodes.map(node=>node.name)),
    [['?1','?3'],['?4','?5'],['?0','?6']]);
  console.log('类型层双轨核对通过：'+targets.length+' 个类型目标的解析、'+fixtures.length+' 份证明（含全部 '+fixtures.filter(f=>f.definition).length+
    ' 道定义题）、4 个拒绝样例、3 个归约、一条逐步策略证明、3 次定义缓存加载、绑定变量合并、推断顺序及五组延后约束的编辑与复算。');
}finally{await browser.close()}
