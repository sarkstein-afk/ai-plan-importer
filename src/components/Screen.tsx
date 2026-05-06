import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing } from '../theme';

type Props = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  padded?: boolean;
};

export function Screen({ title, subtitle, children, padded = true }: Props) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={[styles.header, padded && styles.horizontal]}>
        <Text style={styles.kicker}>AI Plan Importer</Text>
        <Text style={styles.title}>{title}</Text>
        {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      <View style={styles.body}>{children}</View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: { paddingTop: 8, paddingBottom: 14 },
  horizontal: { paddingHorizontal: spacing.page },
  kicker: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 0 },
  title: { color: colors.ink, fontSize: 30, fontWeight: '900', marginTop: 4 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 8 },
  body: { flex: 1 },
});
