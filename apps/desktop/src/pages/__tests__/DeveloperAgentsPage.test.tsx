// @vitest-environment jsdom
import '@/services/i18n';
import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pythonAgentService } from '@/services/native/python-agent.service';
import { useSettingsStore } from '@/stores/settingsStore';
import { ViewDeveloperAgents } from '../DeveloperAgentsPage';

vi.mock('react-i18next', async (original) => ({
  ...(await original<typeof import('react-i18next')>()),
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'es' } }),
}));
vi.mock('@/services/transport/localTransport', async (original) => ({
  ...(await original<typeof import('@/services/transport/localTransport')>()),
  isTauri: () => true,
}));

const startSession = vi.spyOn(pythonAgentService, 'startSession');
const importAgent = vi.spyOn(pythonAgentService, 'importAgent');

beforeEach(() => {
  startSession.mockReset().mockResolvedValue('s1');
  importAgent.mockReset().mockResolvedValue({ status: 'cancelled' });
  vi.spyOn(pythonAgentService, 'listAgents').mockResolvedValue([{ name: 'bot', path: '/a/bot.py', filename: 'bot.py' }]);
  useSettingsStore.setState({ pythonAgentsTrusted: false });
});
afterEach(cleanup);

const clickPlay = async () => fireEvent.click(await screen.findByRole('button', { name: /agents.play/ }));

describe('Python agent trust warning', () => {
  it('declining starts nothing and asks again next time', async () => {
    render(<ViewDeveloperAgents navigate={vi.fn()} />);
    await clickPlay();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(screen.getByText('common.cancel'));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(startSession).not.toHaveBeenCalled();
    expect(useSettingsStore.getState().pythonAgentsTrusted).toBe(false);
  });

  it('accepting starts the agent and is remembered', async () => {
    const navigate = vi.fn();
    render(<ViewDeveloperAgents navigate={navigate} />);
    await clickPlay();
    fireEvent.click(screen.getByText('pythonTrust.accept.run'));
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('game'));
    expect(startSession).toHaveBeenCalledWith('bot');
    expect(useSettingsStore.getState().pythonAgentsTrusted).toBe(true);

    await clickPlay();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await waitFor(() => expect(startSession).toHaveBeenCalledTimes(2));
  });

  it('every import shows it, even when agents are already trusted', async () => {
    useSettingsStore.setState({ pythonAgentsTrusted: true });
    render(<ViewDeveloperAgents navigate={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /agents.loadAgent/ }));
    expect(importAgent).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('pythonTrust.accept.import'));
    await waitFor(() => expect(importAgent).toHaveBeenCalledExactlyOnceWith('es'));
  });
});
