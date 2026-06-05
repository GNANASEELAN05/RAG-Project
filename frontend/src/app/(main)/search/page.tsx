'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Loader2, AlertCircle, FileText, Database, Hash, CheckCircle2 } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/hooks/useAuthStore';
import { useProjectStore } from '@/hooks/useProjectStore';
import { usePersistedSettings } from '@/hooks/useSettingsStore';

type SearchResult = {
  chunk_id: string;
  doc_id: string;
  chunk_index: number;
  content: string;
  score: number;
  search_type: string;
};

export default function SearchPage() {
  const router = useRouter();
  const selectedProjectId = useProjectStore(state => state.selectedProjectId);
  const { user, isAuthenticated, isLoading } = useAuthStore();
  const { settings } = usePersistedSettings();
  
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasRedirected = useRef(false);

  useEffect(() => {
    if (!isLoading && !isAuthenticated && !hasRedirected.current) {
      hasRedirected.current = true;
      router.replace('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  if (isLoading) {
    return (
      <div className="flex justify-center items-center p-24">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <span className="ml-3 text-slate-500 font-medium">Loading...</span>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    return (
      <div className="flex flex-col items-center justify-center p-24">
        <h2 className="text-xl font-bold mb-4">Authentication Required</h2>
        <button 
          onClick={() => router.push('/login')}
          className="bg-indigo-600 text-white px-4 py-2 rounded-md hover:bg-indigo-700"
        >
          Login
        </button>
      </div>
    );
  }

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!query.trim() || !selectedProjectId) return;
    
    setIsSearching(true);
    setError(null);
    
    try {
      const token = document.cookie.split('; ').find(row => row.startsWith('access_token='))?.split('=')[1] || localStorage.getItem('access_token') || '';
      const response = await fetch('http://localhost:8000/api/v1/search/query', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          query,
          project_id: selectedProjectId,
          top_k: settings.topK,
          temperature: settings.temperature
        })
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        const errMsg = err.detail || err.error || 'Search failed';
        if (response.status === 403 || response.status === 429 || errMsg.toLowerCase().includes('limit')) {
          alert('Your free limit exceeded to proceed with upgrade to premium');
        }
        throw new Error(errMsg);
      }

      const data = await response.json();
      if (data.success) {
        setResults(data.results);
        // Dispatch event to update sidebar usage
        window.dispatchEvent(new Event('usageUpdated'));
      } else {
        throw new Error('Search failed on server');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during search');
      setResults(null);
    } finally {
      setIsSearching(false);
    }
  };

  const getBadgeColor = (type: string) => {
    switch(type) {
      case 'vector': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400 border-purple-200 dark:border-purple-800';
      case 'keyword': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800';
      case 'hybrid': return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400 border-indigo-200 dark:border-indigo-800';
      default: return 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700';
    }
  };

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Search Documents</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Search through your indexed chunks using hybrid retrieval.</p>
      </div>

      {!selectedProjectId && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300 p-4 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
          <p className="text-sm font-medium">Select or create a project before searching documents.</p>
        </div>
      )}

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 p-4 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      <Card>
        <CardContent className="p-4 sm:p-6">
          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="h-5 w-5 text-slate-400" />
              </div>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask a question or search for keywords..."
                className="block w-full pl-10 pr-3 py-3 border border-border rounded-xl leading-5 bg-background text-foreground placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm transition-colors"
                disabled={isSearching || !selectedProjectId}
              />
            </div>
            <Button 
              type="submit" 
              disabled={!query.trim() || isSearching || !selectedProjectId}
              className="w-full sm:w-auto min-w-[120px] py-3 h-auto"
            >
              {isSearching ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Searching
                </>
              ) : 'Search'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Empty State */}
      {!results && !isSearching && (
        <div className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-8 sm:p-12 text-center">
          <div className="bg-indigo-50 dark:bg-indigo-900/30 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
            <Search className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-2">Start Searching</h3>
          <p className="text-sm text-slate-500 max-w-sm mx-auto mb-6">Enter a query above to search through your ingested document chunks.</p>
          
          <div className="flex flex-wrap justify-center gap-2">
            {['What is energy?', 'Explain quantum physics', 'Summarize the financial report'].map((prompt, idx) => (
              <button 
                key={idx}
                onClick={() => setQuery(prompt)}
                disabled={!selectedProjectId}
                className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Results */}
      {results && (
        <div className="space-y-4">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Database className="w-5 h-5 text-indigo-500" />
              Search Results
            </h2>
            <span className="text-sm text-slate-500">{results.length} chunks found</span>
          </div>
          
          {results.length === 0 ? (
            <div className="bg-slate-50 dark:bg-slate-900/50 border border-border rounded-xl p-8 text-center">
              <p className="text-slate-500">No results found for your query.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {results.map((result, idx) => (
                <Card key={idx} className="overflow-hidden border border-border shadow-sm hover:shadow-md transition-shadow">
                  <div className="p-4 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center gap-1 text-sm font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded">
                          {(result.score * 100).toFixed(0)}% match
                        </span>
                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${getBadgeColor(result.search_type)}`}>
                          {result.search_type.charAt(0).toUpperCase() + result.search_type.slice(1)}
                        </span>
                      </div>
                    </div>
                    
                    <div className="bg-slate-50 dark:bg-slate-900/50 rounded-lg p-3 sm:p-4 mb-4 border border-slate-100 dark:border-slate-800">
                      <p className="text-sm text-foreground leading-relaxed line-clamp-4">
                        {result.content}
                      </p>
                    </div>
                    
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 border-t border-border pt-3">
                      <div className="flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5" />
                        <span className="truncate max-w-[120px] sm:max-w-[200px]" title={result.doc_id}>Doc: {result.doc_id.substring(0, 8)}...</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Hash className="w-3.5 h-3.5" />
                        <span>Index: {result.chunk_index}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Database className="w-3.5 h-3.5" />
                        <span className="truncate max-w-[120px] sm:max-w-[200px]" title={result.chunk_id}>Chunk: {result.chunk_id.substring(0, 8)}...</span>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
