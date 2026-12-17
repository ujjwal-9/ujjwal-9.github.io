// Draw a seeded botanical silhouette once, then let the sprays move independently in CSS.
export function GET() {
  let seed = 123;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pick = (min: number, max: number) => Math.round(min + random() * (max - min));
  const repeat = (n: number, draw: (i: number) => string) => Array.from({ length:n }, (_,i) => draw(i)).join('');

  // Bake the leaf rotation into the two curves so the whole spray can share one path.
  function leaf(x:number, y:number, degrees:number) {
    // Small steps keep the paths compressible at the tree's display size.
    const angle = Math.round(degrees / 10) * Math.PI / 18;
    const scale = pick(5,10) / 10;
    const c = Math.cos(angle) * scale, s = Math.sin(angle) * scale;
    const offset = (u:number,v:number) => `${Math.round(u*c-v*s)} ${Math.round(u*s+v*c)}`;
    return `M${x} ${y}q${offset(-8,-8)} ${offset(3,-19)} ${offset(2,13)} ${offset(-3,19)}Z`;
  }

  // x, y, aim in degrees, length and number of forks.
  const boughs = [
    [8,232,-10,41,5],[84,242,24,47,4],[140,180,0,47,4],
    [169,164,77,29,4],[226,201,-10,28,4],[310,267,34,36,4],
    [371,243,-25,24,4],[426,255,42,37,4],[424,255,114,27,4],
    [187,298,58,27,4],[65,322,-32,37,4],[37,325,177,24,4],
    [43,291,-64,53,5],[73,232,-23,48,4],[100,199,-68,49,4],
    [141,188,-24,48,5],[135,168,18,39,4],[159,156,49,36,4],
    [179,232,9,34,4],[215,207,54,40,4],[267,182,3,30,4],[286,172,63,28,3],
    [62,331,-97,41,4],[132,302,-38,36,4],[178,288,-20,29,4],
    [202,277,35,32,4],[242,283,82,29,3],[270,279,46,27,4],
    [313,276,0,36,4],[366,243,46,34,4],[401,224,63,24,3],
    [381,254,87,42,4],[436,253,72,27,3],[458,264,118,24,3],
    [357,284,109,29,4],[267,339,51,22,3],[281,346,105,32,4],
    [52,390,-105,25,4],[163,319,92,24,3],[93,252,31,32,4],
  ];
  const fruitLocations: number[][] = [];
  const sprays = boughs.map(([x,y,angle,len,depth],i) => {
    const tips: [number,number][] = [];
    const twigs = Array<string>(depth+1).fill('');
    let leaves = '';
    function fork(x:number, y:number, angle:number, length:number, d:number) {
      const dx = Math.round(Math.sin(angle)*length);
      const dy = Math.round(-Math.cos(angle)*length);
      const bend = (random()-.5)*.38;
      twigs[d] += `M${x} ${y}q${Math.round(dx*.56-dy*bend)} ${Math.round(dy*.54+dx*bend)} ${dx} ${dy}`;
      if (d) {
        fork(x+dx, y+dy, angle+random()*.76-.45, length*.71, d-1);
        fork(x+Math.round(dx*.82),y+Math.round(dy*.82),angle+(random()>.52?1:-1)*(.5+random()*.86),length*.67,d-1);
      } else {
        tips.push([x+dx,y+dy]);
        leaves += repeat(pick(3,6),j => leaf(x+dx, y+dy, Math.round(angle*57)+(j%2 ? -1 : 1)*pick(12,104)));
      }
    }
    fork(0,0,angle/57,len,depth);
    const branch = twigs.map((path,d) => `<path d="${path}" stroke-width="${(60+12*d*d)/100}"/>`).join('')
      + `<path d="${leaves}" stroke="none"/>`;
    // Hang a fruit beneath an actual twig, keeping adjacent sprays apart.
    const tip = tips.find(([a,b]) => x+a > 12 && y+b > 40 &&
      fruitLocations.every(([u,v]) => Math.hypot(x+a-u,y+b-v)>50));
    const fruit = tip ? `<use href="#orange" transform="translate(${tip[0]} ${tip[1]+13}) scale(${pick(78,103)/100})"/>` : '';
    if (tip) fruitLocations.push([x+tip[0],y+tip[1]]);
    return `<g transform="translate(${x} ${y})"><g class="spray" style="animation-delay:-${i*.74}s">${branch}${fruit}</g></g>`;
  }).join('');
  const grass = repeat(530,()=>{
    const x=pick(-86,385);
    const y=Math.floor(491 + .00062*(x-106)**2 + 4*Math.sin(x/30))+pick(-6,18);
    const height=pick(3,44)*(1-x/490);
    const lean=pick(-16,22);
    return `M${x} ${y}q0 -${Math.round(height*.6)} ${lean} -${Math.round(height)}q${2-lean} ${Math.round(height*.7)} ${pick(2,6)-lean} ${Math.round(height)}Z`;
  });
  return new Response(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-153 -15 730 590" fill="#112627">
    <style>
      @media (prefers-reduced-motion:no-preference) {
        .crown { transform-origin: 109px 417px; animation: wind 9s ease-in-out infinite }
        .spray { animation: rustle 5s ease-in-out infinite }
      }
      @keyframes wind { 0%,100%{transform:rotate(-.8deg)} 38%{transform:rotate(1.35deg)} 67%{transform:rotate(.1deg)} 80%{transform:rotate(.6deg)} }
      @keyframes rustle { 0%,100%{transform:skewX(-2deg) rotate(-1deg)} 50%{transform:skewX(2deg) rotate(1deg)} }
    </style>
    <defs>
      <g id="orange" stroke="none">
        <path d="M0 1Q2 -7 -2 -16" stroke="#152c2a" fill="none"/>
        <circle r="8.4" fill="#b8461e"/>
        <path d="M-7 2Q-9 -7 0 -8Q6 -8 7 -3Q2 6 -7 2" fill="#dd7234"/>
        <path d="M0 -7l-5 -2 4 1 4 -2Z"/>
      </g>
    </defs>
    <g class="crown">
      <path d="M34 506Q94 469 91 406L85 378Q78 353 57 343L-9 307L-8 296L44 325Q28 312 26 282L54 322L76 333Q72 300 44 292L7 283L46 284Q67 281 72 267L72 223L81 251L95 218L87 282Q81 326 102 340L115 313Q120 294 109 256L114 232L82 177L119 212L106 147L132 197L139 128L157 93L150 147L205 101L169 161L147 179L136 222Q118 267 137 283Q150 243 183 230L190 192L192 221L222 197L283 167L273 180L225 209L205 234Q173 237 162 265L202 228L180 284L150 300L139 349Q144 330 169 314L206 274L230 259L194 308L241 285L268 275L303 240L321 187L322 239L348 214L324 253L309 276Q352 268 373 231L405 218L381 241L419 253L493 247L525 262L465 258L443 272L406 257L377 252L344 278L391 286L457 315L381 299L340 288Q315 285 299 284L258 298Q239 304 221 323L278 341L326 331L290 350L331 385L274 354L225 340L189 345Q147 373 148 404L132 438L138 468L179 511Z"/>
      <path d="M72 491Q126 458 116 404L100 359L112 403Q116 435 87 480M127 416Q152 364 188 336L239 303L181 334Q139 368 127 416M126 308L121 253L122 303L106 355" fill="#3b4840"/>
      <g stroke="#112627" stroke-linecap="round">${sprays}</g>
    </g>
    <path d="M-104 526Q32 466 164 496L227 507L335 527L382 539Q286 544 201 538L82 543L-9 536L-46 540Z${grass}"/>
  </svg>`,{headers:{'Content-Type':'image/svg+xml'}});
}
