import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/ui';
import { useCopyUsername } from '@/hooks/useCopyUsername';
import { SuggestedList } from './SuggestedList';
import type { UserProfile } from '@/types/user.types';

interface FriendsEmptyProps {
  username: string;
  isGuest: boolean;
  suggested: UserProfile[];
  onAddFriend: () => void;
  onSendRequest: (username: string) => Promise<void>;
  /** Readable failure of the last suggested request. */
  suggestError?: string | null;
}

/** No friends yet: illustration with actions, then suggested players when there are any. */
export function FriendsEmpty({ username, isGuest, suggested, onAddFriend, onSendRequest, suggestError }: FriendsEmptyProps): React.ReactElement {
  const { t } = useTranslation();
  const { copy, note } = useCopyUsername(username);
  const actions = [{ label: t('empty.friends.add'), onClick: onAddFriend, primary: true }];
  // A guest has no username to share.
  if (!isGuest) actions.push({ label: t('empty.friends.copy'), onClick: copy, primary: false });
  return (
    <>
      <EmptyState kind="friends" title={t('empty.friends.title')} body={t('empty.friends.body')} actions={actions} note={note} testId="empty-friends" />
      {suggested.length > 0 && (
        <section aria-labelledby="friends-suggested" style={{ marginTop: 8 }}>
          <h2 id="friends-suggested" className="t-h3" style={{ marginBottom: 10 }}>{t('empty.friends.suggested')}</h2>
          <SuggestedList suggested={suggested} onAdd={onSendRequest} />
          {suggestError && <div className="t-cap" role="alert" style={{ marginTop: 8, color: 'var(--danger-text)' }}>{suggestError}</div>}
        </section>
      )}
    </>
  );
}
