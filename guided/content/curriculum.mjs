import * as foundations from './groups/groups-foundations.mjs';
import * as pureMath from './groups/groups-math.mjs';
import * as typeBasics from './groups/groups-type.mjs';
import * as homotopy from './groups/groups-hott.mjs';
import * as cardinality from './groups/groups-cardinal.mjs';

import * as numbers from './logic/number-systems.mjs';
const chapters=[foundations,pureMath,numbers,typeBasics,homotopy,cardinality];
export const groupSpecs=Object.assign({},...chapters.map(c=>c.groups));
export const purposes=Object.assign({},...chapters.map(c=>c.purposes));

// Question groups are the canonical location used by the reader, catalogue and replay.
export const sectionForLine=new Map();
for(const [section,groups] of Object.entries(groupSpecs)){
    for(const {lines} of groups)for(const line of lines){
        if(sectionForLine.has(line))throw Error('题目重复分组 '+line);
        sectionForLine.set(line,section);
    }
}
