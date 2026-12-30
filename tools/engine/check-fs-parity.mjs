import assert from 'node:assert/strict';
import {auditEdits} from './audit-edits.mjs';
import {readFile,readdir} from 'node:fs/promises';
import {langMgr} from '../../original/deductrium-20261212/deductrium-main/js/lang.js';
import {Unlocks} from '../../guided/engine/unlocks.js';
import {supportRules,toolsFor} from '../fixtures/proof-fixture-tools.mjs';
import {walkthroughPacksFor} from '../../guided/content/logic/theorem-packs.mjs';
import {LegacyCodec} from '../../guided/engine/legacy-codec.js';
import {courseSymbols} from '../../guided/engine/fs/course-symbols.js';

const root=new URL('../../',import.meta.url);
const original=new URL('original/deductrium-20261212/deductrium-main/js/fs/',root);
const guided=new URL('guided/engine/fs/',root);
const json=async name=>JSON.parse(await readFile(new URL('guided/data/'+name+'.json',root),'utf8'));
const [catalog,fixtures]=await Promise.all([json('catalog'),json('milestones')]);
const questions=catalog.filter(q=>q.kind==='p'||q.kind==='d');
langMgr.lang='zh';

// Compare the shipped programs that the browser imports. Only normalize line
// endings, source maps, definition hook, literal repairs and the reviewed changes below.
const coreFiles=['astparser','astmgr','assertion','metarule','proof','formalsystem','initial','savesparser'];
const edits={
    savesparser:[
        [88,0,8,'2fda97027355302eeda6da09919218a89ddde8f8a963dc1a0ce5db8950188448'],
        [90,1,1,'f8e68585717fb17df67e0b4469cc6d48251f5fc2d761fc6a5c082a1caf9fa158'],
        [118,2,26,'14588eade779be0c2bf2598590e5cfa67b70e78224aedea0dbe7725cc46700a0'],
        [122,0,1,'97b0b9c16d05c73f48e25323fa8201e34d60ffc4dbdb18a8723022073e7980dc'],
        [124,2,0,'cf9e5d37cb1eb4dda536286af33cae55dd8ceda3e6d1b4fc998acb9bae41b83e'],
        [134,4,1,'f056fdfc7a78797aaa30d43389b1e4b996a29b6bc23e4b26444922283eb98bb3'],
    ],
    initial:[
        [16,1,1,'34da16a32dbf012453b1312e69192af43382d7985d50a8d9a0e50d7f88ee7e2f'],
        [43,1,1,'649edc1f56bf157e425106f77c080a99cf45512cf0da2d2d8649f712fd3db961'],
        [45,1,1,'dac42720b06f5c1310bab4d75ab1f612119ed6e59569449b63536ba48d2e51a5'],
        [304,1,1,'06a61902b4298e503c301f6d81b86823c3fda3e07998eee37f3362621ae3d924'],
        [316,1,1,'e5a279fd291a9c75b3f6c18d5bff7750f4ed55ce03792076577f62d776ee998b'],
        [416,1,1,'644d89b99a8401ae1290afc85a926e5f883507255696315080891ec77b029583'],
        [437,2,2,'06ed6086ff26905209a18cf75d25f38ff9736d1c4488199d9830168a048171d1'],
        [440,1,1,'a0aad08ae8c767aa8c4d6a54b388876e9d97c9a0db9c31c5c9a152c0ae90c287'],
    ],
    astparser:[
        [69,1,4,'aebfb548531a4f3953be0f075762c4259ab7c24f656770dcc7c5eebcb8dff94a'],
        [99,1,1,'40a11cadfe55de0c85f6f218649a5027d11ac9d1a7a884c26474a013b0db9c54'],
    ],
    // Variable collection and simultaneous substitution into independent copies.
    astmgr:[
        [7,1,3,'348deb13623522a8331d4b1911cb60bdc2b7ca2400ded31258d3e18892048e8f'],
        [40,1,1,'f09c25dfbf5a98ccab1993961a849d7cddd672dbafb6ac0e3322f1996595d3a9'],
        [82,3,8,'e09ef1b9ca0d1a13a07f4b61537073d54836449f5533b7c117cb719010dedd48'],
        [86,1,23,'52d4e5e9201e88ef89f35ebd1b9c458e295354ec80ef6197aef32d26e15fb273'],
    ],
    // Check roles, borrow internal matches and detect system functions.
    assertion:[
        [3,0,1,'558206ce0162707ef9531114a9a23da08d0b3be4a4583c86bf5283ab0987e7bc'],
        [9,0,2,'08822668a68997777c9a23a5b8d53f3a95a4c29bae557571374503119abae491'],
        [45,0,20,'2e5c209848dd6d8c11c5e73863baa536b8cdf82086d4d5373f75745ea791b202'],
        [98,14,1,'f6f2b941dd2987780c651c2a426f0e1c95a0bece584ef377d873c4044aabac2b'],
        [114,1,4,'865dfe242e0f769ad735f41aeca07f8fd40443b06ca914a97952c3c27e274336'],
        [116,12,9,'1b40b1e9ca014dc52371e016d917517e2d747677ae6201d2291ebb1d27b02a3b'],
        [283,4,0,'4fddddf2296210a8c08bac119b537079acc829e48f656462754fad226c805c46'],
        [289,4,5,'3015510db7afc6215fa2563f8ebfe68eb6499f24b5ec1490e81b4e4419aa16b2'],
        [294,26,5,'3ac74ccc921b40770f33a15cbcdf363c550553b87dc0fa277fa347e19b1006ea'],
        [322,2,2,'33a2b10d1d2c9b3564b3169a7a41a05d66a922cf4d6c56847602070f9c59a581'],
        [326,1,3,'6422a0a5280eacd0bd6fdbe90a28b43aa1a3c361f5342cb49e37758d7ad7d0a2'],
        [328,2,4,'92b01175d1b0b999897f1e2af35cadc57dbe2a81babe02f7a4ac55fb11bf3abd'],
        [333,5,9,'b3433c8e1c36794a81d5090bca1bbbb6481c98132ace4c8023187c47e9df2ffb'],
        [339,2,2,'6a52532ae779225f81b1b7f2631823ec5fecef9a9c29c29aa2e8f4d9f6f500ca'],
        [499,77,3,'86687cb525ce94b08cd41e0141af0c440c71f9229ca6503cbe93c757f3104cbe'],
        [580,18,8,'d60f2d20f7f01f9ea24f854e8b82b6d966c2dd9f88b2f267782611854ae48875'],
        [653,1,2,'2b18ec1e65918b4e85ed866ebfe512ff4a1edde45435cf4af7893556c77354fb'],
        [658,2,0,'3a63734918c15a128b1ed3909ee75a7475f342b469fb2a6e63d4855c883e1882'],
        [672,1,1,'c5b91f1f5560c48eb3533a562c95d0622f514b514b6d83b86feaec1f5b5f34ad'],
        [707,7,6,'5e968cf0375bf97c2a8288314f1fa5b8c7b145f3b95cfd0d4eb125b8c2d8aec7'],
        [718,1,1,'92a312c175af8978a28ebdf0631aa9a1131967222886d88ed2eb13b7e542e05f'],
        [720,2,1,'30d4b894218c65af7ffa8a05e80ac52208cca68578e609307c04dd95fdd27d97'],
        [747,1,6,'6f98b0b82e70d7ca56789d95d580b1ec6fc6e47e8de27dd5035dbd84a8ee1539'],
        [953,1,2,'0870ccf0dd78c5fd74e5a441609435bbb8f8b45bf1f5d02b6f5cdcb8ba855938'],
        [955,1,1,'7232d4eb874fd0adfbfed58dcdba37d3f6fd30b8dbfe4486519dfced44fd3b92'],
        [962,32,2,'70dbd31a54f0fd8b13c8fd3f195fbd1e652609bce6684a1d508b35411f4c71b2'],
        [1003,1,1,'ae0248eb51158327d44b19a78eb9bbba7d1356b0834ce599f326b1e991e1dd28'],
        [1008,1,1,'aa1a7cc91213cfa1a3b32a0ddf1126b2cb0aa136c8ffa679f5233054fdbc1272'],
        [1028,2,2,'5dda955e842c18e84c593ff25588162ee10694752ab34315b7caa856dc5cecb6'],
        [1031,1,1,'6085d894632982b7c8fdbf91efe1b8616ffff3262d07606447f0ee80794dd43c'],
        [1036,1,1,'07f3fab4d9deda093fec078301c11582ebea6974c658a109211d71c41ca3cbce'],
        [1046,2,2,'8dcc411c3866b3a9bebb211a8d4cf66106fef6ecb550631eac5a6e297d6725fc'],
        [1062,1,1,'d5c5ef43e5b58b6acba9678668729f836bcde1ea2249498ebba905ffeb9c5813'],
        [1183,1,1,'aa04a749b49a6b1ded4116bdfa95c1739064161ea86f53072f2acf5bf3cf4e6f'],
        [1217,0,7,'730e319525cf97e35369098b963e5020d93f57e518674a98e10af8ff210404d6'],
        [1224,1,1,'d21b2bf1ffea590227efae8fab0a8d458e491e5d110f4fa157bf74e6515fd5df'],
        [1277,8,10,'8a97a385730d457fa88c7faf25ed798d3bdd8c0c105ab35eed1f2dc54726e0d1'],
    ],
    // Shared traversal of rule names. Parsing and stringification are unchanged.
    metarule:[
        [138,8,36,'e16d366ea53b83cbf0d9113698eb06a6d3eeb0ee2e76fb99ba7f29b7aef406e6'],
    ],
    // Literal and arithmetic proofs, rule lookup, copy-on-write matches and macro expansion.
    formalsystem:[
        [8,1,0,'d3dbb8db8d33d7cd85f5ed2858d638cdc47bcfce8e9db26e64f2a725f8dde1bc'],
        [23,3,6,'83498165e8b26271c05bfbebb198afa6c374b385a9b3a0f8e8103f727f70e588'],
        [28,6,0,'bd6cfbf95fb6ef09b1898728dfb3b3d9eac87856dba494e763eb0e17c615a512'],
        [35,0,1,'ca91e5104a02ac3c420588537c6ccec127054e50dd7647da2a42b2bd13cf6d12'],
        // Packaged rules cannot be deleted or renamed. Renaming other
        // entries stages all references (including meta macros) together.
        [83,0,1,'40315ffdfa96337c16a060e4f0d24ae2968ae429ec52c411d08be36c97239b3d'],
        [107,0,20,'10e9efdf75aebc360827ba0c51ade39950d7340fc70ba1118b0a2c77aa07c449'],
        [124,45,55,'96009f8d113c409c4eff21ea49438e1fd26b29f544d8d5f4d59c342768ca5e6b'],
        [230,0,1,'ca91e5104a02ac3c420588537c6ccec127054e50dd7647da2a42b2bd13cf6d12'],
        [441,0,5,'fa5c254b970c7bb7bf3bfc82373003b217f4791f4d4e44dca6885ca0f1e411b5'],
        [442,1,1,'4857cffd17b82bef8569f82bd298c609862b66d2e7f28d593c5dd906b1a3fba1'],
        [445,0,20,'dadcb586a5f6da6a0ff8278b79b556ca53e857e9f955fef48a1b0ee6981a79b1'],
        [449,24,5,'e60c8fca1e7e989b80c62f54a2c7d6926e146b13d0d2a2cb7fcfbac6f905e158'],
        [478,0,1,'20d25c04e2357196fb0683d2af3b6e17bf2fe7245fccd2ecfae0498fdb9bc0a1'],
        [482,0,9,'9bd0b16b55def4f71eff0f3a440b65ece5b64fe415919c78eea58723c592bc20'],
        // getAtomDeductionTokens delegates the same walk to RuleParser.
        [549,8,2,'1d833ecd617704d79a39785a95037794fdee9e332451ed57bf8106c4ee45d03e'],
        [558,0,1,'9020c9d45916d3ebdaf891dedb7e12b120eac28399b6f84317199e227b2ef89a'],
        [562,0,3,'4db84a8fc5cbb0f76da356219ae7802ec06b758049c44201883734679be65950'],
        [563,1,4,'790715e0ff612bb4e09fdcc125bcb52bb567d96ec7f7583241bc19d00a91f507'],
        [632,1,1,'2551ba81e307c9fb5eb0fc6d3708550cff4267c0054fec83426859d7cf1d1a73'],
        [634,1,1,'15f86cfafaafd7b89d35160add24c0e1fa1c39e7c2ef4c7dbdbb71506bb976a9'],
        [777,1,1,'b3c2a90dd1966066f2034703f07de8ae730df20f395b95d515ccd58a5450e6a6'],
        [785,1,1,'3e5c16a06c59f4c8c054c37d7c2f84c89e0b27aee98d470e85e07b64cca2fcb8'],
        [795,0,1,'ca91e5104a02ac3c420588537c6ccec127054e50dd7647da2a42b2bd13cf6d12'],
        [803,2,7,'f2b55e037b86aa943b07bbb522765222cf1c8c8c3d18bec881b2cdd5d8d46e2e'],
        [819,1,1,'1cdbdf466e2de7e26dd37b85b37f3a95c202abdee6abaabd2df89c42fc9af556'],
        [829,0,4,'75440e5952c54f18ef8d593638fc1fcfc66d588c0de7d26f602bc0f8262b8414'],
        [837,1,8,'ffff42fda407d436150241760eb311105c99bf1ab1220cf6cf52a0ff099b871d'],
        [847,2,1,'1d3b4eaf1e0e74484ec6b36ad4c4d5510a0659bcf976d79a9a7912d557f3ec37'],
        [859,3,1,'827e2aaaf35b6d9d19d7bdb98400939e24caff46d8ada8b1179bba95684f09df'],
        [964,2,3,'a20489ffecffedc614f545f60ff835ba1f57a878bb2329f86fb70d42507f23be'],
        [967,12,18,'180d861866458333f8169de93e7160772a4c6363808e76975aa68e44ffcb2f16'],
        [980,0,2,'051bcebd7eedf9884896f4f27b126761f26205350131ad49c186b180e989c0ca'],
        [981,14,1,'d4c06bc51a0d78d75a6b69693ff79b7170970234a3857fe12b870ebad6ba170e'],
        [1167,0,1,'ca91e5104a02ac3c420588537c6ccec127054e50dd7647da2a42b2bd13cf6d12'],
        [1254,0,29,'90c776c3d9596193c1518ac2ca719eb62d87b85b89e03c6fff33d1dee6d79571'],
        [1255,1,3,'18b033427cbda00110d1865514c00fdb8f8a217b29aa38359b99e7e7f4d86c46'],
        [1267,2,0,'d7c3e0ecc33d05249bb84840122dbce8df21af9946833fc7cc335f9662e90d81'],
        [1278,7,1,'62811a85d442328ccd9bef40a10555887eb1648b6036329373caf35d9325d773'],
        [1304,1,2,'a942f3759cee9cb27de2022191d146c0c77fe92a0d05f32265fbcaef7624cfed'],
        [1307,0,1,'d65ca5538b04006ca7c6a9d5a8b59d5ada9860ed12d96ddf955ff44780ce5469'],
        [1315,2,1,'90b19040153c160fed0031d7d59bfc11ccabdffdee0b1d8e6edc60dfe0c259d4'],
        [1325,1,1,'fe147aba249dd2b6731bfe5811f9afb70cc88d3241bb01a6f5ac61f4f3c4b573'],
        [1336,5,0,'6abb5959cba0ae7f920ca5de96f2827ac47e1e6b27b848b09a88a105d97275e6'],
        [1358,4,1,'b0c18e5d870434d507a6b974ec33b37ae55b11a7f94dce025b50ad8ee116c7d6'],
        [1368,1,0,'86a02c5c56d80c65bb1659be2068e79f72b8873164c61c7662107bfa8295f27a'],
        [1370,0,1,'046a44f9d4012fb274b74bf36c616848d367e78a3be9aff50ebd7d8db81b1fe3'],
        [1382,0,1,'ca91e5104a02ac3c420588537c6ccec127054e50dd7647da2a42b2bd13cf6d12'],
        [1393,2,1,'90b19040153c160fed0031d7d59bfc11ccabdffdee0b1d8e6edc60dfe0c259d4'],
        [1396,10,1,'f3ddda3dda5554c2e13439b1aad13be3d19b733182ad531612736b4cdd01ee57'],
        [1412,1,1,'fe147aba249dd2b6731bfe5811f9afb70cc88d3241bb01a6f5ac61f4f3c4b573'],
        [1445,1,0,'86a02c5c56d80c65bb1659be2068e79f72b8873164c61c7662107bfa8295f27a'],
        [1447,0,1,'046a44f9d4012fb274b74bf36c616848d367e78a3be9aff50ebd7d8db81b1fe3'],
        [1813,0,1,'ca91e5104a02ac3c420588537c6ccec127054e50dd7647da2a42b2bd13cf6d12'],
    ],
};
for(const name of coreFiles){
    const sources=await Promise.all([original,guided].map(async base=>{
        const source=await readFile(new URL(name+'.js',base),'utf8');
        return source.replaceAll('\r\n','\n').replace(/\/\/# sourceMappingURL=[^\n]+\s*$/,'').trimEnd();
    }));
    if(name==='initial')sources[0]=sources[0]
        .replaceAll('算数','算术')
        .replace('        "dCauchy2R": [','        "dRising": [], // defineNumbers fills this slot before the real-number folder closes.\n        "dCauchy2R": [')
        .replace('export function initFormalSystem(creative) {','import {defineNumbers} from "../number-definitions.js";\nexport function initFormalSystem(creative) {')
        .replace('    sp.deserializeArr(fs, [consts','    defineNumbers(sysAxioms,verbs);\n    sp.deserializeArr(fs, [consts');
    if(edits[name])auditEdits(...sources,edits[name]);
    else assert.equal(sources[1],sources[0],'Proof logic changed in '+name);
}
async function runtime(base){
    const [{ASTParser},{ASTMgr},{FSGui},{initFormalSystem},{SavesParser}]=await Promise.all(
        ['astparser','astmgr','gui','initial','savesparser'].map(name=>import(new URL(name+'.js',base)))
    );
    return {parser:new ASTParser(),ast:new ASTMgr(),writer:new SavesParser(),FSGui,initFormalSystem};
}
const [upstream,edition]=await Promise.all([runtime(original),runtime(guided)]);

// Rule references must mean the same thing in the live system, the original
// rename command and a save with simultaneous moves. A composition keeps
// the original order and multiplicity of its arguments.
{
    const [oldParser,parser]=await Promise.all([original,guided].map(async base=>
        new (await import(new URL('metarule.js',base))).RuleParser()));
    const old=upstream.initFormalSystem(true).fs,live=edition.initFormalSystem(true).fs;
    const names=new Set(['First','First2','First;cond','>>>First','v>Second',':First,First',
        ':cFirst:>Second,$$First',':>First,:Second,First','v:First,>Second']);
    for(const rule of Object.values(old.deductions))
        for(const step of rule.steps??[])names.add(step.deductionIdx);
    const rename=parser.renameReferences('First','Second');
    for(const name of names){
        const expected=[],actual=[];
        old.getAtomDeductionTokens(name,expected);
        live.getAtomDeductionTokens(name,actual);
        assert.deepEqual(actual,expected,name);
        assert.deepEqual(parser.atoms(name),expected,name);
        const tree=oldParser.parse(name);
        oldParser.replaceNameByName(tree,'First','Second');
        assert.equal(rename(name),oldParser.stringify(tree),name);
    }
    const swap=new Map([['First','Second'],['Second','First'],['$$First','illegal']]);
    assert.equal(parser.rename(':cFirst:>Second,$$First',swap),':cSecond:>First,$$First');
    assert.equal(parser.rename(':>First,:Second,First',swap),':>Second,:First,Second');
}

// The new grammar is a textbook extension, not an upstream correction.
// Pin its entire vocabulary independently of the generated course records.
// 1.0 permits opaque applications of all these names. Only their reserved
// uppercase forms acquire fixed sorts and arities in the guided edition.
{
    const names={Fn:3,At:-2,Group:3,Ginv:-4,Classes:3,Subgroup:4,Normal:4,RightStable:3,Hom:5,OneToOne:3,Action:5};
    assert.deepEqual(Object.fromEntries([...courseSymbols].map(([name,v])=>[name,v.predicate?v.arity:-v.arity])),names);
    const systems=[upstream,edition].map(api=>({api,fs:api.initFormalSystem(false).fs}));
    for(const [name,n] of Object.entries(names)){
        const args=['a','b','c','d','f'].slice(0,Math.abs(n)).join(',');
        for(const {api,fs} of systems){
            const input=(id,x,term)=>()=>fs.assert.checkGrammer(api.parser.parse(id+'('+x+')'+(term?'=z':'')),'p');
            assert(!fs.fns.has(name)&&!fs.verbs.has(name));
            assert(!fs.deductions[(n<0?'df':'dv')+name]);
            assert.doesNotThrow(input(name,args,n<0));
            for(const [x,term] of [['a',n<0],[args,n>0]]){
                assert.doesNotThrow(input(name.toLowerCase(),x,term));
                if(api===edition)assert.throws(input(name,x,term));
                else assert.doesNotThrow(input(name,x,term));
            }
        }
    }
}

// Do not substitute again inside newly inserted values. Check simultaneous
// swaps, shared occurrences, unknown names, constructor keys and constants.
for(const formula of ['$x+$x=$y','Vx:(x@A>$x=$y)','F($x,$y,$z)@G($x)','constructor=$x']){
    for(const input of [[],[['$x','$y'],['$y','$x']],[['$x','$x+$y'],['$y','+1'],['constructor','B']]]){
        function replace(runtime){
            const tree=runtime.parser.parse(formula);
            const table=Object.fromEntries(input.map(([key,value])=>[key,runtime.parser.parse(value)]));
            const original=structuredClone(tree),inserted=structuredClone(table);
            const instance=runtime.ast.instantiate?.(tree,table);
            assert.deepEqual(tree,original);
            assert.deepEqual(table,inserted);
            runtime.ast.replaceByMatchTable(tree,table);
            if(instance)assert.deepEqual(instance,tree);
            const names=[...runtime.ast.getVarNames(tree,new Set(['seed']))];
            return {tree,names,table};
        }
        assert.deepEqual(replace(edition),replace(upstream));
    }
}
{
    const original=edition.parser.parse('$x+$x'),value=edition.parser.parse('f(a)');
    const copy=edition.ast.instantiate(original,{'$x':value});
    copy.nodes[0].nodes[0].name='changed';
    assert.equal(copy.nodes[1].nodes[0].name,'a');
    assert.equal(value.nodes[0].name,'a');
    assert.equal(original.nodes[0].name,'$x');
}
// Two edges to one mutable node must not make a single substitution run twice.
for(const value of ['$1','~$1']){
    function shared({parser,ast}){
        const expr=parser.parse('$0>$0');
        expr.nodes[1]=expr.nodes[0];
        const table={'$0':parser.parse(value),'$1':parser.parse('B')};
        ast.replaceByMatchTable(expr,table);
        const once=parser.stringifyTight(expr);
        assert.equal(once,value+'>'+value);
        ast.replaceByMatchTable(expr,table);
        return [once,parser.stringifyTight(expr)];
    }
    assert.deepEqual(shared(edition),shared(upstream));
}
// Only the available tools are shared. Each side creates its own axioms,
// generated deductions, parser and proof state from its actual JS modules.
globalThis.document={getElementById:()=>({classList:{remove(){}}})};
function workspace(runtime,q){
    const {fs,arrD}=runtime.initFormalSystem(false);
    const gui=Object.create(runtime.FSGui.prototype);
    Object.assign(gui,{formalSystem:fs,deductions:arrD,metarules:[],skipRendering:true,cmd:{cmdBuffer:[]},onchangeOmitNF(){}});
    const unlock=new Unlocks();
    const rewards=[...toolsFor(q),...walkthroughPacksFor(q)];
    Object.assign(unlock,{fsGui:gui,rewards});
    for(const id of rewards)unlock.grant(id);
    for(const id of supportRules(q))if(!gui.deductions.includes(id))gui.addToDeductions(id);
    return gui;
}
function run(runtime,q,steps){
    const gui=workspace(runtime,q),fs=gui.formalSystem;
    const target=runtime.parser.parse(q.target);
    if(q.kind==='d')for(const hyp of target.nodes[0].nodes)fs.addHypothese(hyp);
    for(const [name,conditionIdxs,args] of steps){
        assert(gui.getDeduction(name),'Rule unavailable at '+q.sourceLine+': '+name);
        fs.deduct({deductionIdx:name,conditionIdxs,replaceValues:args.map(s=>runtime.parser.parse(s))});
    }
    assert(runtime.ast.equal(fs.propositions.at(-1).value,q.kind==='d'?target.nodes[1].nodes[0]:target));
    const name=fs.addMacro('ParityFixture','录制*');
    const macro=fs.deductions[name];
    if(q.kind==='d')assert(runtime.ast.equal(macro.value,target));
    const rows=fs.propositions,save=runtime.writer.serialize(gui);
    // entr keeps an expansion in fs.propositions and the actual workspace in
    // its first stack frame. Saving inside that view must preserve the latter.
    gui.cmd.cmdBuffer=['entr',name,rows];
    fs.expandMacroWithDefaultValue(name);
    assert.notEqual(rows,fs.propositions);
    assert.equal(runtime.writer.serialize(gui),save,'Saved macro preview instead of the active proof');
    const serialized=JSON.parse(save);
    if(runtime===edition){
        assert.equal(serialized[2].pop(),'Rising','新增的唯一谓词应为 Rising');
    }
    return {rows,macro,save:JSON.stringify(serialized),expanded:fs.propositions};
}
for(const q of questions)assert.deepEqual(edition.parser.parse(q.target),upstream.parser.parse(q.target),q.id);
const byLine=new Map(questions.map(q=>[q.sourceLine,q]));
let stepCount=0;
for(const [line,steps] of Object.entries(fixtures)){
    const q=byLine.get(Number(line));
    assert.deepEqual(run(edition,q,steps),run(upstream,q,steps),'First disagreement in fixture '+line);
    stepCount+=steps.length;
}

// The shortcut is allowed to cache a successful parse, never the associated
// deduction. Replace the rule object, delete it, then restore it in this throwaway table.
function resolveAfterEdit(runtime){
    const fs=runtime.initFormalSystem(true).fs;
    const first=fs.generateDeduction('a1'),second=fs.generateDeduction('a2');
    assert(first&&second&&first!==second);
    if(runtime===edition)assert(fs.parsedRules.has('a1'));
    fs.deductions.a1=second;
    assert.equal(fs.generateDeduction('a1'),second);
    delete fs.deductions.a1;
    assert.equal(fs.generateDeduction('a1'),null);
    fs.deductions.a1=first;
    assert.equal(fs.generateDeduction('a1'),first);
}
for(const runtime of [upstream,edition])resolveAfterEdit(runtime);

function rejections(runtime){
    const fs=runtime.initFormalSystem(true).fs, parse=s=>runtime.parser.parse(s);
    fs.addHypothese(parse('p>q'));fs.addHypothese(parse('r'));
    const deduct=(deductionIdx,conditionIdxs,terms)=>fs.deduct({deductionIdx,conditionIdxs,replaceValues:terms.map(parse)});
    const invalid=[
        ()=>deduct('mp',[0,1],[]),                 // inconsistent match for p
        ()=>deduct('mp',[0,99],[]),                // missing premise
        ()=>deduct('a6',[],['x=x','x']),           // x must not occur free
        ()=>deduct('a4',[],['x','Vy:(x=y)','y']), // substitution captures y
        ()=>deduct('a1',[],['x=x','x']),           // item and proposition clash across arguments
        ()=>deduct('a1',[],['x&(x=x)','p']),       // same clash within a plain argument
        ()=>deduct('a1',[],['p>#nf(x=x,x)','q']),  // assertion below a plain connective
        ()=>fs.metaCompleteTheorem(parse('p>q'),'Invalid','元规则生成*'),
    ];
    return invalid.map(attempt=>{
        let error;
        try{attempt()}catch(e){error=String(e)}
        assert(error,'Accepted an invalid proof step');
        assert.equal(fs.propositions.length,2,'Rejected step appended a proof line');
        return error;
    });
}
assert.deepEqual(rejections(edition),rejections(upstream));


// Match on frozen input trees. Assertion spreading is a write, even
// when it touches a binding obtained from an existing premise.
function immutableInputs({parser,initFormalSystem}){
    const {fs}=initFormalSystem(true);
    fs.fastmetarules='cvuqe><:';
    function freeze(x){
        if(x&&typeof x==='object'&&!Object.isFrozen(x)){
            Object.freeze(x);Object.values(x).forEach(freeze);
        }
        return x;
    }
    function step(deductionIdx,conditions,args){
        const trees=new Map();
        function parse(text){
            if(!trees.has(text))trees.set(text,freeze(parser.parse(text)));
            return trees.get(text);
        }
        fs.propositions=conditions.map(text=>freeze({value:parse(text)}));
        const index=fs.deduct(freeze({deductionIdx,conditionIdxs:conditions.map((_,i)=>i),replaceValues:args.map(parse)}));
        const output=fs.propositions[index].value,seen=new Set();
        function independent(node){
            assert(!Object.isFrozen(node)&&!seen.has(node));
            seen.add(node);
            node.nodes?.forEach(independent);
        }
        independent(output);
        return output;
    }
    return [step('a1',[],['A','A']),step('a1',[],['$A','#nf($A,x)']),
        step('<a1',['$A'],['#nf($A,x)']),step('mp',['A>B','A'],[])];
}
assert.deepEqual(immutableInputs(edition),immutableInputs(upstream));

// The generated proof must reach the same goal as direct use. Expand
// representative examples to primitives and replay on the unmodified 1.0.
{
    const fs=edition.initFormalSystem(true).fs;
    fs.fastmetarules='cvuqe><:#zZQR';
    const vars=['x','y','z'];
    const numbers=[0,1,2,3,4,5,10];
    let count=0;
    for(const op of ['+','*'])for(const a of numbers)for(const b of numbers)for(let n=0;n<=3;n++){
        const names=vars.slice(0,n),id='v'.repeat(n)+'.'+a+op+b;
        const args=names.map(x=>edition.parser.parse(x));
        const goal=edition.parser.parse(names.map(x=>'V'+x+':').join('')+'('+a+op+b+'='+(op==='+'?a+b:a*b)+')');
        fs.removePropositions();
        const deep=['.1+1','.4+3','.3+4','vv.2*1','vv.3*2','v.0+0'].includes(id);
        const end=fs.deduct({deductionIdx:id,replaceValues:args,conditionIdxs:[]},deep?'deep':'inline');
        assert(edition.ast.equal(fs.propositions[end].value,goal),id);
        if(deep){
            const original=upstream.initFormalSystem(true).fs;
            original.fastmetarules=fs.fastmetarules;
            for(const p of fs.propositions){
                assert(!fs.deductions[p.from.deductionIdx].steps?.length);
                const i=original.deduct(structuredClone(p.from));
                assert(upstream.ast.equal(original.propositions[i].value,p.value),id+' step '+i);
            }
        }
        count++;
    }
    console.log('Checked '+count+' generated arithmetic proofs and six primitive replays.');
}


console.log('FS parity: '+coreFiles.length+' runtime modules, '+questions.length+' parsed targets, '+Object.keys(fixtures).length+' proofs, '+stepCount+' steps, recorded macros and 8 matched rejections.');
if(process.argv.includes('--proofs-only'))process.exit(0);

// Open saved macros the same way the native "entr" command does. A
// default argument vector may be rejected by a side condition; compare that
// outcome too, without claiming it decides the rule's general usability.
const saveDir=new URL('saves/',root);
const filename=(await readdir(saveDir)).find(name=>name.endsWith('.txt'));
const raw=await readFile(new URL(filename,saveDir),'utf8');
const fsData=JSON.parse(new LegacyCodec('survival').deserializeStr(raw.trim()).split('-(=)-')[2]);
function restoreRules(runtime){
    const fs=runtime.initFormalSystem(false).fs;
    runtime.writer.deserializeArr(fs,structuredClone(fsData));
    return fs;
}
function expand(fs,name){
    const originalRules={...fs.deductions},flags=fs.fastmetarules,rows=fs.propositions;
    try{
        fs.fastmetarules='cvuqe><:#zZQRR'; // native FSCmd.execExpand
        fs.expandMacroWithDefaultValue(name);
        return {rows:fs.propositions};
    }catch(e){
        return {error:String(e)};
    }finally{
        fs.deductions=originalRules;fs.propositions=rows;fs.fastmetarules=flags;
    }
}
const oldFs=restoreRules(upstream),newFs=restoreRules(edition);
const macros=Object.entries(fsData.at(-3)).filter(([,d])=>d[2]?.length);
const previewAll=process.argv.includes('--expand-save');
const sample=new Set(macros.filter(([name])=>!name.includes(':')).slice(0,7).map(([name])=>name));
let expanded=0;
const refused=[];
for(const [name] of macros){
    assert.deepEqual(newFs.deductions[name],oldFs.deductions[name],'Saved deduction changed: '+name);
    if(!previewAll&&!sample.has(name))continue;
    const expected=expand(oldFs,name);
    assert.deepEqual(expand(newFs,name),expected,'Saved macro expansion changed: '+name);
    if(expected.rows)expanded++;
    else refused.push(name);
}
console.log('Original save: '+macros.length+' restored macro bodies compared; '+expanded+' matching expansions, matching rejections: '+(refused.join(', ')||'none')+'.');
