import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const SETTINGS_KEY = 'ai-plan-importer-settings';

type SettingsState = {
  hydrated: boolean;
  notificationsEnabled: boolean;
  calendarEnabled: boolean;
  defaultReminderMinutes: number;
  deepseekApiKey: string;
  deepseekModel: string;
  deepseekBaseUrl: string;
  hydrate: () => Promise<void>;
  setNotificationsEnabled: (value: boolean) => Promise<void>;
  setCalendarEnabled: (value: boolean) => Promise<void>;
  setDefaultReminderMinutes: (value: number) => Promise<void>;
  setDeepseekApiKey: (value: string) => Promise<void>;
  setDeepseekModel: (value: string) => Promise<void>;
  setDeepseekBaseUrl: (value: string) => Promise<void>;
};

type PersistedSettings = Pick<SettingsState, 'notificationsEnabled' | 'calendarEnabled' | 'defaultReminderMinutes' | 'deepseekApiKey' | 'deepseekModel' | 'deepseekBaseUrl'>;

function currentSettings(state: SettingsState): PersistedSettings {
  return {
    notificationsEnabled: state.notificationsEnabled,
    calendarEnabled: state.calendarEnabled,
    defaultReminderMinutes: state.defaultReminderMinutes,
    deepseekApiKey: state.deepseekApiKey,
    deepseekModel: state.deepseekModel,
    deepseekBaseUrl: state.deepseekBaseUrl,
  };
}

async function persist(settings: PersistedSettings) {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  hydrated: false,
  notificationsEnabled: true,
  calendarEnabled: false,
  defaultReminderMinutes: 10,
  deepseekApiKey: '',
  deepseekModel: 'deepseek-v4-pro',
  deepseekBaseUrl: 'https://api.deepseek.com',
  hydrate: async () => {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as Partial<PersistedSettings & Record<string, unknown>>;
        const next: PersistedSettings = {
          notificationsEnabled: parsed.notificationsEnabled ?? true,
          calendarEnabled: parsed.calendarEnabled ?? false,
          defaultReminderMinutes: parsed.defaultReminderMinutes ?? 10,
          deepseekApiKey: parsed.deepseekApiKey ?? '',
          deepseekModel: parsed.deepseekModel ?? 'deepseek-v4-pro',
          deepseekBaseUrl: parsed.deepseekBaseUrl ?? 'https://api.deepseek.com',
        };
        set({ ...next, hydrated: true });
        await persist(next);
        return;
      } catch {
        await AsyncStorage.removeItem(SETTINGS_KEY);
      }
    }
    set({ hydrated: true });
  },
  setNotificationsEnabled: async (notificationsEnabled) => {
    set({ notificationsEnabled });
    await persist(currentSettings(get()));
  },
  setCalendarEnabled: async (calendarEnabled) => {
    set({ calendarEnabled });
    await persist(currentSettings(get()));
  },
  setDefaultReminderMinutes: async (defaultReminderMinutes) => {
    set({ defaultReminderMinutes });
    await persist(currentSettings(get()));
  },
  setDeepseekApiKey: async (deepseekApiKey) => {
    set({ deepseekApiKey });
    await persist(currentSettings(get()));
  },
  setDeepseekModel: async (deepseekModel) => {
    set({ deepseekModel });
    await persist(currentSettings(get()));
  },
  setDeepseekBaseUrl: async (deepseekBaseUrl) => {
    set({ deepseekBaseUrl });
    await persist(currentSettings(get()));
  },
}));
