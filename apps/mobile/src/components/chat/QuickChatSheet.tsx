import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { CHAT_PHRASES, CHAT_STICKERS, type ChatCode } from '@ultimate-tricki/game-core';
import { colors, radii } from '@ultimate-tricki/ui';
import { useNetworkStore } from '../../stores/network.store';
import { touchBox } from '../../theme/touch';
import { Button } from '../ui/Button';
import { Sheet } from '../ui/Sheet';
import { Sticker } from './Sticker';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSend: (code: ChatCode) => void;
}

/** The only way to write in the chat: a fixed list of faces and phrases, so nobody can send an insult. Closes on choosing. */
export const QuickChatSheet: FC<Props> = ({ visible, onClose, onSend }) => {
  const { t } = useTranslation();
  const muted = useNetworkStore((s) => s.chatMuted);
  const setMuted = useNetworkStore((s) => s.setChatMuted);
  const choose = (code: ChatCode): void => {
    onClose();
    onSend(code);
  };
  return (
    <Sheet
      visible={visible}
      title={t('quickChat.title')}
      onClose={onClose}
      action={<Button kind="quiet" muted label={t(muted ? 'quickChat.unmuteShort' : 'quickChat.muteShort')} accessibilityLabel={t(muted ? 'quickChat.unmute' : 'quickChat.mute')} onPress={() => setMuted(!muted)} />}
    >
      <View style={styles.stickers}>
        {CHAT_STICKERS.map((id) => (
          <Pressable key={id} style={({ pressed }) => [styles.sticker, pressed && styles.pressed]} onPress={() => choose(id)} accessibilityRole="button" accessibilityLabel={t(`quickChat.stickers.${id}`)}>
            <Sticker id={id} size={44} />
          </Pressable>
        ))}
      </View>
      <View style={styles.phrases}>
        {CHAT_PHRASES.map((id) => (
          <Pressable key={id} style={({ pressed }) => [styles.phrase, pressed && styles.pressed]} onPress={() => choose(id)} accessibilityRole="button">
            <Text style={styles.text}>{t(`quickChat.phrases.${id}`)}</Text>
          </Pressable>
        ))}
      </View>
    </Sheet>
  );
};

const styles = StyleSheet.create({
  stickers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
  sticker: { ...touchBox, width: `${100 / 6}%`, height: 54, alignItems: 'center', borderRadius: radii.lg },
  phrases: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  phrase: { ...touchBox, flexGrow: 1, alignItems: 'center', paddingHorizontal: 10, borderRadius: 24, backgroundColor: colors.card },
  pressed: { backgroundColor: colors.cardHi },
  text: { color: colors.text, fontSize: 14, fontWeight: '500' },
});
