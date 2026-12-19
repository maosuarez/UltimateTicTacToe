// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ReplayMoveButton } from '../ReplayMoveButton';

afterEach(cleanup);

describe('ReplayMoveButton', () => {
  it('is a button that jumps to the move and marks the one shown', () => {
    const onSelect = vi.fn();
    render(<><ReplayMoveButton label="A5" color="red" active onSelect={onSelect} /><ReplayMoveButton label="E1" color="red" active={false} onSelect={vi.fn()} /></>);
    expect(screen.getByRole('button', { name: 'A5' })).toHaveAttribute('aria-current', 'step');
    expect(screen.getByRole('button', { name: 'E1' })).not.toHaveAttribute('aria-current');
    fireEvent.click(screen.getByRole('button', { name: 'A5' }));
    expect(onSelect).toHaveBeenCalled();
  });
});
