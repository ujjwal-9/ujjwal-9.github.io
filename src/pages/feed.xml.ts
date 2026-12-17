import rss from '@astrojs/rss';
import { listPosts } from '../posts';
import type { APIContext } from 'astro';

export async function GET({ site }: APIContext) {
  const posts = await listPosts();
  return rss({
    title: 'Ujjwal Upadhyay',
    description: 'Research notes and essays on AI, vision, and the things I’m learning.',
    site: site!,
    trailingSlash: false,
    items: posts.map(({ entry, href }) => ({
      title: entry.data.title,
      link: href,
      description: entry.data.description,
      pubDate: entry.data.date,
      content: entry.rendered?.html,
    })),
  });
}
