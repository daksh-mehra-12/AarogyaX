import * as React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface ErrorBoundaryState {
  hasError: boolean;
  title: string;
  message: string;
}

function parseErrorMessage(error: unknown): { title: string; message: string } {
  const raw = error instanceof Error ? error.message : String(error || "");
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && "operationType" in parsed && "error" in parsed) {
      const isPermission = String(parsed.error).toLowerCase().includes("permission");
      return {
        title: isPermission ? "Cloud Sync Permission Denied" : "Cloud Database Error",
        message: isPermission
          ? "Your account does not have permission for this cloud record operation. Please sign in again with your authorized clinician Google account."
          : String(parsed.error),
      };
    }
  } catch {
    // Not a structured FirestoreErrorInfo JSON payload
  }

  return {
    title: "Application Error",
    message: raw || "An unexpected error occurred while rendering this clinical workspace.",
  };
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      title: "Application Error",
      message: "",
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const { title, message } = parseErrorMessage(error);
    return { hasError: true, title, message };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error("Unhandled UI error caught by ErrorBoundary:", error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, title: "", message: "" });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-slate-950 text-slate-100 p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-500/30 bg-slate-900/90 p-6 shadow-2xl space-y-4 text-center">
          <div className="mx-auto h-12 w-12 rounded-full bg-rose-500/15 border border-rose-500/40 flex items-center justify-center">
            <AlertTriangle className="h-6 w-6 text-rose-400" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-white">{this.state.title}</h1>
            <p className="text-xs text-slate-300 leading-relaxed">{this.state.message}</p>
          </div>
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-500 hover:bg-teal-400 text-slate-950 font-semibold text-xs px-4 py-2.5 transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reload Workspace
          </button>
        </div>
      </div>
    );
  }
}
