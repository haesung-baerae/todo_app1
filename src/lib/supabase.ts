import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Todo {
  id: string;
  title: string;
  is_done: boolean;
  created_at: string;
  user_id?: string | null;
  category_id?: string | null;
}

export interface Category {
  id: string;
  name: string;
  created_at: string;
  user_id?: string | null;
}
