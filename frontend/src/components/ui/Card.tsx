import React from 'react';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  className?: string;
}

export function Card({ children, className = '', ...props }: CardProps) {
  return (
    <div 
      className={`bg-card text-card-foreground rounded-2xl shadow-xl shadow-slate-200/50 dark:shadow-none border border-border ${className}`} 
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="p-6 pb-4">
      <h3 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h3>
      {description && <p className="text-sm text-slate-500 mt-1.5">{description}</p>}
    </div>
  );
}

export function CardContent({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <div className={`p-6 pt-0 ${className}`}>{children}</div>;
}
