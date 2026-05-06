import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../api/supabase';

type AuthState = {
  session: Session | null;
  hydrate: () => Promise<void>;
};

const demoSession = {
  user: { id: 'demo-user', email: '本地用户' },
  access_token: 'local',
} as unknown as Session;

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  hydrate: async () => {
    if (!isSupabaseConfigured) {
      set({ session: demoSession });
      return;
    }
    const { data } = await supabase.auth.getSession();
    set({ session: data.session ?? demoSession });
  },
}));
