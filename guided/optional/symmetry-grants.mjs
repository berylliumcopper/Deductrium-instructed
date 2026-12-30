// Each entry is offered when a particular exercise becomes available.
// Take only the prefix ending at this batch, even if that exercise also
// uses other definitions. Both the reader and the workbench use this list.
import {electiveById} from './model.mjs';

const lesson=key=>electiveById.get('opt.symmetry.'+key);
function grant(key,available,earned,placement){
    const after=earned&&lesson(earned),next=lesson(available);
    // The next exercise uses this result, but may introduce additional
    // notation of its own. Its extra symbols never gate an earned rule.
    const exercise=after?{...next,requires:[after.id],statementTools:after.statementTools}:next;
    return [key,{key,exercise,after,anchor:placement?lesson(placement):after??next}];
}
export const symmetryGrants=new Map([
    grant('mapping','graph'),
    grant('base','right'),
    grant('right','unit','right'),
    grant('unit','unique','unit'),
    grant('unique','existence','unique'),
    grant('inverse','equation','existence'),
    grant('reverse','commute','reverse'),
    grant('classes','coset'),
    grant('criterion','subgroup','coset'),
    grant('subgroupDefinition','cross',null,'subgroup'),
    grant('sub','subgroup'),
    grant('subgroup','need','subgroup'),
    grant('normal','cross',null,'need'),
    grant('stable','enough',null,'need'),
    grant('hom','homUnit'),
    grant('homUnit','homInv','homUnit'),
    grant('homInv','fiber','homInv'),
    grant('kernelDefinition','fiber'),
    grant('fiber','injective','fiber'),
    grant('injectiveDefinition','injective'),
    grant('kernelSubset','kernel'),
    grant('action','samePoint'),
    grant('samePoint','predict','samePoint')
]);

export const grantAfter=id=>[...symmetryGrants.values()].find(g=>g.after?.id===id);

export function grantedSetup({exercise,key}){
    const index=exercise.fsSetup.indexOf(key);
    if(index<0)throw Error('这组规则没有对应的取得条件。');
    return exercise.fsSetup.slice(0,index+1);
}
