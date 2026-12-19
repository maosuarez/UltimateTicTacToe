// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import '@/services/i18n';

vi.mock('@/services/updater.service', () => ({
  checkForUpdate: vi.fn(async () => null), getCurrentVersion: vi.fn(async () => '0.0.0'), relaunchApp: vi.fn(),
}));
vi.mock('@/hooks/useAdmin', () => ({ useAdmin: () => ({ isAdmin: false }) }));
vi.mock('@/services/supabase.service', () => ({ supabaseService: { auth: {}, profile: {}, stats: {} } }));

import { useSettingsStore } from '@/stores/settingsStore';
import { ViewSettings } from '../SettingsPage';

beforeEach(() => useSettingsStore.setState({ showCoordinates: false, highlightLastMove: true, confirmResign: true, reduceMotion: false, mutedAll: false, colorX: '#3B82F6', colorO: '#EF4444', theme: 'dark' }));
afterEach(cleanup);

const renderSettings = (): void => { render(<ViewSettings navigate={vi.fn()} blueColor="#00f" />); };
const tab = (name: string): HTMLElement => screen.getByRole('tab', { name });

describe('Settings with the keyboard', () => {
  it('lists the sections as tabs with one tab stop, moved with the arrow keys', () => {
    renderSettings();
    expect(screen.getAllByRole('tab').filter((el) => el.tabIndex === 0)).toEqual([tab('Appearance')]);
    expect(screen.getByRole('heading', { level: 1, name: 'Appearance' })).toBeInTheDocument();
    tab('Appearance').focus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(tab('Audio')).toHaveFocus();
    expect(screen.getByRole('tabpanel', { name: 'Audio' })).toBeInTheDocument();
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(tab('Developer')).toHaveAttribute('aria-selected', 'true');
  });

  it('every switch has a name and a state, and changes its setting', () => {
    renderSettings();
    fireEvent.click(tab('Gameplay'));
    const coordinates = screen.getByRole('switch', { name: 'Show coordinates' });
    expect(coordinates).not.toBeChecked();
    fireEvent.click(coordinates);
    expect(useSettingsStore.getState().showCoordinates).toBe(true);
    expect(screen.getByRole('switch', { name: 'Show coordinates' })).toBeChecked();
    fireEvent.click(screen.getByRole('switch', { name: 'Confirm resignation' }));
    expect(useSettingsStore.getState().confirmResign).toBe(false);
    fireEvent.click(tab('Audio'));
    fireEvent.click(screen.getByRole('switch', { name: 'Mute all' }));
    expect(useSettingsStore.getState().mutedAll).toBe(true);
    fireEvent.click(tab('Accessibility'));
    fireEvent.click(screen.getByRole('switch', { name: 'Reduce motion' }));
    expect(useSettingsStore.getState().reduceMotion).toBe(true);
  });

  it('colors are named radio buttons, and segmented choices say which one is pressed', () => {
    renderSettings();
    const x = screen.getByRole('radiogroup', { name: 'X Color' });
    expect(x).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Violet' }));
    expect(useSettingsStore.getState().colorX).toBe('#8B5CF6');
    fireEvent.click(screen.getByRole('radio', { name: 'Amber' }));
    expect(useSettingsStore.getState().colorO).toBe('#F59E0B');
    const light = screen.getByRole('button', { name: 'Light' });
    expect(light).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(light);
    expect(useSettingsStore.getState().theme).toBe('light');
  });

  it('volume sliders have names', () => {
    renderSettings();
    fireEvent.click(tab('Audio'));
    expect(screen.getAllByRole('slider').map((s) => s.getAttribute('aria-label'))).toEqual(['Master Volume', 'Game Sound Effects', 'Ambient Music']);
  });
});
