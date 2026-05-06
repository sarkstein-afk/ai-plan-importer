import AsyncStorage from '@react-native-async-storage/async-storage';
import { isSupabaseConfigured, supabase } from './supabase';
import type { HabitCheckin, ParsedPlanItem, PlanItem } from '../types/plan';

const DEMO_PLANS_KEY = 'ai-plan-importer-demo-plans';
const DEMO_CHECKINS_KEY = 'ai-plan-importer-demo-checkins';

let demoPlans: PlanItem[] = [];
let demoCheckins: HabitCheckin[] = [];
let demoHydrated = false;

async function hydrateDemoData() {
  if (demoHydrated) return;
  const [plansRaw, checkinsRaw] = await Promise.all([AsyncStorage.getItem(DEMO_PLANS_KEY), AsyncStorage.getItem(DEMO_CHECKINS_KEY)]);
  try {
    demoPlans = plansRaw ? JSON.parse(plansRaw) : [];
    demoCheckins = checkinsRaw ? JSON.parse(checkinsRaw) : [];
  } catch {
    demoPlans = [];
    demoCheckins = [];
    await persistDemoData();
  }
  demoHydrated = true;
}

async function persistDemoData() {
  await Promise.all([AsyncStorage.setItem(DEMO_PLANS_KEY, JSON.stringify(demoPlans)), AsyncStorage.setItem(DEMO_CHECKINS_KEY, JSON.stringify(demoCheckins))]);
}

export async function fetchPlans(userId: string): Promise<PlanItem[]> {
  if (!isSupabaseConfigured) {
    await hydrateDemoData();
    return demoPlans.filter((item) => item.user_id === userId);
  }

  const { data, error } = await supabase
    .from('plan_items')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function fetchHabitCheckins(userId: string): Promise<HabitCheckin[]> {
  if (!isSupabaseConfigured) {
    await hydrateDemoData();
    return demoCheckins.filter((item) => item.user_id === userId);
  }

  const { data, error } = await supabase
    .from('habit_checkins')
    .select('*')
    .eq('user_id', userId)
    .order('checkin_date', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function saveParsedItems(userId: string, items: ParsedPlanItem[], sourceText: string, defaultReminderMinutes = 10): Promise<PlanItem[]> {
  const inserts = items.map((item) => ({
    user_id: userId,
    type: item.type,
    title: item.title,
    description: item.description ?? null,
    start_at: item.start_at || null,
    end_at: item.end_at || null,
    due_at: item.due_at || null,
    recurrence_rule: item.recurrence_rule || null,
    reminder_minutes_before: item.reminder_minutes_before ?? defaultReminderMinutes,
    source_text: sourceText,
    ai_confidence: item.confidence,
    needs_confirmation: item.needs_confirmation,
    status: 'pending' as const,
  }));

  if (!isSupabaseConfigured) {
    await hydrateDemoData();
    const created = inserts.map((item) => ({
      ...item,
      id: `demo-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }));
    demoPlans = [...created, ...demoPlans];
    await persistDemoData();
    return created;
  }

  const { data, error } = await supabase.from('plan_items').insert(inserts).select('*');
  if (error) throw error;
  return data ?? [];
}

export async function updatePlanItem(id: string, patch: Partial<PlanItem>): Promise<PlanItem | null> {
  const update = {
    ...patch,
    updated_at: new Date().toISOString(),
  };

  if (!isSupabaseConfigured) {
    await hydrateDemoData();
    let updated: PlanItem | null = null;
    demoPlans = demoPlans.map((item) => {
      if (item.id !== id) return item;
      updated = { ...item, ...update };
      return updated;
    });
    await persistDemoData();
    return updated;
  }

  const { data, error } = await supabase.from('plan_items').update(update).eq('id', id).select('*').single();
  if (error) throw error;
  return data;
}

export async function deletePlanItem(id: string): Promise<void> {
  if (!isSupabaseConfigured) {
    await hydrateDemoData();
    demoPlans = demoPlans.filter((item) => item.id !== id);
    demoCheckins = demoCheckins.filter((item) => item.plan_item_id !== id);
    await persistDemoData();
    return;
  }

  const { error: checkinsError } = await supabase.from('habit_checkins').delete().eq('plan_item_id', id);
  if (checkinsError) throw checkinsError;

  const { error } = await supabase.from('plan_items').delete().eq('id', id);
  if (error) throw error;
}

export async function updatePlanStatus(id: string, status: PlanItem['status']): Promise<void> {
  await updatePlanItem(id, { status });
}

export async function toggleHabitCheckin(userId: string, planItemId: string, date: string): Promise<{ checked: boolean; checkin?: HabitCheckin }> {
  if (!isSupabaseConfigured) {
    await hydrateDemoData();
    const existing = demoCheckins.find((item) => item.user_id === userId && item.plan_item_id === planItemId && item.checkin_date === date);
    if (existing) {
      demoCheckins = demoCheckins.filter((item) => item.id !== existing.id);
      await persistDemoData();
      return { checked: false };
    }

    const checkin: HabitCheckin = {
      id: `checkin-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      user_id: userId,
      plan_item_id: planItemId,
      checkin_date: date,
      completed: true,
      created_at: new Date().toISOString(),
    };
    demoCheckins = [checkin, ...demoCheckins];
    await persistDemoData();
    return { checked: true, checkin };
  }

  const { data } = await supabase
    .from('habit_checkins')
    .select('*')
    .eq('user_id', userId)
    .eq('plan_item_id', planItemId)
    .eq('checkin_date', date)
    .maybeSingle();

  if (data) {
    const { error } = await supabase.from('habit_checkins').delete().eq('id', data.id);
    if (error) throw error;
    return { checked: false };
  }

  const { data: created, error } = await supabase
    .from('habit_checkins')
    .insert({ user_id: userId, plan_item_id: planItemId, checkin_date: date })
    .select('*')
    .single();
  if (error) throw error;
  return { checked: true, checkin: created };
}
