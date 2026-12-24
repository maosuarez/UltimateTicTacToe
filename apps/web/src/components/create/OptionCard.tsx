'use client';

import type { ReactElement, ReactNode } from 'react';
import { RadioCard } from '@/components/ui';

interface OptionCardProps {
  /** Same for every option of the group. */
  group: string;
  /** `rail`: a place in the list of modes. `row`: a rival with its facts. `segment`: a piece of a strip. */
  shape: 'rail' | 'row' | 'segment';
  /** Icon, avatar or number the option is recognised by. */
  lead: ReactNode;
  title: string;
  /** Always read aloud; only rows have room to show it. */
  desc: string;
  badge?: string;
  /** Closes a row. */
  trail?: ReactNode;
  active: boolean;
  /** Shown, but it cannot be chosen here. */
  disabled?: boolean;
  onSelect: () => void;
}

export function OptionCard({ group, shape, lead, title, desc, badge, trail, active, disabled = false, onSelect }: OptionCardProps): ReactElement {
  return (
    <RadioCard name={group} label={[title, badge, desc].filter(Boolean).join(', ')} checked={active} disabled={disabled} onSelect={onSelect} className={`option ${shape}${active ? ' active' : ''}${disabled ? ' off wide-only' : ''}`}>
      <span className="option-lead">{lead}</span>
      <span className="option-text">
        <span className="option-title">{title}</span>
        {shape === 'row' && <span className="t-cap">{desc}</span>}
        {disabled && badge !== undefined && <span className="t-cap">{badge}</span>}
      </span>
      {trail}
    </RadioCard>
  );
}

interface OptionGroupProps {
  title: string;
  shape: OptionCardProps['shape'];
  /** What the chosen option means, for the shapes that do not show it. */
  note?: string;
  children: ReactNode;
}

/** A question of the form with its options. */
export function OptionGroup({ title, shape, note, children }: OptionGroupProps): ReactElement {
  return (
    <section className="option-section">
      <div className="option-head">
        <h2 className="t-h3">{title}</h2>
        {note !== undefined && <span className="t-cap">{note}</span>}
      </div>
      <div role="radiogroup" aria-label={title} className={`option-group ${shape}s`}>{children}</div>
    </section>
  );
}
