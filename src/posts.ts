import { getCollection } from 'astro:content';

const dates = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric',
});
export const formatDate = dates.format;

export function readingMinutes(markdown = '') {
  const words = markdown.replace(/<\/?[a-z][^>]*>/gi, ' ').match(/\S+/g);
  return Math.max(1, Math.ceil((words?.length ?? 0) / 220));
}

export async function listPosts() {
  const entries = await getCollection('posts', ({ data }) => data.published);
  return entries.sort((a,b) => b.data.date.getTime() - a.data.date.getTime()).map(entry => {
    const year = entry.data.date.getUTCFullYear().toString().slice(-2);
    const slug = entry.id.replace(/^\d{4}-\d{2}-\d{2}-/, '');
    const path = `${year}/${slug}`;
    const plate = entry.data.plate || 'study-' + path.replaceAll('/', '-');
    return { entry, path, plate, href: `/articles/${path}`, minutes: readingMinutes(entry.body) };
  });
}
export type Post = Awaited<ReturnType<typeof listPosts>>[number];
