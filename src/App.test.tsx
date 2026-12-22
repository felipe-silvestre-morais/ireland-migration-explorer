import { render, screen, waitFor } from '@testing-library/react';
import App from './App';

test('renders the site name', async () => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]'));
  render(<App />);
  expect(screen.getAllByText('Ireland Migration Explorer').length).toBeGreaterThan(0);
  await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
  await screen.findAllByText('Ireland Migration Explorer');
  fetchSpy.mockRestore();
});

test('menu starts with Overview, then the naturalisation pages, then the rest', async () => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]'));
  render(<App />);
  const nav = screen.getByRole('navigation', { name: 'Sections' });
  const labels = [...nav.querySelectorAll('a')].map((a) => a.textContent);
  expect(labels.slice(0, 4)).toEqual(['Overview', 'Citizenship', 'Applying', 'Arrivals']);
  await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
  await screen.findAllByText('Ireland Migration Explorer');
  fetchSpy.mockRestore();
});

test('on phones the pages show as a swipeable bar, not behind a Menu button', async () => {
  const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('[]'));
  render(<App />);
  expect(screen.queryByRole('button', { name: 'Menu' })).toBeNull();
  const nav = screen.getByRole('navigation', { name: 'Sections' });
  expect(nav.querySelectorAll('a').length).toBe(13);
  expect(nav.dataset.more).toBeDefined(); // tells the CSS which edge to fade, to hint there is more to swipe
  await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
  await screen.findAllByText('Ireland Migration Explorer');
  fetchSpy.mockRestore();
});
