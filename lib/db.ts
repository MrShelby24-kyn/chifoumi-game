import { createClient } from "@supabase/supabase-js";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_KEY;
export const db = url && key ? createClient(url, key) : null;
export type Profile = { id: string; pseudo: string; country: string; rating: number; wins: number; losses: number; draws: number; streak: number; best_streak: number; hands: number[] };
