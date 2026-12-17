import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ base: './_posts', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    description: z.string().optional(),
    last_update: z.coerce.date().optional(),
    image_url: z.string().optional(),
    plate: z.string().optional(),
    categories: z.string().default('blog'),
    published: z.boolean().default(true),
  }),
});

const talks = defineCollection({
  loader: glob({ base: './src/data/talks', pattern: '*.md' }),
});

export const collections = { posts, talks };
