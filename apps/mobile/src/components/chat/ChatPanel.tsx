import { useRef, useState, type ComponentRef, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { isChatSticker, type ChatCode } from '@ultimate-tricki/game-core';
import { useNetworkStore, type ChatItem } from '../../stores/network.store';
import { onlineStyles as s } from '../online/styles';
import { Button } from '../ui/Button';
import { QuickChatSheet } from './QuickChatSheet';
import { Sticker } from './Sticker';

interface Props {
  items: ChatItem[];
  disabled?: boolean;
  onSend: (code: ChatCode) => void;
}

const Line: FC<{ item: ChatItem }> = ({ item }) => {
  const { t } = useTranslation();
  if (item.kind === 'sys') return <Text style={s.caption}>{t(item.notice.key, { name: item.notice.name })}</Text>;
  if (!isChatSticker(item.code)) return <Text style={s.body}>{`${item.from}: ${t(`quickChat.phrases.${item.code}`)}`}</Text>;
  return (
    <View style={s.row}>
      <Text style={[s.body, styles.name]} numberOfLines={1}>{`${item.from}:`}</Text>
      <Sticker id={item.code} size={36} named />
    </View>
  );
};

/** The room's chat, before the match starts. */
export const ChatPanel: FC<Props> = ({ items, disabled = false, onSend }) => {
  const { t } = useTranslation();
  const cooling = useNetworkStore((st) => st.chatCooling);
  const [open, setOpen] = useState(false);
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  return (
    <View style={[s.card, styles.panel]}>
      {/* The messages scroll in the height that is left, so a long chat never pushes the lobby. */}
      <View style={styles.messages}>
        <ScrollView ref={list} style={StyleSheet.absoluteFill} contentContainerStyle={styles.list} nestedScrollEnabled onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}>
          {items.map((c, i) => <Line key={`${c.at}-${i}`} item={c} />)}
        </ScrollView>
      </View>
      <Button kind="secondary" icon="chat" label={t('quickChat.title')} disabled={disabled || cooling} onPress={() => setOpen(true)} />
      <QuickChatSheet visible={open} onClose={() => setOpen(false)} onSend={onSend} />
    </View>
  );
};

const styles = StyleSheet.create({
  panel: { flexGrow: 1, paddingVertical: 10 },
  messages: { flexGrow: 1, minHeight: 56 },
  list: { flexGrow: 1, justifyContent: 'flex-end', gap: 4 },
  name: { flexShrink: 1 },
});
