'use client';

import { useSyncExternalStore } from 'react';
import type { Reading } from './planner';

/** Ask Edify conversations, kept in the browser so a manager can go back to one. Demo only. */

export type ChatMessage =
  | { role: 'you'; text: string; voice?: boolean }
  | { role: 'edify'; kind: 'fridge' | 'why' | 'short' | 'count' | 'sales' | 'left' | 'photo' | 'fallback' | 'fridge-done' | 'updated'; text?: string; readings?: Reading[]; due?: number };

export type SavedChat = { id: string; siteId: string; day: string; at: number; title: string; messages: ChatMessage[] };

const KEY = 'edify.dayplan.chats';
const EVENT = 'edify-chats';
const NONE: SavedChat[] = [];
let cache: { raw: string | null; chats: SavedChat[] } = { raw: null, chats: NONE };

function read(): SavedChat[] {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) {
    let chats = NONE;
    try { chats = raw ? (JSON.parse(raw) as SavedChat[]) : NONE; } catch { chats = NONE; }
    cache = { raw, chats };
  }
  return cache.chats;
}

export function saveChat(chat: SavedChat) {
  const rest = read().filter(c => c.id !== chat.id);
  localStorage.setItem(KEY, JSON.stringify([chat, ...rest].slice(0, 50)));
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener('storage', cb);
  };
}

/** This shop's past conversations, newest first. */
export function useSavedChats(siteId: string): SavedChat[] {
  const all = useSyncExternalStore(subscribe, read, () => NONE);
  return all.filter(c => c.siteId === siteId);
}

export const newChatId = () => `chat-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
