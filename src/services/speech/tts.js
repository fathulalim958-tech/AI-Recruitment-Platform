import { getAuthToken } from '../api/client';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

let keepAliveTimer = null;
let sharedAudio = null;
let currentObjectUrl = null;
let currentAbort = null;
let activeRunId = 0;
let browserSpeakTimer = null;
let audioUnlocked = false;

// Tiny valid silent WAV (44 bytes + 1 sample) to unlock autoplay permission on user gesture
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';

function getSharedAudio() {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!sharedAudio) {
    sharedAudio = new Audio();
    sharedAudio.preload = 'auto';
  }
  return sharedAudio;
}

/**
 * Call synchronously inside a user gesture handler (click/tap)
 * so later async TTS responses (Q2+) are allowed to play by browser autoplay policy.
 */
export function unlockAudio() {
  if (typeof window === 'undefined') return;
  try {
    if ('speechSynthesis' in window && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  } catch {
    // Ignore speechSynthesis resume errors
  }

  if (audioUnlocked) return;
  const audio = getSharedAudio();
  if (!audio) return;

  try {
    const prevSrc = audio.src;
    audio.muted = true;
    audio.src = SILENT_WAV_DATA_URI;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.muted = false;
          audioUnlocked = true;
          if (prevSrc && prevSrc !== SILENT_WAV_DATA_URI) {
            audio.src = prevSrc;
          }
        })
        .catch(() => {
          audio.muted = false;
        });
    } else {
      audio.muted = false;
      audioUnlocked = true;
    }
  } catch {
    audio.muted = false;
  }
}

function selectVoice(voices, language = 'id') {
  if (!voices || voices.length === 0) return null;

  if (language === 'en') {
    const enVoices = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    return (
      enVoices.find((v) => /natural|neural|online/i.test(v.name) && /en-us|en-gb/i.test(v.lang)) ||
      enVoices.find((v) => /google us english|google uk english/i.test(v.name)) ||
      enVoices[0] ||
      null
    );
  }

  const idVoices = voices.filter(
    (v) => v.lang.toLowerCase().startsWith('id') || v.name.toLowerCase().includes('indonesia')
  );
  return (
    idVoices.find((v) => /natural|neural|online/i.test(v.name) && /ardi|male/i.test(v.name)) ||
    idVoices.find((v) => /natural|neural|online/i.test(v.name)) ||
    idVoices.find((v) => /google/i.test(v.name)) ||
    idVoices[0] ||
    null
  );
}

export function stopSpeaking() {
  activeRunId += 1;

  if (currentAbort) {
    currentAbort.abort();
    currentAbort = null;
  }

  if (browserSpeakTimer) {
    clearTimeout(browserSpeakTimer);
    browserSpeakTimer = null;
  }

  if (sharedAudio) {
    try {
      sharedAudio.onplay = null;
      sharedAudio.onended = null;
      sharedAudio.onerror = null;
      sharedAudio.pause();
    } catch {
      // Ignore audio cleanup errors
    }
  }

  if (currentObjectUrl) {
    URL.revokeObjectURL(currentObjectUrl);
    currentObjectUrl = null;
  }

  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
      window.speechSynthesis.cancel();
    }
  }
}

function speakWithBrowser({ text, language = 'id', rate = 0.98, onStart, onEnd, runId }) {
  if (runId !== activeRunId) return;
  if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }

  if (browserSpeakTimer) {
    clearTimeout(browserSpeakTimer);
    browserSpeakTimer = null;
  }

  const doSpeak = () => {
    if (runId !== activeRunId) return;
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
      }

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = language === 'en' ? 'en-US' : 'id-ID';
      utterance.rate = rate;
      utterance.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const bestVoice = selectVoice(voices, language);
      if (bestVoice) {
        utterance.voice = bestVoice;
      }

      utterance.onstart = () => {
        if (runId !== activeRunId) return;
        onStart?.();
        keepAliveTimer = setInterval(() => {
          if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
            window.speechSynthesis.pause();
            window.speechSynthesis.resume();
          } else if (keepAliveTimer) {
            clearInterval(keepAliveTimer);
            keepAliveTimer = null;
          }
        }, 9000);
      };

      const handleDone = () => {
        if (keepAliveTimer) {
          clearInterval(keepAliveTimer);
          keepAliveTimer = null;
        }
        if (runId === activeRunId) onEnd?.();
      };

      utterance.onend = handleDone;
      utterance.onerror = handleDone;

      window.speechSynthesis.speak(utterance);
    } catch {
      if (runId === activeRunId) onEnd?.();
    }
  };

  // Slight delay after cancel() avoids Chrome silently dropping consecutive utterances
  browserSpeakTimer = setTimeout(doSpeak, 60);
}

export function speakText({ text, language = 'id', rate = 0.98, onStart, onEnd }) {
  if (!text || typeof window === 'undefined') {
    onEnd?.();
    return;
  }

  stopSpeaking();
  const runId = activeRunId;
  const controller = new AbortController();
  currentAbort = controller;

  let timedOut = false;
  const fetchTimeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 3000);

  const token = getAuthToken();

  fetch(`${API_BASE}/speech/tts`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ text, language }),
    signal: controller.signal,
  })
    .then(async (res) => {
      clearTimeout(fetchTimeout);
      if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);
      const blob = await res.blob();
      if (!blob || blob.size === 0) throw new Error('Empty TTS blob');
      if (runId !== activeRunId) return;

      const objectUrl = URL.createObjectURL(blob);
      currentObjectUrl = objectUrl;
      const audio = getSharedAudio() || new Audio();
      audio.muted = false;
      audio.playbackRate = rate;
      audio.src = objectUrl;

      let finished = false;
      const cleanup = () => {
        if (finished) return;
        finished = true;
        audio.onplay = null;
        audio.onended = null;
        audio.onerror = null;
        if (currentObjectUrl === objectUrl) {
          URL.revokeObjectURL(objectUrl);
          currentObjectUrl = null;
        }
        if (runId === activeRunId) onEnd?.();
      };

      audio.onplay = () => {
        audioUnlocked = true;
        if (runId === activeRunId) onStart?.();
      };
      audio.onended = cleanup;
      audio.onerror = () => {
        if (runId !== activeRunId) return;
        console.warn('[TTS] Audio element error, fallback ke suara browser');
        audio.onplay = null;
        audio.onended = null;
        audio.onerror = null;
        if (currentObjectUrl === objectUrl) {
          URL.revokeObjectURL(objectUrl);
          currentObjectUrl = null;
        }
        speakWithBrowser({ text, language, rate, onStart, onEnd, runId });
      };

      await audio.play();
    })
    .catch((err) => {
      clearTimeout(fetchTimeout);
      if (runId !== activeRunId) return;
      if (err?.name === 'AbortError' && !timedOut) return;
      console.warn(
        timedOut
          ? '[TTS] Edge TTS lambat (>3s), langsung fallback ke suara browser'
          : '[TTS] Edge TTS fallback ke suara browser:',
        err?.message || err
      );
      speakWithBrowser({ text, language, rate, onStart, onEnd, runId });
    });
}
