import { BrainCircuit, Search, Zap, Layers } from 'lucide-react';
import React from 'react';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background transition-colors duration-200">
      {/* Left Panel - Dark Hero */}
      <div className="hidden lg:flex w-1/2 bg-slate-900 text-white flex-col justify-between p-12 lg:p-20 relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-16">
            <div className="bg-indigo-500 p-2 rounded-lg">
              <BrainCircuit className="w-6 h-6 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight">MakeRAG</span>
          </div>
          <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight mb-6 leading-tight">
            Intelligent Document<br />Search & Chat
          </h1>
          <p className="text-slate-400 text-lg max-w-md mb-12">
            Build production-ready Retrieval-Augmented Generation applications in minutes. Upload, index, and converse with your enterprise data securely.
          </p>

          <div className="space-y-6">
            <FeatureItem icon={<Search className="w-5 h-5" />} title="Vector + Graph Search" desc="Hybrid retrieval for unparalleled accuracy." />
            <FeatureItem icon={<BrainCircuit className="w-5 h-5" />} title="Smart Retrieval" desc="Context-aware semantic matching." />
            <FeatureItem icon={<Layers className="w-5 h-5" />} title="RAG Chat" desc="Deploy conversational agents instantly." />
            <FeatureItem icon={<Zap className="w-5 h-5" />} title="Lightning Fast" desc="Optimized indexing pipeline." />
          </div>
        </div>
        
        {/* Background Decorative Elements */}
        <div className="absolute top-0 right-0 -mr-32 -mt-32 w-96 h-96 rounded-full bg-indigo-600/20 blur-3xl mix-blend-screen pointer-events-none" />
        <div className="absolute bottom-0 left-0 -ml-32 -mb-32 w-[500px] h-[500px] rounded-full bg-blue-600/10 blur-3xl mix-blend-screen pointer-events-none" />
      </div>

      {/* Right Panel - Auth Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-2 mb-8 justify-center">
            <div className="bg-indigo-600 p-2 rounded-lg">
              <BrainCircuit className="w-6 h-6 text-white" />
            </div>
            <span className="font-bold text-2xl tracking-tight text-foreground">MakeRAG</span>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}

function FeatureItem({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-4">
      <div className="bg-slate-800/50 p-2 rounded-md text-indigo-400 mt-1">
        {icon}
      </div>
      <div>
        <h3 className="font-semibold text-white">{title}</h3>
        <p className="text-slate-400 text-sm mt-1">{desc}</p>
      </div>
    </div>
  );
}
