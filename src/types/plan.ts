export type PlanItemType = 'calendar_event' | 'task' | 'habit';
export type PlanItemStatus = 'pending' | 'completed' | 'cancelled';

export type ParsedPlanItem = {
  type: PlanItemType;
  title: string;
  description?: string | null;
  start_at?: string | null;
  end_at?: string | null;
  due_at?: string | null;
  recurrence_rule?: string | null;
  reminder_minutes_before?: number | null;
  confidence: number;
  needs_confirmation: boolean;
  reason?: string | null;
};

export type ParsedPlanResponse = {
  items: ParsedPlanItem[];
  warnings: string[];
};

export type PlanItem = {
  id: string;
  user_id: string;
  type: PlanItemType;
  title: string;
  description?: string | null;
  start_at?: string | null;
  end_at?: string | null;
  due_at?: string | null;
  recurrence_rule?: string | null;
  reminder_minutes_before?: number | null;
  source_text?: string | null;
  ai_confidence?: number | null;
  needs_confirmation: boolean;
  status: PlanItemStatus;
  external_calendar_event_id?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type HabitCheckin = {
  id: string;
  user_id: string;
  plan_item_id: string;
  checkin_date: string;
  completed: boolean;
  created_at?: string;
};
