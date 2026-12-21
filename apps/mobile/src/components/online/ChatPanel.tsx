import { useState, type FC } from 'react';
import { useTranslation } from 'react-i18next';
import { View, Text, TextInput, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { ChatItem } from '../../stores/network.store';
import { onlineStyles as s } from './styles';

interface Props {
  items: ChatItem[];
  onSend: (text: string) => void;
}

export const ChatPanel: FC<Props> = ({ items, onSend }) => {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const send = (): void => {
    const t = text.trim();
    if (!t) return;
    onSend(t);
    setText('');
  };
  return (
    <View style={s.card}>
      <Text style={s.label}>{t('chat.title')}</Text>
      {items.slice(-6).map((c, i) => (
        <Text key={`${c.at}-${i}`} style={c.kind === 'sys' ? s.caption : s.body}>
          {c.kind === 'sys' ? (c.notice ? t(c.notice.key, { name: c.notice.name }) : c.text) : `${c.from}: ${c.text}`}
        </Text>
      ))}
      <View style={s.row}>
        <TextInput
          style={[s.input, { flex: 1 }]}
          value={text}
          onChangeText={setText}
          onSubmitEditing={send}
          placeholder={t('chat.placeholder')}
          accessibilityLabel={t('chat.label')}
          placeholderTextColor={colors.text3}
        />
        <Pressable style={s.btnSecondary} onPress={send} accessibilityRole="button" accessibilityLabel={t('chat.sendLabel')}>
          <Text style={s.btnSecondaryText}>{t('chat.send')}</Text>
        </Pressable>
      </View>
    </View>
  );
};
