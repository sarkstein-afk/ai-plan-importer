import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LoadingButton } from '../components/LoadingButton';
import { Screen } from '../components/Screen';
import { usePlanStore } from '../stores/planStore';
import type { PlanItem } from '../types/plan';
import { schedulePlanNotification } from '../utils/notifications';
import { colors, shadow, spacing } from '../theme';

const typeLabels = {
  calendar_event: '日程',
  task: '待办',
  habit: '习惯',
};

export function PlanDetailScreen({ route, navigation }: any) {
  const planId = route.params?.planId as string;
  const plan = usePlanStore((state) => state.plans.find((item) => item.id === planId));
  const updatePlan = usePlanStore((state) => state.updatePlan);
  const deletePlan = usePlanStore((state) => state.deletePlan);
  const completePlan = usePlanStore((state) => state.completePlan);
  const [draft, setDraft] = useState<PlanItem | null>(plan ?? null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (plan) setDraft(plan);
  }, [plan]);

  const canSave = useMemo(() => Boolean(draft?.title.trim()), [draft?.title]);

  if (!draft) {
    return (
      <Screen title="计划详情" subtitle="这条计划可能已经被删除。">
        <View style={styles.content}>
          <LoadingButton title="返回" onPress={() => navigation.goBack()} />
        </View>
      </Screen>
    );
  }

  async function save() {
    const current = draft;
    if (!current) return;
    try {
      setSaving(true);
      const updated = await updatePlan(current.id, {
        title: current.title.trim(),
        description: current.description || null,
        start_at: current.start_at || null,
        end_at: current.end_at || null,
        due_at: current.due_at || null,
        recurrence_rule: current.recurrence_rule || null,
        reminder_minutes_before: Number(current.reminder_minutes_before ?? 10),
        needs_confirmation: current.needs_confirmation,
        status: current.status,
      });
      if (updated?.start_at) await schedulePlanNotification(updated);
      setSaving(false);
      Alert.alert('已保存', '计划已经更新。');
    } catch (error) {
      setSaving(false);
      Alert.alert('保存失败', error instanceof Error ? error.message : '请稍后再试。');
    }
  }

  async function toggleDone() {
    const current = draft;
    if (!current) return;
    const next = current.status !== 'completed';
    await completePlan(current.id, next);
    setDraft({ ...current, status: next ? 'completed' : 'pending' });
  }

  function confirmDelete() {
    const current = draft;
    if (!current) return;
    Alert.alert('删除计划', '删除后无法恢复，确定要删除吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          await deletePlan(current.id);
          navigation.goBack();
        },
      },
    ]);
  }

  return (
    <Screen title="计划详情" subtitle="导入后也可以继续修改时间、备注、提醒和完成状态。">
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Pressable style={styles.backButton} onPress={() => navigation.goBack()}>
          <Feather name="arrow-left" size={18} color={colors.primary} />
          <Text style={styles.backText}>返回</Text>
        </Pressable>

        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.type}>{typeLabels[draft.type]}</Text>
              <Text style={styles.idText}>{draft.needs_confirmation ? '需要确认' : '时间已确认'}</Text>
            </View>
            <Switch value={draft.status === 'completed'} onValueChange={toggleDone} trackColor={{ true: colors.primarySoft, false: '#CBD5E1' }} thumbColor={draft.status === 'completed' ? colors.primary : '#fff'} />
          </View>

          <Field label="标题" value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} />
          <Field label="备注" value={draft.description ?? ''} onChangeText={(description) => setDraft({ ...draft, description })} multiline />
          <Field label="开始时间 ISO" value={draft.start_at ?? ''} onChangeText={(start_at) => setDraft({ ...draft, start_at })} />
          <Field label="结束时间 ISO" value={draft.end_at ?? ''} onChangeText={(end_at) => setDraft({ ...draft, end_at })} />
          <Field label="截止时间 ISO" value={draft.due_at ?? ''} onChangeText={(due_at) => setDraft({ ...draft, due_at })} />
          <Field label="重复规则 RRULE" value={draft.recurrence_rule ?? ''} onChangeText={(recurrence_rule) => setDraft({ ...draft, recurrence_rule })} />
          <Field
            label="提前提醒分钟"
            value={String(draft.reminder_minutes_before ?? 10)}
            onChangeText={(value) => setDraft({ ...draft, reminder_minutes_before: Number(value.replace(/[^\d]/g, '')) || 0 })}
            keyboardType="number-pad"
          />

          <View style={styles.switchRow}>
            <View>
              <Text style={styles.label}>需要再次确认</Text>
              <Text style={styles.help}>时间模糊或 AI 不确定时建议打开</Text>
            </View>
            <Switch value={draft.needs_confirmation} onValueChange={(needs_confirmation) => setDraft({ ...draft, needs_confirmation })} />
          </View>
        </View>

        <LoadingButton title="保存修改" loading={saving} disabled={!canSave} onPress={save} />
        <View style={styles.space} />
        <LoadingButton title="删除计划" variant="danger" onPress={confirmDelete} />
      </ScrollView>
    </Screen>
  );
}

function Field({
  label,
  value,
  onChangeText,
  multiline,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  keyboardType?: 'default' | 'number-pad';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={[styles.input, multiline && styles.multiline]}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        keyboardType={keyboardType}
        placeholderTextColor="#94A3B8"
        textAlignVertical={multiline ? 'top' : 'center'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.page, paddingBottom: 28 },
  backButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 8, marginBottom: 14 },
  backText: { color: colors.primaryDark, fontWeight: '900' },
  card: { backgroundColor: colors.surface, borderRadius: 8, borderWidth: 1, borderColor: colors.line, padding: 16, marginBottom: 16, ...shadow },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  type: { color: colors.primaryDark, fontSize: 18, fontWeight: '900' },
  idText: { color: colors.muted, marginTop: 4, fontSize: 12 },
  field: { marginTop: 12 },
  label: { color: colors.ink, fontSize: 12, fontWeight: '900', marginBottom: 6 },
  help: { color: colors.muted, fontSize: 12 },
  input: { minHeight: 46, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: '#FBFCFE', color: colors.ink, paddingHorizontal: 12 },
  multiline: { minHeight: 88, paddingTop: 11 },
  switchRow: { marginTop: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  space: { height: 10 },
});
