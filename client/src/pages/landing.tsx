import { useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Rocket } from "lucide-react";

export default function Landing() {
  const { isAuthenticated, isLoading } = useAuth();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      setLocation("/dashboard");
    }
  }, [isAuthenticated, isLoading, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Caricamento...</div>
      </div>
    );
  }

  if (isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-8">
      <div className="max-w-md w-full space-y-8 text-center">
        <div className="flex justify-center">
          <div className="w-24 h-24 bg-primary/10 rounded-2xl flex items-center justify-center">
            <Rocket className="w-12 h-12 text-primary" />
          </div>
        </div>

        <div className="space-y-3">
          <h1 className="text-4xl font-bold tracking-tight">TeamUpp</h1>
          <p className="text-lg text-muted-foreground">
            Task Planning & Team Collaboration
          </p>
        </div>

        <div className="pt-8">
          <Button
            size="lg"
            className="w-full"
            onClick={() => setLocation("/login")}
            data-testid="button-login-register"
          >
            Login / Registrati
          </Button>
        </div>

        <p className="text-sm text-muted-foreground pt-4">
          Organizza i progetti del tuo team con stile.
        </p>
      </div>
    </div>
  );
}
