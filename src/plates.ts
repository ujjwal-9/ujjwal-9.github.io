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

function distill() {
  const nodes = [7,9,5,3,2].map((n,i)=>Array.from({length:n},(_,j)=>[22+i*39,73+(j-(n-1)/2)*14]));
  const links = nodes.slice(1).map((col,i)=>col.map(([x,y]) =>
    nodes[i].map(([x0,y0])=>`M${x0} ${y0}L${x} ${y}`).join('')).join('')).join('');
  return path(links,'stroke-width=".65"') + nodes.map((col,i)=>col.map(([x,y]) =>
    dot(x,y,5,paper)+dot(x,y,3.8,i>2 ? rust : ink)).join('')).join('');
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

export const plates: Record<string, () => string> = {
  anatomy, scanner,
  knot, diffusion, primes, overlap, slices, planes, containers, pulse, chain, distill, mirror, pendulum,
};

export function drawPlate(name: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 146" fill="none"
    stroke="${ink}" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">
    <defs><pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
      <path d="M1 0V4" stroke-width="1"/>
    </pattern></defs>
    ${plates[name]()}
  </svg>`;
}
