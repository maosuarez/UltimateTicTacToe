import { type FC, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TabList, TabPanel } from '@/components/ui';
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
        subtitle: m.source === 'account' ? t('tournament.explorer.youRemote') : t('tournament.explorer.you'),
        chip: m.retired !== null
          ? { label: t('retiredModel.badge'), className: 'chip red' }
          : m.registered
          ? { label: t('tournament.explorer.registered'), className: 'chip green' }
          : { label: communityStatus === 'loading' ? t('tournament.explorer.checking') : t('tournament.explorer.notRegistered'), className: 'chip amber' },
      })),
    [myModels, communityStatus, t],
  );
  const communityItems: AgentListItem[] = useMemo(
    () =>
      communityModels.map((m) => ({
        hash: m.modelHash,
        name: m.name,
        subtitle: m.creatorUserId === currentUserId ? t('tournament.explorer.creatorYou', { name: m.creatorName ?? t('tournament.explorer.unknown') }) : (m.creatorName ?? t('tournament.explorer.unknownCreator')),
        chip: null,
      })),
    [communityModels, currentUserId, t],
  );

  const selectTab = (next: AgentExplorerTab): void => {
    setTab(next);
    setInspected(null);
  };

  const inspectedCommunity = tab === 'community' ? (communityModels.find((m) => m.modelHash === inspected) ?? null) : null;

  return (
    <div className="agent-explorer">
      <TabList
        id="agents"
        label={t('a11y.agentSources')}
        tabs={[{ key: 'mine', label: t('tournament.explorer.mine') }, { key: 'community', label: t('tournament.explorer.community') }]}
        value={tab}
        onChange={selectTab}
        className="row agent-explorer-tabs"
        tabClassName={(on) => `btn sm${on ? ' active' : ''}`}
      />

      <TabPanel id="agents" value={tab} style={{ display: 'contents' }}>
      {tab === 'mine' && (
        <AgentExplorerList
          items={myItems}
          inspectedHash={inspected}
          onInspect={setInspected}
          emptyMessage={t('tournament.explorer.emptyMine')}
        />
      )}
      {tab === 'community' && (
        <>
          {communityStatus === 'loading' && <div className="muted">{t('tournament.explorer.loadingCommunity')}</div>}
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
              emptyMessage={t('tournament.explorer.emptyCommunity')}
            />
          )}
        </>
      )}

      </TabPanel>

      {inspectedMine !== null && (
        <AgentDetailCard
          name={inspectedMine.name}
          hashFull={inspectedMine.hash}
          authorName={t('tournament.explorer.you')}
          summary={summarizeModelIr(inspectedMine.irJson ?? communityDetail.detail?.irJson ?? '')}
          loading={inspectedMine.irJson === null && communityDetail.status === 'loading'}
          error={inspectedMine.irJson === null && communityDetail.status === 'error' ? t(communityDetail.error ?? 'errors.generic') : null}
          onRetry={communityDetail.retry}
          selectable={onSelect !== undefined && inspectedMine.registered}
          selected={selectedHash === inspectedMine.hash}
          disabledReason={
            inspectedMine.retired !== null
              ? `${t('retiredModel.badge')}: ${retiredReasonText(t, inspectedMine.retired)}`
              : inspectedMine.registered ? null : t('tournament.explorer.registerHint')
          }
          onSelect={onSelect === undefined ? null : () => onSelect(inspectedMine.hash)}
        />
      )}
      {inspectedCommunity !== null && (
        <AgentDetailCard
          name={inspectedCommunity.name}
          hashFull={inspectedCommunity.modelHash}
          authorName={inspectedCommunity.creatorName ?? t('tournament.explorer.unknownCreator')}
          summary={communityDetail.detail !== null ? summarizeModelIr(communityDetail.detail.irJson) : null}
          loading={communityDetail.status === 'loading'}
          error={communityDetail.status === 'error' ? t(communityDetail.error ?? 'errors.generic') : null}
          onRetry={communityDetail.retry}
          selectable={false}
          selected={false}
          disabledReason={t('tournament.explorer.communityInspectOnly')}
          onSelect={null}
        />
      )}
    </div>
  );
};
