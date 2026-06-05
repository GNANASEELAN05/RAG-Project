'use client';

import { useState } from 'react';
import { Code, Copy, Check } from 'lucide-react';
import { useProjectStore } from '@/hooks/useProjectStore';
import { ApiKey } from '@/services/api-keys';

interface EmbedCodeCardProps {
  title: string;
  placeholder: string;
  welcomeMessage: string;
  primaryColor: string;
  width: number;
  height: number;
  searchMode: string;
  contextChunks: number;
  temperature: number;
  activeKey: ApiKey | null;
}

export default function EmbedCodeCard({
  title, placeholder, welcomeMessage, primaryColor, width, height,
  searchMode, contextChunks, temperature, activeKey
}: EmbedCodeCardProps) {
  const { selectedProjectId } = useProjectStore();
  const [copiedIframe, setCopiedIframe] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const projectId = selectedProjectId || 'YOUR_PROJECT_ID';
  // Use activeKey.key_prefix since we don't have the raw key on subsequent loads,
  // but if the user just created it, they have to copy the raw key from the API keys page.
  // Wait, the API Keys page says: "API keys are shown only once."
  // So the embed snippet MUST require the user to paste their actual key.
  // Use the active key's prefix so it automatically applies in the snippet
  const displayKey = activeKey ? activeKey.key_prefix : 'YOUR_API_KEY';

  const baseUrl = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const iframeSrc = `${baseUrl}/widget/chat/${displayKey}?title=${encodeURIComponent(title)}&placeholder=${encodeURIComponent(placeholder)}&welcomeMessage=${encodeURIComponent(welcomeMessage)}&color=${encodeURIComponent(primaryColor)}&searchMode=${searchMode}&chunks=${contextChunks}&temp=${temperature}`;

  const iframeCode = `<iframe
  src="${iframeSrc}"
  width="${width}"
  height="${height}"
  frameborder="0"
  style="border-radius: 16px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);"
  allow="clipboard-write"
></iframe>`;

  const widgetScriptCode = `<script>
  window.MakeRAGConfig = {
    apiKey: "${displayKey}",
    title: "${title}",
    placeholder: "${placeholder}",
    welcomeMessage: "${welcomeMessage}",
    primaryColor: "${primaryColor}",
    searchMode: "${searchMode}",
    contextChunks: ${contextChunks},
    temperature: ${temperature}
  };
</script>
<script src="${baseUrl}/widget.js" defer></script>`;

  const handleCopy = (text: string, type: 'iframe' | 'script') => {
    navigator.clipboard.writeText(text);
    if (type === 'iframe') {
      setCopiedIframe(true);
      setTimeout(() => setCopiedIframe(false), 2000);
    } else {
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-6">
        <Code className="w-5 h-5 text-slate-500" />
        <h2 className="font-semibold text-foreground">Embed Code</h2>
      </div>

      <div className="space-y-6">
        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">iframe Embed</h3>
            <button
              onClick={() => handleCopy(iframeCode, 'iframe')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              {copiedIframe ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedIframe ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <div className="relative rounded-xl overflow-hidden bg-[#1E1E1E] border border-slate-800">
            <pre className="p-4 overflow-x-auto text-sm text-[#D4D4D4] font-mono leading-relaxed">
              <code>
                <span className="text-[#569CD6]">&lt;iframe</span>
                {'\n  '}
                <span className="text-[#9CDCFE]">src</span>
                <span className="text-[#D4D4D4]">=</span>
                <span className="text-[#CE9178]">"{iframeSrc}"</span>
                {'\n  '}
                <span className="text-[#9CDCFE]">width</span>
                <span className="text-[#D4D4D4]">=</span>
                <span className="text-[#CE9178]">"{width}"</span>
                {'\n  '}
                <span className="text-[#9CDCFE]">height</span>
                <span className="text-[#D4D4D4]">=</span>
                <span className="text-[#CE9178]">"{height}"</span>
                {'\n  '}
                <span className="text-[#9CDCFE]">frameborder</span>
                <span className="text-[#D4D4D4]">=</span>
                <span className="text-[#CE9178]">"0"</span>
                {'\n  '}
                <span className="text-[#9CDCFE]">style</span>
                <span className="text-[#D4D4D4]">=</span>
                <span className="text-[#CE9178]">"border-radius: 16px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);"</span>
                {'\n  '}
                <span className="text-[#9CDCFE]">allow</span>
                <span className="text-[#D4D4D4]">=</span>
                <span className="text-[#CE9178]">"clipboard-write"</span>
                {'\n'}
                <span className="text-[#569CD6]">&gt;&lt;/iframe&gt;</span>
              </code>
            </pre>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300">Widget Script (Advanced)</h3>
            <button
              onClick={() => handleCopy(widgetScriptCode, 'script')}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
            >
              {copiedScript ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedScript ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <div className="relative rounded-xl overflow-hidden bg-[#1E1E1E] border border-slate-800">
            <pre className="p-4 overflow-x-auto text-sm text-[#D4D4D4] font-mono leading-relaxed">
              <code>
                <span className="text-[#569CD6]">&lt;script&gt;</span>
                {'\n  '}
                <span className="text-[#4FC1FF]">window</span>.<span className="text-[#9CDCFE]">MakeRAGConfig</span> = {'{'}
                {'\n    '}
                <span className="text-[#9CDCFE]">apiKey</span>: <span className="text-[#CE9178]">"{displayKey}"</span>,
                {'\n    '}
                <span className="text-[#9CDCFE]">title</span>: <span className="text-[#CE9178]">"{title}"</span>,
                {'\n    '}
                <span className="text-[#9CDCFE]">placeholder</span>: <span className="text-[#CE9178]">"{placeholder}"</span>,
                {'\n    '}
                <span className="text-[#9CDCFE]">welcomeMessage</span>: <span className="text-[#CE9178]">"{welcomeMessage}"</span>,
                {'\n    '}
                <span className="text-[#9CDCFE]">primaryColor</span>: <span className="text-[#CE9178]">"{primaryColor}"</span>,
                {'\n    '}
                <span className="text-[#9CDCFE]">searchMode</span>: <span className="text-[#CE9178]">"{searchMode}"</span>,
                {'\n    '}
                <span className="text-[#9CDCFE]">contextChunks</span>: <span className="text-[#B5CEA8]">{contextChunks}</span>,
                {'\n    '}
                <span className="text-[#9CDCFE]">temperature</span>: <span className="text-[#B5CEA8]">{temperature}</span>
                {'\n  '};
                {'\n'}
                <span className="text-[#569CD6]">&lt;/script&gt;</span>
                {'\n'}
                <span className="text-[#569CD6]">&lt;script</span> <span className="text-[#9CDCFE]">src</span>=<span className="text-[#CE9178]">"{baseUrl}/widget.js"</span> <span className="text-[#569CD6]">defer</span><span className="text-[#569CD6]">&gt;&lt;/script&gt;</span>
              </code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
