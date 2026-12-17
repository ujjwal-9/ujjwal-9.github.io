// Marginal illustrations for the writing archive. Coordinates are in a 200 × 146 frame.
const ink = '#303430', rust = '#b64b29', paper = '#faf9f6', sage = '#747d70';
const repeat = (n: number, draw: (i: number) => string) =>
  Array.from({ length:n }, (_, i) => draw(i)).join('');
const round = (n: number) => Math.round(n * 10) / 10;
const path = (d: string, attrs = '') => `<path d="${d}" ${attrs}/>`;
const dot = (x: number, y: number, r: number, color = ink) =>
  `<circle cx="${round(x)}" cy="${round(y)}" r="${round(r)}" fill="${color}" stroke="none"/>`;
const line = (n: number, xy: (i: number) => number[]) =>
  'M' + repeat(n, i => xy(i).map(round).join(' ') + ' ');
const { sin, cos, PI } = Math;
const tau = 2 * PI;

// A single curve threads two holes. Offset copies describe the changing cross section.
function knot() {
  return repeat(15, i => {
    const a = tau * i / 15;
    return path(line(181, j => {
      const t = tau * j / 180, r = 49 + 18 * cos(3*t) + 10*cos(a);
      return [100 + 1.16*r*cos(2*t), 70 + .74*r*sin(2*t) + 12*sin(3*t) + 10*sin(a)];
    }), i === 3 ? `stroke="${rust}" stroke-width="2.5"` : 'stroke-width=".85"');
  }) + dot(160, 47, 5, rust);
}

function diffusion() {
  let seed = 92;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const dust = repeat(1450, () => {
    const x = random()*2-1, y = random()*2-1;
    if (x*x + y*y > 1) return '';
    const spread = (x+1)**2;
    return dot(78+56*x+spread*random()*15,73+56*y+spread*(random()-.5)*18,
      .55 + .9*random(), random() < .17 + x*.19 ? rust : ink);
  });
  return `<path d="M78 17a56 56 0 1 0 0 112" stroke-width="1.4"/>` +
    repeat(11, i => path(`M78 17c${(i-5)*14} 0 ${(i-5)*14} 112 0 112`, 'stroke-width=".65"')) + dust;
}

// Prime numbers along a square spiral, starting with 1 in the centre.
function primes() {
  let x = 100, y = 73, dx = 7, dy = 0, d = 'M100 73', marks = '';
  for (let n=2; n<=289; n++) {
    x+=dx; y+=dy;
    d+=` L${x} ${y}`;
    let prime = true;
    for (let j=2; j*j<=n; j++) if (n%j===0) { prime=false; break; }
    if (prime) marks+=dot(x,y,2.55,n%4===1 ? rust : ink);
    if (x-100 === 73-y || (x-100 === y-73 && x<100) || (x-100 === y-66 && x>100)) [dx,dy] = [dy,-dx];
  }
  return path(d, `stroke="${sage}" stroke-width=".75"`) + marks;
}

function overlap() {
  return `<defs><clipPath id="left"><circle cx="70" cy="73" r="52"/></clipPath></defs>
    <circle cx="70" cy="73" r="52" fill="url(#hatch)"/>
    <circle cx="130" cy="73" r="52" fill="url(#hatch)" transform="rotate(90 130 73)"/>
    <circle cx="130" cy="73" r="52" clip-path="url(#left)" fill="${rust}"/>
    <path d="M8 73H192" stroke-dasharray="3 5"/> ${dot(70,73,4)}${dot(130,73,4)}`;
}

function slices() {
  return repeat(7, i => `<g transform="translate(100 ${112-i*13}) skewX(-22) scale(1 .48)">
    <rect x="-61" y="-54" width="122" height="108" fill="${i===3 ? rust : paper}" stroke-width="1.8"/>
    <ellipse cx="0" cy="0" rx="42" ry="46" fill="url(#hatch)"/>
    <ellipse cx="0" cy="0" rx="37" ry="41" fill="${paper}"/>
    <path d="M0 -40V40M-10 -20Q-25 -10 -10 17T-6 6ZM10 -20Q25 -10 10 17T6 6Z" fill="${ink}"/>
    </g>`);
}

function planes() {
  return `<path d="M100 5V141M21 113L179 33M21 33L179 113" stroke-dasharray="2 4"/>
    <path d="M49 23L151 75V123L49 71Z" fill="url(#hatch)"/>
    <path d="M151 23L49 75V123L151 71Z" fill="url(#hatch)"/>
    <path d="M100 21L151 47V99L100 125L49 99V47Z" stroke-dasharray="2 4"/>
    <path d="M32 73L100 38L168 73L100 108Z" stroke="${rust}" fill="${rust}" fill-opacity=".17"/>
    ${repeat(7,i=>path(`M${40.5+8.5*i} ${68.625-4.375*i}l68 35`, `stroke="${rust}" stroke-width=".8"`))}
    ${dot(100,73,4, rust)}`;
}

