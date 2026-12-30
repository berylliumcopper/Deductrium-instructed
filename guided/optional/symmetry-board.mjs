// The axes stay fixed on the page. Each permutation gives the destinations
// of the corners, in clockwise order starting at the top left.
const corners=['左上','右上','右下','左下'];
const motions=[
  ['不动', [0,1,2,3]],
  ['顺时针转 90°', [1,2,3,0]],
  ['转 180°', [2,3,0,1]],
  ['逆时针转 90°', [3,0,1,2]],
  ['左右对调', [1,0,3,2]],
  ['上下对调', [3,2,1,0]],
  ['对角线反射 ＼', [0,3,2,1], '沿左上到右下的对角线反射'],
  ['对角线反射 ／', [2,1,0,3], '沿右上到左下的对角线反射']
];
function move(square,permutation){
  const result=[];
  permutation.forEach((to,from)=>{result[to]=square[from]});
  return result.join('');
}

function tile(x,y,square,marked){
  const positions=[[-19,-19],[19,-19],[19,19],[-19,19]];
  return `<g transform="translate(${x} ${y})" text-anchor="middle" font-size="19" font-family="Georgia,serif">
    <rect x="-33" y="-33" width="66" height="66" rx="3" fill="var(--figure-node,#fffef8)" stroke="var(--figure-line,#648371)" stroke-width="1.6"/>
    ${positions.map(([u,v],i)=>
      (square[i]==='A'?`<circle cx="${u}" cy="${v}" r="12" fill="var(--figure-mark,#bb8239)" fill-opacity=".33"/>`:'')+
      (square[i]===marked?`<rect x="${u-11}" y="${v-11}" width="22" height="22" rx="4" fill="none" stroke="var(--figure-ink,#245447)" stroke-width="1.8"/>`:'')+
      `<text x="${u}" y="${v+6}">${square[i]}</text>`).join('')}
  </g>`;
}

function route(y,first,intermediate,last){
  return `<g stroke="var(--figure-line,#648371)" stroke-width="2" fill="none" stroke-linejoin="round">
    <path d="M 95 87 L 115 ${y} H 150 m-7 -6 l7 6 -7 6"/>
    <path d="M 236 ${y} H 291 m-7 -6 l7 6 -7 6"/>
  </g>
  <g text-anchor="middle" font-size="17">
    <text x="131" y="${y-8}">${first}</text>
    <text x="263" y="${y-8}">${first==='甲'?'乙':'甲'}</text>
  </g>
  ${tile(193,y,intermediate)}${tile(334,y,last)}`;
}

export function symmetryBoard(){
  const figure=document.createElement('figure');
  figure.className='visual symmetry-order';
  figure.innerHTML=`<header>顺序能换吗？<button type="button"></button></header>
    <div class="motions"><label>甲<select></select></label><label>乙<select></select></label></div>
    <svg viewBox="0 0 380 174" role="img"></svg><figcaption aria-live="polite"></figcaption>`;
  const [a,b]=figure.querySelectorAll('select');
  const svg=figure.querySelector('svg'),button=figure.querySelector('button');
  const caption=figure.querySelector('figcaption');
  for(const select of [a,b]){
    for(const [name,,description] of motions){
      const option=new Option(name);
      if(description)option.setAttribute('aria-label',description);
      select.append(option);
    }
    select.onchange=paint;
  }
  function paint(){
    const [nameA,p,describeA]=motions[a.selectedIndex],[nameB,q,describeB]=motions[b.selectedIndex];
    const start='ABCD',first=move(start,p),second=move(start,q);
    const top=move(first,q),bottom=move(second,p);
    svg.innerHTML=tile(52,87,start)+route(45,'甲',first,top)+route(129,'乙',second,bottom);
    svg.setAttribute('aria-label',`甲为${describeA||nameA}，乙为${describeB||nameB}。从左上角顺时针读，原图为 ABCD。上排先甲后乙，得到 ${top}。下排先乙后甲，得到 ${bottom}。`);
    const same=top===bottom;
    caption.textContent=same?'换个顺序，四个字母的位置都一样。这两个变换可交换。':
      `先甲后乙，A 到了${corners[top.indexOf('A')]}角。先乙后甲，A 到了${corners[bottom.indexOf('A')]}角。这两个变换不可交换。`;
    button.textContent=same?'试试旋转和反射 ›':'试试两次旋转 ›';
    button.onclick=()=>example(same?6:2);
  }
  function example(other){
    a.selectedIndex=1;
    b.selectedIndex=other;
    paint();
  }
  example(6);
  return figure;
}

export function symmetryMarkers(){
  const start='ABCD';
  const figure=document.createElement('figure');
  figure.className='visual symmetry-order symmetry-markers';
  figure.innerHTML=`<header>只看到 A 的终点，能推知另一个角的终点吗？</header>
    <div class="motions"><label>A 到了<select></select></label><label>推测<select></select>的终点</label></div>
    <svg viewBox="0 0 380 174" role="img"></svg><figcaption aria-live="polite"></figcaption>`;
  const [destination,which]=figure.querySelectorAll('select');
  for(const corner of corners)destination.add(new Option(corner+'角'));
  for(const letter of start.slice(1))which.add(new Option(letter));
  const svg=figure.querySelector('svg'),caption=figure.querySelector('figcaption');
  function paint(){
    const index=destination.selectedIndex,letter=which.value;
    const matches=motions.filter(([,p])=>p[0]===index);
    const positions=matches.map(([,p])=>corners[p[start.indexOf(letter)]]);
    svg.innerHTML=tile(52,87,start,letter)+matches.map(([name,p],i)=>{
      const y=i===0?45:129;
      return `<path d="M 95 87 L 119 ${y} H 281 m-7 -6 l7 6 -7 6" stroke="var(--figure-line,#648371)" stroke-width="2" fill="none" stroke-linejoin="round"/>
        <text x="200" y="${y-9}" text-anchor="middle" font-size="17">${name}</text>
        ${tile(324,y,move(start,p),letter)}`;
    }).join('');
    const descriptions=matches.map(([name,p,description])=>`${description||name}后为 ${move(start,p)}。`);
    svg.setAttribute('aria-label',`从左上角顺时针读，原图为 ABCD。A 有底色，${letter} 带方框。上图${descriptions[0]}下图${descriptions[1]}`);
    const [top,bottom]=positions;
    caption.textContent=`两种变换都把 A 送到${corners[index]}角。`+(top===bottom?
      `${letter} 在 A 的对角，所以两次都到${top}角。`:
      `${letter} 在上图到了${top}角，在下图到了${bottom}角。只看 A 还不能确定 ${letter} 的终点。`);
  }
  destination.onchange=which.onchange=paint;
  destination.selectedIndex=1;
  paint();
  return figure;
}
