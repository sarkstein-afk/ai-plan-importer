import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import type { ParsedPlanItem } from '../types/plan';
import { colors, shadow } from '../theme';

const labels = {
  calendar_event: '日程',
  task: '待办',
  habit: '习惯',
};

export function ParsedItemEditor({
  item,
  onChange,
  onRemove,
}: {
  item: ParsedPlanItem;
  onChange: (patch: Partial<ParsedPlanItem>) => void;
  onRemove: () => void;
}) {
  return (
    <View style={[styles.card, item.needs_confirmation && styles.warning]}>
      <View style={styles.row}>
        <View>
          <Text style={styles.type}>{labels[item.type]}</Text>
          <Text style={styles.confidence}>可信度 {Math.round(item.confidence * 100)}%</Text>
        </View>
        <Pressable style={styles.removeButton} onPress={onRemove}>
          <Feather name="trash-2" size={17} color={colors.danger} />
          <Text style={styles.remove}>删除</Text>
        </Pressable>
      </View>

      <Text style={styles.label}>标题</Text>
      <TextInput style={styles.input} value={item.title} onChangeText={(title) => onChange({ title })} placeholder="标题" placeholderTextColor="#94A3B8" />

      <Text style={styles.label}>描述</Text>
      <TextInput
        style={[styles.input, styles.multiline]}
        multiline
        value={item.description ?? ''}
        onChangeText={(description) => onChange({ description })}
        placeholder="描述"
        placeholderTextColor="#94A3B8"
      />

      <Text style={styles.label}>开始时间</Text>
      <TextInput style={styles.input} value={item.start_at ?? ''} onChangeText={(start_at) => onChange({ start_at })} placeholder="开始时间 ISO" placeholderTextColor="#94A3B8" />

      <Text style={styles.label}>截止时间</Text>
      <TextInput style={styles.input} value={item.due_at ?? ''} onChangeText={(due_at) => onChange({ due_at })} placeholder="截止时间 ISO" placeholderTextColor="#94A3B8" />

      {item.needs_confirmation && <Text style={styles.confirm}>需要确认：{item.reason || 'AI 判断时间或语义不够明确。'}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, marginBottom: 14, ...shadow },
  warning: { borderColor: '#F6C453', backgroundColor: colors.warningSoft },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  type: { color: colors.primaryDark, fontSize: 17, fontWeight: '900' },
  confidence: { color: colors.muted, fontSize: 12, marginTop: 3 },
  removeButton: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.dangerSoft, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8 },
  remove: { color: colors.danger, fontWeight: '800' },
  label: { color: colors.ink, fontSize: 12, fontWeight: '800', marginTop: 12, marginBottom: 6 },
  input: { minHeight: 46, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: '#FBFCFE', paddingHorizontal: 12, color: colors.ink },
  multiline: { minHeight: 78, textAlignVertical: 'top', paddingTop: 11 },
  confirm: { color: colors.warning, marginTop: 12, fontWeight: '800', lineHeight: 20 },
});
