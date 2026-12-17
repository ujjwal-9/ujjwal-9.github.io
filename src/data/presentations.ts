import { getCollection } from 'astro:content';

const talks = [
  { file: 'ASPECTS', name: 'ASPECTS', plate: 'anatomy',
    topic: 'What a stroke score leaves out',
    description: 'Two readers can give a head CT the same score and still disagree about where the changes are.' },
  { file: 'Deep-Meta-Handles', name: 'DeepMetaHandles', plate: 'planes',
    topic: 'How to reshape a mesh',
    description: 'A chair has thousands of vertices. What would it take to raise the back with one control?' },
  { file: 'VMNet', name: 'VMNet', plate: 'containers',
    topic: 'Two ways to measure distance',
    description: 'A shortcut through a wall and a walk around it tell us different things about a room. VMNet learns from both.' },
  { file: 'SimSiam', name: 'SimSiam', plate: 'mirror',
    topic: 'When a perfect match means nothing',
    description: 'A network can make two views of a photograph agree by giving every picture the same answer. What keeps it from taking that shortcut?' },
  { file: 'BYOL', name: 'BYOL', plate: 'distill',
    topic: 'Learning from a moving target',
    description: 'One network learns to predict what a slower version of itself sees in another crop of the same photograph.' },
];

export async function listTalks() {
  const entries = await getCollection('talks');
  return talks.map(talk => {
    const slug = talk.file.toLowerCase();
    const entry = entries.find(item => item.id === slug);
    if (!entry) throw new Error('Missing article for ' + slug);
    const words = (entry.body ?? '').replace(/<[^>]*>/g, '').trim().split(/\s+/).length;
    return { ...talk, slug, entry, minutes: Math.ceil(words / 220) };
  });
}
