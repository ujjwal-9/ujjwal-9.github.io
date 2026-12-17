import type { APIContext } from 'astro';
import sharp from 'sharp';
import { drawPlate, plates } from '../../plates';
import { listPosts } from '../../posts';

export async function getStaticPaths() {
  const studies = (await listPosts()).filter(post => !post.entry.data.plate).map(post => post.plate);
  return [...Object.keys(plates), ...studies].flatMap(name => ['svg', 'png'].map(format => ({
    params: { file: name + '.' + format },
    props: { name, format },
  })));
}

export async function GET({ props: { name, format } }: APIContext) {
  const svg = drawPlate(name);
  if (format === 'svg') return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml' } });

  // Social previews use a wide, opaque raster version of the same drawing.
  const png = await sharp(new TextEncoder().encode(svg), { density: 360 })
    .resize(1200, 630, { fit: 'contain', background: '#faf9f6' })
    .flatten({ background: '#faf9f6' })
    .png({ compressionLevel: 9 }).toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
