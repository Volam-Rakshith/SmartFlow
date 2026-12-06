import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { track } from '../evolve/stats';
import { isChunkLoadError, reloadForUpdate } from '../lib/chunkReload';
import { BRAND } from '../config/branding';

interface Props { children: ReactNode; name?: string; resetKey?: unknown }
interface State { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };
  static getDerivedStateFromError(error: Error): State { return { error }; }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[${this.props.name ?? 'app'}]`, error, info.componentStack);
    track('error', 'ui-crash');
  }
  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    if (isChunkLoadError(this.state.error)) {
      return (
        <div role="alert" className="m-4 rounded-xl border border-neutral-200 bg-white p-4 text-sm text-neutral-800 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-200">
          <div className="font-semibold">A newer version of {BRAND.name} is available.</div>
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">This page couldn’t load because the app was updated while it was open (or you’re offline). Your projects are saved on this device.</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => reloadForUpdate(true)} className="rounded-lg bg-accent-600 px-3 py-1.5 text-[13px] font-medium text-on-accent hover:bg-accent-700">Reload to update</button>
            <button onClick={() => { this.setState({ error: null }); window.location.hash = '#/'; }} className="rounded-lg border border-neutral-200 px-3 py-1.5 text-[13px] font-medium dark:border-neutral-700">Go to dashboard</button>
          </div>
        </div>
      );
    }
    return (
      <div role="alert" className="m-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
        <div className="font-semibold">Something went wrong in {this.props.name ?? 'this view'}.</div>
        <p className="mt-1">Your projects are stored safely on this device. You can try again or go back to the dashboard.</p>
        <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded bg-white/60 p-2 font-mono text-xs dark:bg-black/30">{this.state.error.message}</pre>
        <div className="mt-3 flex gap-2">
          <button className="rounded-lg bg-red-600 px-3 py-1.5 font-medium text-white" onClick={() => this.setState({ error: null })}>Try again</button>
          <button className="rounded-lg border border-red-300 px-3 py-1.5 font-medium dark:border-red-800" onClick={() => { window.location.hash = '/'; this.setState({ error: null }); }}>Go to dashboard</button>
        </div>
      </div>
    );
  }
}
