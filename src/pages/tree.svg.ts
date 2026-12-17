// The same seeds keep the tree's branches, leaves and fruit in place across builds.
export function GET() {
  let seed = 109;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const n = (a: number, b: number) => Math.round(a + rand() * (b - a));
  const scatter = (count: number, draw: (i: number) => string) => Array.from({length:count}, (_,i) => draw(i)).join('');
  const greens = ['#2e4935','#536536','#738447','#889351','#a7a458','#496238','#374d2c'];
  const leaf = (x:number,y:number,angle:number,shade:number) =>
    `<use href="#leaf" fill="${greens[shade]}" transform="translate(${x} ${y}) rotate(${angle}) scale(${n(62,123)/100})"/>`;
  const fruit = (x:number,y:number) =>
    `<use href="#fruit" transform="translate(${x} ${y}) rotate(${n(-40,40)}) scale(${n(80,119)/100})"/>`;
  // The limbs end under sprays of leaves. Each spray turns around its own stem.
  const sprays = [
    [37,168],[64,195],[114,181],[163,161],[201,181],[249,158],[267,116],
    [44,117],[83,133],[116,98],[171,109],[220,98],[191,67],[124,56],
    [78,76],[23,144],[87,173],[137,138],[229,146],[155,79],[93,109],
    [58,141],[192,127],[122,82],[239,102],[148,44],
  ];
  const crown = sprays.map(([x,y],i) => {
    const direction = (x-145)*.65;
    const spray = scatter(7, j => {
      const theta = (direction + j*43 - 129) * Math.PI/180;
      const dx = Math.round(Math.sin(theta)*n(18,39)), dy = -Math.round(Math.cos(theta)*n(14,31));
      const stem = `<path stroke="#544825" stroke-width="1.1" d="M0 0l${dx} ${dy}"/>`;
      const leaves = scatter(5,k => {
        const t = .25 + k*.18;
        const a = Math.round(theta*180/Math.PI) + (k===4?0:(k%2?-1:1)*n(34,75));
        return leaf(Math.round(dx*t),Math.round(dy*t),a,n(0,dy<0?5:3));
      });
      return stem+leaves;
    });
    return `<g transform="translate(${x} ${y})"><g class="spray" style="animation-delay:-${i*.7}s">${spray}
      ${i%4!==2 ? fruit(n(-15,14),n(4,24)) : ''}
      ${[5,9,11,14,17,22].includes(i)?fruit(-19,-8):''}
      ${leaf(0,0,n(45,130),n(1,5))}</g></g>`;
  }).join('');
  const grass = scatter(235, () => {
    const x=n(-10,340), y=Math.round(297 + .00054*(x-140)**2) + n(-5,14);
    const h=n(1,Math.max(3,26-Math.abs(x-103)*.12)), dx=n(-10,12);
    return `<path fill="${greens[n(0,5)]}" d="M${x} ${y}q0 -${h/2} ${dx} -${h}q${2-dx} ${h/2} ${n(1,5)-dx} ${h}"/>`;
  });
  return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 370 330">
    <style>
    @keyframes breeze {0%,100%{transform:rotate(-2deg)} 36%{transform:rotate(2.6deg)} 59%{transform:rotate(.25deg)} 74%{transform:rotate(1deg)}}
    @keyframes wave {0%,100%{transform:rotate(-4deg)} 50%{transform:rotate(6deg)}}
    @media (prefers-reduced-motion:no-preference) {
      .limbs {transform-origin:137px 293px;animation:breeze 7.5s ease-in-out infinite}
      .spray {animation:wave 4.4s ease-in-out infinite}
    }
    </style>
    <defs>
      <g id="leaf">
        <path d="M0 0Q-11 -9 1 -23Q10 -6 0 0"/>
        <path fill="#f2d886" opacity=".22" d="M0 0Q-11 -9 1 -23Q-3 -8 0 0"/>
        <path fill="none" stroke="#f1da90" stroke-width=".5" opacity=".7" d="M0 0Q-2 -7 0 -17"/>
      </g>
      <g id="fruit">
        <path fill="#d9580e" d="M0 -10C15 -13 14 12 1 12C-15 12 -14 -11 0 -10"/>
        <path fill="#ff8510" d="M0 -10C11 -13 13 8 0 9Q-10 10 -11 1Q-11 -10 0 -10"/>
        <path fill="#ffb12a" d="M2 -9Q-8 -3 -8 5Q-12 -9 2 -9"/>
        <path fill="#4e5223" d="M0 -9l-4 -1 3 -1 -1 -6 3 6 4 1 -4 1 -1 2z"/>
        <path stroke="#ffe995" stroke-linecap="round" stroke-width="1.8" d="M-6 -4l-1 2"/>
        ${scatter(22,()=>`<circle cx="${n(-6,6)}" cy="${n(-6,7)}" r=".45" fill="#aa3909" opacity=".55"/>`)}
      </g>
    </defs>
    <path fill="#86853e" d="M0 305Q114 275 362 325H0"/>
    <g transform="translate(34 8) scale(.955)">
    <g class="limbs">
      <path fill="#624528" d="M107 306Q137 295 127 244C118 205 94 218 51 159Q82 190 119 204C104 179 108 134 74 99C117 132 110 178 139 202Q163 170 142 66C158 84 156 142 163 168Q180 137 224 103C203 134 169 144 164 198Q218 182 260 132C236 180 208 186 171 209Q137 234 151 282Q154 298 178 308Z"/>
      <path fill="#352e1e" d="M143 300Q129 230 162 207L194 191L166 211Q137 242 155 295L168 305ZM132 278Q139 218 91 198Q142 209 132 278M146 201Q157 174 151 125Q164 179 146 201"/>
      <path fill="#aa8049" d="M119 301Q148 279 127 225Q146 263 131 296ZM144 239Q140 218 126 192L144 212L155 183Z"/>
      ${sprays.map(([x,y])=>`<path fill="#56422a" d="M141 188Q${x} ${y+42} ${x} ${y}Q${x+4} ${y+45} 146 193Z"/>`).join('')}
      ${crown}
    </g></g>
    <path fill="#556334" d="M0 298Q160 286 370 328H0"/>
    ${grass}
    ${fruit(79,300)}${fruit(202,304)}${leaf(201,295,54,5)}
    <path fill="#faf9f3" d="M0 321Q170 313 370 327V330H0"/>
  </svg>`,{headers:{'Content-Type':'image/svg+xml'}});
}
