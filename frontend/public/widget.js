(function() {
  if (document.getElementById('makerag-widget-container')) return;

  const config = window.MakeRAGConfig || {};
  if (!config.apiKey) {
    console.error('MakeRAG Widget: Missing API Key in config.');
    return;
  }

  const PRIMARY_COLOR = config.primaryColor || '#8b5cf6';
  const TITLE = encodeURIComponent(config.title || 'AI Assistant');
  const PLACEHOLDER = encodeURIComponent(config.placeholder || 'Ask me anything...');
  const WELCOME_MESSAGE = encodeURIComponent(config.welcomeMessage || 'Hello! How can I help you today?');
  const BASE_URL = 'http://localhost:3000'; // Change to production URL for prod

  // Inject CSS
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `${BASE_URL}/widget.css`; 
  document.head.appendChild(link);

  // Container
  const container = document.createElement('div');
  container.id = 'makerag-widget-container';
  container.className = 'makerag-closed';
  
  // Custom styles for dynamic colors
  const style = document.createElement('style');
  style.textContent = `
    .makerag-fab { background-color: ${PRIMARY_COLOR}; }
  `;
  document.head.appendChild(style);

  // HTML Structure
  container.innerHTML = `
    <div class="makerag-iframe-container">
      <iframe 
        src="${BASE_URL}/widget/chat/${config.apiKey}?title=${TITLE}&placeholder=${PLACEHOLDER}&welcomeMessage=${WELCOME_MESSAGE}&color=${encodeURIComponent(PRIMARY_COLOR)}"
        class="makerag-iframe"
        frameborder="0"
      ></iframe>
    </div>
    <button class="makerag-fab">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
      </svg>
      <svg class="makerag-close-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
      </svg>
    </button>
  `;

  document.body.appendChild(container);

  // Logic
  const fab = container.querySelector('.makerag-fab');

  const toggleChat = () => {
    container.classList.toggle('makerag-closed');
  };

  fab.addEventListener('click', toggleChat);

})();
