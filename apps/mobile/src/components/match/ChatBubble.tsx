import type { FC } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { isChatSticker, type ChatCode } from '@ultimate-tricki/game-core';
import { colors } from '@ultimate-tricki/ui';
import { Sticker } from '../chat/Sticker';
import { Reveal } from '../ui/Reveal';

interface Props {
  code: ChatCode;
  at: 'top' | 'bottom';
  /** Height free beside the card; 0 puts the message over the card itself. */
  room: number;
  card: number;
}

const MAX_STICKER = 72;

/** What a player just sent, beside their card. */
export const ChatBubble: FC<Props> = ({ code, at, room, card }) => {
  const { t } = useTranslation();
  const place = room === 0 ? styles.over : at === 'top' ? { bottom: card + 4 } : { top: card + 4 };
  const size = Math.min(MAX_STICKER, (room === 0 ? card : room) - 6);
  return (
    <View style={[styles.anchor, place]} pointerEvents="none" accessibilityLiveRegion="polite" testID={`bubble-${at}`}>
      <Reveal key={code} kind="pop">
        {isChatSticker(code)
          ? <Sticker id={code} size={size} named />
          : <View style={[styles.bubble, room > 0 && (at === 'top' ? styles.tailDown : styles.tailUp)]}><Text style={styles.text} maxFontSizeMultiplier={1.3}>{t(`quickChat.phrases.${code}`)}</Text></View>}
      </Reveal>
    </View>
  );
};

const styles = StyleSheet.create({
  anchor: { position: 'absolute', left: 14, zIndex: 2 },
  over: { left: 72, top: 0, bottom: 0, justifyContent: 'center' },
  bubble: { backgroundColor: colors.text, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 9 },
  tailDown: { borderBottomLeftRadius: 4 },
  tailUp: { borderTopLeftRadius: 4 },
  text: { color: colors.bg, fontSize: 16, fontWeight: '600' },
});
