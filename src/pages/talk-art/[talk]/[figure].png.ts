import type { APIContext } from 'astro';
import sharp from 'sharp';
import figures from '../../../../scripts/lessons/figures.json';

// Keep the original paper figures for the decks. The article and zoom viewer
// share one static image per panel, with the explanation in HTML.
export function getStaticPaths() {
  return Object.entries(figures).flatMap(([key, source]) => {
    if (!('webPanels' in source)) return [];
    const [talk, slide] = key.split('/');
    return source.webPanels.map(([left, top, width, height], index) => ({
      params: { talk, figure: slide + '-' + (index + 1) },
      props: { file: source.file, panel: { left, top, width, height } },
    }));
  });
}

export async function GET({ props: { file, panel } }: APIContext) {
  const png = await sharp(file).extract(panel).png().toBuffer();
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
