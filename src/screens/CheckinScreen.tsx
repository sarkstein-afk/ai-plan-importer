import { useCallback, useMemo } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { EmptyState } from '../components/EmptyState';
import { PlanItemCard } from '../components/PlanItemCard';
import { Screen } from '../components/Screen';
import { useAuthStore } from '../stores/authStore';
import { usePlanStore } from '../stores/planStore';
import { occursOnDate, todayDateKey } from '../utils/date';
import { spacing } from '../theme';

export function CheckinScreen({ navigation }: any) {
  const userId = useAuthStore((state) => state.session?.user.id ?? 'demo-user');
  const plans = usePlanStore((state) => state.plans);
  const checkins = usePlanStore((state) => state.checkins);
  const toggleHabit = usePlanStore((state) => state.toggleHabit);
  const loadPlans = usePlanStore((state) => state.loadPlans);
  const todayKey = todayDateKey();

  useFocusEffect(
    useCallback(() => {
      loadPlans(userId).catch(() => undefined);
    }, [loadPlans, userId]),
  );

  const habits = useMemo(
    () =>
      plans
        .filter((item) => item.status !== 'cancelled' && item.type === 'habit' && occursOnDate(item, new Date()))
        .map((item) => ({
          ...item,
          status: checkins.some((checkin) => checkin.plan_item_id === item.id && checkin.checkin_date === todayKey) ? ('completed' as const) : ('pending' as const),
        })),
    [checkins, plans, todayKey],
  );

  async function toggle(id: string) {
    try {
      await toggleHabit(userId, id, todayKey);
    } catch (error) {
      Alert.alert('打卡失败', error instanceof Error ? error.message : '请稍后再试。');
    }
  }

  return (
    <Screen title="习惯打卡" subtitle="只显示今天应该执行的习惯，未来日期不会提前出现。">
      <ScrollView contentContainerStyle={styles.content}>
        {habits.length === 0 ? (
          <EmptyState title="今天暂无习惯" body="如果计划是下周一到周五，它会到下周对应日期才出现在这里。" />
        ) : (
          habits.map((item) => <PlanItemCard key={item.id} item={item} onPress={() => navigation.getParent()?.navigate('PlanDetail', { planId: item.id })} onToggle={() => toggle(item.id)} />)
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.page, paddingBottom: 28 },
});
