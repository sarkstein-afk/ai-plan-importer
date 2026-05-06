import { ScrollView, StyleSheet } from 'react-native';
import { EmptyState } from '../components/EmptyState';
import { PlanItemCard } from '../components/PlanItemCard';
import { Screen } from '../components/Screen';
import { usePlanStore } from '../stores/planStore';
import { spacing } from '../theme';

export function PlansScreen({ navigation }: any) {
  const plans = usePlanStore((state) => state.plans);
  return (
    <Screen title="全部计划" subtitle="集中管理所有已导入计划。">
      <ScrollView contentContainerStyle={styles.content}>
        {plans.length === 0 ? (
          <EmptyState title="还没有保存计划" body="从导入页解析并确认后，计划会出现在这里。" />
        ) : (
          plans.map((item) => <PlanItemCard key={item.id} item={item} onPress={() => navigation.getParent()?.navigate('PlanDetail', { planId: item.id })} />)
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.page, paddingBottom: 28 },
});
