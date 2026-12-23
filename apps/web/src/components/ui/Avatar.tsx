'use client';

import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AVATAR_PRESETS,
  BOT_AVATAR_IDS,
  BOT_NAME_KEYWORDS,
  parsePresetAvatarId,
  accountAvatarUrl,
  type BotTier,
} from '@ultimate-tricki/ui/avatars';

interface AvatarProps {
  name?: string;
  size?: number;
  gradient?: string;
  status?: 'online' | 'away' | 'offline';
  /** The saved avatar of the account: a `preset:<id>` or the photo from Google/GitHub. */
  avatarUrl?: string | null;
  /** Account the picture belongs to; without a saved avatar it gets its own figure. */
  userId?: string | null;
  /** Explicit AI difficulty tier. When omitted, falls back to matching `name` against known bot display names (e.g. `Strategist (Hard)`). */
  botTier?: BotTier;
}

const STATUS_COLORS: Record<NonNullable<AvatarProps['status']>, string> = {
  online: 'var(--green)',
  away: 'var(--amber)',
  offline: 'var(--text-dim)',
};

/** Strips punctuation, brackets and symbols before deriving initials, so a
 * name like `Strategist (Hard)` never leaks a stray `(` into the badge. */
function getCleanInitials(name?: string): string {
  if (!name) return '?';
  const cleaned = name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
  if (!cleaned) return '?';
  const words = cleaned.split(/\s+/);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return cleaned.slice(0, 2).toUpperCase();
}

/** Matches a display name against known bot names (case-insensitive substring). */
function detectBotTierFromName(name?: string): BotTier | null {
  if (!name) return null;
  const lower = name.toLowerCase();
  for (const [keyword, tier] of Object.entries(BOT_NAME_KEYWORDS)) {
    if (lower.includes(keyword)) return tier;
  }
  return null;
}

export default function Avatar({
  name,
  size = 32,
  gradient,
  status,
  avatarUrl,
  userId,
  botTier,
}: AvatarProps): React.ReactElement {
  const { t } = useTranslation();
  const [imageFailed, setImageFailed] = useState(false);

  const initials = getCleanInitials(name);
  const bg = gradient ?? 'linear-gradient(140deg, #F59E0B, #EF4444)';
  const radius = Math.round(size * 0.29);
  const fontSize = Math.round(size * 0.4);
  const statusSize = Math.round(size * 0.3);
  const statusBorder = Math.round(size * 0.06);

  const picture = botTier ? null : accountAvatarUrl(imageFailed ? null : avatarUrl, userId);
  const presetId = parsePresetAvatarId(picture);
  const photo = presetId === null ? picture : null;
  const tier = botTier ?? (picture === null ? detectBotTierFromName(name) : null);
  const botPresetId = tier ? BOT_AVATAR_IDS[tier] : null;

  let content: React.ReactNode;
  if (photo) {
    content = (
      <img
        src={photo}
        alt={name ?? t('common.avatar')}
        onError={() => setImageFailed(true)}
        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: radius }}
      />
    );
  } else if (presetId) {
    content = (
      <span
        aria-hidden="true"
        style={{ width: '100%', height: '100%', display: 'block' }}
        dangerouslySetInnerHTML={{ __html: AVATAR_PRESETS[presetId] }}
      />
    );
  } else if (botPresetId) {
    content = (
      <span
        aria-hidden="true"
        style={{ width: '65%', height: '65%', display: 'grid', placeItems: 'center', color: '#fff' }}
        dangerouslySetInnerHTML={{ __html: AVATAR_PRESETS[botPresetId] }}
      />
    );
  } else {
    content = initials;
  }

  return (
    <div style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      <div
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          background: picture ? 'var(--surface-2)' : bg,
          display: 'grid',
          placeItems: 'center',
          overflow: 'hidden',
          fontWeight: 700,
          color: '#fff',
          fontSize,
          flexShrink: 0,
        }}
      >
        {content}
      </div>
      {status && (
        <span
          style={{
            position: 'absolute',
            right: -1,
            bottom: -1,
            width: statusSize,
            height: statusSize,
            borderRadius: '50%',
            background: STATUS_COLORS[status],
            border: `${statusBorder}px solid var(--surface)`,
          }}
        />
      )}
    </div>
  );
}
