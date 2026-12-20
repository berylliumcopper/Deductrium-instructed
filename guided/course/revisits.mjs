// Only the walkthrough and budget simulation need the later reading point.
// The exercises stay optional, in place and accessible throughout the course.
export const revisits=new Map();
function returnTo(lines,after){
    for(const line of lines)revisits.set(line,{after});
}
returnTo([344],1732);
returnTo([356],707);
returnTo([557],713);
returnTo([646],739);
returnTo([1075,1094],1154);
returnTo([1097,1103,1100,1106],1163);
returnTo([1592],1429);
returnTo([1599,1610],1429);
returnTo([1487],1515);
returnTo([1431],1364);
returnTo([1498,1497,1425,1150,1152,1144,1469],1271);
returnTo([1524],1385);
