// Assistant chat history. Every app start opens a fresh chat; earlier chats stay in the history
// (IndexedDB 'conversations' store) until the user deletes them.
import { dbAll, dbDelete, dbGet, dbPut } from './db';
import type { ChatMessage, Conversation } from './types';
import { uid } from './utils';

/** Id of the chat opened for this app session (module state → a new one on every app start). */
let sessionChat = uid('c_');
export const sessionChatId = () => sessionChat;
export const startNewSessionChat = () => { sessionChat = uid('c_'); return sessionChat; };
/** Re-opening an older chat keeps it open when the user leaves and comes back to the assistant. */
export const setSessionChatId = (id: string) => { sessionChat = id; };

export const MAX_CHATS = 100;
export const MAX_MESSAGES = 200;

export function titleFor(messages: ChatMessage[]): string {
  const first = messages.find((m) => m.role === 'user')?.content.replace(/\s+/g, ' ').trim() ?? '';
  if (!first) return 'New chat';
  return first.length > 60 ? `${first.slice(0, 57).trimEnd()}…` : first;
}

export interface ChatSummary { id: string; title: string; updatedAt: number; count: number }

export async function listChats(): Promise<ChatSummary[]> {
  const all = await dbAll<Conversation>('conversations');
  return all
    .filter((c) => c && Array.isArray(c.messages) && c.messages.some((m) => m.role === 'user'))
    .map((c) => ({ id: c.id, title: c.title?.trim() || titleFor(c.messages), updatedAt: c.updatedAt || 0, count: c.messages.length }))
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function loadChat(id: string): Promise<Conversation | undefined> {
  const c = await dbGet<Conversation>('conversations', id);
  if (!c || !Array.isArray(c.messages)) return undefined;
  return c;
}

/** Saves a chat (empty chats are not stored) and trims the history to MAX_CHATS. */
export async function saveChat(id: string, messages: ChatMessage[], title?: string): Promise<void> {
  if (!messages.some((m) => m.role === 'user')) return;
  const prev = await dbGet<Conversation>('conversations', id).catch(() => undefined);
  const now = Date.now();
  await dbPut<Conversation>('conversations', {
    id,
    messages: messages.slice(-MAX_MESSAGES),
    updatedAt: now,
    createdAt: prev?.createdAt ?? messages[0]?.at ?? now,
    title: title ?? prev?.title,
  });
  const list = await listChats();
  for (const old of list.slice(MAX_CHATS)) await dbDelete('conversations', old.id).catch(() => {});
}

export async function renameChat(id: string, title: string): Promise<void> {
  const c = await loadChat(id);
  if (!c) return;
  await dbPut<Conversation>('conversations', { ...c, title: title.trim().slice(0, 80) || undefined });
}

export const deleteChat = (id: string) => dbDelete('conversations', id);
