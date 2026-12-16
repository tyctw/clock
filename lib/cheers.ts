import { motivationQuotes } from '../quotes';
import { supabase } from './supabase';

export interface Cheer {
  id: number;
  message: string;
  created_at: string;
}

export const isLocalWall = !supabase;
export const pageSize = 12;
const previewKey = 'clock.cheer.preview-v1';

// Only an unconfigured client uses the labelled, device-only preview.
const sampleCheers = motivationQuotes.map((message, index) => ({
  id: -index - 1, message,
  created_at: new Date(Date.now() - 3 * 2.4 ** index * 60000).toISOString(),
}));

function localPosts(): Cheer[] {
  const data = JSON.parse(localStorage.getItem(previewKey) || '[]');
  return Array.isArray(data) ? data : [];
}

export async function readCheers(page: number, savedIds?: number[]) {
  const start = (page - 1) * pageSize;
  if (savedIds?.length === 0) return { rows: [], count: 0 };
  if (!supabase) {
    const all = [...localPosts(), ...sampleCheers].filter(row => !savedIds || savedIds.includes(row.id));
    return { rows: all.slice(start, start + pageSize), count: all.length };
  }
  const query = supabase.from('cheers').select('id, message, created_at', { count: 'exact' });
  if (savedIds) query.in('id', savedIds);
  const { data, count, error } = await query.order('created_at', { ascending: false })
    .order('id', { ascending: false }).range(start, start + pageSize - 1);
  if (error) throw error;
  return { rows: data as Cheer[], count: count ?? data.length };
}

export async function todayCount() {
  const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Taipei' });
  const start = new Date(date + 'T00:00:00+08:00').toISOString();
  if (!supabase) return [...localPosts(), ...sampleCheers].filter(row => row.created_at >= start).length;
  const { count, error } = await supabase.from('cheers')
    .select('id', { head: true, count: 'exact' }).gte('created_at', start);
  return error ? null : count;
}

export function createRequestId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // Browsers don't expose randomUUID on an HTTP LAN preview.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  return Array.from(bytes, (b, i) => ([4, 6, 8, 10].includes(i) ? '-' : '') + b.toString(16).padStart(2, '0')).join('');
}

export async function sendCheer(message: string, requestId: string): Promise<Cheer> {
  if (!supabase) {
    const post = { id: Date.now(), message, created_at: new Date().toISOString() };
    localStorage.setItem(previewKey, JSON.stringify([post, ...localPosts()]));
    return post;
  }
  const { data, error } = await supabase.rpc('submit_cheer', {
    p_message: message, p_request_id: requestId,
  }).abortSignal(AbortSignal.timeout(15000)).single<Cheer>();
  if (error || !data?.id) throw error || new Error('Missing cheer');
  return data;
}
