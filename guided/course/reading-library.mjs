import {indexLibrary} from './library.mjs';
import {groupSpecs} from '../content/curriculum.mjs';
import {additions,readingGroups,extraChapters,extraSections} from '../optional/reading-order.mjs';
import {symmetryGrants} from '../optional/symmetry-grants.mjs';

// Related sections share the same entry proof. Reading order does not
// require completing the intervening exercises.
const extraEntrances=extraSections.map(s=>[s.id,s.entrance,s.previousEntrance]);

export function buildReadingLibrary(base,optionalPassed){
  const byId=new Map(base.byId),bySection=new Map(),byLine=new Map(base.byLine);
  for(const unit of readingGroups){
    for(const q of unit.questions){
      // Textbook groups refer to source lines, while saves refer to IDs.
      // A collision on either key would silently substitute another exercise.
      const previous=byId.get(q.id)??byLine.get(q.sourceLine);
      if(previous)throw Error('选修题标识重复 '+q.id+' / '+previous.id+' ('+q.sourceLine+')');
      q.section=unit.section;
      byId.set(q.id,q);
      byLine.set(q.sourceLine,q);
    }
  }
  const sections=base.routeSections.map(section=>{
    const units=additions.filter(g=>g.section===section.id);
    const original=section.groups??groupSpecs[section.id];
    const groups=original.flatMap(g=>[g,...units.filter(u=>u.after===g.lines.at(-1))]);
    if(groups.length!==original.length+units.length)throw Error('请核对选修题组位置 '+section.title);
    bySection.set(section.id,groups.flatMap(group=>group.lines.map(line=>byLine.get(line))));
    return units.length?{...section,groups}:section;
  });
  for(const section of extraSections)bySection.set(section.id,section.questions);
  const library=indexLibrary({
    byId,bySection,sections:[...sections,...extraSections],
    chapterList:[...base.chapters,...extraChapters],extraEntrances,optionalPassed
  });
  // Like a definition in the type notebook, inv needs a proved existence
  // result. Follow the prerequisites of the key exercises too, without
  // turning them into additional gates for reading a section.
  library.routeKeys.add(symmetryGrants.get('inverse').after.id);
  for(const id of library.routeKeys){
    const q=byId.get(id);
    if(!q.option)continue;
    for(const parent of q.requires)if(byId.get(parent)?.option)library.routeKeys.add(parent);
  }
  return library;
}
