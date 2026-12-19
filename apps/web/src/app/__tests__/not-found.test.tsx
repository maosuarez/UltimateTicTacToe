import '@testing-library/jest-dom/vitest';
import { afterEach, expect, it } from 'vitest';
import '@/services/i18n';
import { cleanup, render, screen } from '@testing-library/react';
import NotFound from '../not-found';

afterEach(cleanup);

it('shows one heading and a link home', () => {
  render(<NotFound />);
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('link', { name: /home/i })).toHaveAttribute('href', '/');
});
