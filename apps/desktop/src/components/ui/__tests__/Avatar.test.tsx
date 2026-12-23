// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { presetAvatarUrl } from '@ultimate-tricki/ui/avatars';
import Avatar from '../Avatar';

afterEach(() => {
  cleanup();
});

describe('Avatar — sanitized initials', () => {
  it('never renders punctuation initials for a bot-style name like "Strategist (Hard)"', () => {
    render(<Avatar name="Strategist (Hard)" />);
    // Detected as a bot by name, so the robot glyph renders instead of initials —
    // either way, no punctuation is ever shown as text content.
    expect(screen.queryByText(/[()[\]]/)).not.toBeInTheDocument();
  });

  it('strips punctuation for a non-bot name with brackets', () => {
    render(<Avatar name="Alex [PRO]" />);
    expect(screen.getByText('AP')).toBeInTheDocument();
  });

  it('falls back to "?" when no name is given', () => {
    render(<Avatar />);
    expect(screen.getByText('?')).toBeInTheDocument();
  });

  it('uses the first two letters of a single word name', () => {
    render(<Avatar name="Zeta" />);
    expect(screen.getByText('ZE')).toBeInTheDocument();
  });
});

describe('Avatar — bot detection', () => {
  it('renders a robot illustration (not initials) for "Strategist (Hard)"', () => {
    const { container } = render(<Avatar name="Strategist (Hard)" />);
    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(screen.queryByText('SH')).not.toBeInTheDocument();
  });

  it('renders a robot illustration for "Tactician (Medio)" regardless of the difficulty locale', () => {
    const { container } = render(<Avatar name="Tactician (Medio)" />);
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('honors an explicit botTier over name-based detection', () => {
    const { container } = render(<Avatar name="MyCustomModel" botTier="custom" />);
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('renders sanitized initials for a human name that is not a known bot', () => {
    render(<Avatar name="Jordan Rivera" />);
    expect(screen.getByText('JR')).toBeInTheDocument();
  });
});

describe('Avatar — avatarUrl resolution', () => {
  it('renders a player preset illustration full-bleed', () => {
    const { container } = render(<Avatar name="Jordan" avatarUrl={presetAvatarUrl('cyber-1')} />);
    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(screen.queryByText('JO')).not.toBeInTheDocument();
  });

  it('renders the photo of the sign-in provider and falls back to initials when it fails to load', () => {
    render(<Avatar name="Jordan Rivera" avatarUrl="https://lh3.googleusercontent.com/a/photo" />);
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute('src', 'https://lh3.googleusercontent.com/a/photo');

    fireEvent.error(img);

    expect(screen.getByText('JR')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('ignores a non-http(s) avatarUrl and falls back to initials', () => {
    render(<Avatar name="Jordan Rivera" avatarUrl="javascript:alert(1)" />);
    expect(screen.getByText('JR')).toBeInTheDocument();
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });
});

describe('Avatar — online dot', () => {
  const dots = (c: HTMLElement): number => c.querySelectorAll('span[style*="position: absolute"]').length;

  it('is off by default: nothing claims the player is online', () => {
    const { container } = render(<Avatar name="Zeta" />);
    expect(dots(container)).toBe(0);
  });

  it('shows the dot only when a real status is passed', () => {
    const { container } = render(<Avatar name="Zeta" status="online" />);
    expect(dots(container)).toBe(1);
  });

  it('draws the figure of the account when nothing was chosen or the photo fails', () => {
    const { container, rerender } = render(<Avatar name="Jordan" userId="u1" />);
    const own = container.querySelector('svg')?.outerHTML;
    expect(own).toBeTruthy();
    rerender(<Avatar name="Jordan" userId="u1" avatarUrl="https://lh3.googleusercontent.com/a/photo" />);
    fireEvent.error(screen.getByRole('img'));
    expect(container.querySelector('svg')?.outerHTML).toBe(own);
  });

  it('never loads a picture from any other address', () => {
    const { container } = render(<Avatar name="Jordan" userId="u1" avatarUrl="https://example.com/me.png" />);
    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('svg')).toBeInTheDocument();
  });

  it('does not take a person for a bot because of the name', () => {
    const { container } = render(<Avatar name="Tactician99" userId="u1" />);
    const person = container.innerHTML;
    cleanup();
    const other = render(<Avatar name="Ana" userId="u1" />);
    expect(other.container.innerHTML).toBe(person);
  });
});
