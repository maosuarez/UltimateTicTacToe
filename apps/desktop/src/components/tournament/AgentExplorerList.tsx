import type { FC } from 'react';
import { useTranslation } from 'react-i18next';

export interface AgentListItem {
  hash: string;
  name: string;
  subtitle: string;
  chip: { label: string; className: string } | null;
}

export interface AgentExplorerListProps {
  items: AgentListItem[];
  inspectedHash: string | null;
  onInspect: (hash: string) => void;
  emptyMessage: string;
}

/** Row list shared by both AgentExplorer tabs; clicking a row inspects it. */
export const AgentExplorerList: FC<AgentExplorerListProps> = ({ items, inspectedHash, onInspect, emptyMessage }) => {
  const { t } = useTranslation();
  if (items.length === 0) {
    return (
      <div className="card tournament-empty">
        <div className="muted">{emptyMessage}</div>
      </div>
    );
  }
  return (
    <ul className="model-list" aria-label={t('tournament.explorer.agents')}>
      {items.map((item) => (
        <li key={item.hash} className={`model-row${item.hash === inspectedHash ? ' on' : ''}`}>
          <button type="button" className="model-check agent-row-btn" onClick={() => onInspect(item.hash)}>
            <span className="model-name">{item.name}</span>
            <span className="t-mono muted model-hash">#{item.hash.slice(0, 6)}</span>
            <span className="muted t-cap">{item.subtitle}</span>
          </button>
          {item.chip !== null && <span className={item.chip.className}>{item.chip.label}</span>}
        </li>
      ))}
    </ul>
  );
};
