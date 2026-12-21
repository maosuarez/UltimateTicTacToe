import { useState, useEffect, type FC } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Icon } from '../../components/ui';
import { timed } from '@ultimate-tricki/game-core';
import type { ScreenName } from '@ultimate-tricki/types';
import type { PythonAgentInfo } from '../../types/agent.types';
import { pythonAgentService } from '@/services/native/python-agent.service';
import { isPythonAgentError } from '@/utils/pythonAgentError';
import { errorKeyOf } from '@/utils/errorMessage';
import { DEFAULT_PLAYER_NAME } from '@/utils/playerName';
import { isTauri } from '@/services/transport/localTransport';
import { useGameStore } from '../../stores/gameStore';
import { useMatchStore } from '../../stores/matchStore';
import { useUserStore } from '../../stores/userStore';
import { useSettingsStore } from '../../stores/settingsStore';
import { PythonTrustDialog } from './PythonTrustDialog';

export interface ViewDeveloperAgentsProps {
  navigate: (screen: ScreenName) => void;
}

// Wire format and sample source: code, identical in every language.
const PROTOCOL_INPUT = '{board, active_subboard, player, valid_moves}';
const PROTOCOL_OUTPUT = '{"move": [macro_row, macro_col]}';
const SAMPLE_AGENT = [
  '# ~/.tricki/agents/my_agent.py',
  'class Agent:',
  '  def mount(self): pass',
  '  def act(self, state) -> tuple:',
  "    return tuple(state['valid_moves'][0])",
];

/** Why a command failed, in the language on screen; the engine's own English text is never shown. */
function reasonText(t: TFunction, err: unknown): string {
  console.error('[DeveloperAgents] command failed:', err);
  return isPythonAgentError(err) ? t(`agentFailure.kinds.${err.kind}`) : t(errorKeyOf(err));
}

