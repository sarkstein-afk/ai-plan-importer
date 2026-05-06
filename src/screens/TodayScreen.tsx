import { useCallback, useMemo } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { addDays, format } from 'date-fns';
import { EmptyState } from '../components/EmptyState';
import { PlanItemCard } from '../components/PlanItemCard';
import { Screen } from '../components/Screen';
import { useAuthStore } from '../stores/authStore';
import { usePlanStore } from '../stores/planStore';
import { getNextOccurrenceDate, isTodayPlan, todayDateKey } from '../utils/date';
import { colors, spacing } from '../theme';

export function TodayScreen({ navigation }: any) {
  const userId = useAuthStore((state) => state.session?.user.id ?? 'demo-user');
  const { plans, checkins, loading, loadPlans, completePlan, toggleHabit } = usePlanStore();
  const todayKey = todayDateKey();

  const todayPlans = useMemo(
    () =>
      plans.filter((item) => item.status !== 'cancelled' && isTodayPlan(item)).map((item) =>
        item.type === 'habit'
          ? {
              ...item,
              status: checkins.some((checkin) => checkin.plan_item_id === item.id && checkin.checkin_date === todayKey) ? ('completed' as const) : ('pending' as const),
            }
          : item,
      ),
    [checkins, plans, todayKey],
  );

  const pendingPlans = useMemo(() => todayPlans.filter((item) => item.status !== 'completed'), [todayPlans]);
  const completedPlans = useMemo(() => todayPlans.filter((item) => item.status === 'completed'), [todayPlans]);

  const upcomingPlans = useMemo(() => {
    const tomorrow = addDays(new Date(), 1);
    return plans
      .filter((item) => item.status !== 'cancelled')
      .map((item) => ({ item, nextDate: getNextOccurrenceDate(item, tomorrow) }))
      .filter((entry) => entry.nextDate)
      .sort((a, b) => a.nextDate!.getTime() - b.nextDate!.getTime())
      .slice(0, 5);
  }, [plans]);

  const doneCount = completedPlans.length;

  const refresh = useCallback(async () => {
    try {
      await loadPlans(userId);
    } catch (error) {
      Alert.alert('加载失败', error instanceof Error ? error.message : '请检查本地存储或网络状态。');
    }
  }, [loadPlans, userId]);

  async function toggle(itemId: string, type: string, completed: boolean) {
    try {
      if (type === 'habit') {
        await toggleHabit(userId, itemId, todayKey);
        return;
      }
      await completePlan(itemId, !completed);
    } catch (error) {
      Alert.alert('操作失败', error instanceof Error ? error.message : '请稍后再试。');
    }
  }

  return (
    <Screen title="今日计划" subtitle="待完成的放在最上面，点“标记完成”就能直接收进已完成。">
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={loading} onRefresh={refresh} tintColor={colors.primary} />}>
        <View style={styles.summary}>
          <View>
            <Text style={styles.summaryLabel}>今日完成</Text>
            <Text style={styles.summaryValue}>
              {doneCount}/{todayPlans.length}
            </Text>
          </View>
          <View style={styles.pill}>
            <Text style={styles.pillText}>{pendingPlans.length ? `${pendingPlans.length} 个待完成` : todayPlans.length ? '今日已完成' : upcomingPlans.length ? '已安排' : '等待导入'}</Text>
          </View>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>待完成</Text>
          <Text style={styles.sectionCount}>{pendingPlans.length}</Text>
        </View>
        {pendingPlans.length === 0 ? (
          <EmptyState title={todayPlans.length ? '今天的计划都完成了' : '今天没有要执行的计划'} body={todayPlans.length ? '完成项在下面可以看到，点“已完成”可以撤回状态。' : '如果刚导入的是未来计划，它会显示在下面的“即将开始”。'} />
        ) : (
          pendingPlans.map((item) => (
            <PlanItemCard
              key={item.id}
              item={item}
              toggleLabels={{ pending: '标记完成', completed: '已完成' }}
              onPress={() => navigation.getParent()?.navigate('PlanDetail', { planId: item.id })}
              onToggle={() => toggle(item.id, item.type, item.status === 'completed')}
            />
          ))
        )}

        {completedPlans.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>已完成</Text>
              <Text style={styles.sectionCount}>{completedPlans.length}</Text>
            </View>
            {completedPlans.map((item) => (
              <PlanItemCard
                key={item.id}
                item={item}
                toggleLabels={{ pending: '标记完成', completed: '已完成' }}
                onPress={() => navigation.getParent()?.navigate('PlanDetail', { planId: item.id })}
                onToggle={() => toggle(item.id, item.type, item.status === 'completed')}
              />
            ))}
          </>
        )}

        {upcomingPlans.length > 0 && (
          <>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>即将开始</Text>
              <Text style={styles.sectionCount}>{upcomingPlans.length}</Text>
            </View>
            {upcomingPlans.map(({ item, nextDate }) => (
              <View key={`${item.id}-${nextDate?.toISOString()}`}>
                <Text style={styles.upcomingDate}>{nextDate ? format(nextDate, 'MM-dd') : ''}</Text>
                <PlanItemCard item={item} onPress={() => navigation.getParent()?.navigate('PlanDetail', { planId: item.id })} />
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.page, paddingBottom: 28 },
  summary: { minHeight: 92, borderRadius: 8, backgroundColor: colors.ink, padding: 16, marginBottom: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryLabel: { color: '#CBD5E1', fontWeight: '700' },
  summaryValue: { color: '#fff', fontSize: 32, fontWeight: '900', marginTop: 4 },
  pill: { backgroundColor: colors.primarySoft, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8 },
  pillText: { color: colors.primaryDark, fontWeight: '900' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 12 },
  sectionTitle: { color: colors.ink, fontSize: 18, fontWeight: '900' },
  sectionCount: { minWidth: 28, textAlign: 'center', color: colors.primaryDark, backgroundColor: colors.primarySoft, paddingHorizontal: 9, paddingVertical: 5, borderRadius: 8, fontWeight: '900' },
  upcomingDate: { color: colors.primaryDark, fontSize: 13, fontWeight: '900', marginBottom: 8 },
});
