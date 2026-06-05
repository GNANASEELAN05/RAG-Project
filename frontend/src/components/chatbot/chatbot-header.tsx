import { Bot, Layers } from 'lucide-react';

export default function ChatbotHeader() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="bg-indigo-600 p-3 rounded-2xl shadow-sm flex-shrink-0">
          <Bot className="w-8 h-8 text-white" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Chatbot Embed</h1>
          <p className="text-slate-500 dark:text-slate-400">
            Create an embeddable chatbot for your website
          </p>
        </div>
      </div>

      <div className="bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-500/20 rounded-2xl p-4 flex items-start gap-4">
        <div className="bg-indigo-100 dark:bg-indigo-500/20 p-2 rounded-xl flex-shrink-0 mt-0.5">
          <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
        </div>
        <div>
          <h3 className="font-semibold text-indigo-900 dark:text-indigo-300">
            Hybrid RAG + Corrective RAG
          </h3>
          <p className="text-sm text-indigo-700/80 dark:text-indigo-400/80 mt-1">
            Your chatbot uses advanced retrieval combining vector search (semantic similarity) and graph search (entity relationships) for accurate, contextual responses.
          </p>
        </div>
      </div>
    </div>
  );
}
