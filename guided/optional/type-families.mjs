import * as fair from './lessons-definitions.mjs';
import {symbolReadings} from './symbol-readings.mjs';
import {stairNotes} from './stair-counting.mjs';

// Like nat.add or W.nat, group the rows under the symbol they define or
// operate on. Chinese names are search aliases. The insertion order still
// comes from the lesson, including when two families depend on each other.
const groups=[
    ['Board','公平游戏的局面与胜法',fair.game],
    ['sumB','公平游戏的并和',fair.sum],
    ['GameD','两盘棋的走法 并和的归纳与换位',[...fair.pack,...fair.left,...fair.rec,...fair.cases,...fair.sym,...fair.assoc]],
    ['heapB','取石子',fair.pile],
    ['MiniB','有限分支的游戏',fair.verdict],
    ['streamD','灯列','streamD quietD prefixD pulseD'],
    ['probeD','对话树 探测器','labelD fanD probeD outputD caseD leafD askD branchLamp runD'],
    ['fib','斐波那契数列','fibPair fib'],
    ['diagSum','杨辉三角的斜线和','diagFrom diagSum'],
    ['Tree','红蓝树与胜法','Menu ports Tree root duel arena versus'],
    ['lead','蓝方先走 蓝方和红方的走法','lead moveLeft moveRight bet wager useL useR blue red playBlueR playRedR actBlueR strikeBlue actRedL strikeRed playNestedBlue playNestedRed'],
    ['hold','蓝方后走 红方先走','hold splitRedR splitBlueR noBlueWait noRedWait noRedLeft noRedRight noBlueLeft noBlueRight emptyWait zerosTop zerosBottom'],
    ['Node','根与余局','Node node menu walk draw bl re bm rm onTree byRoot bigNode byBigRoot inspectOne'],
    ['plusR','红蓝树的并和','unionMenu bundleLeft bundleRight bundleR unionR plusR mixR addNode trioR openBlueL openBlueR openRedL openRedR'],
    ['blank','空局','emptyBranch zeroN blank'],
    ['oneB','单蓝边','oneN mkOneB oneB oneAbove oneBelow pairAbove startHigh otherHigh'],
    ['starR','蓝干上挂红叶 红叶树','starN redSeq starR starSmall highBoundR upperBlue'],
    ['capBlueR','红边上挂蓝叶','capN blueSeq capBlueR capPositive'],
    ['oppo','反色与换盘','flipMenu flipWalk oppo turn'],
    ['lead','比较关系与平移','leadAt applyAt routeL routeR pathL pathR pickBlue pickRed eitherPlay cutFirst cutLast offerAt'],
    ['hold','比较关系与平移','holdAt'],
    ['bothRoots','两棵树的归纳','childL childR pairStep pairAll openPair bothRoots'],
    ['nodePair','两棵树的归纳','nodePair leftChild rightChild triplePremise bothAt bothStep byBoth'],
    ['tripleR','三盘棋的归纳','tripleR firstR secondR thirdR stepThreeR overThreeR rootThreeR byThreeR'],
    ['recurUnit','空局与并和','leftUp rightUp leftDn rightDn recurUnit replyRedL replyBlueL replyRedR replyBlueR idleRedL idleBlueL idleRedR idleBlueR addZeroL addZeroT dropZeroL dropZeroT unitLU unitRU unitLD unitRD'],
    ['domR','比较与并和的运算律','domR opR bothR transK keepK commK rotK unitK pairK cancelK totalK halveK'],
    ['raise','共同的蓝根','liftMenu liftLeft liftBranches raise taller chop above pass trunkStep blueRoot high bury'],
    ['sideR','双色链的比较','sideR rSide stopSide bSide chooseSide tipR rowR compareR'],
    ['paintAt','双色链的比较','paintAt tailStalkR stalkR lexR']
];
const family=new Map(groups.flatMap(([prefix,aliases,items])=>
    (typeof items==='string'?items.split(' '):items.map(row=>row.split(' := ')[0])).map(name=>[name,{prefix,aliases}])));
export function lessonDefinitions(q){
    return q.setup.map(source=>{
        const id=source.split(' := ')[0];
        const reading=stairNotes[id]??symbolReadings[id];
        return {id,source,prefix:id,...family.get(id),postfix:'定义',
            description:reading&&[reading.definition,reading.equations].filter(Boolean).join('\n'),
            example:reading?.example};
    });
}
