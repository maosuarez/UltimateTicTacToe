'use client';

import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';

interface Tab<K extends string> {
  key: K;
  label: ReactNode;
}

interface TabListProps<K extends string> {
  /** Shared with the TabPanel that shows the selected tab. */
  id: string;
  label: string;
  tabs: readonly Tab<K>[];
  value: K;
  onChange: (key: K) => void;
  className?: string;
  style?: CSSProperties;
  tabClassName: (selected: boolean) => string;
  tabStyle?: (selected: boolean) => CSSProperties;
}

const STEP: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** One tab stop; the arrow keys, Home and End select another tab. */
export function TabList<K extends string>({ id, label, tabs, value, onChange, className, style, tabClassName, tabStyle }: TabListProps<K>): React.ReactElement {
  const listRef = useRef<HTMLDivElement>(null);

  const handleKeyDown = (e: KeyboardEvent): void => {
    const current = tabs.findIndex((t) => t.key === value);
    const next = e.key === 'Home' ? 0
      : e.key === 'End' ? tabs.length - 1
        : e.key in STEP ? (current + STEP[e.key] + tabs.length) % tabs.length : null;
    if (next === null) return;
    e.preventDefault();
    onChange(tabs[next].key);
    listRef.current?.querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };

  return (
    <div ref={listRef} role="tablist" aria-label={label} className={className} style={style} onKeyDown={handleKeyDown}>
      {tabs.map((tab) => {
        const selected = tab.key === value;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            id={`${id}-${tab.key}`}
            aria-selected={selected}
            aria-controls={selected ? `${id}-panel` : undefined}
            tabIndex={selected ? 0 : -1}
            className={tabClassName(selected)}
            style={tabStyle?.(selected)}
            onClick={() => onChange(tab.key)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

interface TabPanelProps {
  id: string;
  value: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}

export function TabPanel({ id, value, className, style, children }: TabPanelProps): React.ReactElement {
  return (
    <div role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${value}`} className={className} style={style}>
      {children}
    </div>
  );
}
