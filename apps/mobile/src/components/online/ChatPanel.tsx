import { useRef, useState, type ComponentRef, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ChatItem } from '../../stores/network.store';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { onlineStyles as s } from './styles';

interface Props {
  items: ChatItem[];
  onSend: (text: string) => void;
}

export const ChatPanel: FC<Props> = ({ items, onSend }) => {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const list = useRef<ComponentRef<typeof ScrollView>>(null);
  const send = (): void => {
    const message = text.trim();
    if (!message) return;
    onSend(message);
    setText('');
  };
  return (
    <View style={[s.card, styles.panel]}>
      {/* The messages scroll in the height that is left, so a long chat never pushes the lobby. */}
      <View style={styles.messages}>
        <ScrollView ref={list} style={StyleSheet.absoluteFill} contentContainerStyle={styles.list} nestedScrollEnabled keyboardShouldPersistTaps="handled" onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}>
          {items.map((c, i) => (
            <Text key={`${c.at}-${i}`} style={c.kind === 'sys' ? s.caption : s.body}>
              {c.kind === 'sys' ? (c.notice ? t(c.notice.key, { name: c.notice.name }) : c.text) : `${c.from}: ${c.text}`}
            </Text>
          ))}
        </ScrollView>
      </View>
      <View style={s.row}>
        <Field hideLabel label={t('chat.label')} value={text} onChangeText={setText} onSubmitEditing={send} placeholder={t('chat.placeholder')} />
        <Button kind="secondary" label={t('chat.send')} accessibilityLabel={t('chat.sendLabel')} onPress={send} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: { flexGrow: 1, paddingVertical: 10 },
  messages: { flexGrow: 1, minHeight: 56 },
  list: { flexGrow: 1, justifyContent: 'flex-end', gap: 4 },
});
