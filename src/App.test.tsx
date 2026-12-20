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
