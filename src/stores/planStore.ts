import { create } from 'zustand';
import type { HabitCheckin, ParsedPlanItem, PlanItem } from '../types/plan';
import { deletePlanItem, fetchHabitCheckins, fetchPlans, saveParsedItems, toggleHabitCheckin, updatePlanItem, updatePlanStatus } from '../api/plans';

type PlanState = {
  plans: PlanItem[];
  checkins: HabitCheckin[];
  previewItems: ParsedPlanItem[];
  sourceText: string;
  loading: boolean;
  setPreview: (items: ParsedPlanItem[], sourceText: string) => void;
  updatePreviewItem: (index: number, patch: Partial<ParsedPlanItem>) => void;
  removePreviewItem: (index: number) => void;
  loadPlans: (userId: string) => Promise<void>;
  importPreview: (userId: string, defaultReminderMinutes?: number) => Promise<PlanItem[]>;
  updatePlan: (id: string, patch: Partial<PlanItem>) => Promise<PlanItem | undefined>;
  deletePlan: (id: string) => Promise<void>;
  completePlan: (id: string, completed: boolean) => Promise<void>;
  toggleHabit: (userId: string, planItemId: string, date: string) => Promise<boolean>;
};

let loadRequestId = 0;
let mutationVersion = 0;

function markMutation() {
  mutationVersion += 1;
}

export const usePlanStore = create<PlanState>((set, get) => ({
  plans: [],
  checkins: [],
  previewItems: [],
  sourceText: '',
  loading: false,
  setPreview: (previewItems, sourceText) => set({ previewItems, sourceText }),
  updatePreviewItem: (index, patch) =>
    set({
      previewItems: get().previewItems.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    }),
  removePreviewItem: (index) => set({ previewItems: get().previewItems.filter((_, i) => i !== index) }),
  loadPlans: async (userId) => {
    const requestId = ++loadRequestId;
    const mutationAtStart = mutationVersion;
    set({ loading: true });
    try {
      const [plans, checkins] = await Promise.all([fetchPlans(userId), fetchHabitCheckins(userId)]);
      if (requestId !== loadRequestId) return;
      if (mutationAtStart !== mutationVersion) {
        set({ loading: false });
        return;
      }
      set({ plans, checkins, loading: false });
    } catch (error) {
      if (requestId === loadRequestId) set({ loading: false });
      throw error;
    }
  },
  importPreview: async (userId, defaultReminderMinutes = 10) => {
    markMutation();
    set({ loading: true });
    try {
      const created = await saveParsedItems(userId, get().previewItems, get().sourceText, defaultReminderMinutes);
      const createdIds = new Set(created.map((item) => item.id));
      set({ plans: [...created, ...get().plans.filter((item) => !createdIds.has(item.id))], previewItems: [], sourceText: '', loading: false });
      return created;
    } catch (error) {
      set({ loading: false });
      throw error;
    } finally {
      markMutation();
    }
  },
  updatePlan: async (id, patch) => {
    markMutation();
    try {
      const updated = await updatePlanItem(id, patch);
      if (!updated) return undefined;
      set({ plans: get().plans.map((item) => (item.id === id ? updated : item)) });
      return updated;
    } finally {
      markMutation();
    }
  },
  deletePlan: async (id) => {
    markMutation();
    const previousPlans = get().plans;
    const previousCheckins = get().checkins;
    set({
      plans: previousPlans.filter((item) => item.id !== id),
      checkins: previousCheckins.filter((item) => item.plan_item_id !== id),
    });

    try {
      await deletePlanItem(id);
    } catch (error) {
      set({ plans: previousPlans, checkins: previousCheckins });
      throw error;
    } finally {
      markMutation();
    }
  },
  completePlan: async (id, completed) => {
    markMutation();
    try {
      await updatePlanStatus(id, completed ? 'completed' : 'pending');
      set({ plans: get().plans.map((item) => (item.id === id ? { ...item, status: completed ? 'completed' : 'pending' } : item)) });
    } finally {
      markMutation();
    }
  },
  toggleHabit: async (userId, planItemId, date) => {
    markMutation();
    try {
      const result = await toggleHabitCheckin(userId, planItemId, date);
      set({
        checkins: result.checked && result.checkin ? [result.checkin, ...get().checkins] : get().checkins.filter((item) => !(item.plan_item_id === planItemId && item.checkin_date === date)),
        plans: get().plans.map((item) => (item.id === planItemId ? { ...item, status: result.checked ? 'completed' : 'pending' } : item)),
      });
      return result.checked;
    } finally {
      markMutation();
    }
  },
}));
