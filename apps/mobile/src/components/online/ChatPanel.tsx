import { useState, type FC } from 'react';
import { View, Text, TextInput, Pressable } from 'react-native';
import { colors } from '@ultimate-tricki/ui';
import type { ChatItem } from '../../stores/network.store';
import { onlineStyles as s } from './styles';

interface Props {
  items: ChatItem[];
  onSend: (text: string) => void;
}

export const ChatPanel: FC<Props> = ({ items, onSend }) => {
  const [text, setText] = useState('');
  const send = (): void => {
    const t = text.trim();
    if (!t) return;
    onSend(t);
    setText('');
  };
  return (
    <View style={s.card}>
      <Text style={s.label}>Chat</Text>
      {items.slice(-6).map((c, i) => (
        <Text key={`${c.t}-${i}`} style={c.kind === 'sys' ? s.caption : s.body}>
          {c.kind === 'sys' ? c.text : `${c.from}: ${c.text}`}
        </Text>
      ))}
      <View style={s.row}>
        <TextInput
          style={[s.input, { flex: 1 }]}
          value={text}
          onChangeText={setText}
          onSubmitEditing={send}
          placeholder="Message…"
          accessibilityLabel="Chat message"
          placeholderTextColor={colors.text3}
        />
        <Pressable style={s.btnSecondary} onPress={send} accessibilityRole="button" accessibilityLabel="Send message">
          <Text style={s.btnSecondaryText}>Send</Text>
        </Pressable>
      </View>
    </View>
  );
};
