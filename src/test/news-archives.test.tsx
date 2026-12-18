import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { LanguageProvider } from '@/i18n';
import NewsPage from '@/pages/NewsPage';

vi.mock('@/lib/prerenderData', async (original) => ({
  ...await original<typeof import('@/lib/prerenderData')>(),
  getPrerenderData: () => ({
    news: [
      { id: 'a4b069a4-4514-5316-83a0-aa02cf2aca15', slug: 'renamed', title: 'DOOH forecast' },
      { id: 'other', slug: 'elsewhere', title: 'Office lighting' },
    ].map((row) => ({ ...row, category: 'Business', published_at: '2025-02-24', content: 'News', cover_image: '' })),
  }),
}));

it('selects archive members by stable ID and returns to the whole collection', () => {
  render(<LanguageProvider><MemoryRouter initialEntries={['/en/news/?archive=category-international']}><NewsPage /></MemoryRouter></LanguageProvider>);
  expect(screen.getByRole('heading', { name: 'DOOH forecast' })).toBeInTheDocument();
  expect(screen.queryByText('Office lighting')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('link', { name: 'View all news' }));
  expect(screen.getByText('Office lighting')).toBeInTheDocument();
});

it('ignores unrecognized archive keys', () => {
  render(<LanguageProvider><MemoryRouter initialEntries={['/en/news/?archive=constructor']}><NewsPage /></MemoryRouter></LanguageProvider>);
  expect(screen.getAllByRole('article')).toHaveLength(2);
});
