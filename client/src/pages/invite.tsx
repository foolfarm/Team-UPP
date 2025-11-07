import { useEffect, useState } from "react";
import { useRoute } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle2, XCircle, Loader2, UserPlus, LogIn } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

type InvitationValidation = {
  valid: boolean;
  message?: string;
  invitation?: {
    id: string;
    token: string;
    firstName: string;
    lastName: string;
    accessCode: string;
    expiresAt: Date;
    createdAt: Date;
  };
};

export default function InvitePage() {
  const [, params] = useRoute("/invite/:token");
  const { user } = useAuth();
  const [acceptedSuccessfully, setAcceptedSuccessfully] = useState(false);
  const [email, setEmail] = useState("");
  const [accessCode, setAccessCode] = useState("");
  const { toast } = useToast();
  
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

  const onboardMutation = useMutation({
    mutationFn: async (data: { email: string; accessCode: string; inviteToken: string }) => {
      return apiRequest("POST", "/api/auth/onboard", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/session"] });
      toast({
        title: "Benvenuto nel team!",
        description: "Il tuo account è stato attivato con successo",
      });
      window.location.href = "/";
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Errore",
        description: error.message || "Codice o email non validi",
      });
    },
  });

  useEffect(() => {
    // If user is logged in, invitation was already accepted during auth
    // Redirect to billboard
    if (user) {
      setAcceptedSuccessfully(true);
    }
  }, [user]);

  const handleOnboard = () => {
    if (!email || !accessCode) {
      toast({
        variant: "destructive",
        title: "Campi obbligatori",
        description: "Inserisci email e codice di accesso",
      });
      return;
    }
    onboardMutation.mutate({ email, accessCode, inviteToken: token });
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
      <div className="min-h-screen bg-[#0a0a0a] flex items-center justify-center p-4">
        <Card className="w-full max-w-md bg-[#1a1a1a] border-white/[0.08]">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-full bg-primary/20">
                <LogIn className="w-6 h-6 text-primary" />
              </div>
              <div>
                <CardTitle className="text-white">Benvenuto {validation?.invitation?.firstName}!</CardTitle>
                <CardDescription className="text-white/60">
                  Completa la registrazione per accedere al team Foolfarm
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert className="bg-primary/10 border-primary/30">
              <AlertDescription className="text-white/80">
                Per completare la registrazione, inserisci la tua email e il codice di accesso a 4 cifre che ti è stato fornito dall'amministratore.
              </AlertDescription>
            </Alert>
            
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-white/90">Email</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="tuaemail@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="bg-white/5 border-white/10 text-white placeholder:text-white/40"
                  data-testid="input-onboard-email"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="code" className="text-white/90">Codice di Accesso (4 cifre)</Label>
                <Input
                  id="code"
                  type="text"
                  placeholder="1234"
                  maxLength={4}
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value.replace(/\D/g, ''))}
                  className="bg-white/5 border-white/10 text-white placeholder:text-white/40 font-mono text-lg tracking-widest text-center"
                  data-testid="input-onboard-code"
                />
                <p className="text-xs text-white/50">Inserisci il codice di 4 cifre ricevuto dall'amministratore via email o altro canale sicuro</p>
              </div>
            </div>
            
            <Button 
              onClick={handleOnboard}
              disabled={onboardMutation.isPending || !email || !accessCode}
              className="w-full bg-[#0a84ff] hover:bg-[#0a84ff]/90"
              data-testid="button-complete-onboard"
            >
              {onboardMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Registrazione in corso...
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4 mr-2" />
                  Completa Registrazione
                </>
              )}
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
