import { getCollection } from 'astro:content';
import { readingMinutes } from '../posts';

const talks = [
  { name: 'ASPECTS', plate: 'anatomy',
    topic: 'What a stroke score leaves out',
    description: 'Two readers can give a head CT the same score and still disagree about where the changes are.' },
  { slug: 'deep-meta-handles', name: 'DeepMetaHandles', plate: 'planes',
    topic: 'How to reshape a mesh',
    description: 'A chair has thousands of vertices. What would it take to raise the back with one control?' },
  { name: 'VMNet', plate: 'containers',
    topic: 'Two ways to measure distance',
    description: 'A shortcut through a wall and a walk around it tell us different things about a room. VMNet learns from both.' },
  { name: 'SimSiam', plate: 'mirror',
    topic: 'When a perfect match means nothing',
    description: 'A network can make two views of a photograph agree by giving every picture the same answer. What keeps it from taking that shortcut?' },
  { name: 'BYOL', plate: 'distill',
    topic: 'Learning from a moving target',
    description: 'One network learns to predict what a slower version of itself sees in another crop of the same photograph.' },
];

export async function listTalks() {
  const entries = new Map((await getCollection('talks')).map(entry => [entry.id, entry]));
  return talks.map(talk => {
    const slug = talk.slug ?? talk.name.toLowerCase();
    const entry = entries.get(slug);
    if (!entry) throw new Error('Missing article for ' + slug);
    return { ...talk, slug, entry, minutes: readingMinutes(entry.body) };
  });
}
