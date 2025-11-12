import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  LayoutDashboard, 
  Bot, 
  BarChart3, 
  Calendar, 
  CheckCircle2, 
  Shield,
  ArrowRight,
  Sparkles,
  Users,
  TrendingUp,
  Zap,
  Lock,
  Brain,
  Globe
} from "lucide-react";
import { SiOpenai, SiGooglecalendar, SiPostgresql } from "react-icons/si";
import teamImage1 from "@assets/stock_images/professional_team_co_80227f27.jpg";
import dashboardScreenshot from "@assets/Screenshot 2025-11-11 alle 19.26.51_1762885703734.png";
import newProjectScreenshot from "@assets/Screenshot 2025-11-11 alle 19.27.09_1762885703734.png";
import newTaskScreenshot from "@assets/Screenshot 2025-11-11 alle 19.27.25_1762885703734.png";
import analyticsScreenshot from "@assets/Screenshot 2025-11-11 alle 19.27.47_1762885703735.png";

export default function InfoPage() {
  useEffect(() => {
    document.title = "TeamUpp - Piattaforma di Collaborazione Team con AI per Startup e PMI | Foolfarm";
    
    const metaDescription = document.querySelector('meta[name="description"]');
    if (metaDescription) {
      metaDescription.setAttribute('content', 'TeamUpp: la soluzione completa per la gestione progetti e collaborazione team per Startup, PMI e Scaleup. Task tracking visivo, AI meeting intelligence, analytics avanzata. By Foolfarm.');
    } else {
      const meta = document.createElement('meta');
      meta.name = 'description';
      meta.content = 'TeamUpp: la soluzione completa per la gestione progetti e collaborazione team per Startup, PMI e Scaleup. Task tracking visivo, AI meeting intelligence, analytics avanzata. By Foolfarm.';
      document.head.appendChild(meta);
    }

    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) {
      ogTitle.setAttribute('content', 'TeamUpp - Piattaforma di Collaborazione Team con AI');
    } else {
      const meta = document.createElement('meta');
      meta.setAttribute('property', 'og:title');
      meta.content = 'TeamUpp - Piattaforma di Collaborazione Team con AI';
      document.head.appendChild(meta);
    }

    const ogDescription = document.querySelector('meta[property="og:description"]');
    if (ogDescription) {
      ogDescription.setAttribute('content', 'Gestisci il tuo team con l\'intelligenza artificiale. Ideale per Startup, PMI e Scaleup.');
    } else {
      const meta = document.createElement('meta');
      meta.setAttribute('property', 'og:description');
      meta.content = 'Gestisci il tuo team con l\'intelligenza artificiale. Ideale per Startup, PMI e Scaleup.';
      document.head.appendChild(meta);
    }

    const ogType = document.querySelector('meta[property="og:type"]');
    if (ogType) {
      ogType.setAttribute('content', 'website');
    } else {
      const meta = document.createElement('meta');
      meta.setAttribute('property', 'og:type');
      meta.content = 'website';
      document.head.appendChild(meta);
    }

    return () => {
      document.title = 'TeamUpp';
    };
  }, []);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex h-14 items-center justify-between">
            <div className="flex items-center gap-2 font-semibold">
              <span className="text-xl">TeamUpp</span>
            </div>
            <div className="flex items-center gap-3">
              <Button 
                variant="ghost" 
                asChild
                data-testid="button-private-area"
              >
                <a href="/admin/leads">Private Area</a>
              </Button>
              <Button 
                variant="ghost" 
                asChild
                data-testid="button-signin"
              >
                <a href="/login">Sign In</a>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-background to-background" />
        
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-32">
          <div className="text-center space-y-8">
            <Badge variant="outline" className="mb-4">
              <Sparkles className="w-4 h-4 mr-2 inline" />
              Powered by Artificial Intelligence
            </Badge>
            
            <h1 className="text-4xl sm:text-5xl lg:text-7xl font-bold tracking-tight">
              Gestisci il tuo team con
              <span className="block text-primary mt-2">l'intelligenza artificiale</span>
            </h1>
            
            <p className="text-xl sm:text-2xl text-muted-foreground max-w-3xl mx-auto">
              La piattaforma completa per <span className="text-foreground font-semibold">Startup, PMI e Scaleup</span> che 
              vogliono portare la gestione del team al prossimo livello
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center pt-8">
              <Button 
                size="lg" 
                asChild
                data-testid="button-cta-hero"
              >
                <a href="/richiedi-informazioni">
                  Richiedi Informazioni
                  <ArrowRight className="ml-2 w-5 h-5" />
                </a>
              </Button>
              <Button 
                size="lg" 
                variant="outline"
                onClick={() => document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' })}
                data-testid="button-discover"
              >
                Scopri le Funzionalità
              </Button>
            </div>

            <div className="pt-12 flex flex-wrap justify-center gap-8 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-primary" />
                <span>Setup immediato</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-primary" />
                <span>Supporto personalizzato</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-primary" />
                <span>Sicurezza enterprise</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Social Proof */}
      <section className="py-12 border-b border-border bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
            <div className="space-y-2">
              <div className="text-4xl font-bold text-primary">40%</div>
              <div className="text-muted-foreground">Risparmio tempo gestione progetti</div>
            </div>
            <div className="space-y-2">
              <div className="text-4xl font-bold text-primary">5-50+</div>
              <div className="text-muted-foreground">Membri del team supportati</div>
            </div>
            <div className="space-y-2">
              <div className="text-4xl font-bold text-primary">100%</div>
              <div className="text-muted-foreground">Trasparenza e collaborazione</div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 sm:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4">
              Funzionalità che fanno la differenza
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Tutto ciò di cui hai bisogno per gestire progetti, team e workflow in un'unica piattaforma
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {/* Feature 1: Billboard Visivo */}
            <Card className="hover-elevate border-border/50" data-testid="card-feature-billboard">
              <CardContent className="p-6 space-y-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <LayoutDashboard className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">Billboard Visivo</h3>
                <p className="text-muted-foreground">
                  Visualizza tutti i task del team in un'interfaccia billboard intuitiva. 
                  Task gerarchici, assegnazioni multiple, deadline visibili a colpo d'occhio.
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Badge variant="secondary">Drag & Drop</Badge>
                  <Badge variant="secondary">Multi-assegnazione</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Feature 2: AI Meeting Intelligence */}
            <Card className="hover-elevate border-border/50" data-testid="card-feature-ai">
              <CardContent className="p-6 space-y-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Bot className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">AI Meeting Intelligence</h3>
                <p className="text-muted-foreground">
                  Registra le riunioni e ricevi trascrizioni automatiche e riassunti AI. 
                  Powered by OpenAI Whisper e GPT per catturare ogni dettaglio importante.
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Badge variant="secondary">Trascrizione</Badge>
                  <Badge variant="secondary">Riassunti AI</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Feature 3: Analytics Avanzata */}
            <Card className="hover-elevate border-border/50" data-testid="card-feature-analytics">
              <CardContent className="p-6 space-y-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <BarChart3 className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">Analytics & Costi</h3>
                <p className="text-muted-foreground">
                  Dashboard completa con metriche di progetto, tracking costi basato su daily rate, 
                  e export Excel. Decisioni basate su dati reali.
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Badge variant="secondary">KPI Dashboard</Badge>
                  <Badge variant="secondary">Export Excel</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Feature 4: Eventi Democratici */}
            <Card className="hover-elevate border-border/50" data-testid="card-feature-events">
              <CardContent className="p-6 space-y-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Calendar className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">Sistema Eventi Democratico</h3>
                <p className="text-muted-foreground">
                  Gestione eventi collaborativa con registrazioni, Google Calendar integration, 
                  e tracking partecipanti. Tutti possono creare e gestire eventi.
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Badge variant="secondary">Google Cal</Badge>
                  <Badge variant="secondary">Registrazioni</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Feature 5: Workflow Intelligente */}
            <Card className="hover-elevate border-border/50" data-testid="card-feature-workflow">
              <CardContent className="p-6 space-y-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">Completion Workflow</h3>
                <p className="text-muted-foreground">
                  Sistema di conferma democratico per task e progetti. Notifiche email giornaliere, 
                  alert deadline, e workflow di approvazione admin.
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Badge variant="secondary">Email Daily</Badge>
                  <Badge variant="secondary">Alert</Badge>
                </div>
              </CardContent>
            </Card>

            {/* Feature 6: Controllo Accessi */}
            <Card className="hover-elevate border-border/50" data-testid="card-feature-security">
              <CardContent className="p-6 space-y-4">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Shield className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-xl font-semibold">Sicurezza & Controllo</h3>
                <p className="text-muted-foreground">
                  Sistema invitation-only con access code, gestione ruoli admin, 
                  tracking assenze, e repository file team. Massima sicurezza.
                </p>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Badge variant="secondary">Invitation Only</Badge>
                  <Badge variant="secondary">Admin Control</Badge>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-20 sm:py-32 bg-muted/30 border-y border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-8">
              <div>
                <Badge variant="outline" className="mb-4">
                  Perché TeamUpp
                </Badge>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-6">
                  Ideale per team in crescita
                </h2>
                <p className="text-xl text-muted-foreground">
                  TeamUpp è pensato per startup, PMI e scaleup che vogliono scalare 
                  senza perdere il controllo dei loro progetti.
                </p>
              </div>

              <div className="space-y-6">
                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <TrendingUp className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-2">Scala con il tuo team</h3>
                    <p className="text-muted-foreground">
                      Dalla startup di 5 persone alla scaleup di 50+. TeamUpp cresce con te.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Brain className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-2">Intelligenza Artificiale Integrata</h3>
                    <p className="text-muted-foreground">
                      Trascrizioni automatiche, riassunti AI, e text rewriting. L'AI lavora per te.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Zap className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-2">Produttività Moltiplicata</h3>
                    <p className="text-muted-foreground">
                      Risparmia fino al 40% del tempo nella gestione progetti e focus su ciò che conta.
                    </p>
                  </div>
                </div>

                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <Users className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-semibold mb-2">Collaborazione Democratica</h3>
                    <p className="text-muted-foreground">
                      Tutti possono contribuire. Sistema di governance trasparente e inclusivo.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative">
              <img
                src={teamImage1}
                alt="Team collaborating on TeamUpp"
                className="rounded-2xl shadow-2xl w-full"
              />
              <div className="absolute -bottom-6 -left-6 w-48 h-48 bg-primary/20 rounded-2xl blur-3xl -z-10" />
              <div className="absolute -top-6 -right-6 w-48 h-48 bg-primary/20 rounded-2xl blur-3xl -z-10" />
            </div>
          </div>
        </div>
      </section>

      {/* Visual Showcase */}
      <section className="py-20 sm:py-32">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4">
              Un'interfaccia che ispira
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Design Apple-inspired premium, dark mode elegante, e UX studiata nei minimi dettagli
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <Card className="overflow-hidden border-border/50">
              <img
                src={dashboardScreenshot}
                alt="Dashboard TeamUpp con billboard task management"
                className="w-full h-64 object-cover object-top"
              />
              <CardContent className="p-6">
                <h3 className="text-xl font-semibold mb-2">Billboard Task Management</h3>
                <p className="text-muted-foreground">
                  Visualizza tutti i task, progetti e deadline in un colpo d'occhio. 
                  Card dinamiche con statistiche in tempo reale, sidebar organizzato, e banner per le scadenze urgenti.
                </p>
              </CardContent>
            </Card>

            <Card className="overflow-hidden border-border/50">
              <img
                src={analyticsScreenshot}
                alt="Analytics progetti con metriche e costi"
                className="w-full h-64 object-cover object-top"
              />
              <CardContent className="p-6">
                <h3 className="text-xl font-semibold mb-2">Analytics Avanzati</h3>
                <p className="text-muted-foreground">
                  Monitora costi, giorni lavorativi e progressi dei progetti. 
                  Export Excel per report dettagliati e analisi personalizzate.
                </p>
              </CardContent>
            </Card>

            <Card className="overflow-hidden border-border/50">
              <img
                src={newTaskScreenshot}
                alt="Form creazione nuovo task con AI"
                className="w-full h-64 object-cover object-top"
              />
              <CardContent className="p-6">
                <h3 className="text-xl font-semibold mb-2">Task Management Completo</h3>
                <p className="text-muted-foreground">
                  Crea task con Owner, Approvatore e Co-owner multipli. 
                  AI text rewriting integrato per migliorare titoli e descrizioni istantaneamente.
                </p>
              </CardContent>
            </Card>

            <Card className="overflow-hidden border-border/50">
              <img
                src={newProjectScreenshot}
                alt="Form creazione nuovo progetto con AI"
                className="w-full h-64 object-cover object-top"
              />
              <CardContent className="p-6">
                <h3 className="text-xl font-semibold mb-2">Gestione Progetti AI-Powered</h3>
                <p className="text-muted-foreground">
                  Configura progetti con team members, scadenze e AI assistance. 
                  Workflow democratico dove tutti i membri possono contribuire e aggiornare.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Tech Stack & Integrations */}
      <section className="py-20 sm:py-32 bg-muted/30 border-y border-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">
              Tecnologia e Integrazioni
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Stack tecnologico moderno con le migliori integrazioni
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <Card className="text-center p-8 hover-elevate">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 rounded-xl bg-primary/10 flex items-center justify-center">
                  <SiOpenai className="w-8 h-8 text-primary" />
                </div>
              </div>
              <h3 className="text-lg font-semibold mb-2">OpenAI Integration</h3>
              <p className="text-sm text-muted-foreground">
                Whisper per trascrizioni e GPT-5 per riassunti intelligenti delle riunioni
              </p>
            </Card>

            <Card className="text-center p-8 hover-elevate">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 rounded-xl bg-primary/10 flex items-center justify-center">
                  <SiGooglecalendar className="w-8 h-8 text-primary" />
                </div>
              </div>
              <h3 className="text-lg font-semibold mb-2">Google Calendar</h3>
              <p className="text-sm text-muted-foreground">
                Sincronizza eventi e task con Google Calendar in un click
              </p>
            </Card>

            <Card className="text-center p-8 hover-elevate">
              <div className="flex justify-center mb-4">
                <div className="w-16 h-16 rounded-xl bg-primary/10 flex items-center justify-center">
                  <SiPostgresql className="w-8 h-8 text-primary" />
                </div>
              </div>
              <h3 className="text-lg font-semibold mb-2">PostgreSQL Database</h3>
              <p className="text-sm text-muted-foreground">
                Database robusto e scalabile per dati mission-critical
              </p>
            </Card>
          </div>

          <div className="mt-12 flex flex-wrap justify-center gap-6 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4" />
              <span>Enterprise Security</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4" />
              <span>Cloud Infrastructure</span>
            </div>
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4" />
              <span>99.9% Uptime</span>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-20 sm:py-32 bg-gradient-to-b from-background to-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <Badge className="mb-4 bg-primary/10 text-primary border-primary/20">
              Prezzi Trasparenti
            </Badge>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold mb-4">
              Piani per ogni dimensione di team
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Scegli il piano perfetto per il tuo team. Tutti i piani includono tutte le funzionalità.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {/* Piano Team Piccolo */}
            <Card className="relative overflow-hidden border-border/50 hover-elevate">
              <CardContent className="p-8">
                <div className="space-y-6">
                  <div>
                    <h3 className="text-2xl font-bold mb-2">Team Piccolo</h3>
                    <p className="text-sm text-muted-foreground">Perfetto per startup e piccoli team</p>
                  </div>
                  
                  <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-bold">99€</span>
                    <span className="text-muted-foreground">/mese</span>
                  </div>

                  <div className="pt-4 border-t border-border/50">
                    <div className="flex items-center gap-2 mb-3">
                      <Users className="w-5 h-5 text-primary" />
                      <span className="font-semibold">Fino a 10 persone</span>
                    </div>
                  </div>

                  <ul className="space-y-3">
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Gestione illimitata di task e progetti</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">AI Meeting Intelligence con Whisper-1 e GPT-4o</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Analytics avanzata e export Excel</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Google Calendar integration</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Gestione eventi democratica</span>
                    </li>
                  </ul>

                  <Button 
                    className="w-full mt-6" 
                    variant="outline"
                    asChild
                    data-testid="button-pricing-small"
                  >
                    <a href="/richiedi-informazioni">
                      Inizia Ora
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Piano Team Medio - Featured */}
            <Card className="relative overflow-hidden border-primary/50 shadow-[0_0_40px_rgba(var(--primary-rgb),0.15)] hover-elevate">
              <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-primary/50 via-primary to-primary/50" />
              <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                <Badge className="bg-primary text-primary-foreground border-primary shadow-lg">
                  Più Popolare
                </Badge>
              </div>
              <CardContent className="p-8 pt-10">
                <div className="space-y-6">
                  <div>
                    <h3 className="text-2xl font-bold mb-2">Team Medio</h3>
                    <p className="text-sm text-muted-foreground">Ideale per PMI in crescita</p>
                  </div>
                  
                  <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-bold text-primary">249€</span>
                    <span className="text-muted-foreground">/mese</span>
                  </div>

                  <div className="pt-4 border-t border-border/50">
                    <div className="flex items-center gap-2 mb-3">
                      <Users className="w-5 h-5 text-primary" />
                      <span className="font-semibold">Fino a 25 persone</span>
                    </div>
                  </div>

                  <ul className="space-y-3">
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Gestione illimitata di task e progetti</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">AI Meeting Intelligence con Whisper-1 e GPT-4o</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Analytics avanzata e export Excel</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Google Calendar integration</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Gestione eventi democratica</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Supporto prioritario</span>
                    </li>
                  </ul>

                  <Button 
                    className="w-full mt-6" 
                    asChild
                    data-testid="button-pricing-medium"
                  >
                    <a href="/richiedi-informazioni">
                      Inizia Ora
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Piano Team Grande */}
            <Card className="relative overflow-hidden border-border/50 hover-elevate">
              <CardContent className="p-8">
                <div className="space-y-6">
                  <div>
                    <h3 className="text-2xl font-bold mb-2">Team Grande</h3>
                    <p className="text-sm text-muted-foreground">Per scaleup e organizzazioni</p>
                  </div>
                  
                  <div className="flex items-baseline gap-2">
                    <span className="text-5xl font-bold">499€</span>
                    <span className="text-muted-foreground">/mese</span>
                  </div>

                  <div className="pt-4 border-t border-border/50">
                    <div className="flex items-center gap-2 mb-3">
                      <Users className="w-5 h-5 text-primary" />
                      <span className="font-semibold">Fino a 100 persone</span>
                    </div>
                  </div>

                  <ul className="space-y-3">
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Gestione illimitata di task e progetti</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">AI Meeting Intelligence con Whisper-1 e GPT-4o</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Analytics avanzata e export Excel</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Google Calendar integration</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Gestione eventi democratica</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Supporto prioritario</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CheckCircle2 className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
                      <span className="text-sm text-muted-foreground">Onboarding dedicato</span>
                    </li>
                  </ul>

                  <Button 
                    className="w-full mt-6" 
                    variant="outline"
                    asChild
                    data-testid="button-pricing-large"
                  >
                    <a href="/richiedi-informazioni">
                      Inizia Ora
                    </a>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="mt-12 text-center">
            <p className="text-sm text-muted-foreground mb-4">
              Tutti i piani includono accesso completo a tutte le funzionalità TeamUpp
            </p>
            <div className="flex flex-wrap justify-center gap-6 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-primary" />
                <span>Dati sicuri e crittografati</span>
              </div>
              <div className="flex items-center gap-2">
                <Brain className="w-4 h-4 text-primary" />
                <span>AI sempre inclusa</span>
              </div>
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-primary" />
                <span>Nessun costo nascosto</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 sm:py-32">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="space-y-8">
            <div className="space-y-4">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold">
                Porta il tuo team al prossimo livello
              </h2>
              <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                Unisciti alle startup e PMI che hanno scelto TeamUpp per 
                gestire i loro progetti con l'intelligenza artificiale
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
              <Button 
                size="lg" 
                asChild
                data-testid="button-cta-final"
              >
                <a href="/richiedi-informazioni">
                  Richiedi Informazioni
                  <ArrowRight className="ml-2 w-5 h-5" />
                </a>
              </Button>
              <Button 
                size="lg" 
                variant="outline"
                asChild
                data-testid="button-login-final"
              >
                <a href="/login">
                  Accedi alla Piattaforma
                </a>
              </Button>
            </div>

            <p className="text-sm text-muted-foreground">
              Hai domande? Il team Foolfarm è qui per aiutarti
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-12 bg-muted/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-3">
              <img 
                src="/logo.png" 
                alt="TeamUpp Logo" 
                className="w-10 h-10 rounded-lg"
              />
              <div>
                <div className="font-semibold">TeamUpp</div>
                <div className="text-sm text-muted-foreground">by Foolfarm</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-6 text-sm text-muted-foreground">
              <a 
                href="https://foolfarm.com" 
                target="_blank" 
                rel="noopener noreferrer"
                className="hover:text-foreground transition-colors"
              >
                Foolfarm.com
              </a>
              <a 
                href="https://foolfarm.com/richiedi-informazioni" 
                target="_blank" 
                rel="noopener noreferrer"
                className="hover:text-foreground transition-colors"
              >
                Contattaci
              </a>
            </div>

            <div className="text-sm text-muted-foreground">
              © 2025 Foolfarm. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
