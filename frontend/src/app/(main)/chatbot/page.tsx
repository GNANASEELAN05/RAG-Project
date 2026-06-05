'use client';

import { useState } from 'react';
import ChatbotHeader from '@/components/chatbot/chatbot-header';
import ProjectSelectorCard from '@/components/chatbot/project-selector-card';
import AppearanceCard from '@/components/chatbot/appearance-card';
import RagSettingsCard from '@/components/chatbot/rag-settings-card';
import EmbedCodeCard from '@/components/chatbot/embed-code-card';
import ChatbotPreviewCard from '@/components/chatbot/chatbot-preview-card';
import HowToUseCard from '@/components/chatbot/how-to-use-card';
import { useProjectStore } from '@/hooks/useProjectStore';
import { apiKeyService, ApiKey } from '@/services/api-keys';
import { useEffect } from 'react';
import { usePersistedSettings } from '@/hooks/useSettingsStore';

export default function ChatbotPage() {
  const { selectedProjectId } = useProjectStore();
  const [activeKey, setActiveKey] = useState<ApiKey | null>(null);
  const { settings } = usePersistedSettings();

  useEffect(() => {
    if (selectedProjectId) {
      apiKeyService.getActiveApiKey(selectedProjectId).then(setActiveKey);
    } else {
      setActiveKey(null);
    }
  }, [selectedProjectId]);

  // Appearance state
  const [title, setTitle] = useState('AI Assistant');
  const [placeholder, setPlaceholder] = useState('Ask me anything...');
  const [welcomeMessage, setWelcomeMessage] = useState('Hello! How can I help you today?');
  const [primaryColor, setPrimaryColor] = useState('#8b5cf6');
  const [width, setWidth] = useState(400);
  const [height, setHeight] = useState(600);

  // RAG Settings state
  const [searchMode, setSearchMode] = useState('vector');
  const [contextChunks, setContextChunks] = useState(5);
  const [temperature, setTemperature] = useState(0.7);

  // Sync settings when store hydrates
  useEffect(() => {
    if (settings) {
      setSearchMode('vector');
      setContextChunks(settings.topK);
      setTemperature(settings.temperature);
    }
  }, [settings]);

  return (
    <div className="space-y-8">
      <ChatbotHeader />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column */}
        <div className="lg:col-span-5 space-y-8">
          <ProjectSelectorCard activeKey={activeKey} />
          <AppearanceCard
            title={title} setTitle={setTitle}
            placeholder={placeholder} setPlaceholder={setPlaceholder}
            welcomeMessage={welcomeMessage} setWelcomeMessage={setWelcomeMessage}
            primaryColor={primaryColor} setPrimaryColor={setPrimaryColor}
            width={width} setWidth={setWidth}
            height={height} setHeight={setHeight}
          />
          <RagSettingsCard
            searchMode={searchMode} setSearchMode={setSearchMode}
            contextChunks={contextChunks} setContextChunks={setContextChunks}
            temperature={temperature} setTemperature={setTemperature}
          />
        </div>

        {/* Right Column */}
        <div className="lg:col-span-7 space-y-8">
          <EmbedCodeCard
            title={title} placeholder={placeholder} welcomeMessage={welcomeMessage}
            primaryColor={primaryColor} width={width} height={height}
            searchMode={searchMode} contextChunks={contextChunks} temperature={temperature}
            activeKey={activeKey}
          />
          <ChatbotPreviewCard
            title={title} placeholder={placeholder} welcomeMessage={welcomeMessage}
            primaryColor={primaryColor}
          />
          <HowToUseCard />
        </div>
      </div>
    </div>
  );
}
