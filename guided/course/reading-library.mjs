import {indexLibrary} from './library.mjs';
import {groupSpecs} from '../content/curriculum.mjs';
import {additions,readingGroups} from '../optional/reading-order.mjs';
import {gameChapter,gameSections,gameEntrance} from '../optional/game-chapter.mjs';

// Related sections share the same entry proof. Reading order does not
// require completing the intervening exercises.
const extraEntrances=[
  ['games-play',[gameEntrance],[1092]],
  ['games-equivalence',[gameEntrance],[1092]],
  ['games-trees',['opt.game.mirror']],
  ['games-comparison',['opt.rb.mirror']],
  ['games-halves',['opt.rb.mirror']],
  ['games-chains',['opt.rb.mirror']]
];

export function buildReadingLibrary(base,optionalPassed){
  const byId=new Map(base.byId),bySection=new Map(),byLine=new Map(base.byLine);
  for(const unit of readingGroups){
    for(const q of unit.questions){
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
  for(const section of gameSections)bySection.set(section.id,section.questions);
  return indexLibrary({
    byId,bySection,sections:[...sections,...gameSections],
    chapterList:[...base.chapters,gameChapter],extraEntrances,optionalPassed
  });
}
