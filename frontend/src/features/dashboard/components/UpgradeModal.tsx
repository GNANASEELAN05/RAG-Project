'use client';

import React from 'react';
import { X, Check, Sparkles } from 'lucide-react';

import { usageService } from '@/services/usage';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function UpgradeModal({ isOpen, onClose }: UpgradeModalProps) {
  if (!isOpen) return null;

  const handleUpgrade = async (planName: string, price: string) => {
    const success = await usageService.upgradePlan(planName.toLowerCase());
    if (success) {
      alert(`Success! Your workspace has been upgraded to the ${planName} plan.`);
      onClose();
    } else {
      alert(`Failed to upgrade to ${planName}. Please try again.`);
    }
  };


  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto px-4 py-6 bg-slate-900/60 backdrop-blur-sm animate-fade-in transition-all">
      <div 
        className="relative w-full max-w-6xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-6 sm:p-8 md:p-10 transition-all transform scale-100 flex flex-col max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/50 transition-colors"
          aria-label="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="text-center mb-8 sm:mb-12">
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Upgrade your plan
          </h2>
          <p className="mt-3 text-base sm:text-lg text-slate-500 dark:text-slate-400 max-w-2xl mx-auto">
            Choose the perfect plan for your RAG search and chat assistant workspace. Scale up your projects and document limits.
          </p>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-stretch w-full">
          
          {/* Basic Plan */}
          <div className="flex flex-col p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800/80 transition-all hover:shadow-lg relative">
            <div className="mb-5">
              <h3 className="text-xl font-bold text-slate-800 dark:text-white">Basic</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Get started with RAG assistant</p>
            </div>
            
            <div className="flex items-baseline mb-6">
              <span className="text-4xl font-black text-slate-950 dark:text-white">$0</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">/ month</span>
            </div>

            <button 
              disabled
              className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-center border border-slate-300 dark:border-slate-700 bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-default mb-6 transition-all"
            >
              Current Plan
            </button>

            <ul className="space-y-4 text-sm flex-1 text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span><strong>1 Project</strong> maximum workspace</span>
              </li>
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span>
                  <strong>5 MB maximum</strong> document size
                  <span className="block text-xs text-slate-400 mt-0.5 font-normal">
                    (overall space limit across all uploaded files and contents)
                  </span>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span>Limited queries per day</span>
              </li>
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span>Standard chat response time</span>
              </li>
            </ul>
          </div>

          {/* Pro Plan */}
          <div className="flex flex-col p-6 rounded-2xl bg-white dark:bg-slate-800/90 border-2 border-indigo-600 dark:border-indigo-500 shadow-xl transition-all hover:shadow-2xl relative">
            {/* Popular Badge */}
            <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 bg-indigo-600 text-white text-[10px] font-bold uppercase tracking-wider rounded-full flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Popular
            </div>

            <div className="mb-5">
              <h3 className="text-xl font-bold text-slate-800 dark:text-white flex items-center gap-2">
                Pro
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Unlock expanded limits & access</p>
            </div>
            
            <div className="flex items-baseline mb-6">
              <span className="text-4xl font-black text-slate-950 dark:text-white">$20</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">/ month</span>
            </div>

            <button 
              onClick={() => handleUpgrade('Pro', '$20/month')}
              className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-center bg-indigo-600 hover:bg-indigo-700 text-white shadow-md hover:shadow-lg transition-all active:scale-[0.98]"
            >
              Upgrade to Pro
            </button>

            <ul className="space-y-4 text-sm flex-1 text-slate-600 dark:text-slate-300 mt-6">
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span><strong>3 Projects</strong> maximum workspace</span>
              </li>
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span>
                  <strong>50 MB maximum</strong> document size
                  <span className="block text-xs text-slate-400 mt-0.5 font-normal">
                    (overall space limit across all uploaded files and contents)
                  </span>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span>Faster chat response times</span>
              </li>
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span>API widget embeds in external sites</span>
              </li>
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span>Priority email support</span>
              </li>
            </ul>
          </div>

          {/* Max Plan */}
          <div className="flex flex-col p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800/80 transition-all hover:shadow-lg relative">
            <div className="mb-5">
              <h3 className="text-xl font-bold text-slate-800 dark:text-white">Max</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">Complete access for power users</p>
            </div>
            
            <div className="flex items-baseline mb-6">
              <span className="text-4xl font-black text-slate-950 dark:text-white">$40</span>
              <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">/ month</span>
            </div>

            <button 
              onClick={() => handleUpgrade('Max', '$40/month')}
              className="w-full py-3 px-4 rounded-xl text-sm font-semibold text-center border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 transition-all active:scale-[0.98]"
            >
              Upgrade to Max
            </button>

            <ul className="space-y-4 text-sm flex-1 text-slate-600 dark:text-slate-300 mt-6">
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span><strong>10 Projects</strong> maximum workspace</span>
              </li>
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span>
                  <strong>200 MB maximum</strong> document size
                  <span className="block text-xs text-slate-400 mt-0.5 font-normal">
                    (overall space limit across all uploaded files and contents)
                  </span>
                </span>
              </li>
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span>Highest speed AI chat responses</span>
              </li>
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span>API widget embeds in external sites</span>
              </li>
              <li className="flex items-start gap-3">
                <Check className="w-4 h-4 text-indigo-500 mt-0.5 flex-shrink-0" />
                <span>Dedicated accounts & support manager</span>
              </li>
            </ul>
          </div>

        </div>

        {/* Footer info */}
        <div className="mt-8 text-center text-xs text-slate-500 dark:text-slate-400">
          Have questions about our plans? <a href="mailto:support@example.com" className="text-indigo-600 dark:text-indigo-400 hover:underline">Contact Support</a>
        </div>
      </div>
    </div>
  );
}
