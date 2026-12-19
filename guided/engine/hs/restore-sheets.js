// Only imported notebooks need the old command reader. It reconstructs the
// intended rows in isolation. The live workbench verifies the result again.
import {HilbertSystem} from '../v2/hs/core/core.js';
import {HSParser} from '../v2/hs/core/parser.js';
import {initialSurvivalRules} from '../v2/hs/core/initial.js';
import {HSLayer} from '../v2/hs/main.js';
import {projectLegacyProof} from './hs-legacy-proof.js';
import {previewSystem} from '../fs/proof-scope.js';

export function sheetReader(notebook,gui){
    const system=new HilbertSystem();
    const layer=Object.assign(Object.create(HSLayer.prototype),{hilbertSystem:system,ruleList:[]});
    system.renamedSysRule=new Map(notebook.rsr||[]);
    layer.addRules(notebook.r.trim()||initialSurvivalRules,{refresh:false});
    return cmds=>{
        const parser=new HSParser();
        const steps=cmds.split(';').filter(s=>s.trim()).map(s=>parser.parse(s,'cmd'));
        // A saved table describes propositions. It cannot edit the shared
        // rule library or run an interactive command during import.
        if(!steps.every(s=>['hyp','d','dir','cd','name'].includes(s?.name)))return null;
        system.loadContext(system.createEmptyContext());
        system.fromCmd(steps);
        const trial=Object.create(gui);
        trial.formalSystem=previewSystem(gui.formalSystem,[]);
        return projectLegacyProof(system.props,trial);
    };
}
