// Use the complete course for both isolated examples and continuous replay.
// Buying a tool before a question and earning it on passing are distinct.
import {readFile} from 'node:fs/promises';
import {sections as formal,lessonFor as formalLesson} from '../../guided/content/logic/fs.mjs';
import {sections as types,lessonFor as typeLesson} from '../../guided/content/types/tt.mjs';
import {buildLibrary} from '../../guided/course/library.mjs';
import {assembleSolutions,typeSolutionFiles} from '../../guided/solutions/catalog.mjs';
import {buildContinuousGuide} from '../../guided/solutions/continuous-guide.mjs';

const root=new URL('../../guided/',import.meta.url);
const json=async filename=>JSON.parse(await readFile(new URL(filename,root),'utf8'));
const [questions,rewards,proofs,partials,...typesByFile]=await Promise.all([
    json('data/catalog.json'),json('data/rewards.json'),json('content/classic-walkthroughs.json'),
    json('solutions/types/type-partials.json'),...typeSolutionFiles.map(name=>json('solutions/types/'+name+'.json')),
]);
const library=buildLibrary(questions,[...formal,...types],formalLesson,typeLesson);
const solutions=assembleSolutions(typesByFile,partials,proofs);
const guide=buildContinuousGuide(library,rewards,solutions);

export {guide,questions,proofs,solutions,library};