function containers() {
  return repeat(3, layer => repeat(3-layer, i => {
    const x=54 + layer*23 + i*46, y=77 - layer*28;
    return `<g transform="translate(${x} ${y})">
      <path d="M-22 9L12 -8L44 5L10 22Z" fill="${paper}"/>
      <path d="M-22 9L10 22V49L-22 36Z" fill="${layer===2 ? rust : paper}"/>
      <path d="M10 22L44 5V32L10 49Z" fill="url(#hatch)"/>
      ${repeat(6, k=>path(`M${-18+k*4.6} ${14+k*1.9}v19`, layer===2 ? 'stroke="#faf9f6"' : ''))}
      </g>`;
  }));
}

function pulse() {
  return repeat(15,i=>path(line(151,j=>{
    const x = j/150, t = 20*x-i*.14;
    return [12+j*1.06+i*1.2, 48+i*3.6 - 39*sin(t)*Math.exp(-((x-.5)**2)*19)];
  }),i===10 ? `stroke="${rust}" stroke-width="3"` : 'stroke-width="1"'));
}

function chain() {
  return `<defs><marker id="arrow" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto">
      <path d="M0 0L8 4L0 8L2 4Z" fill="${ink}" stroke="none"/></marker></defs>
    <g stroke-width="1.6" marker-end="url(#arrow)">
      <path d="M44 83Q45 33 82 29"/><path d="M112 40Q125 68 149 84"/>
      <path d="M137 108Q99 133 59 108"/><path d="M61 98Q100 80 137 98"/>
      <path d="M32 108C-8 137 5 46 32 87"/><path d="M169 91C202 62 193 139 169 111"/>
    </g>
    <circle cx="100" cy="29" r="15" fill="${rust}"/><circle cx="44" cy="100" r="15" fill="url(#hatch)"/>
    <circle cx="155" cy="100" r="15" fill="url(#hatch)"/>`;
}

// The teacher's dense web of connections distills into a small student.
function distill() {
  const network = (columns: number[], gap: number, spacing: number) => {
    const layers = columns.map((n, i) => Array.from({length:n}, (_, j) =>
      [i*gap, (j-(n-1)/2)*spacing]));
    const edges = layers.slice(1).map((layer, i) => layer.map(([x,y]) =>
      layers[i].map(([a,b]) => `M${a} ${b}L${x} ${y}`).join('')).join('')).join('');
    return path(edges, 'stroke-width=".8"') + layers.flatMap((layer,i) => layer.map(([x,y]) =>
      dot(x,y,4,paper) + dot(x,y,3.1,i===layers.length-1 ? rust : ink))).join('');
  };
  return `<path d="M12 136H188" stroke-width="1"/>
    <path d="M42 15V49A44 44 0 1 0 66 49V35L156 71V75H163V66L66 27V15Z" stroke-width="2.1"/>
    <rect x="38" y="9" width="32" height="7" rx="3" fill="url(#hatch)"/>
    <path d="M46 24V52A39 39 0 0 0 18 77M17 104Q23 123 43 128"/>
    <g transform="translate(85 39) rotate(22)">
      <path d="M0 -11H60V11H0Z" fill="${paper}" stroke-width="1.8"/>
      ${repeat(9,i=>path(`M${4+i*6} 8l5 -16`, `stroke="${rust}" stroke-width="2"`))}
      <path d="M6 -11V-19H13V-11M47 11V19H54V11"/>
    </g>
    <g transform="translate(28 92)">${network([3,5,4,2],17,13)}</g>
    <path d="M159.5 80Q150 94 159.5 94Q169 94 159.5 80" fill="${rust}" stroke="none"/>
    <path d="M147 97H172M150 97V105L132 130Q129 136 136 136H183Q190 136 187 130L169 105V97" stroke-width="2"/>
    <g transform="translate(153 121)">${network([2,2],13,12)}</g>`;
}

function mirror() {
  return repeat(13,i=>`<ellipse cx="${37+i*3.8}" cy="73" rx="${7+i*1.28}" ry="${15+i*3.7}"/>
    <ellipse cx="${163-i*3.8}" cy="73" rx="${7+i*1.28}" ry="${15+i*3.7}" stroke="${rust}"/>`);
}

function pendulum() {
  return repeat(15,i=> {
    const a = (i-7)*.091, x = 100+115*sin(a), y = 11+115*cos(a);
    return path(`M100 11L${round(x)} ${round(y)}`, 'stroke-width=".8"') +
      `<circle cx="${round(x)}" cy="${round(y)}" r="8" fill="${i===14 ? rust : i===0 ? ink : paper}"/>`;
  }) + dot(100,11,4);
}

