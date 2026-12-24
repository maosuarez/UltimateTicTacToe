'use client';

import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { TIME_PRESETS, formatTimeControl } from '@ultimate-tricki/game-core';
import type { TimeControlKey } from '@ultimate-tricki/types';
import { Icon } from '@/components/ui';
import type { CreateGame, CreateMode } from '@/hooks/useCreateGame';
import { OptionCard, OptionGroup } from './OptionCard';

const MODES: ReadonlyArray<{ mode: CreateMode; icon: string }> = [
  { mode: 'local', icon: 'users' }, { mode: 'online', icon: 'globe' }, { mode: 'private', icon: 'lock' },
];
const TIMES: readonly TimeControlKey[] = ['none', 'blitz', 'rapid', 'custom'];

const clamp = (value: string, min: number, max: number): number => Math.min(max, Math.max(min, parseInt(value) || min));

/** Everything the player decides before a match: the mode on the left and what it needs on the right. */
export function CreateOptions({ form }: { form: CreateGame }): ReactElement {
  const { t } = useTranslation();
  const { mode, time, custom, rated } = form;
  return (
    <div className="create-options card">
      <OptionGroup title={t('create.gameMode')} shape="rail">
        {MODES.map((m) => (
          <OptionCard key={m.mode} group="mode" shape="rail" active={mode === m.mode} onSelect={() => form.setMode(m.mode)}
            lead={<span className={`mode-icon ${m.mode}`}><Icon name={m.icon} size={20} /></span>}
            title={t(`create.modes.${m.mode}`)} desc={t(`create.modes.${m.mode}Desc`)} />
        ))}
        {/* The bots only play in the apps: see "AI Availability by Platform" in the ai-engine spec. */}
        <OptionCard group="mode" shape="rail" active={false} disabled onSelect={() => {}} badge={t('create.modes.aiBadge')}
          lead={<span className="mode-icon ai"><Icon name="cpu" size={20} /></span>} title={t('create.modes.ai')} desc={t('create.modes.aiDesc')} />
      </OptionGroup>

      <div className="create-detail">
        <p className="create-intro">{t(`create.intro.${mode}`)}</p>
        <OptionGroup title={t('create.timeControl')} shape="segment" note={t(`create.times.${time}Desc`)}>
          {TIMES.map((k) => (
            <OptionCard key={k} group="time" shape="segment" active={time === k} onSelect={() => form.setTime(k)}
              lead={<span className="option-time">{k === 'custom' ? <Icon name="edit" size={18} /> : formatTimeControl(TIME_PRESETS[k])}</span>}
              title={t(`create.times.${k}`)} desc={t(`create.times.${k}Desc`)} />
          ))}
        </OptionGroup>
        {time === 'custom' && (
          <div className="create-custom">
            <label className="t-cap">{t('create.baseMinutes')}
              <input className="input mono" type="number" min="1" max="60" value={custom.minutes} onChange={(e) => form.setCustom({ ...custom, minutes: clamp(e.target.value, 1, 60) })} />
            </label>
            <label className="t-cap">{t('create.incrementPerMove')}
              <input className="input mono" type="number" min="0" max="60" value={custom.increment} onChange={(e) => form.setCustom({ ...custom, increment: clamp(e.target.value, 0, 60) })} />
            </label>
          </div>
        )}

        {mode === 'private' && (
          <OptionGroup title={t('create.ratedChoice')} shape="segment" note={t(`create.${rated ? 'rated' : 'casual'}Desc`)}>
            {([false, true] as const).map((value) => {
              const key = value ? 'rated' : 'casual';
              return (
                <OptionCard key={key} group="rated" shape="segment" active={rated === value} onSelect={() => form.setRated(value)}
                  lead={<Icon name={value ? 'trophy' : 'users'} size={18} />} title={t(`create.${key}`)} desc={t(`create.${key}Desc`)} />
              );
            })}
          </OptionGroup>
        )}
      </div>
    </div>
  );
}
