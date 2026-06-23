"use client";

import { useCallback, useRef } from "react";

/**
 * TTS hook using browser Web Speech API (SpeechSynthesis).
 * Supports hi-IN and en-IN natively on Chrome/Android.
 * No API key required — runs entirely in the browser.
 */
export function useTTS() {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const speak = useCallback(async (text: string, language = "hi"): Promise<void> => {
    // Return immediately if speechSynthesis is not available (SSR)
    if (typeof window === "undefined" || !window.speechSynthesis) return;

    return new Promise((resolve) => {
      // Cancel any existing speech
      window.speechSynthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === "en" ? "en-IN" : "hi-IN";
      utterance.rate = 0.9;
      utterance.pitch = 1;
      utterance.volume = 1;

      // Try to find a matching voice for better quality
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice =
        voices.find((v) => v.lang === utterance.lang) ||
        voices.find((v) => v.lang.startsWith(language === "en" ? "en" : "hi"));
      if (preferredVoice) utterance.voice = preferredVoice;

      utterance.onend = () => resolve();
      utterance.onerror = () => resolve();

      window.speechSynthesis.speak(utterance);
    });
  }, []);

  const stop = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }, []);

  return { speak, stop };
}
