import type { FC } from 'react';
import { View, Text, Pressable } from 'react-native';
import type { LocalSave } from '../../hooks/useLocalMatchSave';
import { LoadFailed } from '../ui/LoadFailed';
import { onlineStyles as s } from '../online/styles';

interface Props {
  save: LocalSave;
  /** Guests can sign in to keep matches in an account; null hides the link. */
  onSignIn: (() => void) | null;
}

/** The one Save of a local game, its outcome, and what to do when the cloud fails. */
export const SaveActions: FC<Props> = ({ save, onSignIn }) => {
  const { status, target, savedTo, error } = save;
  if (status === 'saved') {
    return <Text style={s.body} accessibilityRole="alert">{savedTo === 'account' ? 'Saved to your account' : 'Saved on this device'}</Text>;
  }
  const saving = status === 'saving';
  return (
    <View style={{ alignSelf: 'stretch', gap: 8 }}>
      {status === 'failed' && (
        <LoadFailed compact message={`Could not save to ${target === 'account' ? 'your account' : 'this device'}. ${error ?? ''}`.trim()} onRetry={() => void save.save()} />
      )}
      {status === 'failed' && target === 'account' && (
        <Pressable style={s.btnSecondary} onPress={() => void save.saveOnDevice()} accessibilityRole="button">
          <Text style={s.btnSecondaryText}>Save on this device instead</Text>
        </Pressable>
      )}
      {status !== 'failed' && (
        <>
          <Pressable
            style={[s.btnSecondary, saving && s.disabled]}
            onPress={() => void save.save()}
            disabled={saving}
            accessibilityRole="button"
            accessibilityState={{ disabled: saving, busy: saving }}
            accessibilityHint={target === 'account' ? 'Saves this match to your account' : 'Saves this match on this device'}
          >
            <Text style={s.btnSecondaryText}>{saving ? 'Saving…' : 'Save match'}</Text>
          </Pressable>
          <Text style={[s.caption, { textAlign: 'center' }]}>{target === 'account' ? 'Saves to your account' : 'Saves on this device'}</Text>
          {target === 'device' && onSignIn && (
            <Pressable style={s.link} onPress={onSignIn} accessibilityRole="link">
              <Text style={s.linkText}>Sign in to save matches to your account</Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
};
