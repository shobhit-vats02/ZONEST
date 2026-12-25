import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface DemoSavedState {
  ids: string[];
  toggle: (id: string) => void;
  remove: (id: string) => void;
}

const initialDemoSavedIds = ['demo-property-2', 'demo-property-6'];

export const useDemoSavedStore = create<DemoSavedState>()(
  persist(
    (set) => ({
      ids: initialDemoSavedIds,
      toggle: (id) =>
        set((state) => ({
          ids: state.ids.includes(id)
            ? state.ids.filter((savedId) => savedId !== id)
            : [id, ...state.ids],
        })),
      remove: (id) => set((state) => ({ ids: state.ids.filter((savedId) => savedId !== id) })),
    }),
    {
      name: 'zonest-demo-saved-properties',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ ids: state.ids }),
    },
  ),
);
