'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** The slice of the Web Speech API this uses. Chrome and Safari ship it prefixed. */
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type VoiceState = 'off' | 'listening' | 'speaking';

/**
 * Push-to-talk by default. Hands-free keeps listening between phrases and
 * pauses while Edify speaks, so it doesn't hear itself.
 */
export function useVoice(onPhrase: (text: string) => void) {
  const [supported] = useState(() => !!recognitionCtor());
  const [state, setState] = useState<VoiceState>('off');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [handsFree, setHandsFree] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const keepOn = useRef(false);
  const speaking = useRef(false);
  const phrase = useRef(onPhrase);
  useEffect(() => { phrase.current = onPhrase; }, [onPhrase]);

  const begin = useCallback(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    rec.current?.abort();
    const r = new Ctor();
    r.lang = 'en-GB';
    r.continuous = keepOn.current;
    r.interimResults = true;
    r.onresult = (e) => {
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          setInterim('');
          phrase.current(res[0].transcript.trim());
        } else live += res[0].transcript;
      }
      if (live) setInterim(live);
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        keepOn.current = false;
        setHandsFree(false);
        setError('Edify can\'t use the microphone. Allow it in the browser, or type instead.');
      } else if (e.error !== 'no-speech' && e.error !== 'aborted') setError('Edify didn\'t catch that. Try again, or type it.');
    };
    r.onend = () => {
      if (keepOn.current && !speaking.current) {
        try { r.start(); return; } catch { /* already started */ }
      }
      if (!speaking.current) setState('off');
      setInterim('');
    };
    rec.current = r;
    setError(null);
    try {
      r.start();
      setState('listening');
    } catch {
      setState('off');
    }
  }, []);

  const listen = useCallback((free = false) => {
    keepOn.current = free;
    setHandsFree(free);
    begin();
  }, [begin]);

  const stop = useCallback(() => {
    keepOn.current = false;
    setHandsFree(false);
    rec.current?.stop();
    setState('off');
    setInterim('');
  }, []);

  /** Speaks a reply. Listening pauses while it does, then picks up again in hands-free. */
  const say = useCallback((text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'en-GB';
    u.rate = 1.05;
    speaking.current = true;
    setState('speaking');
    rec.current?.abort();
    u.onend = () => {
      speaking.current = false;
      if (keepOn.current) begin();
      else setState('off');
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  }, [begin]);

  useEffect(() => () => {
    keepOn.current = false;
    rec.current?.abort();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  return { supported, state, interim, error, handsFree, listen, stop, say };
}
