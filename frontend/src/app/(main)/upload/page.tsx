'use client';

import React, { useRef, useState, useEffect } from 'react';

import { useRouter } from 'next/navigation';
import { UploadCloud, FileText, CheckCircle2, Circle, Loader2, AlertCircle, FolderPlus, Database, Trash2, Sparkles, AlertTriangle } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/hooks/useAuthStore';
import { useProjectStore } from '@/hooks/useProjectStore';
import { usageService, UsageStats } from '@/services/usage';
import UpgradeModal from '@/features/dashboard/components/UpgradeModal';


type ProcessingStep = {
  id: string;
  name: string;
  status: 'pending' | 'in-progress' | 'done';
};

type Document = {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  status: string;
  created_at: string | null;
};

const INITIAL_STEPS: ProcessingStep[] = [
  { id: 'upload', name: 'Uploading Document', status: 'pending' },
  { id: 'chunking', name: 'Semantic Chunking', status: 'pending' },
  { id: 'embedding', name: 'Generating Embeddings', status: 'pending' },
  { id: 'extracting', name: 'Extracting Entities', status: 'pending' },
  { id: 'storing', name: 'Storing in Database', status: 'pending' },
];

export default function UploadPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { selectedProjectId, setIsCreateModalOpen } = useProjectStore();

  const [activeTab, setActiveTab] = useState<'file' | 'text' | 'doc-url' | 'website-url' | 'database-url'>('file');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [pastedText, setPastedText] = useState('');
  const [docUrl, setDocUrl] = useState('');
  const [websiteUrl, setWebsiteUrl] = useState('');
  const [dbUrl, setDbUrl] = useState('');
  const [dbUsername, setDbUsername] = useState('');
  const [dbPassword, setDbPassword] = useState('');
  const [dbSelectionMode, setDbSelectionMode] = useState<'all' | 'specific'>('all');
  const [specificTable, setSpecificTable] = useState('');
  
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
  const [usageStats, setUsageStats] = useState<UsageStats | null>(null);

  const fetchUsageStats = async () => {
    const stats = await usageService.getUsage();
    setUsageStats(stats);
  };

  useEffect(() => {
    fetchUsageStats();
    // Listen for usageUpdated event to refresh limits
    const handleUsageUpdate = () => {
      fetchUsageStats();
    };
    window.addEventListener('usageUpdated', handleUsageUpdate);
    return () => {
      window.removeEventListener('usageUpdated', handleUsageUpdate);
    };
  }, []);

  // Safe state structure
  const [uploadState, setUploadState] = useState({
    status: 'idle' as 'idle' | 'uploading' | 'success' | 'error',
    progress: 0,
    steps: INITIAL_STEPS,
    error: null as string | null
  });

  const { user, isAuthenticated, isLoading } = useAuthStore();
  const isUploading = uploadState.status === 'uploading';

  const hasRedirected = useRef(false);

  const [existingDocuments, setExistingDocuments] = useState<Document[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [docsError, setDocsError] = useState<string | null>(null);
  const [documentToDelete, setDocumentToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);


  const fetchDocuments = async () => {
    if (!isAuthenticated || !selectedProjectId) {
      setExistingDocuments([]);
      return;
    }
    setIsLoadingDocs(true);
    setDocsError(null);
    try {
      const token = document.cookie.split('; ').find(row => row.startsWith('access_token='))?.split('=')[1] || localStorage.getItem('access_token') || '';
      const response = await fetch(`http://localhost:8000/api/v1/documents?project_id=${selectedProjectId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!response.ok) throw new Error('Failed to fetch documents');
      const data = await response.json();
      if (data.success) {
        setExistingDocuments(data.documents);
      }
      fetchUsageStats();
    } catch (err: any) {
      setDocsError(err.message || 'Failed to fetch documents');
    } finally {
      setIsLoadingDocs(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [isAuthenticated, selectedProjectId]);

  useEffect(() => {
    if (uploadState.status === 'success') {
      fetchDocuments();
    }
  }, [uploadState.status]);

  // 6. ADD DEBUG SAFETY (IMPORTANT)
  useEffect(() => {
    console.log({
      isLoading,
      isAuthenticated,
      isUploading,
      mode: activeTab
    });
  }, [isLoading, isAuthenticated, isUploading, activeTab]);

  // 7. FAIL-SAFE RESET
  useEffect(() => {
    if (!isLoading && isUploading) {
      setUploadState(prev => ({ ...prev, status: 'idle', error: 'Upload was reset.' }));
    }
  }, [isLoading]);

  // 2. SAFE REDIRECT USING useEffect
  useEffect(() => {
    if (!isLoading && !isAuthenticated && !hasRedirected.current) {
      hasRedirected.current = true;
      router.replace('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  // 3. SAFE RENDERING (NO SIDE EFFECTS)
  if (isLoading) {
    return (
      <div className="flex justify-center items-center p-24">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <span className="ml-3 text-slate-500 font-medium">Loading...</span>
      </div>
    );
  }

  // 7. PROTECT /upload STRICTLY
  if (!isAuthenticated || !user) {
    // Return the EXACT pattern requested while still providing the login button
    // in case the browser blocks the automatic redirect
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

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setSelectedFiles(Array.from(e.target.files));
    }
  };

  const handleClearFile = () => {
    setSelectedFiles([]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const startProcessing = async () => {
    if (!selectedProjectId) {
      setUploadState(prev => ({ ...prev, error: 'Please select a project first.' }));
      return;
    }
    if (activeTab === 'file' && selectedFiles.length === 0) return;
    if (activeTab === 'text' && !pastedText.trim()) return;
    if (activeTab === 'doc-url' && !docUrl.trim()) return;
    if (activeTab === 'website-url' && !websiteUrl.trim()) return;
    if (activeTab === 'database-url' && (!dbUrl.trim() || !dbUsername.trim() || !dbPassword.trim())) return;
    
    // Client-side upload limit verification
    if (usageStats && usageStats.mb_limit && usageStats.mb_limit !== -1) {
      let incomingSize = 0;
      if (activeTab === 'file') {
        incomingSize = selectedFiles.reduce((acc, f) => acc + f.size, 0);
      } else if (activeTab === 'text') {
        incomingSize = new Blob([pastedText]).size;
      }
      
      const currentSize = usageStats.total_document_size || 0;
      const limitBytes = usageStats.mb_limit * 1024 * 1024;
      if (currentSize + incomingSize > limitBytes) {
        setIsLimitModalOpen(true);
        return;
      }
    }

    setUploadState({

      status: 'uploading',
      progress: 0,
      steps: INITIAL_STEPS.map(s => ({ ...s, status: 'pending' })),
      error: null
    });

    try {
      setUploadState(prev => {
        const nextSteps = prev.steps.map(step => ({ ...step }));
        nextSteps[0].status = 'in-progress';
        return { ...prev, steps: nextSteps, progress: 10 };
      });

      const token = document.cookie.split('; ').find(row => row.startsWith('access_token='))?.split('=')[1] || '';
      let documentIds: string[] = [];

      if (activeTab === 'file') {
        const formData = new FormData();
        formData.append('project_id', selectedProjectId);
        
        selectedFiles.forEach(f => {
          formData.append('files', f);
        });

        const response = await fetch('http://localhost:8000/api/v1/documents/upload', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          },
          body: formData
        });

        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.error?.message || err.detail || 'Upload failed');
        }

        const data = await response.json();
        documentIds = data.document_ids;
      } else if (activeTab === 'text') {
        const response = await fetch('http://localhost:8000/api/v1/documents/paste', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            content: pastedText,
            project_id: selectedProjectId
          })
        });

        if (!response.ok) {
          const err = await response.json();
          throw new Error(err.error?.message || err.detail || 'Paste upload failed');
        }

        const data = await response.json();
        documentIds = [data.document_id];
      } else if (activeTab === 'doc-url' || activeTab === 'website-url' || activeTab === 'database-url') {
        let endpoint = 'http://localhost:8000/api/v1/documents/url';
        let body: any = {
          project_id: selectedProjectId,
        };

        if (activeTab === 'doc-url') {
          body.url = docUrl;
          body.url_type = 'document';
        } else if (activeTab === 'website-url') {
          body.url = websiteUrl;
          body.url_type = 'website';
        } else if (activeTab === 'database-url') {
          endpoint = 'http://localhost:8000/api/v1/documents/database';
          body.db_url = dbUrl;
          body.username = dbUsername;
          body.password = dbPassword;
          if (dbSelectionMode === 'specific' && specificTable.trim()) {
            body.specific_table = specificTable.trim();
          }
        }

        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify(body)
        });

        if (!response.ok) {
          if (activeTab === 'database-url' && response.status === 400) {
            throw new Error('Incorrect password or username for the given database URL.');
          }
          const err = await response.json();
          throw new Error(err.error?.message || err.detail || 'URL upload failed');
        }

        const data = await response.json();
        documentIds = [data.document_id];
      }

      const primaryDocumentId = documentIds[0];

      // Start simulating pipeline while polling
      let currentStepIndex = 1; // 0 (upload) is done
      
      setUploadState(prev => {
        const nextSteps = prev.steps.map(step => ({ ...step }));
        nextSteps[0].status = 'done';
        nextSteps[1].status = 'in-progress';
        return { ...prev, steps: nextSteps, progress: 30 };
      });

      // Poll status every 2 seconds
      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await fetch(`http://localhost:8000/api/v1/documents/${primaryDocumentId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
          });
          const statusData = await statusRes.json();

          if (statusData.status === 'completed') {
            clearInterval(pollInterval);
            setUploadState(prev => {
              const nextSteps = prev.steps.map(step => ({ ...step, status: 'done' as const }));
              return { ...prev, status: 'success', progress: 100, steps: nextSteps };
            });
            window.dispatchEvent(new Event('usageUpdated'));
            // Clear inputs upon success without redirecting or hard-refreshing
            if (activeTab === 'file') {

              setSelectedFiles([]);
              if (fileInputRef.current) fileInputRef.current.value = '';
            } else if (activeTab === 'text') {
              setPastedText('');
            } else if (activeTab === 'doc-url') {
              setDocUrl('');
            } else if (activeTab === 'website-url') {
              setWebsiteUrl('');
            } else if (activeTab === 'database-url') {
              setDbUrl('');
              setDbUsername('');
              setDbPassword('');
              setDbSelectionMode('all');
              setSpecificTable('');
            }
          } else if (statusData.status === 'failed') {
            clearInterval(pollInterval);
            setUploadState(prev => ({ ...prev, status: 'error', error: 'Processing failed on the server.' }));
          } else {
            // Just advance simulation visually
            setUploadState(prev => {
              const nextSteps = prev.steps.map(step => ({ ...step }));
              if (currentStepIndex < nextSteps.length - 1) {
                nextSteps[currentStepIndex].status = 'done';
                currentStepIndex++;
                nextSteps[currentStepIndex].status = 'in-progress';
              }
              const newProg = prev.progress + 15;
              return { ...prev, steps: nextSteps, progress: newProg > 95 ? 95 : newProg };
            });
          }
        } catch (e) {
          // ignore poll errors and keep trying
        }
      }, 2000);

    } catch (error: any) {
      const isLimitError = error.message && (
        error.message.toLowerCase().includes('limit exceeded') ||
        error.message.toLowerCase().includes('too big')
      );
      if (isLimitError) {
        setIsLimitModalOpen(true);
      }
      setUploadState(prev => ({
        ...prev,
        status: 'error',
        error: error.message || 'An error occurred during upload'
      }));
    }
  };

  const handleDeleteDocument = async (id: string) => {
    setIsDeleting(true);
    try {
      const token = document.cookie.split('; ').find(row => row.startsWith('access_token='))?.split('=')[1] || '';
      const response = await fetch(`http://localhost:8000/api/v1/documents/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to delete document');
      }
      
      setExistingDocuments(prev => prev.filter(d => d.id !== id));
      setDocumentToDelete(null);
      window.dispatchEvent(new Event('usageUpdated'));
    } catch (error) {

      console.error(error);
      alert('Unable to delete document');
    } finally {
      setIsDeleting(false);
    }
  };

  const canProcess = !!selectedProjectId && (
    (activeTab === 'file' && selectedFiles.length > 0) || 
    (activeTab === 'text' && pastedText.trim().length > 0) ||
    (activeTab === 'doc-url' && docUrl.trim().length > 0) ||
    (activeTab === 'website-url' && websiteUrl.trim().length > 0) ||
    (activeTab === 'database-url' && 
      dbUrl.trim().length > 0 && 
      dbUsername.trim().length > 0 && 
      dbPassword.trim().length > 0 &&
      (dbSelectionMode !== 'specific' || specificTable.trim().length > 0)
    )
  );

  if (!selectedProjectId) {
    return (
      <div className="w-full py-12 flex flex-col items-center justify-center min-h-[80vh]">
        <div className="w-full max-w-md text-center space-y-6">
          <div className="bg-slate-100 dark:bg-slate-800 w-20 h-20 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-sm border border-slate-200 dark:border-slate-700">
            <Database className="w-10 h-10 text-indigo-600 dark:text-indigo-400" />
          </div>
          
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Welcome to MakeRAG</h1>
            <p className="text-slate-500 dark:text-slate-400">
              Get started by creating a project to store and manage your documents for AI chat and search.
            </p>
          </div>

          <div className="pt-4">
            <Button 
              onClick={() => setIsCreateModalOpen(true)}
              className="w-full py-6 text-base font-medium rounded-xl shadow-sm hover:shadow-md transition-all flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              <FolderPlus className="w-5 h-5" />
              Create Your First Project
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 w-full">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Upload Document</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Upload files or paste text to ingest into your RAG pipeline.</p>
      </div>

      {uploadState.error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 p-4 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
          <p className="text-sm font-medium">{uploadState.error}</p>
        </div>
      )}

      <Card>
        <div className="flex border-b border-border">
          <button
            onClick={() => setActiveTab('file')}
            disabled={isUploading}
            className={`flex-1 py-4 text-sm font-medium transition-colors ${activeTab === 'file' ? 'text-indigo-600 border-b-2 border-indigo-600 dark:text-indigo-400 dark:border-indigo-400' : 'text-slate-500 hover:text-foreground'} disabled:opacity-50`}
          >
            Upload File
          </button>
          <button
            onClick={() => setActiveTab('text')}
            disabled={isUploading}
            className={`flex-1 py-4 text-sm font-medium transition-colors ${activeTab === 'text' ? 'text-indigo-600 border-b-2 border-indigo-600 dark:text-indigo-400 dark:border-indigo-400' : 'text-slate-500 hover:text-foreground'} disabled:opacity-50`}
          >
            Paste Text
          </button>
          <button
            onClick={() => setActiveTab('doc-url')}
            disabled={isUploading}
            className={`flex-1 py-4 text-sm font-medium transition-colors ${activeTab === 'doc-url' ? 'text-indigo-600 border-b-2 border-indigo-600 dark:text-indigo-400 dark:border-indigo-400' : 'text-slate-500 hover:text-foreground'} disabled:opacity-50`}
          >
            Doc URL
          </button>
          <button
            onClick={() => setActiveTab('website-url')}
            disabled={isUploading}
            className={`flex-1 py-4 text-sm font-medium transition-colors ${activeTab === 'website-url' ? 'text-indigo-600 border-b-2 border-indigo-600 dark:text-indigo-400 dark:border-indigo-400' : 'text-slate-500 hover:text-foreground'} disabled:opacity-50`}
          >
            Website URL
          </button>
          <button
            onClick={() => setActiveTab('database-url')}
            disabled={isUploading}
            className={`flex-1 py-4 text-sm font-medium transition-colors ${activeTab === 'database-url' ? 'text-indigo-600 border-b-2 border-indigo-600 dark:text-indigo-400 dark:border-indigo-400' : 'text-slate-500 hover:text-foreground'} disabled:opacity-50`}
          >
            Database URL
          </button>
        </div>
        
        <CardContent className="p-6">
          {activeTab === 'file' ? (
            <div key="tab-file" className="space-y-4">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileSelect}
                accept=".pdf,.txt,.docx,.md"
                multiple
                disabled={isUploading}
                className="hidden"
              />
              
              {selectedFiles.length === 0 ? (
                <div 
                  onClick={() => !isUploading && fileInputRef.current?.click()}
                  className={`border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-6 sm:p-12 text-center transition-colors group ${isUploading ? 'opacity-50 cursor-not-allowed' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:border-indigo-400 cursor-pointer'}`}
                >
                  <div className="bg-indigo-50 dark:bg-indigo-900/30 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:scale-110 transition-transform">
                    <UploadCloud className="w-8 h-8 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-1">Click or drag files to this area to upload</h3>
                  <p className="text-sm text-slate-500">Support for a single or bulk upload. Strictly prohibit from uploading company data or other band files.</p>
                  <p className="text-xs text-slate-400 mt-4">Accepted formats: PDF, TXT, DOCX, MD</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {selectedFiles.map((file, idx) => (
                    <div key={idx} className="border border-border rounded-xl p-4 flex items-center justify-between bg-slate-50 dark:bg-slate-900">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="p-2 bg-indigo-100 dark:bg-indigo-900/50 rounded-lg flex-shrink-0">
                          <FileText className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-sm text-foreground truncate">{file.name}</p>
                          <p className="text-xs text-slate-500">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                        </div>
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-end mt-2">
                    <button onClick={handleClearFile} className="text-sm text-red-500 hover:text-red-700 font-medium disabled:opacity-50" disabled={isUploading}>
                      Clear all
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : activeTab === 'text' ? (
            <div key="tab-text" className="space-y-4">
              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder="Paste your document text here..."
                disabled={isUploading}
                className="w-full h-48 p-4 rounded-xl border border-border bg-background text-foreground focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none text-sm disabled:opacity-50"
              />
            </div>
          ) : activeTab === 'doc-url' ? (
            <div key="tab-doc-url" className="space-y-4">
              <input
                type="url"
                value={docUrl || ''}
                onChange={(e) => setDocUrl(e.target.value)}
                placeholder="https://example.com/document.pdf"
                disabled={isUploading}
                className="w-full p-4 rounded-xl border border-border bg-background text-foreground focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm disabled:opacity-50"
              />
              <p className="text-xs text-slate-500">Provide a direct URL to a document (PDF, TXT, DOCX).</p>
            </div>
          ) : activeTab === 'website-url' ? (
            <div key="tab-website-url" className="space-y-4">
              <input
                type="url"
                value={websiteUrl || ''}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://example.com/article"
                disabled={isUploading}
                className="w-full p-4 rounded-xl border border-border bg-background text-foreground focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm disabled:opacity-50"
              />
              <p className="text-xs text-slate-500">Provide a website URL to extract text content (max 20 links crawled).</p>
            </div>
          ) : (
            <div key="tab-database-url" className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Database URL</label>
                <input
                  type="text"
                  value={dbUrl || ''}
                  onChange={(e) => setDbUrl(e.target.value)}
                  placeholder="e.g., mysql://localhost:3306/dbname or postgresql://localhost:5432/dbname"
                  disabled={isUploading}
                  autoComplete="off"
                  className="w-full p-4 rounded-xl border border-border bg-background text-foreground focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm disabled:opacity-50"
                />
              </div>
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Username</label>
                  <input
                    type="text"
                    value={dbUsername || ''}
                    onChange={(e) => setDbUsername(e.target.value)}
                    placeholder="Database Username"
                    disabled={isUploading}
                    autoComplete="off"
                    className="w-full p-4 rounded-xl border border-border bg-background text-foreground focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm disabled:opacity-50"
                  />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Password</label>
                  <input
                    type="password"
                    value={dbPassword || ''}
                    onChange={(e) => setDbPassword(e.target.value)}
                    placeholder="Database Password"
                    disabled={isUploading}
                    autoComplete="new-password"
                    className="w-full p-4 rounded-xl border border-border bg-background text-foreground focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm disabled:opacity-50"
                  />
                </div>
              </div>
              
              <div className="space-y-2 pt-2 border-t border-border">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Data Selection Mode</label>
                <div className="flex items-center gap-6">
                  <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700 dark:text-slate-300">
                    <input
                      type="radio"
                      name="dbSelectionMode"
                      value="all"
                      checked={dbSelectionMode === 'all'}
                      onChange={() => setDbSelectionMode('all')}
                      disabled={isUploading}
                      className="w-4 h-4 text-indigo-600 border-slate-300 focus:ring-indigo-500"
                    />
                    <span>All Tables</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-700 dark:text-slate-300">
                    <input
                      type="radio"
                      name="dbSelectionMode"
                      value="specific"
                      checked={dbSelectionMode === 'specific'}
                      onChange={() => setDbSelectionMode('specific')}
                      disabled={isUploading}
                      className="w-4 h-4 text-indigo-600 border-slate-300 focus:ring-indigo-500"
                    />
                    <span>Specific Table Only</span>
                  </label>
                </div>
              </div>

              {dbSelectionMode === 'specific' && (
                <div className="space-y-1 transition-all duration-200">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">Specific Table Name</label>
                  <input
                    type="text"
                    value={specificTable}
                    onChange={(e) => setSpecificTable(e.target.value)}
                    placeholder="e.g., users or portfolio_profile"
                    disabled={isUploading}
                    className="w-full p-4 rounded-xl border border-border bg-background text-foreground focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-sm disabled:opacity-50"
                  />
                </div>
              )}

              <p className="text-xs text-slate-500 font-medium">Provide connection details to sync database content. Your credentials are only used temporarily for extraction.</p>
            </div>
          )}

          <div className="mt-6 flex justify-end">
            <Button onClick={startProcessing} disabled={!canProcess || isUploading} className="w-full sm:w-auto min-w-[140px]">
              {isUploading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Processing...
                </>
              ) : 'Process Document'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Processing Pipeline Card */}
      {(isUploading || uploadState.progress > 0) && (
        <Card className="overflow-hidden border-indigo-100 dark:border-indigo-900/50 shadow-lg shadow-indigo-100/20 dark:shadow-none">
          <div className="bg-indigo-50 dark:bg-indigo-900/20 px-6 py-4 border-b border-indigo-100 dark:border-indigo-900/50">
            <h3 className="font-semibold text-indigo-900 dark:text-indigo-300">Processing Pipeline</h3>
          </div>
          <CardContent className="p-6">
            <div className="mb-8">
              <div className="flex justify-between text-sm font-medium mb-2">
                <span className="text-foreground">Overall Progress</span>
                <span className="text-indigo-600 dark:text-indigo-400">{Math.round(uploadState.progress)}%</span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-2.5 overflow-hidden">
                <div 
                  className="bg-indigo-600 h-2.5 rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${uploadState.progress}%` }}
                ></div>
              </div>
            </div>

            <div className="space-y-4">
              {uploadState.steps.map((step, idx) => (
                <div key={step.id} className="flex items-center gap-4 relative">
                  {idx !== uploadState.steps.length - 1 && (
                    <div className="absolute left-[11px] top-[24px] bottom-[-16px] w-[2px] bg-slate-100 dark:bg-slate-800" />
                  )}
                  
                  <div className="relative z-10 bg-card">
                    {step.status === 'done' ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                    ) : step.status === 'in-progress' ? (
                      <div className="w-6 h-6 relative flex items-center justify-center">
                        <Loader2 className="w-6 h-6 text-indigo-600 dark:text-indigo-400 animate-spin absolute" />
                      </div>
                    ) : (
                      <Circle className="w-6 h-6 text-slate-300 dark:text-slate-600" />
                    )}
                  </div>
                  
                  <div>
                    <p className={`text-sm font-medium ${step.status === 'done' ? 'text-foreground' : step.status === 'in-progress' ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-500'}`}>
                      {step.name}
                    </p>
                    <p className="text-xs text-slate-400">
                      {step.status === 'done' ? 'Completed' : step.status === 'in-progress' ? 'Processing...' : 'Waiting'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {existingDocuments.length > 0 && (
        <Card>
          <div className="bg-slate-50 dark:bg-slate-900/20 px-6 py-4 border-b border-border">
            <h3 className="font-semibold text-foreground">Previously Uploaded Documents</h3>
          </div>
          <CardContent className="p-0">
            <div className="divide-y divide-border">
              {existingDocuments.map((doc) => (
                <div key={doc.id} className="p-4 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="p-2 bg-indigo-100 dark:bg-indigo-900/50 rounded-lg flex-shrink-0">
                      <FileText className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm text-foreground truncate">{doc.file_name}</p>
                      <div className="flex items-center gap-2 text-xs text-slate-500 mt-1 flex-wrap">
                        <span>{(doc.file_size / 1024 / 1024).toFixed(2)} MB</span>
                        <span>•</span>
                        <span>{doc.created_at ? new Date(doc.created_at).toLocaleDateString() : 'Unknown Date'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-4">
                    <div>
                      {doc.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      ) : doc.status === 'failed' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
                          <AlertCircle className="w-3.5 h-3.5" />
                          Failed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Processing
                        </span>
                      )}
                    </div>
                    <button 
                      onClick={(e) => { e.stopPropagation(); setDocumentToDelete(doc.id); }}
                      className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-lg transition-colors focus:outline-none"
                      title="Delete document"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {docsError && (
        <div className="text-sm text-red-500 flex justify-end">
          <button onClick={fetchDocuments} className="hover:underline flex items-center gap-1">
             <AlertCircle className="w-4 h-4" /> Retry loading documents
          </button>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {documentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-background border border-border rounded-xl shadow-lg w-full max-w-sm p-6 space-y-4">
            <h3 className="text-lg font-bold text-foreground">Delete Document</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">Are you sure you want to delete this document?</p>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setDocumentToDelete(null)} disabled={isDeleting}>Cancel</Button>
              <Button className="bg-red-600 hover:bg-red-700 text-white" onClick={() => handleDeleteDocument(documentToDelete)} disabled={isDeleting}>
                {isDeleting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
                Delete
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Limit Exceeded Modal */}
      {isLimitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-background border border-border rounded-2xl shadow-2xl w-full max-w-md p-6 sm:p-8 space-y-6 relative overflow-hidden">
            
            {/* Header / Accent Icon */}
            <div className="flex gap-4 items-start">
              <div className="p-3 bg-amber-50 dark:bg-amber-900/30 rounded-2xl text-amber-600 dark:text-amber-400">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1 flex-1">
                <h3 className="text-xl font-bold text-foreground">Storage Limit Exceeded</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  You have exceeded the storage limit allowed for your current workspace plan.
                </p>
              </div>
            </div>

            {/* Current Limit Stats */}
            {usageStats && (
              <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl p-4 border border-border flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Current Usage</p>
                  <p className="text-sm font-semibold text-foreground mt-0.5">
                    {((usageStats.total_document_size || 0) / 1024 / 1024).toFixed(2)} MB of {usageStats.mb_limit} MB
                  </p>
                </div>
                <div className="px-2.5 py-1 bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 rounded-full text-xs font-semibold uppercase tracking-wider capitalize">
                  {usageStats.plan} plan
                </div>
              </div>
            )}

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Upgrade your workspace to the Pro or Max plan to increase your document size limits and upload more content.
            </p>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row justify-end gap-3 pt-2">
              <Button 
                variant="outline" 
                onClick={() => setIsLimitModalOpen(false)}
                className="w-full sm:w-auto"
              >
                Close
              </Button>
              <Button 
                onClick={() => {
                  setIsLimitModalOpen(false);
                  setIsUpgradeModalOpen(true);
                }}
                className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium flex items-center justify-center gap-2 w-full sm:w-auto"
              >
                <Sparkles className="w-4 h-4" />
                Upgrade Plan
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Pricing Upgrade Modal */}
      <UpgradeModal 
        isOpen={isUpgradeModalOpen} 
        onClose={() => setIsUpgradeModalOpen(false)} 
      />

    </div>
  );
}
