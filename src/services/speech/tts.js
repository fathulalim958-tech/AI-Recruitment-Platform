let keepAliveTimer = null;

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
  if (keepAliveTimer) {
    clearInterval(keepAliveTimer);
    keepAliveTimer = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakText({ text, language = 'id', rate = 0.98, onStart, onEnd }) {
  if (!text || typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }

  stopSpeaking();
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

  utterance.onend = () => {
    if (keepAliveTimer) {
      clearInterval(keepAliveTimer);
      keepAliveTimer = null;
    }
    onEnd?.();
  };

  utterance.onerror = () => {
    if (keepAliveTimer) {
      clearInterval(keepAliveTimer);
      keepAliveTimer = null;
    }
    onEnd?.();
  };

  window.speechSynthesis.speak(utterance);
}
