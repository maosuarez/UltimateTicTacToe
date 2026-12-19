import { type FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCommunityModelDetail } from '@/hooks/useCommunityModelDetail';
import { useCommunityModels } from '@/hooks/useCommunityModels';
import { useLocalModels } from '@/hooks/useLocalModels';
import { buildMyAgents } from '@/utils/myAgents';
import { retiredReasonText } from '@/utils/retiredText';
import { summarizeModelIr } from '@/utils/modelIrSummary';
import { AgentDetailCard } from './AgentDetailCard';
import { AgentExplorerList } from './AgentExplorerList';
import type { AgentListItem } from './AgentExplorerList';

export type AgentExplorerTab = 'mine' | 'community';

export interface AgentExplorerProps {
  currentUserId: string | null;
  /** Called when a selectable model is chosen for tournament entry; omit to browse read-only. */
  onSelect?: (modelHash: string) => void;
  selectedHash?: string | null;
}

/**
 * Dual-tab agent picker (openspec online-tournament-system, Decision 3):
 * "My Agents" (this account's models, see utils/myAgents) and "Community
 * Agents" (inspect-only). Only the account's registered models can enter.
 */
export const AgentExplorer: FC<AgentExplorerProps> = ({ currentUserId, onSelect, selectedHash = null }) => {
  const { t } = useTranslation();
  const [tab, setTab] = useState<AgentExplorerTab>('mine');
  const [inspected, setInspected] = useState<string | null>(null);
  const { models: localModels } = useLocalModels();
  const { models: communityModels, status: communityStatus, error: communityError, refresh: refreshCommunity } = useCommunityModels();
  const myModels = useMemo(
    () => buildMyAgents(localModels, communityModels, currentUserId),
    [localModels, communityModels, currentUserId],
  );
  const inspectedMine = tab === 'mine' ? (myModels.find((m) => m.hash === inspected) ?? null) : null;
  const needsServerIr = tab === 'community' || (inspectedMine !== null && inspectedMine.irJson === null);
  const communityDetail = useCommunityModelDetail(needsServerIr ? inspected : null);

  const myItems: AgentListItem[] = useMemo(
    () =>
      myModels.map((m) => ({
        hash: m.hash,
        name: m.name,
        subtitle: m.source === 'account' ? 'You · not on this device' : 'You',
        chip: m.retired !== null
          ? { label: t('retiredModel.badge'), className: 'chip red' }
          : m.registered
          ? { label: 'Registered', className: 'chip green' }
          : { label: communityStatus === 'loading' ? 'Checking...' : 'Not registered', className: 'chip amber' },
      })),
    [myModels, communityStatus, t],
  );
  const communityItems: AgentListItem[] = useMemo(
    () =>
      communityModels.map((m) => ({
        hash: m.modelHash,
        name: m.name,
        subtitle: m.creatorUserId === currentUserId ? `${m.creatorName ?? 'Unknown'} (you)` : (m.creatorName ?? 'Unknown creator'),
        chip: null,
      })),
    [communityModels, currentUserId],
  );

  const selectTab = (next: AgentExplorerTab): void => {
    setTab(next);
    setInspected(null);
  };

  const inspectedCommunity = tab === 'community' ? (communityModels.find((m) => m.modelHash === inspected) ?? null) : null;

  return (
    <div className="agent-explorer">
      <div className="row agent-explorer-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'mine'}
          className={`btn sm${tab === 'mine' ? ' active' : ''}`}
          onClick={() => selectTab('mine')}
        >
          My Agents
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'community'}
          className={`btn sm${tab === 'community' ? ' active' : ''}`}
          onClick={() => selectTab('community')}
        >
          Community Agents
        </button>
      </div>

      {tab === 'mine' && (
        <AgentExplorerList
          items={myItems}
          inspectedHash={inspected}
          onInspect={setInspected}
          emptyMessage="This account has no models yet. Build and save one in the AI Builder."
        />
      )}
      {tab === 'community' && (
        <>
          {communityStatus === 'loading' && <div className="muted">Loading community agents...</div>}
          {communityStatus === 'error' && (
            <div className="tournament-alert err" role="alert">
              {t(communityError ?? 'errors.generic')}
              <button className="btn ghost sm" onClick={refreshCommunity} style={{ marginLeft: 8 }}>{t('common.retry')}</button>
            </div>
          )}
          {communityStatus === 'ready' && (
            <AgentExplorerList
              items={communityItems}
              inspectedHash={inspected}
              onInspect={setInspected}
              emptyMessage="No community agents registered yet."
            />
          )}
        </>
      )}

      {inspectedMine !== null && (
        <AgentDetailCard
          name={inspectedMine.name}
          hashFull={inspectedMine.hash}
          authorName="You"
          summary={summarizeModelIr(inspectedMine.irJson ?? communityDetail.detail?.irJson ?? '')}
          loading={inspectedMine.irJson === null && communityDetail.status === 'loading'}
          error={inspectedMine.irJson === null && communityDetail.status === 'error' ? t(communityDetail.error ?? 'errors.generic') : null}
          onRetry={communityDetail.retry}
          selectable={onSelect !== undefined && inspectedMine.registered}
          selected={selectedHash === inspectedMine.hash}
          disabledReason={
            inspectedMine.retired !== null
              ? `${t('retiredModel.badge')}: ${retiredReasonText(t, inspectedMine.retired)}`
              : inspectedMine.registered ? null : 'Register this model online with this account to enter it in an online tournament.'
          }
          onSelect={onSelect === undefined ? null : () => onSelect(inspectedMine.hash)}
        />
      )}
      {inspectedCommunity !== null && (
        <AgentDetailCard
          name={inspectedCommunity.name}
          hashFull={inspectedCommunity.modelHash}
          authorName={inspectedCommunity.creatorName ?? 'Unknown creator'}
          summary={communityDetail.detail !== null ? summarizeModelIr(communityDetail.detail.irJson) : null}
          loading={communityDetail.status === 'loading'}
          error={communityDetail.status === 'error' ? t(communityDetail.error ?? 'errors.generic') : null}
          onRetry={communityDetail.retry}
          selectable={false}
          selected={false}
          disabledReason="Community agents are inspect-only. Switch to My Agents to enter one of your own registered models."
          onSelect={null}
        />
      )}
    </div>
  );
};
