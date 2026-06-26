import * as React from 'react';
import { ErrorInfo, ReactNode } from 'react';

interface Props { children: ReactNode; }
interface State { hasError: boolean; }

export class ErrorBoundary extends React.Component<Props, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(_: Error): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center h-screen p-8 text-center bg-slate-50">
          <h2 className="text-2xl font-black text-slate-900">Что-то пошло не так</h2>
          <p className="mt-2 text-slate-600">Приложение столкнулось с непредвиденной ошибкой.</p>
          <button 
            onClick={() => window.location.reload()} 
            className="mt-6 bg-slate-900 text-white px-6 py-3 rounded-2xl font-black hover:bg-slate-800 transition-all"
          >
            Перезагрузить приложение
          </button>
        </div>
      );
    }
    return (this as any).props.children;
  }
}
