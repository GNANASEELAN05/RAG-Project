'use client';

import { useState, useEffect } from 'react';
import ApiKeysHeader from '@/components/api-keys/api-keys-header';
import ProjectSelectorCard from '@/components/api-keys/project-selector-card';
import CreateApiKeyCard from '@/components/api-keys/create-api-key-card';
import ApiKeysListCard from '@/components/api-keys/api-keys-list-card';
import UsageExampleCard from '@/components/api-keys/usage-example-card';
import { useProjectStore } from '@/hooks/useProjectStore';
import { apiKeyService, ApiKey } from '@/services/api-keys';

export default function ApiKeysPage() {
  const { selectedProjectId } = useProjectStore();
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isDeletingId, setIsDeletingId] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<{ name: string; key: string } | null>(null);

  useEffect(() => {
    if (selectedProjectId) {
      fetchApiKeys();
      setNewKey(null); // Clear new key when switching projects
    } else {
      setApiKeys([]);
    }
  }, [selectedProjectId]);

  const fetchApiKeys = async () => {
    if (!selectedProjectId) return;
    const keys = await apiKeyService.getProjectApiKeys(selectedProjectId);
    setApiKeys(keys);
  };

  const handleCreateKey = async (name: string) => {
    if (!selectedProjectId) return;
    setIsCreating(true);
    try {
      const newCreatedKey = await apiKeyService.createApiKey(selectedProjectId, name);
      setApiKeys([...apiKeys, newCreatedKey]);
      setNewKey({ name: newCreatedKey.name, key: newCreatedKey.key });
    } catch (error) {
      console.error('Failed to create API key:', error);
      alert('Failed to create API key');
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteKey = async (id: string) => {
    setIsDeletingId(id);
    try {
      await apiKeyService.deleteApiKey(id);
      setApiKeys(apiKeys.filter(k => k.id !== id));
      if (newKey && newKey.name === apiKeys.find(k => k.id === id)?.name) {
        setNewKey(null); // If they deleted the new key, hide the display
      }
    } catch (error) {
      console.error('Failed to delete API key:', error);
      alert('Failed to delete API key');
    } finally {
      setIsDeletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <ApiKeysHeader />

      <div className="flex flex-col gap-8 w-full">
        <ProjectSelectorCard />
        <CreateApiKeyCard onCreateKey={handleCreateKey} isLoading={isCreating} />
        <ApiKeysListCard 
          apiKeys={apiKeys} 
          onDeleteKey={handleDeleteKey} 
          isDeletingId={isDeletingId} 
          newKey={newKey}
        />
        <UsageExampleCard />
      </div>
    </div>
  );
}
