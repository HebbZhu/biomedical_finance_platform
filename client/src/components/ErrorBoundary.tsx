import React, { Component, ErrorInfo, ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-background p-4 text-center">
          <div className="bg-destructive/10 p-6 rounded-full mb-6">
            <AlertTriangle className="w-12 h-12 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold mb-2">出错了</h1>
          <p className="text-muted-foreground max-w-md mb-6">
            抱歉，应用程序遇到了一些问题。我们已经记录了这个错误。
            <br />
            <span className="text-xs font-mono mt-2 block bg-muted p-2 rounded text-left overflow-auto max-h-32">
              {this.state.error?.message}
            </span>
          </p>
          <div className="flex gap-4">
            <Button onClick={this.handleReload} variant="default">
              <RefreshCw className="w-4 h-4 mr-2" />
              刷新页面
            </Button>
            <Button
              onClick={() => (window.location.href = "/")}
              variant="outline"
            >
              返回首页
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
