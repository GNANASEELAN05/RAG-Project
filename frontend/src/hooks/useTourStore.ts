import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface TourState {
  isTourCompleted: boolean;
  currentStep: number;
  isTourActive: boolean;
  completeTour: () => void;
  startTour: () => void;
  nextStep: () => void;
  prevStep: () => void;
  skipTour: () => void;
}

export const useTourStore = create<TourState>()(
  persist(
    (set) => ({
      isTourCompleted: false,
      currentStep: 0,
      isTourActive: false,
      completeTour: () => set({ isTourCompleted: true, isTourActive: false }),
      startTour: () => set({ isTourActive: true, currentStep: 0 }),
      nextStep: () => set((state) => ({ currentStep: state.currentStep + 1 })),
      prevStep: () => set((state) => ({ currentStep: Math.max(0, state.currentStep - 1) })),
      skipTour: () => set({ isTourCompleted: true, isTourActive: false }),
    }),
    {
      name: 'makerag-tour-storage',
      partialize: (state) => ({ isTourCompleted: state.isTourCompleted }),
    }
  )
);
