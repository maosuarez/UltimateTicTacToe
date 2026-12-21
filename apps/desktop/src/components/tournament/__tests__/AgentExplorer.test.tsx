// @vitest-environment jsdom
import '@/services/i18n';
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { CommunityModel } from '@ultimate-tricki/types';
import type { LocalModel } from '@/types/localModel.types';

const RANDOM_MOVE_IR = JSON.stringify({ version: 2, root: 'r1', nodes: [{ id: 'r1', type: 'random_move' }], edges: [] });

const myModels: LocalModel[] = [
  { id: 'hash-registered', name: 'Registered Model', hash: 'hash-registered', savedAt: 't1', irJson: RANDOM_MOVE_IR, registeredRemotely: true },
  { id: 'hash-unregistered', name: 'Unregistered Model', hash: 'hash-unregistered', savedAt: 't2', irJson: RANDOM_MOVE_IR, registeredRemotely: false },
  // Saved on this device by ANOTHER account: must not show up as "mine".
  {
    id: 'hash-other', name: 'Other Account Model', hash: 'hash-other', savedAt: 't0', registeredRemotely: true,
    irJson: JSON.stringify({ version: 2, signed_by: { user_id: 'other-user', display_name: 'Ada' }, root: 'r1', nodes: [], edges: [] }),
  },
];

const communityModels: CommunityModel[] = [
  { modelHash: 'hash-community', name: 'Community One', creatorUserId: 'other-user', creatorName: 'Ada', registeredAt: 't3', status: 'active', retiredReason: null },
  { modelHash: 'hash-other', name: 'Other Account Model', creatorUserId: 'other-user', creatorName: 'Ada', registeredAt: 't0', status: 'active', retiredReason: null },
  { modelHash: 'hash-registered', name: 'Registered Model', creatorUserId: 'me', creatorName: 'Me', registeredAt: 't1', status: 'active', retiredReason: null },
  // Registered by this account from another device: enterable, not saved here.
  { modelHash: 'hash-elsewhere', name: 'Elsewhere Model', creatorUserId: 'me', creatorName: 'Me', registeredAt: 't4', status: 'active', retiredReason: null },
];

vi.mock('@/hooks/useLocalModels', () => ({
  useLocalModels: () => ({ models: myModels, retryRegistration: vi.fn(), remove: vi.fn() }),
}));
vi.mock('@/hooks/useCommunityModels', () => ({
  useCommunityModels: () => ({ models: communityModels, status: 'ready', error: null, refresh: vi.fn() }),
}));
vi.mock('@/hooks/useCommunityModelDetail', () => ({
  useCommunityModelDetail: (hash: string | null) =>
    hash === null
      ? { detail: null, status: 'idle', error: null }
      : { detail: { modelHash: hash, name: 'Community One', creatorUserId: 'other-user', creatorName: 'Ada', registeredAt: 't3', irJson: RANDOM_MOVE_IR }, status: 'ready', error: null },
}));

import { AgentExplorer } from '../AgentExplorer';

afterEach(() => cleanup());

describe('AgentExplorer', () => {
  it('renders both tabs and defaults to My Agents, listing local models', () => {
    render(<AgentExplorer currentUserId="me" />);
    expect(screen.getByRole('tab', { name: 'My Agents' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Community Agents' })).toBeTruthy();
    expect(screen.getByText('Registered Model')).toBeTruthy();
    expect(screen.getByText('Unregistered Model')).toBeTruthy();
  });

  it('My Agents is per account: hides another account\'s device models, adds this account\'s models from other devices', () => {
    const onSelect = vi.fn();
    render(<AgentExplorer currentUserId="me" onSelect={onSelect} />);
    expect(screen.queryByText('Other Account Model')).toBeNull();
    fireEvent.click(screen.getByText('Elsewhere Model'));
    fireEvent.click(screen.getByRole('button', { name: /Select for Tournament/i }));
    expect(onSelect).toHaveBeenCalledWith('hash-elsewhere');
  });

  it('inspecting a registered local model offers a selectable "Select for Tournament" action', () => {
    const onSelect = vi.fn();
    render(<AgentExplorer currentUserId="me" onSelect={onSelect} />);
    fireEvent.click(screen.getByText('Registered Model'));
    const button = screen.getByRole('button', { name: /Select for Tournament/i });
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledWith('hash-registered');
  });

  it('inspecting an unregistered local model explains why it cannot be entered', () => {
    render(<AgentExplorer currentUserId="me" onSelect={vi.fn()} />);
    fireEvent.click(screen.getByText('Unregistered Model'));
    expect(screen.queryByRole('button', { name: /Select for Tournament/i })).toBeNull();
    expect(screen.getByText(/Register this model online/i)).toBeTruthy();
  });

  it('switching to Community Agents lists community models and inspecting one is read-only', () => {
    render(<AgentExplorer currentUserId="me" onSelect={vi.fn()} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Community Agents' }));
    expect(screen.getByText('Community One')).toBeTruthy();
    fireEvent.click(screen.getByText('Community One'));
    expect(screen.queryByRole('button', { name: /Select for Tournament/i })).toBeNull();
    expect(screen.getByText(/inspect-only/i)).toBeTruthy();
  });
});
