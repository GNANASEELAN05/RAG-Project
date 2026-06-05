'use client';

import React from 'react';
import Sidebar from './Sidebar';
import TopNav from './TopNav';
import { TourGuide } from '@/components/ui/TourGuide';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-200">
      <TopNav />
      <Sidebar />
      <main className="lg:pl-64 pt-16 min-h-screen">
        <div className="p-6 sm:p-8 max-w-7xl mx-auto">
          {children}
        </div>
      </main>
      <TourGuide />
    </div>
  );
}
