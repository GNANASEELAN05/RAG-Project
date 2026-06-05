export default function HowToUseCard() {
  return (
    <div className="bg-card border border-border rounded-2xl p-6 shadow-sm">
      <h2 className="font-semibold text-foreground mb-6">How to Use</h2>
      
      <div className="space-y-4">
        <div className="flex gap-3">
          <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center justify-center flex-shrink-0 text-sm font-medium">
            1
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Select your project and create an API key (if you haven't already)
          </p>
        </div>
        
        <div className="flex gap-3">
          <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center justify-center flex-shrink-0 text-sm font-medium">
            2
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Customize the appearance and RAG settings
          </p>
        </div>
        
        <div className="flex gap-3">
          <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center justify-center flex-shrink-0 text-sm font-medium">
            3
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Copy the iframe code and paste it into your website's HTML
          </p>
        </div>
        
        <div className="flex gap-3">
          <div className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center justify-center flex-shrink-0 text-sm font-medium">
            4
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Your visitors can now chat with your documents!
          </p>
        </div>
      </div>
    </div>
  );
}
