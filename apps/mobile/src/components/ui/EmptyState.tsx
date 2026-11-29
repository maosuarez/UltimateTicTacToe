import type { FC } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { colors } from '@ultimate-tricki/ui';

interface EmptyStateProps {
  title: string;
  body?: string;
  loading?: boolean;
}

export const EmptyState: FC<EmptyStateProps> = ({ title, body, loading }) => (
  <View style={styles.box}>
    {loading ? <ActivityIndicator color={colors.blue} /> : null}
    <Text style={styles.title}>{title}</Text>
    {body ? <Text style={styles.body}>{body}</Text> : null}
  </View>
);

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 8, padding: 32 },
  title: { color: colors.text, fontSize: 16, fontWeight: '600', textAlign: 'center' },
  body: { color: colors.text2, fontSize: 13, textAlign: 'center' },
});