export const ViewDeveloperAgents: FC<ViewDeveloperAgentsProps> = ({ navigate }) => {
  const { t, i18n } = useTranslation();
  const [agents, setAgents] = useState<PythonAgentInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openingFolder, setOpeningFolder] = useState(false);
  const [startingAgent, setStartingAgent] = useState<string | null>(null);
  const [copyingTemplate, setCopyingTemplate] = useState(false);
  const [templateCopied, setTemplateCopied] = useState(false);
  const [savedTemplatePath, setSavedTemplatePath] = useState<string | null>(null);
  const [loadingAgent, setLoadingAgent] = useState(false);
  const [disabledPaths, setDisabledPaths] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem('tricki_disabled_agents') ?? '[]'));
    } catch {
      return new Set();
    }
  });

  /** Action waiting for the user to accept the trust warning. */
  const [trustPrompt, setTrustPrompt] = useState<{ run: PythonAgentInfo } | 'import' | null>(null);
  const pythonAgentsTrusted = useSettingsStore((s) => s.pythonAgentsTrusted);
  const trustPythonAgents = useSettingsStore((s) => s.trustPythonAgents);

  const startAgentGame = useGameStore((s) => s.startAgentGame);
  const setAgentSession = useMatchStore((s) => s.setAgentSession);
  const displayName = useUserStore((s) => s.profile?.username ?? DEFAULT_PLAYER_NAME);

  const loadAgents = () => {
    setLoading(true);
    setError(null);
    pythonAgentService
      .listAgents()
      .then(setAgents)
      .catch((e: unknown) => setError(t('agents.errorLoading', { reason: reasonText(t, e) })))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadAgents();
  }, []);

  const handlePlay = (agent: PythonAgentInfo) => {
    if (startingAgent) return;
    if (pythonAgentsTrusted) playAgent(agent);
    else setTrustPrompt({ run: agent });
  };

  const handleTrustAccepted = () => {
    if (trustPrompt === 'import') {
      void importAgent();
    } else if (trustPrompt) {
      trustPythonAgents();
      playAgent(trustPrompt.run);
    }
    setTrustPrompt(null);
  };

  const playAgent = (agent: PythonAgentInfo) => {
    setStartingAgent(agent.path);
    setError(null);

    pythonAgentService
      .startSession(agent.name)
      .then((sessionId) => {
        setAgentSession(sessionId, agent.name);
        startAgentGame(displayName, agent.name, timed(300));
        navigate('game');
      })
      .catch((e: unknown) => {
        setError(t('agents.startFailed', { reason: reasonText(t, e) }));
      })
      .finally(() => {
        setStartingAgent(null);
      });
  };

  const handleOpenFolder = async () => {
    if (!isTauri()) {
      setError(t('agents.desktopFolder'));
      return;
    }
    setOpeningFolder(true);
    try {
      await pythonAgentService.openAgentsFolder();
    } catch (e: unknown) {
      setError(t('agents.folderFailed', { reason: reasonText(t, e) }));
    } finally {
      setOpeningFolder(false);
    }
  };

  const handleCopyTemplate = async () => {
    if (copyingTemplate) return;
    if (!isTauri()) {
      setError(t('agents.desktopTemplate'));
      return;
    }
    setCopyingTemplate(true);
    try {
      const outcome = await pythonAgentService.saveTemplate();
      if (outcome.status === 'cancelled') return;
      setSavedTemplatePath(outcome.path);
      setTemplateCopied(true);
      setTimeout(() => {
        setTemplateCopied(false);
        setSavedTemplatePath(null);
      }, 3000);
    } catch (e: unknown) {
      setError(t('agents.templateFailed', { reason: reasonText(t, e) }));
    } finally {
      setCopyingTemplate(false);
    }
  };

  const handleLoadAgent = () => {
    if (loadingAgent) return;
    if (!isTauri()) {
      setError(t('agents.desktopLoad'));
      return;
    }
    setTrustPrompt('import');
  };

  const importAgent = async () => {
    setLoadingAgent(true);
    try {
      const outcome = await pythonAgentService.importAgent(i18n.language);
      if (outcome.status === 'saved') loadAgents();
    } catch (e: unknown) {
      setError(t('agents.loadFailed', { reason: reasonText(t, e) }));
    } finally {
      setLoadingAgent(false);
    }
  };

  const toggleAgent = (path: string) => {
    setDisabledPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      localStorage.setItem('tricki_disabled_agents', JSON.stringify([...next]));
      return next;
    });
  };

  return (
    <div className="fade-in" style={{ padding: 28, overflow: 'auto', height: '100%' }}>
      {trustPrompt && (
        <PythonTrustDialog
          action={trustPrompt === 'import' ? 'import' : 'run'}
          onAccept={handleTrustAccepted}
          onDecline={() => setTrustPrompt(null)}
        />
      )}

      {/* Header */}
      <div style={{ marginBottom: 24, display: 'flex', alignItems: 'center', gap: 12 }}>
        <button className="btn ghost sm" onClick={() => navigate('home')}>
          <Icon name="arrow-l" size={14} /> {t('nav.home')}
        </button>
        <div style={{ flex: 1 }} />
        <span className="chip amber">{t('agents.devView')}</span>
      </div>

      <div style={{ marginBottom: 20 }}>
        <h1 className="t-h1" style={{ marginBottom: 4 }}>{t('agents.title')}</h1>
        <div className="muted" style={{ fontSize: 13.5 }}>
          {t('agents.subtitle')}
        </div>
      </div>

      {!isTauri() && (
        <div
          style={{
            background: 'rgba(234, 179, 8, 0.1)',
            border: '1px solid rgba(234, 179, 8, 0.3)',
            borderRadius: 8,
            padding: '10px 14px',
            marginBottom: 20,
            fontSize: 13,
            color: '#f59e0b',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <Icon name="info" size={16} />
          <span>{t('agents.webMode')}</span>
        </div>
      )}

      {/* Actions bar */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 24, flexWrap: 'wrap' }}>
        <button className="btn ghost sm" onClick={loadAgents} disabled={loading}>
          <Icon name="replay" size={13} /> {t('agents.reload')}
        </button>
        <button
          className="btn ghost sm"
          onClick={() => void handleOpenFolder()}
          disabled={openingFolder}
        >
          <Icon name="plus" size={13} /> {t('agents.openFolder')}
        </button>
        <button
          className="btn ghost sm"
          onClick={() => void handleCopyTemplate()}
          disabled={copyingTemplate}
        >
          <Icon name={templateCopied ? 'check' : 'download'} size={13} />
          {templateCopied ? t('agents.templateReady') : t('agents.downloadTemplate')}
        </button>
        <button
          className="btn ghost sm"
          onClick={handleLoadAgent}
          disabled={loadingAgent}
        >
          <Icon name="plus" size={13} /> {t('agents.loadAgent')}
        </button>
      </div>

      {savedTemplatePath && (
        <div
          style={{
            background: 'rgba(34,197,94,0.08)',
            border: '1px solid rgba(34,197,94,0.3)',
            borderRadius: 8,
            padding: '10px 14px',
            color: 'var(--green-text)',
            fontSize: 13,
            marginBottom: 16,
          }}
        >
          {t('agents.templateSaved', { path: savedTemplatePath })}
        </div>
      )}

      {/* Agent list */}
      {loading && (
        <div style={{ color: 'var(--text-2)', fontSize: 13.5, padding: '12px 0' }}>
          {t('agents.loading')}
        </div>
      )}

      {error && (
        <div
          style={{
            background: 'var(--danger-dim)',
            border: '1px solid var(--danger)',
            borderRadius: 8,
            padding: '12px 16px',
            color: 'var(--danger-text)',
            fontSize: 13,
            marginBottom: 16,
          }}
        >
          {error}
        </div>
      )}

      {!loading && !error && agents.length === 0 && (
        <EmptyState />
      )}

      {!loading && agents.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {agents.map((agent) => (
            <AgentCard
              key={agent.path}
              agent={agent}
              onPlay={handlePlay}
              isStarting={startingAgent === agent.path}
              disabled={disabledPaths.has(agent.path)}
              onToggle={toggleAgent}
            />
          ))}
        </div>
      )}

      {/* Instructions */}
      <div
        style={{
          marginTop: 32,
          background: 'var(--surface)',
          borderRadius: 10,
          padding: '16px 18px',
          fontSize: 12.5,
          color: 'var(--text-2)',
          lineHeight: 1.6,
        }}
      >
        <div style={{ fontWeight: 700, marginBottom: 6, color: 'var(--text)' }}>
          {t('agents.protocol')}
        </div>
        <div>
          {t('agents.protocolHost')}{' '}
          <code style={{ fontSize: 11.5 }}>{PROTOCOL_INPUT}</code>
        </div>
        <div style={{ marginTop: 4 }}>
          {t('agents.protocolAgent')}{' '}
          <code style={{ fontSize: 11.5 }}>{PROTOCOL_OUTPUT}</code>
        </div>
        <div style={{ marginTop: 4 }}>
          <Trans i18nKey="agents.protocolTimeout" components={{ b: <strong /> }} />
        </div>
      </div>
    </div>
  );
};

