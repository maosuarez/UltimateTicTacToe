// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';
import { GameSidePanel } from '../GameSidePanel';

afterEach(cleanup);

describe('GameSidePanel', () => {
  it('shows Moves and Events as tabs moved with the arrow keys', () => {
    render(<GameSidePanel history={[{ n: 1, by: 'X', sb: 0, cell: 4 }, { n: 2, by: 'O', sb: 4, cell: 0 }]} mode="local" />);
    expect(screen.getByRole('tablist', { name: 'Match information' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Moves' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('A5')).toBeInTheDocument();
    screen.getByRole('tab', { name: 'Moves' }).focus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'Events' })).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Events' })).toHaveTextContent('Game started · Local');
  });
});
