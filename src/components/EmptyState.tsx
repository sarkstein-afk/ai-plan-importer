import { StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { colors, shadow } from '../theme';

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.box}>
      <View style={styles.icon}>
        <Feather name="inbox" size={22} color={colors.primary} />
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.body}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { padding: 22, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, ...shadow },
  icon: { width: 42, height: 42, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  title: { fontSize: 17, fontWeight: '800', color: colors.ink, marginBottom: 6 },
  body: { fontSize: 14, lineHeight: 21, color: colors.muted },
});
