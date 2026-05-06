import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { addDays, differenceInCalendarDays, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfMonth, startOfWeek } from 'date-fns';
import { EmptyState } from '../components/EmptyState';
import { PlanItemCard } from '../components/PlanItemCard';
import { Screen } from '../components/Screen';
import { usePlanStore } from '../stores/planStore';
import { colors, shadow, spacing } from '../theme';
import { dateKey, occursOnDate } from '../utils/date';

const weekLabels = ['一', '二', '三', '四', '五', '六', '日'];

export function ReviewScreen({ navigation }: any) {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const plans = usePlanStore((state) => state.plans);
  const checkins = usePlanStore((state) => state.checkins);
  const activePlans = useMemo(() => plans.filter((item) => item.status !== 'cancelled'), [plans]);
  const selectedKey = dateKey(selectedDate);

  const monthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(selectedDate), { weekStartsOn: 1 });
    const end = endOfWeek(endOfMonth(selectedDate), { weekStartsOn: 1 });
    const days = [];
    let cursor = start;
    while (cursor <= end) {
      days.push(cursor);
      cursor = addDays(cursor, 1);
    }
    return days;
  }, [selectedDate]);

  const dayCheckins = useMemo(() => checkins.filter((item) => item.checkin_date === selectedKey), [checkins, selectedKey]);
  const dayPlans = useMemo(
    () =>
      activePlans.filter((item) => occursOnDate(item, selectedDate)).map((item) =>
        item.type === 'habit'
          ? {
              ...item,
              status: dayCheckins.some((checkin) => checkin.plan_item_id === item.id) ? ('completed' as const) : ('pending' as const),
            }
          : item,
      ),
    [activePlans, dayCheckins, selectedDate],
  );

  const habitStats = activePlans
    .filter((item) => item.type === 'habit')
    .map((plan) => ({
      id: plan.id,
      title: plan.title,
      days: new Set(checkins.filter((item) => item.plan_item_id === plan.id).map((item) => item.checkin_date)).size,
    }))
    .sort((a, b) => b.days - a.days);

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const weekPlans = activePlans.filter((plan) => weekDays.some((day) => occursOnDate(plan, day)));
  const weekDone = weekPlans.filter((plan) => plan.status === 'completed' || checkins.some((checkin) => checkin.plan_item_id === plan.id && weekDays.some((day) => checkin.checkin_date === dateKey(day)))).length;
  const weekRate = weekPlans.length ? Math.round((weekDone / weekPlans.length) * 100) : 0;
  const streak = getCheckinStreak(checkins.map((item) => item.checkin_date));

  return (
    <Screen title="复盘统计" subtitle="点选日历里的某一天，回看当天计划和习惯打卡。">
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.calendarCard}>
          <View style={styles.monthRow}>
            <Pressable style={styles.navButton} onPress={() => setSelectedDate((date) => addDays(startOfMonth(date), -1))}>
              <Feather name="chevron-left" size={20} color={colors.primary} />
            </Pressable>
            <Text style={styles.monthTitle}>{format(selectedDate, 'yyyy 年 MM 月')}</Text>
            <Pressable style={styles.navButton} onPress={() => setSelectedDate((date) => addDays(endOfMonth(date), 1))}>
              <Feather name="chevron-right" size={20} color={colors.primary} />
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {weekLabels.map((label) => (
              <Text key={label} style={styles.weekLabel}>
                {label}
              </Text>
            ))}
          </View>

          <View style={styles.grid}>
            {monthDays.map((day) => {
              const hasPlan = activePlans.some((item) => occursOnDate(item, day));
              const selected = isSameDay(day, selectedDate);
              const muted = !isSameMonth(day, selectedDate);
              return (
                <Pressable key={day.toISOString()} style={[styles.dayCell, selected && styles.daySelected]} onPress={() => setSelectedDate(day)}>
                  <Text style={[styles.dayText, muted && styles.dayMuted, selected && styles.daySelectedText]}>{format(day, 'd')}</Text>
                  {hasPlan && <View style={[styles.dot, selected && styles.dotSelected]} />}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.statsRow}>
          <StatCard label="本周完成率" value={`${weekRate}%`} />
          <StatCard label="连续打卡" value={`${streak} 天`} />
        </View>

        <Text style={styles.sectionTitle}>{format(selectedDate, 'MM-dd')} 当天记录</Text>
        {dayPlans.length === 0 ? (
          <EmptyState title="这天没有计划" body="切换日期，或者先去导入一段带日期的计划。" />
        ) : (
          dayPlans.map((item) => <PlanItemCard key={item.id} item={item} onPress={() => navigation.getParent()?.navigate('PlanDetail', { planId: item.id })} />)
        )}

        <Text style={styles.sectionTitle}>习惯累计</Text>
        {habitStats.length === 0 ? (
          <EmptyState title="暂无习惯统计" body="习惯打卡后，这里会显示每件事累计做了多少天。" />
        ) : (
          habitStats.map((item) => (
            <View key={item.id} style={styles.habitRow}>
              <Text style={styles.habitTitle}>{item.title}</Text>
              <Text style={styles.habitDays}>{item.days} 天</Text>
            </View>
          ))
        )}

        <Text style={styles.sectionTitle}>全部计划</Text>
        {activePlans.length === 0 ? (
          <EmptyState title="还没有计划" body="导入计划后，所有计划都会汇总在这里。" />
        ) : (
          activePlans.map((item) => <PlanItemCard key={`all-${item.id}`} item={item} onPress={() => navigation.getParent()?.navigate('PlanDetail', { planId: item.id })} />)
        )}
      </ScrollView>
    </Screen>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function getCheckinStreak(keys: string[]) {
  const unique = new Set(keys);
  let streak = 0;
  let cursor = new Date();
  while (unique.has(dateKey(cursor))) {
    streak += 1;
    cursor = addDays(cursor, -1);
    if (differenceInCalendarDays(new Date(), cursor) > 365) break;
  }
  return streak;
}

const styles = StyleSheet.create({
  content: { padding: spacing.page, paddingBottom: 28 },
  calendarCard: { borderRadius: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: 14, ...shadow },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  navButton: { width: 38, height: 38, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primarySoft },
  monthTitle: { color: colors.ink, fontSize: 18, fontWeight: '900' },
  weekRow: { flexDirection: 'row', marginBottom: 8 },
  weekLabel: { flex: 1, textAlign: 'center', color: colors.muted, fontWeight: '800', fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  daySelected: { backgroundColor: colors.primary },
  dayText: { color: colors.ink, fontWeight: '800' },
  dayMuted: { color: '#CBD5E1' },
  daySelectedText: { color: '#fff' },
  dot: { width: 5, height: 5, borderRadius: 99, backgroundColor: colors.primary, marginTop: 4 },
  dotSelected: { backgroundColor: '#fff' },
  statsRow: { flexDirection: 'row', gap: 12, marginTop: 14 },
  statCard: { flex: 1, backgroundColor: colors.ink, borderRadius: 8, padding: 14 },
  statValue: { color: '#fff', fontSize: 26, fontWeight: '900' },
  statLabel: { color: '#CBD5E1', fontWeight: '700', marginTop: 4 },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: '900', marginTop: 22, marginBottom: 12 },
  habitRow: { backgroundColor: colors.surface, borderRadius: 8, borderWidth: 1, borderColor: colors.line, padding: 14, marginBottom: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', ...shadow },
  habitTitle: { color: colors.ink, fontWeight: '900', fontSize: 16, flex: 1 },
  habitDays: { color: colors.primaryDark, fontWeight: '900', backgroundColor: colors.primarySoft, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
});
