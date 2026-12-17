import papers from './data/papers.json';

const profileId = 'lvpaXdEAAAAJ';
export const scholarProfile = `https://scholar.google.com/citations?user=${profileId}&hl=en`;
export const scholarRecord = (id: string) =>
  `${scholarProfile}&view_op=view_citation&citation_for_view=${profileId}:${id}`;

export const featured = papers.flatMap(paper => paper.feature ? [{ ...paper.feature, url: paper.project ?? paper.url }] : []);
export const years = [...new Set(papers.map(p => p.year))].sort((a,b) => (b ?? 0) - (a ?? 0));
