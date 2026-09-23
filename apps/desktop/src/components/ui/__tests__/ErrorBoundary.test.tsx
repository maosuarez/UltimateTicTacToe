// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ErrorBoundary } from '../ErrorBoundary';

let shouldThrow = true;
function Flaky(): React.ReactElement {
  if (shouldThrow) throw new Error('boom');
  return <div>view content</div>;
}

beforeEach(() => {
  shouldThrow = true;
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('ErrorBoundary', () => {
  it('renders a fallback instead of unmounting the tree', () => {
    render(<div><span>nav</span><ErrorBoundary><Flaky /></ErrorBoundary></div>);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('nav')).toBeInTheDocument();
    expect(console.error).toHaveBeenCalledWith('[ErrorBoundary]', expect.any(Error), expect.anything());
  });

  it('recovers on retry', () => {
    render(<ErrorBoundary><Flaky /></ErrorBoundary>);

    shouldThrow = false;
    fireEvent.click(screen.getByText('common.retry'));

    expect(screen.getByText('view content')).toBeInTheDocument();
  });

  it('offers going home when a handler is given', () => {
    const onHome = vi.fn();
    render(<ErrorBoundary onHome={onHome}><Flaky /></ErrorBoundary>);

    shouldThrow = false;
    fireEvent.click(screen.getByText('common.goHome'));

    expect(onHome).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('resets when the reset key changes', () => {
    const { rerender } = render(<ErrorBoundary resetKey="friends"><Flaky /></ErrorBoundary>);

    shouldThrow = false;
    rerender(<ErrorBoundary resetKey="home"><Flaky /></ErrorBoundary>);

    expect(screen.getByText('view content')).toBeInTheDocument();
  });
});
