import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { ShieldAlert } from "lucide-react";

export default function InvitationRequired() {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-destructive/20">
              <ShieldAlert className="w-6 h-6 text-destructive" />
            </div>
            <div>
              <CardTitle>Accesso Riservato</CardTitle>
              <CardDescription>
                È richiesto un invito per accedere a questa applicazione
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Alert>
            <AlertDescription>
              Foolfarm Project Planning utilizza un sistema di inviti per controllare l'accesso. 
              Per accedere, hai bisogno di un link di invito valido fornito da un amministratore del team.
            </AlertDescription>
          </Alert>
          <div className="mt-4 space-y-2">
            <p className="text-sm text-muted-foreground">
              Se sei un membro del team Foolfarm, contatta un amministratore per ricevere il tuo link di invito.
            </p>
          </div>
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
