export type Database = {
  public: {
    Tables: {
      plan_items: {
        Row: import('./plan').PlanItem;
        Insert: Partial<import('./plan').PlanItem> & { user_id: string; title: string; type: import('./plan').PlanItemType };
        Update: Partial<import('./plan').PlanItem>;
      };
      habit_checkins: {
        Row: {
          id: string;
          user_id: string;
          plan_item_id: string;
          checkin_date: string;
          completed: boolean;
          created_at?: string;
        };
        Insert: {
          user_id: string;
          plan_item_id: string;
          checkin_date: string;
          completed?: boolean;
        };
        Update: { completed?: boolean };
      };
    };
  };
};
