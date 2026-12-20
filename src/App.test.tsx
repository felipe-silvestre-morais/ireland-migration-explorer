import { render, screen } from '@testing-library/react';
import App from './App';

test('renders the site name', () => {
  render(<App />);
  expect(screen.getAllByText('Ireland Migration Explorer').length).toBeGreaterThan(0);
});
