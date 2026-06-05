import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { useState, useEffect } from 'react';

export interface RAGSettings {
  searchMode: string;
  topK: number;
  temperature: number;
  systemPrompt: string;
}

interface SettingsState {
  settings: RAGSettings;
  updateSettings: (settings: Partial<RAGSettings>) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      settings: {
        searchMode: 'vector',
        topK: 5,
        temperature: 0.7,
        systemPrompt: '',
      },
      updateSettings: (newSettings) =>
        set((state) => ({
          settings: { ...state.settings, ...newSettings },
        })),
    }),
    {
      name: 'makerag-settings',
    }
  )
);

export function usePersistedSettings() {
  const settings = useSettingsStore((state) => state.settings);
  const updateSettings = useSettingsStore((state) => state.updateSettings);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return {
    settings: mounted ? settings : { searchMode: 'vector', topK: 5, temperature: 0.7, systemPrompt: '' },
    updateSettings,
    mounted
  };
}