function anatomy() {
  const outlines = repeat(12,i=>`<path transform="translate(100 73) scale(${1-i*.058})"
    d="M0 -57C30 -57 43 -30 47 -1S33 60 0 60S-51 27 -47 -1S-30 -57 0 -57Z"/>`);
  return outlines + `<path d="M100 6V140M26 73H174" stroke-dasharray="3 4"/>
    <path d="M91 79C69 91 84 60 80 56Q92 56 91 79ZM109 79C131 91 116 60 120 56Q108 56 109 79Z" fill="${rust}" stroke="${paper}"/>`;
}

function scanner() {
  return repeat(9,i=>`<circle cx="${110-i*3}" cy="${62+i*1.5}" r="51" fill="${paper}"/>`) +
    `<circle cx="86" cy="74" r="30" fill="url(#hatch)"/>
    <circle cx="86" cy="74" r="35" stroke="${rust}" stroke-width="3"/>
    <path d="M72 84L100 74L176 108L148 119Z" fill="${paper}"/>
    <path d="M72 84V91L148 126L176 115V108L148 119Z" fill="${ink}"/>
    <path d="M38 26V122M13 74H163" stroke-dasharray="2 5"/>`;
}

// Two readers mark two regions each, with just one in common.
function regions() {
  const half = 'M0 -47C-22 -48 -35 -23 -36 3S-22 50 0 47Z';
  return repeat(2, i => `<g transform="translate(${55 + 90*i} 72)">
    <path d="M0 -54C-25 -55 -40 -26 -41 3S-25 57 0 54C25 57 42 32 41 3S25 -55 0 -54Z" fill="url(#hatch)"/>
    ${path(half, `fill="${paper}"`)}
    ${path(half, `transform="scale(-1 1)" fill="${paper}"`)}
    <path d="M-32 -18Q-19 -13 -15 -3L-18 12L-32 25Q-40 5 -32 -18Z" fill="${rust}"/>
    ${path(i ? 'M-32 25L-18 12L-7 27L-13 45Q-25 41 -32 25Z'
      : 'M-32 -18Q-27 -35 -15 -42L-7 -22L-15 -3Q-19 -13 -32 -18Z', `fill="${rust}"`)}
    ${repeat(2, j => `<g transform="scale(${j ? -1 : 1} 1)">
      <path d="M-15 -42L-7 -22L-15 -3L-18 12L-7 27L-13 45M-32 -18Q-19 -13 -15 -3M-32 25L-18 12M-7 -22H0M-7 27H0" stroke-width="1"/>
      <path d="M-4 -6Q-15 -16 -9 -1L-6 12Q-2 18 -4 -6Z" fill="${ink}"/>
    </g>`)}
  </g>`);
}

// A ruled seat and backrest, with the two raised control points in rust.
function chair() {
  return `<g stroke-width="2.3">
    <path d="M78 59L72 108M136 75L148 122M48 75L39 122M108 91L112 136"/>
  </g>
  <path d="M45 78L105 94.8c0 -11 26 -12 34 -20l-60 -16.8c-8 8 -34 9 -34 20" fill="${paper}"/>
  ${repeat(13, i => {
    const x = i*5, y = i*1.4;
    return path(`M${70+x} ${11+y}c0 19 17 39 9 47s-34 9-34 20`, i%12 ? 'stroke-width="1"' : 'stroke-width="2"');
  })}
  <path stroke-width="1" d="M70.7 18.1l60 16.8M72.5 25.2l60 16.8M75 32.1l60 16.8M77.5 38.6l60 16.8
    M79.7 44.6l60 16.8M81 50l60 16.8M80.9 54.5l60 16.8M79 58l60 16.8M75.2 60.7l60 16.8M70.3 63l60 16.8
    M64.7 64.9l60 16.8M59 66.9l60 16.8M53.6 68.9l60 16.8M49.2 71.4l60 16.8M46.1 74.3l60 16.8"/>
  <path d="M45 78L105 94.8M70 11L130 27.8" stroke-width="2"/>
  <path d="M56 50V12l-5 7m5 -7 5 7M148 66V28l-5 7m5 -7 5 7" stroke="${rust}" stroke-width="2"/>
  ${dot(70,11,4.5,rust)}${dot(130,27.8,4.5,rust)}`;
}

