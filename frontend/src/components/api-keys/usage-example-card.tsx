'use client';

import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export default function UsageExampleCard() {
  const [copied, setCopied] = useState(false);

  const codeExample = `import requests

response = requests.post(
    "https://app.makerag.ai/retrieve/hybrid",
    headers={"X-API-Key": "your-api-key"},
    json={"query": "your question", "top_k": 5}
)

print(response.json())`;

  const handleCopy = () => {
    navigator.clipboard.writeText(codeExample);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-foreground mb-6">Quick Usage Example</h2>

      <div className="relative rounded-xl overflow-hidden bg-[#1E1E1E] border border-slate-800">
        <div className="flex items-center justify-between px-4 py-2 bg-[#2D2D2D] border-b border-slate-700/50">
          <span className="text-xs font-medium text-slate-300">Python</span>
          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 rounded-md transition-colors"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
        </div>
        <pre className="p-4 overflow-x-auto text-sm font-mono leading-relaxed text-[#D4D4D4]">
          <code>
            <span className="text-[#C586C0]">import</span> requests
            {'\n\n'}
            response = requests.<span className="text-[#DCDCAA]">post</span>(
            {'\n'}    <span className="text-[#CE9178]">"https://app.makerag.ai/retrieve/hybrid"</span>,
            {'\n'}    headers=<span className="text-[#C586C0]">{"{"}</span><span className="text-[#CE9178]">"X-API-Key"</span>: <span className="text-[#CE9178]">"your-api-key"</span><span className="text-[#C586C0]">{"}"}</span>,
            {'\n'}    json=<span className="text-[#C586C0]">{"{"}</span><span className="text-[#CE9178]">"query"</span>: <span className="text-[#CE9178]">"your question"</span>, <span className="text-[#CE9178]">"top_k"</span>: <span className="text-[#B5CEA8]">5</span><span className="text-[#C586C0]">{"}"}</span>
            {'\n'})
            {'\n\n'}
            <span className="text-[#DCDCAA]">print</span>(response.<span className="text-[#DCDCAA]">json</span>())
          </code>
        </pre>
      </div>
    </div>
  );
}
