import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle2, XCircle, Loader2, UserPlus } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

type InvitationValidation = {
  valid: boolean;
  message?: string;
  invitation?: {
    id: string;
    token: string;
    expiresAt: Date;
    createdAt: Date;
  };
};

export default function InvitePage() {
  const [, params] = useRoute("/invite/:token");
  const { user } = useAuth();
  const [acceptedSuccessfully, setAcceptedSuccessfully] = useState(false);
  
  const token = params?.token || "";

  const { data: validation, isLoading, error } = useQuery<InvitationValidation>({
    queryKey: ["/api/invitations/validate", token],
    queryFn: async () => {
      const res = await fetch(`/api/invitations/validate/${token}`);
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.message || "Invito non valido");
      }
      return res.json();
    },
    enabled: !!token,
  });

  const acceptInvitationMutation = useMutation({
    mutationFn: async () => {
      return apiRequest(`/api/invitations/accept/${token}`, "POST");
    },
    onSuccess: () => {
      setAcceptedSuccessfully(true);
    },
  });

  useEffect(() => {
    if (user && validation?.valid && !acceptedSuccessfully) {
      acceptInvitationMutation.mutate();
    }
  }, [user, validation]);

  const handleLogin = () => {
    window.location.href = "/api/login";
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardContent className="flex items-center justify-center py-12">
            <div className="flex flex-col items-center gap-4">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
              <p className="text-sm text-muted-foreground">Validazione invito...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (error || !validation?.valid) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-destructive/20">
                <XCircle className="w-6 h-6 text-destructive" />
              </div>
              <div>
                <CardTitle>Invito non valido</CardTitle>
                <CardDescription>
                  {validation?.message || (error as Error)?.message || "Questo link di invito non è valido"}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Alert>
              <AlertDescription>
                L'invito potrebbe essere scaduto, già utilizzato o non esistente. 
                Contatta l'amministratore per ricevere un nuovo link di invito.
              </AlertDescription>
            </Alert>
            <Button 
              onClick={() => window.location.href = "/"}
              variant="outline"
              className="w-full mt-4"
              data-testid="button-go-home"
            >
              Torna alla Billboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (acceptedSuccessfully) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-primary/20">
                <CheckCircle2 className="w-6 h-6 text-primary" />
              </div>
              <div>
                <CardTitle>Benvenuto nel team!</CardTitle>
                <CardDescription>
                  Il tuo account è stato attivato con successo
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Alert>
              <AlertDescription>
                Ora puoi accedere a tutti i progetti e task del team Foolfarm.
              </AlertDescription>
            </Alert>
            <Button 
              onClick={() => window.location.href = "/"}
              className="w-full mt-4"
              data-testid="button-go-billboard"
            >
              Vai alla Billboard
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-primary/20">
                <UserPlus className="w-6 h-6 text-primary" />
              </div>
              <div>
                <CardTitle>Sei stato invitato!</CardTitle>
                <CardDescription>
                  Accedi con il tuo account Replit per unirti al team Foolfarm
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Alert className="mb-4">
              <AlertDescription>
                Questo link di invito è valido e ti permetterà di accedere alla piattaforma. 
                Clicca il pulsante qui sotto per autenticarti.
              </AlertDescription>
            </Alert>
            <Button 
              onClick={handleLogin}
              className="w-full"
              data-testid="button-accept-invite"
            >
              <UserPlus className="w-4 h-4 mr-2" />
              Accedi e Unisciti al Team
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardContent className="flex items-center justify-center py-12">
          <div className="flex flex-col items-center gap-4">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Attivazione account...</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
