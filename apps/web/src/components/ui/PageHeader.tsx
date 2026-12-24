'use client';

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Icon from './Icon';

interface PageHeaderProps {
  title: string;
  subtitle?: ReactNode;
  onBack: () => void;
  /** Where the arrow goes; "Home" by default. */
  backLabel?: string;
  /** Controls at the end of the line. */
  children?: ReactNode;
}

/** Top of a screen: the way back, the title and its controls. */
export function PageHeader({ title, subtitle, onBack, backLabel, children }: PageHeaderProps): React.ReactElement {
  const { t } = useTranslation();
  return (
    <header className="page-head">
      <BackButton onBack={onBack} label={backLabel ?? t('nav.home')} />
      <div className="page-head-line">
        <div>
          <h1 className="t-h1">{title}</h1>
          {subtitle !== undefined && <div className="page-head-sub">{subtitle}</div>}
        </div>
        {children}
      </div>
    </header>
  );
}

export function BackButton({ onBack, label }: { onBack: () => void; label: string }): React.ReactElement {
  return <button type="button" className="btn ghost sm page-back" onClick={onBack}><Icon name="arrow-l" size={14} /> {label}</button>;
}
