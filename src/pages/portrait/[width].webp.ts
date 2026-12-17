import type { APIContext } from 'astro';
import sharp from 'sharp';

export function getStaticPaths() {
  return ['600', '1200'].map(width => ({ params: { width } }));
}

export async function GET({ params }: APIContext) {
  const image = await sharp('public/assets/img/ujjwal.webp')
    .resize(Number(params.width))
    .webp({ quality: 88 })
    .toBuffer();
  return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/webp' } });
}
