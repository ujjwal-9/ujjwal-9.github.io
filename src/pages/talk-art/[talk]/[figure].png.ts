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
  // Dense heatmaps and sparse tables compress best with different PNG filters.
  const crop = sharp(file).extract(panel);
  const [plain, adaptive] = await Promise.all([false, true].map(adaptiveFiltering =>
    crop.clone().png({ compressionLevel: 9, adaptiveFiltering }).toBuffer()
  ));
  const png = plain.length <= adaptive.length ? plain : adaptive;
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
}
