import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import type { PlanItem } from '../types/plan';
import { formatPlanTime } from '../utils/date';
import { humanizeRrule } from '../utils/recurrence';
import { colors, shadow } from '../theme';

const labels = {
  calendar_event: '日程',
  task: '待办',
  habit: '习惯',
};

const iconNames = {
  calendar_event: 'calendar',
  task: 'check-square',
  habit: 'repeat',
} as const;

type PlanItemCardProps = {
  item: PlanItem;
  onToggle?: () => void;
  onPress?: () => void;
  toggleLabels?: {
    pending: string;
    completed: string;
  };
};

export function PlanItemCard({ item, onToggle, onPress, toggleLabels }: PlanItemCardProps) {
  const repeated = humanizeRrule(item.recurrence_rule);
  const completed = item.status === 'completed';
  const actionLabel = completed ? toggleLabels?.completed ?? '已完成' : toggleLabels?.pending ?? '标记完成';

  return (
    <Pressable style={[styles.card, item.needs_confirmation && styles.warning, completed && styles.done]} onPress={onPress}>
      <View style={styles.topRow}>
        <View style={styles.typeWrap}>
          <View style={styles.icon}>
            <Feather name={iconNames[item.type]} size={16} color={colors.primary} />
          </View>
          <Text style={styles.badge}>{labels[item.type]}</Text>
        </View>
        <Text style={styles.time}>{formatPlanTime(item)}</Text>
      </View>

      <Text style={[styles.title, completed && styles.completedTitle]}>{item.title}</Text>
      {!!item.description && <Text style={styles.body}>{item.description}</Text>}

      <View style={styles.metaRow}>
        {!!repeated && <Text style={styles.meta}>{repeated}</Text>}
        {item.needs_confirmation && <Text style={styles.confirm}>需要确认</Text>}
      </View>

      <View style={styles.footerRow}>
        {onToggle && (
          <Pressable style={[styles.action, completed && styles.actionDone]} onPress={onToggle}>
            <Feather name={completed ? 'check-circle' : 'check'} size={16} color={completed ? colors.primaryDark : '#fff'} />
            <Text style={[styles.actionText, completed && styles.actionDoneText]}>{actionLabel}</Text>
          </Pressable>
        )}
        {!!onPress && (
          <View style={styles.detailHint}>
            <Text style={styles.detailHintText}>详情</Text>
            <Feather name="chevron-right" size={16} color={colors.muted} />
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { padding: 16, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, marginBottom: 14, ...shadow },
  warning: { borderColor: '#F6C453', backgroundColor: colors.warningSoft },
  done: { opacity: 0.78 },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 12 },
  typeWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  icon: { width: 30, height: 30, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  badge: { color: colors.primaryDark, fontWeight: '800' },
  time: { color: colors.muted, fontSize: 12, flexShrink: 1, textAlign: 'right' },
  title: { color: colors.ink, fontSize: 18, fontWeight: '900', marginBottom: 7 },
  completedTitle: { textDecorationLine: 'line-through' },
  body: { color: colors.muted, lineHeight: 21 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  meta: { color: colors.primaryDark, backgroundColor: colors.surfaceAlt, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, fontSize: 12, fontWeight: '700' },
  confirm: { color: colors.warning, backgroundColor: colors.warningSoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, fontSize: 12, fontWeight: '800' },
  footerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 14 },
  action: { backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  actionDone: { backgroundColor: colors.primarySoft, borderWidth: 1, borderColor: colors.primary },
  actionText: { color: '#fff', fontWeight: '800' },
  actionDoneText: { color: colors.primaryDark },
  detailHint: { flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: 'auto' },
  detailHintText: { color: colors.muted, fontWeight: '800', fontSize: 12 },
});
