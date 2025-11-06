import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FolderKanban, CheckSquare, Users, BarChart3, Calendar, Zap } from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between h-16 border-b border-border">
          <div className="flex items-center gap-2">
            <FolderKanban className="w-6 h-6 text-primary" />
            <h1 className="text-xl font-bold">Foolfarm Planning</h1>
          </div>
          <Button onClick={() => window.location.href = "/api/login"} data-testid="button-login">
            Accedi
          </Button>
        </header>

        <main className="py-16">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">
              Sistema di Project Planning Interno
            </h2>
            <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
              Gestisci progetti, assegna task ai colleghi e monitora i progressi del team in tempo reale
            </p>
            <Button 
              size="lg" 
              onClick={() => window.location.href = "/api/login"}
              data-testid="button-get-started"
            >
              Inizia Ora
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-md bg-primary/10">
                    <FolderKanban className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold">Gestione Progetti</h3>
                </div>
                <p className="text-muted-foreground">
                  Crea e organizza progetti con scadenze chiare e descrizioni dettagliate
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-md bg-primary/10">
                    <CheckSquare className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold">Task Assignment</h3>
                </div>
                <p className="text-muted-foreground">
                  Assegna task specifici ai membri del team con deadline personalizzate
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-md bg-primary/10">
                    <BarChart3 className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold">Progress Tracking</h3>
                </div>
                <p className="text-muted-foreground">
                  Monitora il progresso di ogni progetto con indicatori visivi in tempo reale
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-md bg-primary/10">
                    <Users className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold">Collaborazione Team</h3>
                </div>
                <p className="text-muted-foreground">
                  Invita colleghi e collabora su progetti condivisi
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-md bg-primary/10">
                    <Calendar className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold">Timeline Management</h3>
                </div>
                <p className="text-muted-foreground">
                  Imposta scadenze e monitora i tempi di completamento
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-6">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 rounded-md bg-primary/10">
                    <Zap className="w-5 h-5 text-primary" />
                  </div>
                  <h3 className="text-lg font-semibold">Aggiornamenti Real-time</h3>
                </div>
                <p className="text-muted-foreground">
                  Vedi immediatamente quando i task vengono completati dal team
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="text-center bg-card border border-card-border rounded-lg p-8">
            <h3 className="text-2xl font-bold mb-4">Pronto a iniziare?</h3>
            <p className="text-muted-foreground mb-6">
              Accedi ora per iniziare a gestire i tuoi progetti
            </p>
            <Button 
              size="lg" 
              onClick={() => window.location.href = "/api/login"}
              data-testid="button-cta-login"
            >
              Accedi al Sistema
            </Button>
          </div>
        </main>
      </div>
    </div>
  );
}
