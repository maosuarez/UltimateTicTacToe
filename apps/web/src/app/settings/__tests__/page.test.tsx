import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { setAppLanguage } from '@/services/i18n';
import { useSettingsStore } from '@/stores/settingsStore';
import SettingsPage from '../page';

// Covers web-density-settings-selection task 2.4: verifies that selecting a
// Theme/Density option (segmented-btn) updates the store and moves the
// `active` indicator to the newly selected option only.

beforeEach(() => {
  useSettingsStore.setState({ theme: 'dark', density: 'comfortable', language: 'en' });
});

afterEach(async () => {
  cleanup();
  await setAppLanguage('en');
});

describe('SettingsPage — Appearance option selection', () => {
  it('marks only the active density option and updates it on click', () => {
    render(<SettingsPage />);

    const compact = screen.getByRole('button', { name: 'Compact' });
    const comfortable = screen.getByRole('button', { name: 'Comfortable' });
    const spacious = screen.getByRole('button', { name: 'Spacious' });

    expect(comfortable).toHaveClass('active');
    expect(compact).not.toHaveClass('active');
    expect(spacious).not.toHaveClass('active');

    fireEvent.click(compact);

    expect(useSettingsStore.getState().density).toBe('compact');
    expect(compact).toHaveClass('active');
    expect(comfortable).not.toHaveClass('active');
    expect(spacious).not.toHaveClass('active');
  });

  it('marks only the active theme option and updates it on click', () => {
    render(<SettingsPage />);

    const dark = screen.getByRole('button', { name: 'Dark' });
    const light = screen.getByRole('button', { name: 'Light' });

    expect(dark).toHaveClass('active');
    expect(light).not.toHaveClass('active');

    fireEvent.click(light);

    expect(useSettingsStore.getState().theme).toBe('light');
    expect(light).toHaveClass('active');
    expect(dark).not.toHaveClass('active');
  });
});
