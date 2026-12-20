import { render, act, screen, fireEvent } from '@testing-library/react-native';
import { AccessibilityInfo, AppState, StyleSheet } from 'react-native';
import { useState, type FC } from 'react';
jest.mock('react-native', () => {
  const actual = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Text = (p: Record<string, unknown>) => createElement('Text', p);
  return new Proxy(actual, { get: (t, k) => (k === 'Text' ? Text : t[k as keyof typeof t]) });
});

import { EmptyState } from '../EmptyState';
import { sample, useCycle } from '../emptyMotion';
import { MIN_TOUCH } from '../../../theme/touch';

const reduceMotion = (value: boolean): void => {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(value);
};
const flush = (): Promise<void> => act(async () => {});

afterEach(() => { jest.restoreAllMocks(); });

describe('EmptyState', () => {
  it('shows the title, body and actions, and an action fires', async () => {
    reduceMotion(true);
    const onPress = jest.fn();
    await render(<EmptyState kind="friends" title="Every X needs an O" body="Body" actions={[{ label: 'Add friend', onPress, primary: true }]} />);
    await flush();
    expect(screen.getByText('Every X needs an O')).toBeTruthy();
    fireEvent.press(screen.getByText('Add friend'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps every action at least 44pt high', async () => {
    reduceMotion(true);
    await render(<EmptyState kind="rooms" title="t" actions={[{ label: 'Go', onPress: jest.fn() }]} />);
    await flush();
    const style = StyleSheet.flatten(screen.getByRole('button').props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(MIN_TOUCH);
  });

  it.each(['replays', 'friends', 'rooms'] as const)('hides the %s illustration from screen readers', async (kind) => {
    reduceMotion(true);
    await render(<EmptyState kind={kind} title="t" />);
    await flush();
    const art = screen.getByTestId(`empty-art-${kind}`, { includeHiddenElements: true });
    expect(art.props.accessibilityElementsHidden).toBe(true);
    expect(art.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('does not move with reduced motion', async () => {
    const raf = jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 7);
    reduceMotion(true);
    await render(<EmptyState kind="replays" title="t" />);
    await flush();
    expect(raf).not.toHaveBeenCalled();
  });

  it('moves otherwise, and stops when it goes away', async () => {
    const raf = jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 7);
    const caf = jest.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => undefined);
    reduceMotion(false);
    const view = await render(<EmptyState kind="replays" title="t" />);
    await flush();
    expect(raf).toHaveBeenCalled();
    await act(async () => { view.unmount(); });
    expect(caf).toHaveBeenCalledWith(7);
  });

  it('keeps the plain layout without a kind', async () => {
    await render(<EmptyState title="Loading…" loading />);
    expect(screen.queryByTestId('empty-art-replays', { includeHiddenElements: true })).toBeNull();
  });
});

describe('sample', () => {
  const stops = [[0, 0], [50, 10], [100, 0]] as const;
  it('interpolates between stops like CSS keyframes', () => {
    expect(sample(stops, 0)).toBe(0);
    expect(sample(stops, 0.25)).toBe(5);
    expect(sample(stops, 0.5)).toBe(10);
    expect(sample(stops, 1)).toBe(0);
  });
  it('holds a value between two equal stops', () => {
    expect(sample([[0, 1], [20, 1], [40, 0]], 0.1)).toBe(1);
  });
});

describe('animation cost', () => {
  it('only the component that draws re-renders on each frame, not its parent or siblings', async () => {
    jest.useFakeTimers();
    let frame: (() => void) | null = null;
    jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((cb) => { frame = () => cb(Date.now()); return 1; });
    jest.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => undefined);
    let parent = 0, sibling = 0, drawing = 0;
    const Sibling: FC = () => { sibling++; return null; };
    const Drawing: FC = () => { drawing++; useCycle(1000, true); return null; };
    const Parent: FC = () => { parent++; return (<><Sibling /><Drawing /></>); };
    await render(<Parent />);
    const before = drawing;
    for (let i = 0; i < 5; i++) { jest.advanceTimersByTime(40); await act(async () => { frame?.(); }); }
    expect(drawing).toBeGreaterThan(before);
    expect([parent, sibling]).toEqual([1, 1]);
    jest.useRealTimers();
  });

  it('stops drawing when the app goes to the background, and resumes in the foreground', async () => {
    let onChange: (s: string) => void = () => undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_t, cb) => { onChange = cb as (s: string) => void; return { remove: jest.fn() }; });
    const raf = jest.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(() => 3);
    const caf = jest.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation(() => undefined);
    const Probe: FC = () => { const [n] = useState(0); useCycle(1000, true); return n === 0 ? null : null; };
    await render(<Probe />);
    expect(raf).toHaveBeenCalledTimes(1);
    await act(async () => { onChange('background'); });
    expect(caf).toHaveBeenCalledWith(3);
    raf.mockClear();
    await act(async () => { onChange('active'); });
    expect(raf).toHaveBeenCalledTimes(1);
  });
});