// A straight chord and a path over the same triangulated, folded sheet.
function geodesic() {
  const section = [92, 74, 65, 69, 86, 109, 125, 132, 124, 106, 86, 68, 62, 70, 87];
  const vertex = (i: number, j: number) => [15 + i*11 + j*2, section[i] - j*6];
  const surface = repeat(9, j => path(line(section.length, i => vertex(i,j)))) +
    repeat(section.length, i => path(line(9, j => vertex(i,j)))) +
    repeat(8, j => repeat(section.length-1, i =>
      path(line(2, k => vertex(i+k, j+k)), 'stroke-width=".65"')));
  const route = line(11, i => vertex(2+i,4));
  return `<g stroke-width="1">${surface}</g>
    <path d="M45 41L155 38" stroke-dasharray="4 4" stroke-width="2"/>
    ${path(route, `stroke="${paper}" stroke-width="5.5"`)}
    ${path(route, `stroke="${rust}" stroke-width="3.6"`)}
    ${dot(45,41,5.5,rust)}${dot(155,38,5.5,rust)}`;
}

function bicycle() {
  const wheel = repeat(2, i => `<g transform="translate(${49+99*i} 93)">
    <circle r="35" stroke-width="3"/><circle r="31" stroke-width="1"/>
    ${repeat(12, j => path('M0 -31V31', `transform="rotate(${j*15})" stroke-width=".7"`))}
    ${dot(0,0,4)}
  </g>`);
  return wheel + `<g stroke-width="3">
    <path d="M49 93L78 50H129L91 95L49 93M91 95L74 37M148 93L125 32H141Q155 32 151 43Q149 49 142 49"/>
    <path d="M64 36Q68 40 85 36" stroke-width="5"/>
    <circle cx="91" cy="95" r="9" fill="${paper}" stroke-width="2"/>
    <path d="M91 95L99 107h8" stroke-width="2"/>
  </g>
  <path d="M127 20H114V33M151 20H164V33M114 47V60H127M164 47V60H151
           M124 68H111V81M172 68H185V81M111 120V133H124M185 120V133H172"
    stroke="${rust}" stroke-width="3"/>
  ${dot(148,93,5,rust)}`;
}

function target() {
  return `<path d="M13 75C45 148 93 127 140 59" stroke-dasharray="3 5"/>
    ${repeat(4, i => `<circle cx="${[24,47,75,105][i]}" cy="${[92,114,118,100][i]}" r="${5+i*5}"
      fill="${paper}" stroke="${rust}" stroke-width="1.75"/>`)}
    <circle cx="140" cy="59" r="48" fill="${paper}"/>
    <circle cx="140" cy="59" r="40" fill="url(#hatch)"/>
    <circle cx="140" cy="59" r="31" fill="${paper}"/>
    <circle cx="140" cy="59" r="21" stroke-width="2"/>
    ${dot(140,59,11,rust)}
    <path d="M140 59L75 118" stroke="${rust}" stroke-width="2" stroke-dasharray="3 4"/>
    ${dot(75,118,6,rust)}`;
}

function notebook() {
  return `<g transform="translate(100 73) rotate(-13) scale(.94)">
    <rect x="-60" y="-48" width="125" height="108" rx="5" fill="url(#hatch)"/>
    <rect x="-65" y="-54" width="125" height="108" rx="4" fill="${paper}"/>
    ${repeat(9, i => `<circle cx="${i*13-55}" cy="-43" r="2.4" fill="${ink}"/>
      <path d="M${i*13-55} -43q-6 -20 2 -17" stroke-width="2"/>`)}
    ${repeat(7, i => path(`M-56 ${i*11-25}H51`, `stroke="${sage}" stroke-width=".7"`))}
    <path d="M-43 -33V33H46"/>
    <path d="M-39 -20L-30 4L-22 -6L-13 13L-4 6L6 20L17 14L27 23L40 21" stroke-width="2.5" stroke="${rust}"/>
    ${dot(40,21,4,rust)}
  </g>`;
}

// A new Markdown post without custom artwork gets its own stable contour drawing.
function study(name: string) {
  let seed = 0;
  for (const char of name) seed = (Math.imul(31, seed) + char.charCodeAt(0)) >>> 0;
  const lobes = 3 + seed % 5, phase = tau * (seed % 997) / 997;
  const twist = (seed % 311) / 311 - .5;
  return repeat(14, i => path(line(121, j => {
    const t = j * tau / 120;
    const r = 12 + i * 3.25 + (i + 3) * .62 * sin(lobes*t + phase + i*twist);
    return [100 + 1.27*r*cos(t), 73 + r*sin(t)];
  }), i === 4 + seed % 9 ? `stroke="${rust}" stroke-width="3"` : ''));
}

export const plates: Record<string, () => string> = {
  regions, chair, geodesic, bicycle, target, notebook,
  anatomy, scanner,
  knot, diffusion, primes, overlap, slices, planes, containers, pulse, chain, distill, mirror, pendulum,
};

export function drawPlate(name: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 146" fill="none"
    stroke="${ink}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
    <defs><pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <path d="M1 0V4" stroke-width="1"/>
    </pattern></defs>
    ${name.startsWith('study-') ? study(name) : plates[name]()}
  </svg>`;
}