const EmptyState: FC = () => {
  const { t } = useTranslation();
  return (
  <div
    style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 16,
      padding: '48px 24px',
      textAlign: 'center',
    }}
  >
    <div
      style={{
        width: 64,
        height: 64,
        borderRadius: 14,
        background: 'var(--surface-2)',
        border: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Icon name="cpu" size={28} style={{ color: 'var(--text-2)' }} />
    </div>
    <div>
      <h2 className="t-h2" style={{ marginBottom: 8 }}>{t('agents.emptyTitle')}</h2>
      <div className="muted" style={{ fontSize: 13, maxWidth: 320 }}>
        <Trans i18nKey="agents.emptyBody" components={{ code: <code />, path: <code style={{ whiteSpace: 'nowrap' }} /> }} />
      </div>
    </div>
    <div
      style={{
        background: 'var(--surface)',
        borderRadius: 8,
        padding: '10px 14px',
        fontSize: 12,
        color: 'var(--text-2)',
        textAlign: 'left',
        fontFamily: 'monospace',
        lineHeight: 1.7,
      }}
    >
      <div style={{ color: 'var(--green-text)' }}>{SAMPLE_AGENT[0]}</div>
      {SAMPLE_AGENT.slice(1).map((line) => <div key={line} style={{ whiteSpace: 'pre' }}>{line}</div>)}
    </div>
  </div>
  );
};

interface AgentCardProps {
  agent: PythonAgentInfo;
  onPlay: (agent: PythonAgentInfo) => void;
  isStarting: boolean;
  disabled: boolean;
  onToggle: (path: string) => void;
}

const AgentCard: FC<AgentCardProps> = ({ agent, onPlay, isStarting, disabled, onToggle }) => {
  const { t } = useTranslation();
  return (
  <div
    style={{
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderRadius: 10,
      padding: '14px 16px',
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      opacity: disabled ? 0.5 : 1,
    }}
  >
    <div
      style={{
        width: 40,
        height: 40,
        borderRadius: 10,
        background: 'linear-gradient(140deg,#3B82F6,#8B5CF6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        fontSize: 18,
      }}
    >
      🐍
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontWeight: 700, fontSize: 14 }}>{agent.name}</span>
        {disabled && (
          <span className="chip" style={{ fontSize: 10, opacity: 0.8 }}>{t('agents.disabled')}</span>
        )}
      </div>
      <div
        className="t-cap"
        style={{
          fontSize: 11,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
        title={agent.path}
      >
        {agent.path}
      </div>
    </div>
    <button
      className="btn ghost sm"
      onClick={() => onToggle(agent.path)}
    >
      {disabled ? t('agents.enable') : t('agents.disable')}
    </button>
    <button
      className="btn primary sm"
      onClick={() => onPlay(agent)}
      disabled={isStarting || disabled}
    >
      {isStarting ? t('agents.starting') : t('agents.play')}
    </button>
  </div>
  );
};
