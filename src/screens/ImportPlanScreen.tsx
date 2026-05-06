import { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { format } from 'date-fns';
import { LoadingButton } from '../components/LoadingButton';
import { Screen } from '../components/Screen';
import { parsePlan } from '../api/parsePlan';
import { usePlanStore } from '../stores/planStore';
import { colors, spacing, shadow } from '../theme';

export function ImportPlanScreen({ navigation }: any) {
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const setPreview = usePlanStore((state) => state.setPreview);
  const timezone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Shanghai', []);
  const today = format(new Date(), 'yyyy-MM-dd');

  async function submit() {
    try {
      setLoading(true);
      const parsed = await parsePlan(text);
      setPreview(parsed.items, text);
      setLoading(false);
      if (parsed.warnings.length) Alert.alert('提示', parsed.warnings.join('\n'));
      navigation.navigate('Preview');
    } catch (error) {
      setLoading(false);
      Alert.alert('解析失败', error instanceof Error ? error.message : '请稍后再试。');
    }
  }

  return (
    <Screen title="导入计划" subtitle="粘贴一段自然语言计划，先预览确认，再保存到执行列表。">
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.infoCard}>
          <View style={styles.infoItem}>
            <Feather name="calendar" size={16} color={colors.primary} />
            <Text style={styles.infoText}>当前日期：{today}</Text>
          </View>
          <View style={styles.infoItem}>
            <Feather name="globe" size={16} color={colors.primary} />
            <Text style={styles.infoText}>时区：{timezone}</Text>
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.icon}>
              <Feather name="edit-3" size={18} color={colors.primary} />
            </View>
            <Text style={styles.cardTitle}>计划文本</Text>
          </View>
          <TextInput
            style={styles.input}
            multiline
            value={text}
            onChangeText={setText}
            placeholder="输入计划内容"
            placeholderTextColor="#94A3B8"
            textAlignVertical="top"
          />
        </View>

        <LoadingButton title="快速解析计划" loading={loading} disabled={!text.trim()} onPress={submit} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.page, paddingBottom: 28 },
  infoCard: { backgroundColor: colors.surfaceAlt, borderRadius: 8, padding: 12, marginBottom: 14, borderWidth: 1, borderColor: colors.line, gap: 8 },
  infoItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  infoText: { color: colors.ink, fontWeight: '800' },
  card: { backgroundColor: colors.surface, borderRadius: 8, borderWidth: 1, borderColor: colors.line, padding: 16, marginBottom: 16, ...shadow },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  icon: { width: 34, height: 34, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: colors.ink, fontSize: 17, fontWeight: '900' },
  input: { minHeight: 230, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: '#FBFCFE', padding: 13, lineHeight: 22, color: colors.ink },
});
