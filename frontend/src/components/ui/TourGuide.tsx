'use client';

import { useEffect, useState, useCallback } from 'react';
import { useTourStore } from '@/hooks/useTourStore';
import { Button } from './Button';
import { X } from 'lucide-react';

const TOUR_STEPS = [
  {
    targetId: 'tour-main-cards',
    title: 'Welcome to your Workspace',
    content: 'Start by creating a new project or selecting an existing one to continue.',
    position: 'top'
  },
  {
    targetId: 'tour-project-selector',
    title: 'Switch Context',
    content: 'Use this dropdown to quickly switch between your different RAG projects.',
    position: 'bottom'
  },
  {
    targetId: 'tour-sidebar-upload',
    title: 'Upload Data',
    content: 'Once a project is selected, use this tab to upload and index your documents.',
    position: 'right'
  }
];

export function TourGuide() {
  const { currentStep, isTourActive, nextStep, prevStep, skipTour, isTourCompleted, startTour } = useTourStore();
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  // Auto-start tour if not completed
  useEffect(() => {
    if (!isTourCompleted && !isTourActive) {
      // Small delay to allow initial rendering
      const timer = setTimeout(() => {
        startTour();
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [isTourCompleted, isTourActive, startTour]);

  const updatePosition = useCallback(() => {
    if (!isTourActive) return;
    const step = TOUR_STEPS[currentStep];
    const el = document.getElementById(step.targetId);
    if (el) {
      setTargetRect(el.getBoundingClientRect());
      // Ensure target is highlighted (z-index trick handled via global styles or just an overlay shadow)
      el.classList.add('relative', 'z-[60]');
      return () => el.classList.remove('relative', 'z-[60]');
    } else {
      setTargetRect(null);
    }
  }, [currentStep, isTourActive]);

  useEffect(() => {
    const cleanup = updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      if (cleanup) cleanup();
    };
  }, [updatePosition]);

  if (!isTourActive || !targetRect) return null;

  const step = TOUR_STEPS[currentStep];
  const isLastStep = currentStep === TOUR_STEPS.length - 1;

  // Calculate tooltip position
  let top = targetRect.bottom + 16;
  let left = targetRect.left;
  
  if (step.position === 'top') {
    top = targetRect.top - 200; // rough height estimate
  } else if (step.position === 'right') {
    top = targetRect.top;
    left = targetRect.right + 16;
  }

  // Adjust for screen bounds (very basic fallback)
  if (left < 10) left = 10;
  if (top < 10) top = 10;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/40 z-[50] transition-opacity pointer-events-auto" />
      
      {/* Highlighting Cutout (Simulated via box shadow on target, but since we modify z-index on target, backdrop sits behind it) */}
      
      {/* Tooltip */}
      <div 
        className="fixed z-[70] bg-white dark:bg-slate-800 rounded-xl shadow-2xl p-5 w-80 border border-slate-200 dark:border-slate-700 transition-all duration-300"
        style={{ top, left }}
      >
        <div className="flex justify-between items-start mb-2">
          <h4 className="font-semibold text-slate-900 dark:text-white">{step.title}</h4>
          <button onClick={skipTour} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-5">
          {step.content}
        </p>
        
        <div className="flex items-center justify-between">
          <div className="flex gap-1">
            {TOUR_STEPS.map((_, i) => (
              <div key={i} className={`w-2 h-2 rounded-full ${i === currentStep ? 'bg-indigo-600' : 'bg-slate-200 dark:bg-slate-700'}`} />
            ))}
          </div>
          
          <div className="flex gap-2">
            {currentStep > 0 && (
              <Button variant="ghost" size="sm" onClick={prevStep}>Back</Button>
            )}
            <Button size="sm" onClick={isLastStep ? skipTour : nextStep}>
              {isLastStep ? 'Done' : 'Next'}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
