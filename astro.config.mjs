import { defineConfig } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import math from 'remark-math';
import katex from 'rehype-katex';

export default defineConfig({
  site: 'https://ujjwal9.com',
  build: { format: 'file' },
  trailingSlash: 'never',
  devToolbar: { enabled: false },
  markdown: {
    processor: unified({
      remarkPlugins: [math],
      rehypePlugins: [katex],
      shikiConfig: { theme: 'github-light' },
    }),
  },
});
