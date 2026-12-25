import {initFormalSystem} from '../fs/initial.js';
import {SavesParser} from '../fs/savesparser.js';
import {loadKit} from './kit.js';
import {provePolynomial,polynomialKitRules} from './poly.js';

// No access to the student's deductions, tables, imported assertions or drafts.
self.onmessage=async({data})=>{
    try{
        const {domain,numeric}=data;
        const {fs}=initFormalSystem(false),codec=new SavesParser();
        fs.fastmetarules='cvuqe><:zQR'+(numeric?(domain==='N'?'#':domain==='Z'?'Z':''):'');
        for(const [name,rule] of Object.entries(await loadKit(domain,polynomialKitRules(fs,data))))codec.deserializeDeduction(name,fs,rule);
        const result=provePolynomial(fs,data);
        const body=codec.serializeDeduction(fs.deductions[data.name]);
        if(!body[2]?.length)throw Error('未能录成完整的推导。');
        body[1]='录制*';
        self.postMessage({result,body});
    }catch(error){self.postMessage({error:String(error?.message||error)})}
};
