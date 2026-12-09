import React, { createContext, useContext, useState } from 'react';
import { TRANSLATIONS, type Translations } from '../i18n/translations';
import type { LanguageCode } from '../types/lifelink';

interface LanguageContextValue {
  lang: LanguageCode;
  setLang: (lang: LanguageCode) => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<LanguageCode>(() => {
    try {
      const saved = localStorage.getItem('lifelink_lang');
      if (saved === 'en' || saved === 'kn' || saved === 'hi') return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  const setLang = (next: LanguageCode) => {
    setLangState(next);
    try {
      localStorage.setItem('lifelink_lang', next);
    } catch {
      // ignore storage errors
    }
  };

  return (
    <LanguageContext.Provider value={{ lang, setLang, t: TRANSLATIONS[lang] }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider');
  return ctx;
}
