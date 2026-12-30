export function mass(value,decimals=1){
  for(const [unit,scale] of [['kg',1e9],['g',1e6],['mg',1000]]){
    if(value>=scale&&value%(scale/(10**decimals))===0)return (value/scale).toLocaleString('zh-CN')+' '+unit;
  }
  return value.toLocaleString('zh-CN')+' µg';
}

// A free claim never spends the reserve. A paid entrance can itself be
// part of the reserve, including a hint credited towards a shortcut.
export function paymentGap(status,cost,gate){
  if(!cost||status.mode==='creative')return 0;
  const {reserve,reserveAfter}=status.optional;
  const keep=reserveAfter[gate?.id]??reserve;
  // Match the initial balance check and the separate post-payment floor.
  const remaining=status.amount-cost;
  return Math.max(remaining<0?0.1:0,(Math.round(10*keep)-Math.round(10*remaining))/10);
}
