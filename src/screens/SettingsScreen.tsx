import { Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { Screen } from '../components/Screen';
import { useAuthStore } from '../stores/authStore';
import { useSettingsStore } from '../stores/settingsStore';
import { isSupabaseConfigured } from '../api/supabase';
import { colors, spacing, shadow } from '../theme';

export function SettingsScreen() {
  const session = useAuthStore((state) => state.session);
  const {
    notificationsEnabled,
    calendarEnabled,
    defaultReminderMinutes,
    deepseekApiKey,
    deepseekModel,
    deepseekBaseUrl,
    setNotificationsEnabled,
    setCalendarEnabled,
    setDefaultReminderMinutes,
    setDeepseekApiKey,
    setDeepseekModel,
    setDeepseekBaseUrl,
  } = useSettingsStore();

  return (
    <Screen title="设置" subtitle="DeepSeek 配置保存在本机，用于直接解析计划。">
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <SettingRow icon="user" label="当前用户" value={session?.user.email ?? '本地用户'} />
          <SettingRow icon="database" label="数据模式" value={isSupabaseConfigured ? 'Supabase 数据库' : '本地存储'} />
        </View>

        <View style={styles.card}>
          <View style={styles.fieldBlock}>
            <View style={styles.fieldHeader}>
              <View style={styles.icon}>
                <Feather name="key" size={17} color={colors.primary} />
              </View>
              <View style={styles.fieldTitleWrap}>
                <Text style={styles.label}>DeepSeek API Key</Text>
                <Text style={styles.help}>保存在当前手机本地。</Text>
              </View>
            </View>
            <TextInput
              style={styles.input}
              value={deepseekApiKey}
              onChangeText={setDeepseekApiKey}
              placeholder="填写 DeepSeek API Key"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              autoCorrect={false}
              secureTextEntry
            />
          </View>
          <View style={styles.fieldBlock}>
            <View style={styles.fieldHeader}>
              <View style={styles.icon}>
                <Feather name="cpu" size={17} color={colors.primary} />
              </View>
              <View style={styles.fieldTitleWrap}>
                <Text style={styles.label}>模型名称</Text>
              </View>
            </View>
            <TextInput
              style={styles.input}
              value={deepseekModel}
              onChangeText={setDeepseekModel}
              placeholder="填写模型名称"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>
          <View style={styles.fieldBlock}>
            <View style={styles.fieldHeader}>
              <View style={styles.icon}>
                <Feather name="link" size={17} color={colors.primary} />
              </View>
              <View style={styles.fieldTitleWrap}>
                <Text style={styles.label}>接口地址</Text>
              </View>
            </View>
            <TextInput
              style={styles.input}
              value={deepseekBaseUrl}
              onChangeText={setDeepseekBaseUrl}
              placeholder="填写接口地址"
              placeholderTextColor="#94A3B8"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
          </View>
          <SettingRow icon="shield" label="模型调用" value="DeepSeek 手机直连" />
        </View>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.left}>
              <View style={styles.icon}>
                <Feather name="bell" size={17} color={colors.primary} />
              </View>
              <View>
                <Text style={styles.label}>创建本地提醒</Text>
                <Text style={styles.help}>Expo Go 会自动跳过，APK 中生效</Text>
              </View>
            </View>
            <Switch value={notificationsEnabled} onValueChange={setNotificationsEnabled} trackColor={{ true: colors.primarySoft, false: '#CBD5E1' }} thumbColor={notificationsEnabled ? colors.primary : '#fff'} />
          </View>
          <View style={styles.row}>
            <View style={styles.left}>
              <View style={styles.icon}>
                <Feather name="calendar" size={17} color={colors.primary} />
              </View>
              <View>
                <Text style={styles.label}>写入系统日历</Text>
                <Text style={styles.help}>只写入日程类型</Text>
              </View>
            </View>
            <Switch value={calendarEnabled} onValueChange={setCalendarEnabled} trackColor={{ true: colors.primarySoft, false: '#CBD5E1' }} thumbColor={calendarEnabled ? colors.primary : '#fff'} />
          </View>
          <View style={styles.row}>
            <View style={styles.left}>
              <View style={styles.icon}>
                <Feather name="clock" size={17} color={colors.primary} />
              </View>
              <Text style={styles.label}>默认提醒</Text>
            </View>
            <Pressable style={styles.stepper} onPress={() => setDefaultReminderMinutes(defaultReminderMinutes === 10 ? 30 : defaultReminderMinutes === 30 ? 60 : 10)}>
              <Text style={styles.stepperText}>{defaultReminderMinutes} 分钟</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

function SettingRow({ icon, label, value }: { icon: keyof typeof Feather.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.row}>
      <View style={styles.left}>
        <View style={styles.icon}>
          <Feather name={icon} size={17} color={colors.primary} />
        </View>
        <Text style={styles.label}>{label}</Text>
      </View>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.page, paddingBottom: 28, gap: 14 },
  card: { backgroundColor: colors.surface, borderRadius: 8, borderWidth: 1, borderColor: colors.line, ...shadow },
  row: { minHeight: 68, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  left: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1 },
  icon: { width: 34, height: 34, borderRadius: 8, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  label: { color: colors.ink, fontWeight: '800' },
  help: { color: colors.muted, fontSize: 12, marginTop: 3, lineHeight: 17 },
  value: { color: colors.muted, textAlign: 'right', flexShrink: 1 },
  stepper: { backgroundColor: colors.primarySoft, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8 },
  stepperText: { color: colors.primaryDark, fontWeight: '800' },
  fieldBlock: { padding: 14, borderBottomWidth: 1, borderBottomColor: colors.line },
  fieldHeader: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 10 },
  fieldTitleWrap: { flex: 1 },
  input: { minHeight: 46, borderRadius: 8, borderWidth: 1, borderColor: colors.line, backgroundColor: '#FBFCFE', color: colors.ink, paddingHorizontal: 12 },
});
