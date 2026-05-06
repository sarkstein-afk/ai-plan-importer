import { Alert, ScrollView, StyleSheet } from 'react-native';
import { CommonActions } from '@react-navigation/native';
import { LoadingButton } from '../components/LoadingButton';
import { ParsedItemEditor } from '../components/ParsedItemEditor';
import { Screen } from '../components/Screen';
import { useAuthStore } from '../stores/authStore';
import { usePlanStore } from '../stores/planStore';
import { useSettingsStore } from '../stores/settingsStore';
import { writeEventToCalendar } from '../utils/calendar';
import { schedulePlanNotification } from '../utils/notifications';
import { spacing } from '../theme';

export function PlanPreviewScreen({ navigation }: any) {
  const userId = useAuthStore((state) => state.session?.user.id ?? 'demo-user');
  const { previewItems, loading, updatePreviewItem, removePreviewItem, importPreview, updatePlan } = usePlanStore();
  const { notificationsEnabled, calendarEnabled, defaultReminderMinutes } = useSettingsStore();

  async function confirm() {
    try {
      const created = await importPreview(userId, defaultReminderMinutes);

      if (notificationsEnabled) {
        await Promise.all(created.map((item) => schedulePlanNotification(item).catch(() => null)));
      }

      if (calendarEnabled) {
        await Promise.all(
          created
            .filter((item) => item.type === 'calendar_event')
            .map(async (item) => {
              const eventId = await writeEventToCalendar(item).catch(() => null);
              if (eventId) await updatePlan(item.id, { external_calendar_event_id: eventId });
            }),
        );
      }
      Alert.alert('导入成功', '计划已保存。有开始时间的计划会尝试创建本地提醒。');

      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'Import' }],
        }),
      );
      navigation.getParent()?.navigate('Today');
    } catch (error) {
      Alert.alert('保存失败', error instanceof Error ? error.message : '请检查本地存储、日历权限或网络状态。');
    }
  }

  return (
    <Screen title="确认解析结果" subtitle="这里可以先修改标题和时间。黄色卡片代表 AI 觉得需要你再确认。">
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {previewItems.map((item, index) => (
          <ParsedItemEditor key={`${item.title}-${index}`} item={item} onChange={(patch) => updatePreviewItem(index, patch)} onRemove={() => removePreviewItem(index)} />
        ))}
        <LoadingButton title="确认导入" loading={loading} disabled={previewItems.length === 0} onPress={confirm} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.page, paddingBottom: 28 },
});
