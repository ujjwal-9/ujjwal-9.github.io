import { getCollection } from 'astro:content';

export const formatDate = (date: Date) => date.toLocaleDateString('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric',
});

export async function listPosts() {
  const entries = await getCollection('posts', ({ data }) => data.published);
  return entries.sort((a,b) => b.data.date.getTime() - a.data.date.getTime()).map(entry => {
    const year = entry.data.date.getUTCFullYear().toString().slice(-2);
    const slug = entry.id.replace(/^\d{4}-\d{2}-\d{2}-/, '');
    const minutes = Math.max(1, Math.round((entry.body?.split(/\s+/).length ?? 0) / 220));
    return { entry, path: `${year}/${slug}`, href: `/articles/${year}/${slug}`, minutes };
  });
}
export type Post = Awaited<ReturnType<typeof listPosts>>[number];
