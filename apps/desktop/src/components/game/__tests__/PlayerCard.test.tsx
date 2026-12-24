// @vitest-environment jsdom
import '@/services/i18n';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PlayerCard } from '../PlayerCard';

afterEach(cleanup);

const base = { side: 'X' as const, subtitle: 'This device', color: '#22c55e', timeLabel: '05:00', active: false, captures: 0 };

describe('PlayerCard', () => {
  it('truncates a long name with an ellipsis and a title, and never the clock', () => {
    render(<PlayerCard {...base} name="Guest_ABC123_with_a_very_long_name" isYou />);

    const name = screen.getByText('Guest_ABC123_with_a_very_long_name');
    expect(name).toHaveAttribute('title', 'Guest_ABC123_with_a_very_long_name');
    expect(name).toHaveClass('player-name');
    expect(screen.getByText('This device')).toHaveAttribute('title', 'This device');
    // The chip lives on the second line, so the name has the whole first line.
    expect(name).not.toContainElement(screen.getByText('YOU'));
    expect(name.nextElementSibling).toContainElement(screen.getByText('YOU'));
    expect(screen.getByText('05:00')).toHaveClass('player-clock');
  });

  it('marks the clock when time runs out and shows what the player just sent', () => {
    render(<PlayerCard {...base} name="Ada" lowTime message="niceMove" />);
    expect(screen.getByText('05:00')).toHaveClass('low');
    expect(screen.getByRole('status')).toHaveTextContent('Nice move');
  });

  it('colours the avatar with the colour the player chose, not a fixed red or blue', () => {
    const { container } = render(<PlayerCard {...base} name="Ada" />);
    expect(container.innerHTML).toContain('rgb(34, 197, 94)');
    expect(container.innerHTML).not.toContain('rgb(59, 130, 246)');
    expect(container.innerHTML).not.toContain('rgb(239, 68, 68)');
  });

  it('shows no connection dot unless the real state is given', () => {
    const dots = (c: HTMLElement): number => c.querySelectorAll('span[style*="position: absolute"]').length;
    const { container, rerender } = render(<PlayerCard {...base} name="Ada" />);
    expect(dots(container)).toBe(0);
    rerender(<PlayerCard {...base} name="Ada" status="online" />);
    expect(dots(container)).toBe(1);
  });
});
