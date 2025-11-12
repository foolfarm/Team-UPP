import { useState } from "react";
import { Link } from "wouter";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Calendar, CheckCircle2, Clock, User, Plus, Eye, ArrowRight, Sparkles, LayoutDashboard, Users, CalendarDays, FileAudio, Mic, BarChart3, TrendingUp, ChevronDown, Euro, Upload, Loader2 } from "lucide-react";
import { format, addDays } from "date-fns";
import { it } from "date-fns/locale";
import teamUppLogo from "@assets/generated_images/TeamUpp_logo_icon_design_6d72b36f.png";
import foolFarmLogo from "@assets/Logo FF Usa_1762589317784.png";
import { DemoAIAssistant } from "@/components/demo-ai-assistant";

type MockTask = {
  id: string;
  taskNumber: number;
  projectTaskNumber: number;
  title: string;
  description: string;
  status: string;
  priority: string;
  deadline: Date | null;
  completed: boolean;
  projectId: string;
  projectTitle: string;
  owner: string;
  approver: string | null;
  coOwners: string[];
};

type MockProject = {
  id: string;
  title: string;
  description: string;
  status: string;
  totalTasks: number;
  completedTasks: number;
  teamMembers: string[];
};

type MockEvent = {
  id: string;
  title: string;
  description: string;
  startDate: Date;
  endDate: Date;
  location: string;
  registrations: number;
};

type MockRecording = {
  id: string;
  title: string;
  duration: number;
  recordedAt: Date;
  status: "completed" | "processing" | "failed";
  createdBy: string;
  summary: string;
  transcription: string;
};

type MockAnalyticsProject = {
  id: string;
  title: string;
  description: string;
  totalWorkingDays: number;
  totalCost: number;
  tasksCount: number;
  completedTasksCount: number;
  userBreakdown: {
    userName: string;
    userEmail: string;
    dailyRate: number;
    totalDays: number;
    totalCost: number;
    tasksCount: number;
  }[];
};

const mockProjects: MockProject[] = [
  {
    id: "1",
    title: "Redesign Website Aziendale",
    description: "Rinnovamento completo del sito web corporate con nuovo design system",
    status: "in_progress",
    totalTasks: 12,
    completedTasks: 7,
    teamMembers: ["Mario Rossi", "Laura Bianchi", "Andrea Verdi"]
  },
  {
    id: "2",
    title: "Lancio Prodotto Q1 2025",
    description: "Pianificazione e esecuzione del lancio del nuovo prodotto per il primo trimestre",
    status: "in_progress",
    totalTasks: 18,
    completedTasks: 5,
    teamMembers: ["Laura Bianchi", "Giuseppe Neri", "Francesca Gialli"]
  },
  {
    id: "3",
    title: "Ottimizzazione SEO",
    description: "Miglioramento posizionamento organico sui motori di ricerca",
    status: "planning",
    totalTasks: 8,
    completedTasks: 8,
    teamMembers: ["Andrea Verdi", "Mario Rossi"]
  }
];

const mockTasks: MockTask[] = [
  {
    id: "1",
    taskNumber: 1,
    projectTaskNumber: 1,
    title: "Definire palette colori e typography",
    description: "Selezione dei colori brand e font per il nuovo design system",
    status: "in_progress",
    priority: "alta",
    deadline: addDays(new Date(), 3),
    completed: false,
    projectId: "1",
    projectTitle: "Redesign Website Aziendale",
    owner: "Laura Bianchi",
    approver: "Mario Rossi",
    coOwners: ["Andrea Verdi"]
  },
  {
    id: "2",
    taskNumber: 2,
    projectTaskNumber: 2,
    title: "Creare wireframe homepage",
    description: "Progettazione struttura e layout della nuova homepage",
    status: "todo",
    priority: "alta",
    deadline: addDays(new Date(), 5),
    completed: false,
    projectId: "1",
    projectTitle: "Redesign Website Aziendale",
    owner: "Andrea Verdi",
    approver: "Mario Rossi",
    coOwners: []
  },
  {
    id: "3",
    taskNumber: 3,
    projectTaskNumber: 1,
    title: "Analisi competitor",
    description: "Studio dei competitor diretti e analisi strategie di lancio",
    status: "completed",
    priority: "media",
    deadline: addDays(new Date(), -2),
    completed: true,
    projectId: "2",
    projectTitle: "Lancio Prodotto Q1 2025",
    owner: "Giuseppe Neri",
    approver: null,
    coOwners: ["Laura Bianchi", "Francesca Gialli"]
  },
  {
    id: "4",
    taskNumber: 4,
    projectTaskNumber: 2,
    title: "Definire pricing strategy",
    description: "Elaborazione strategia di prezzo e posizionamento sul mercato",
    status: "in_progress",
    priority: "alta",
    deadline: addDays(new Date(), 1),
    completed: false,
    projectId: "2",
    projectTitle: "Lancio Prodotto Q1 2025",
    owner: "Laura Bianchi",
    approver: "Mario Rossi",
    coOwners: []
  },
  {
    id: "5",
    taskNumber: 5,
    projectTaskNumber: 3,
    title: "Preparare materiale marketing",
    description: "Creazione brochure, video promozionale e contenuti per social media",
    status: "todo",
    priority: "media",
    deadline: addDays(new Date(), 7),
    completed: false,
    projectId: "2",
    projectTitle: "Lancio Prodotto Q1 2025",
    owner: "Francesca Gialli",
    approver: "Laura Bianchi",
    coOwners: ["Andrea Verdi"]
  },
  {
    id: "6",
    taskNumber: 6,
    projectTaskNumber: 1,
    title: "Audit SEO completo",
    description: "Analisi tecnica SEO del sito esistente e identificazione criticità",
    status: "completed",
    priority: "alta",
    deadline: addDays(new Date(), -5),
    completed: true,
    projectId: "3",
    projectTitle: "Ottimizzazione SEO",
    owner: "Andrea Verdi",
    approver: "Mario Rossi",
    coOwners: []
  }
];

const mockEvents: MockEvent[] = [
  {
    id: "1",
    title: "Workshop Design Thinking",
    description: "Sessione interattiva sui principi del design thinking applicati al prodotto",
    startDate: addDays(new Date(), 10),
    endDate: addDays(new Date(), 10),
    location: "Sala Riunioni A - Piano 2",
    registrations: 12
  },
  {
    id: "2",
    title: "Team Building Trimestrale",
    description: "Attività di team building e pianificazione obiettivi Q2",
    startDate: addDays(new Date(), 15),
    endDate: addDays(new Date(), 15),
    location: "Centro Congressi Milano",
    registrations: 24
  },
  {
    id: "3",
    title: "Presentazione Risultati Q4",
    description: "Review dei risultati del quarto trimestre con il management",
    startDate: addDays(new Date(), 20),
    endDate: addDays(new Date(), 20),
    location: "Auditorium Principale",
    registrations: 45
  }
];

const mockRecordings: MockRecording[] = [
  {
    id: "1",
    title: "Riunione Progetto Website Redesign",
    duration: 1847,
    recordedAt: addDays(new Date(), -3),
    status: "completed",
    createdBy: "Laura Bianchi",
    summary: "Durante la riunione sono stati discussi i seguenti punti chiave:\n\n1. Approvazione finale della palette colori e typography del nuovo design system\n2. Review dei wireframe della homepage con feedback positivi dal team\n3. Definizione timeline per la fase di sviluppo frontend\n4. Assegnazione task per l'implementazione dei componenti UI\n5. Prossimo meeting fissato per il 20 novembre per la review del primo prototipo",
    transcription: "Laura: Buongiorno a tutti, grazie per essere presenti. Oggi discuteremo l'avanzamento del progetto website redesign. Mario, puoi darci un update sulla palette colori?\n\nMario: Certo Laura. Abbiamo finalizzato la palette con i colori brand principali: blu #0a84ff per gli elementi primari, grigio scuro #1a1a1a per gli sfondi, e bianco #ffffff per i testi. Abbiamo anche selezionato Inter come font principale.\n\nAndrea: Perfetto, ho già iniziato a creare i wireframe della homepage usando queste linee guida. Li condivido ora sullo schermo..."
  },
  {
    id: "2",
    title: "Planning Sprint Lancio Prodotto Q1",
    duration: 2156,
    recordedAt: addDays(new Date(), -7),
    status: "completed",
    createdBy: "Giuseppe Neri",
    summary: "Riunione di planning per il lancio del prodotto nel Q1 2025:\n\n1. Analisi competitor completata con insights chiave sul posizionamento\n2. Strategia di pricing definita con tre tier: Basic, Pro, Enterprise\n3. Piano marketing approvato con focus su social media e content marketing\n4. Timeline di lancio confermata per fine marzo 2025\n5. Budget allocato per campagne advertising e PR\n6. KPI definiti: 500 early adopters nei primi 30 giorni, 10% conversion rate",
    transcription: "Giuseppe: Iniziamo con l'analisi competitor. Francesca, quali sono i principali insight?\n\nFrancesca: Abbiamo identificato 5 competitor diretti. Il loro pricing medio è €49/mese per il tier base. Noi puntiamo a €39/mese per essere più competitivi.\n\nLaura: Ottima strategia. Per il marketing, propongo di concentrarci su LinkedIn e Instagram con contenuti educativi..."
  },
  {
    id: "3",
    title: "Standup Team - Aggiornamento Settimanale",
    duration: 892,
    recordedAt: addDays(new Date(), -1),
    status: "completed",
    createdBy: "Mario Rossi",
    summary: "Standup settimanale del team:\n\n1. Andrea ha completato i wireframe della homepage, pronti per review\n2. Laura sta lavorando alla definizione della typography, completamento previsto domani\n3. Giuseppe ha finalizzato l'analisi competitor con report dettagliato\n4. Francesca ha iniziato la preparazione dei materiali marketing\n5. Nessun blocker segnalato\n6. Prossimo standup venerdì prossimo alle 10:00",
    transcription: "Mario: Buongiorno team, facciamo il punto veloce. Andrea, come procede con i wireframe?\n\nAndrea: Ho completato tutti i wireframe della homepage ieri sera. Li ho condivisi su Figma per la review.\n\nLaura: Ottimo lavoro Andrea. Io sto definendo gli ultimi dettagli della typography, dovrei finire entro domani..."
  }
];

const mockAnalytics: MockAnalyticsProject[] = [
  {
    id: "1",
    title: "Redesign Website Aziendale",
    description: "Rinnovamento completo del sito web corporate con nuovo design system",
    totalWorkingDays: 42.5,
    totalCost: 18750,
    tasksCount: 12,
    completedTasksCount: 7,
    userBreakdown: [
      {
        userName: "Laura Bianchi",
        userEmail: "laura.bianchi@foolfarm.com",
        dailyRate: 450,
        totalDays: 18.5,
        totalCost: 8325,
        tasksCount: 5
      },
      {
        userName: "Andrea Verdi",
        userEmail: "andrea.verdi@foolfarm.com",
        dailyRate: 420,
        totalDays: 15.0,
        totalCost: 6300,
        tasksCount: 4
      },
      {
        userName: "Mario Rossi",
        userEmail: "mario.rossi@foolfarm.com",
        dailyRate: 480,
        totalDays: 9.0,
        totalCost: 4320,
        tasksCount: 3
      }
    ]
  },
  {
    id: "2",
    title: "Lancio Prodotto Q1 2025",
    description: "Pianificazione e esecuzione del lancio del nuovo prodotto per il primo trimestre",
    totalWorkingDays: 67.0,
    totalCost: 29850,
    tasksCount: 18,
    completedTasksCount: 5,
    userBreakdown: [
      {
        userName: "Giuseppe Neri",
        userEmail: "giuseppe.neri@foolfarm.com",
        dailyRate: 460,
        totalDays: 22.0,
        totalCost: 10120,
        tasksCount: 7
      },
      {
        userName: "Laura Bianchi",
        userEmail: "laura.bianchi@foolfarm.com",
        dailyRate: 450,
        totalDays: 25.0,
        totalCost: 11250,
        tasksCount: 6
      },
      {
        userName: "Francesca Gialli",
        userEmail: "francesca.gialli@foolfarm.com",
        dailyRate: 430,
        totalDays: 20.0,
        totalCost: 8600,
        tasksCount: 5
      }
    ]
  },
  {
    id: "3",
    title: "Ottimizzazione SEO",
    description: "Miglioramento posizionamento organico sui motori di ricerca",
    totalWorkingDays: 28.0,
    totalCost: 12180,
    tasksCount: 8,
    completedTasksCount: 8,
    userBreakdown: [
      {
        userName: "Andrea Verdi",
        userEmail: "andrea.verdi@foolfarm.com",
        dailyRate: 420,
        totalDays: 18.0,
        totalCost: 7560,
        tasksCount: 5
      },
      {
        userName: "Mario Rossi",
        userEmail: "mario.rossi@foolfarm.com",
        dailyRate: 480,
        totalDays: 10.0,
        totalCost: 4800,
        tasksCount: 3
      }
    ]
  }
];

const priorityColors = {
  bassa: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  media: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  alta: "bg-red-500/20 text-red-400 border-red-500/30"
};

const statusLabels = {
  todo: "Da Fare",
  in_progress: "In Corso",
  completed: "Completato",
  planning: "Pianificazione"
};

export default function Demo() {
  const [groupBy, setGroupBy] = useState<"status" | "project" | "deadline">("status");
  const [selectedView, setSelectedView] = useState<"tasks" | "projects" | "events" | "recordings" | "analytics">("tasks");
  const [selectedRecording, setSelectedRecording] = useState<MockRecording | null>(null);
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());
  const [uploadingFile, setUploadingFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [showUploadForm, setShowUploadForm] = useState(false);
  
  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    setUploadingFile(file);
    setUploadProgress(0);
    
    // Simulate upload progress
    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setTimeout(() => {
            setUploadingFile(null);
            setShowUploadForm(false);
            setUploadProgress(0);
          }, 1000);
          return 100;
        }
        return prev + 10;
      });
    }, 300);
  };

  const groupedTasks = mockTasks.reduce((acc, task) => {
    let key: string;
    switch (groupBy) {
      case "status":
        key = statusLabels[task.status as keyof typeof statusLabels] || "Altro";
        break;
      case "project":
        key = task.projectTitle;
        break;
      case "deadline":
        if (!task.deadline) {
          key = "Senza scadenza";
        } else if (task.deadline < new Date()) {
          key = "Scaduto";
        } else if (task.deadline <= addDays(new Date(), 7)) {
          key = "Questa settimana";
        } else {
          key = "Prossimamente";
        }
        break;
      default:
        key = "Altro";
    }

    if (!acc[key]) {
      acc[key] = [];
    }
    acc[key].push(task);
    return acc;
  }, {} as Record<string, MockTask[]>);

  const totalTasks = mockTasks.length;
  const completedTasks = mockTasks.filter(t => t.completed).length;
  const inProgressTasks = mockTasks.filter(t => !t.completed).length;
  const totalProjects = mockProjects.length;

  return (
    <div className="min-h-screen bg-[#080808]">
      {/* Demo Banner */}
      <div className="bg-gradient-to-r from-[#0a84ff] via-[#007aff] to-[#0a84ff] border-b border-white/10">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-12 py-3 sm:py-4">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-white animate-pulse" />
              <p className="text-xs sm:text-sm font-semibold text-white text-center sm:text-left">
                Stai visualizzando la <span className="font-bold">Demo Interattiva</span> di TeamUpp - Esplora tutte le funzionalità!
              </p>
            </div>
            <Link href="/info">
              <Button 
                size="sm" 
                className="bg-white hover:bg-white/90 text-[#0a84ff] font-semibold gap-2 h-8 sm:h-9 px-3 sm:px-4 text-xs sm:text-sm w-full sm:w-auto"
                data-testid="button-scopri-di-piu"
              >
                Scopri di più
                <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4" />
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-white/[0.06] bg-[#080808]/95 backdrop-blur-2xl">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-12 py-4 md:py-8">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-3 sm:gap-4 md:gap-6">
              <img 
                src={teamUppLogo} 
                alt="TeamUpp Logo" 
                className="h-10 w-10 sm:h-12 sm:w-12 md:h-16 md:w-16 drop-shadow-[0_0_20px_rgba(10,132,255,0.3)]"
                data-testid="img-teamupp-logo"
              />
              <div>
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold tracking-tight text-white/95" data-testid="text-brand-name">TeamUpp Demo</h1>
                <p className="text-xs md:text-sm text-white/50 mt-0.5 md:mt-1 font-medium tracking-wide" data-testid="text-brand-tagline">
                  Anteprima Sistema di Project Planning
                </p>
              </div>
            </div>
            
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4 md:gap-6">
              <div className="hidden sm:flex items-center gap-2 md:gap-3 bg-white/[0.05] px-3 py-2 md:px-5 md:py-3 rounded-xl md:rounded-2xl border border-white/[0.08]">
                <img 
                  src={foolFarmLogo} 
                  alt="FoolFarm Logo" 
                  className="h-6 md:h-8 w-auto opacity-90"
                  data-testid="img-foolfarm-logo"
                />
                <div className="border-l border-white/10 pl-2 md:pl-3">
                  <p className="text-[10px] md:text-xs text-white/40 uppercase tracking-wider font-semibold">Modalità Demo</p>
                </div>
              </div>

              <div className="flex items-center gap-2 sm:gap-3 md:gap-4 bg-white/[0.05] px-3 py-2 sm:px-4 sm:py-2.5 md:px-6 md:py-3 rounded-xl md:rounded-2xl border border-white/[0.08]">
                <Avatar className="h-8 w-8 md:h-10 md:w-10 border-2 border-white/10">
                  <AvatarFallback className="bg-gradient-to-br from-[#0a84ff] to-[#007aff] text-white font-semibold text-xs md:text-sm">
                    MR
                  </AvatarFallback>
                </Avatar>
                <span className="text-sm md:text-base font-semibold text-white/95">
                  Mario Rossi
                </span>
                <Badge className="bg-[#0a84ff]/20 text-[#0a84ff] border-[#0a84ff]/30 text-[10px] sm:text-xs">
                  Admin
                </Badge>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Stats Bar */}
      <div className="border-b border-white/[0.06] bg-gradient-to-b from-[#0a0a0a] to-[#080808]">
        <div className="mx-auto max-w-[1600px] px-4 sm:px-6 md:px-12 py-4 sm:py-6 md:py-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
            <div className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 border border-white/[0.08] shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs sm:text-sm font-medium text-white/50 uppercase tracking-wider mb-1 sm:mb-2">Totale Task</p>
                  <p className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white/95">{totalTasks}</p>
                </div>
                <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10 text-[#0a84ff]/40" />
              </div>
            </div>
            
            <div className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 border border-white/[0.08] shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs sm:text-sm font-medium text-white/50 uppercase tracking-wider mb-1 sm:mb-2">Completati</p>
                  <p className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#32d74b]">{completedTasks}</p>
                </div>
                <CheckCircle2 className="w-8 h-8 sm:w-10 sm:h-10 text-[#32d74b]/40" />
              </div>
            </div>
            
            <div className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 border border-white/[0.08] shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs sm:text-sm font-medium text-white/50 uppercase tracking-wider mb-1 sm:mb-2">In Corso</p>
                  <p className="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#ffd60a]">{inProgressTasks}</p>
                </div>
                <Clock className="w-8 h-8 sm:w-10 sm:h-10 text-[#ffd60a]/40" />
              </div>
            </div>
            
            <div className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] rounded-2xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 border border-white/[0.08] shadow-[0_8px_24px_rgba(0,0,0,0.5)]">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-xs sm:text-sm font-medium text-white/50 uppercase tracking-wider mb-1 sm:mb-2">Progetti</p>
                  <p className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white/95">{totalProjects}</p>
                </div>
                <Calendar className="w-8 h-8 sm:w-10 sm:h-10 text-[#0a84ff]/40" />
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-[1800px] px-4 py-6 md:px-8 md:py-8 lg:px-12 lg:py-12">
        {/* View Selector */}
        <div className="mb-6 md:mb-8">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 bg-gradient-to-r from-[#111111] to-[#0d0d0d] rounded-2xl md:rounded-3xl p-4 md:p-6 border border-white/[0.08]">
            <Button
              onClick={() => setSelectedView("tasks")}
              variant={selectedView === "tasks" ? "default" : "ghost"}
              className={`gap-2 h-10 md:h-12 text-sm md:text-base ${
                selectedView === "tasks" 
                  ? "bg-[#0a84ff] hover:bg-[#0a84ff]/90 text-white" 
                  : "text-white/70 hover:text-white/95 hover:bg-white/10"
              }`}
              data-testid="button-view-tasks"
            >
              <LayoutDashboard className="w-4 h-4 md:w-5 md:h-5" />
              <span className="hidden sm:inline">Task</span>
            </Button>
            <Button
              onClick={() => setSelectedView("projects")}
              variant={selectedView === "projects" ? "default" : "ghost"}
              className={`gap-2 h-10 md:h-12 text-sm md:text-base ${
                selectedView === "projects" 
                  ? "bg-[#0a84ff] hover:bg-[#0a84ff]/90 text-white" 
                  : "text-white/70 hover:text-white/95 hover:bg-white/10"
              }`}
              data-testid="button-view-projects"
            >
              <Users className="w-4 h-4 md:w-5 md:h-5" />
              <span className="hidden sm:inline">Progetti</span>
            </Button>
            <Button
              onClick={() => setSelectedView("events")}
              variant={selectedView === "events" ? "default" : "ghost"}
              className={`gap-2 h-10 md:h-12 text-sm md:text-base ${
                selectedView === "events" 
                  ? "bg-[#0a84ff] hover:bg-[#0a84ff]/90 text-white" 
                  : "text-white/70 hover:text-white/95 hover:bg-white/10"
              }`}
              data-testid="button-view-events"
            >
              <CalendarDays className="w-4 h-4 md:w-5 md:h-5" />
              <span className="hidden sm:inline">Eventi</span>
            </Button>
            <Button
              onClick={() => setSelectedView("recordings")}
              variant={selectedView === "recordings" ? "default" : "ghost"}
              className={`gap-2 h-10 md:h-12 text-sm md:text-base ${
                selectedView === "recordings" 
                  ? "bg-[#0a84ff] hover:bg-[#0a84ff]/90 text-white" 
                  : "text-white/70 hover:text-white/95 hover:bg-white/10"
              }`}
              data-testid="button-view-recordings"
            >
              <FileAudio className="w-4 h-4 md:w-5 md:h-5" />
              <span className="hidden sm:inline">Riunioni</span>
            </Button>
            <Button
              onClick={() => setSelectedView("analytics")}
              variant={selectedView === "analytics" ? "default" : "ghost"}
              className={`gap-2 h-10 md:h-12 text-sm md:text-base ${
                selectedView === "analytics" 
                  ? "bg-[#0a84ff] hover:bg-[#0a84ff]/90 text-white" 
                  : "text-white/70 hover:text-white/95 hover:bg-white/10"
              }`}
              data-testid="button-view-analytics"
            >
              <BarChart3 className="w-4 h-4 md:w-5 md:h-5" />
              <span className="hidden sm:inline">Analytics</span>
            </Button>
          </div>
        </div>

        {/* Tasks View */}
        {selectedView === "tasks" && (
          <div>
            {/* Toolbar */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 md:gap-6 mb-8 md:mb-12 bg-gradient-to-r from-[#111111] to-[#0d0d0d] rounded-2xl md:rounded-3xl p-4 md:p-6 border border-white/[0.08]">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
                <div className="flex items-center gap-3">
                  <LayoutDashboard className="w-5 h-5 md:w-6 md:h-6 text-[#0a84ff]" />
                  <h2 className="text-lg md:text-xl font-bold text-white/95">Billboard Task</h2>
                </div>
                <Select value={groupBy} onValueChange={(value: any) => setGroupBy(value)}>
                  <SelectTrigger className="w-full sm:w-[200px] bg-white/[0.05] border-white/10 text-white/90 h-10 md:h-11" data-testid="select-group-by">
                    <SelectValue placeholder="Raggruppa per..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="status">Per Stato</SelectItem>
                    <SelectItem value="project">Per Progetto</SelectItem>
                    <SelectItem value="deadline">Per Scadenza</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button 
                disabled
                className="gap-2 bg-white/10 text-white/50 cursor-not-allowed h-10 md:h-12 px-4 md:px-6 text-sm md:text-base w-full md:w-auto"
                data-testid="button-add-task"
              >
                <Plus className="w-4 h-4 md:w-5 md:h-5" />
                <span className="hidden sm:inline">Nuovo Task</span>
                <span className="sm:hidden">Nuovo</span>
                <Eye className="w-3 h-3 md:w-4 md:h-4 ml-1" />
              </Button>
            </div>

            {/* Task Groups */}
            <div className="space-y-8 md:space-y-12">
              {Object.entries(groupedTasks).map(([group, tasks]) => (
                <div key={group}>
                  <div className="flex items-center gap-3 md:gap-4 mb-4 md:mb-6">
                    <h3 className="text-base md:text-lg font-bold text-white/90">{group}</h3>
                    <Badge className="bg-white/10 text-white/70 border-white/20 text-xs md:text-sm">
                      {tasks.length}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
                    {tasks.map((task) => (
                      <Card 
                        key={task.id} 
                        className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] border-white/[0.08] shadow-[0_4px_12px_rgba(0,0,0,0.4)] hover-elevate"
                        data-testid={`card-task-${task.id}`}
                      >
                        <CardHeader className="pb-3 md:pb-4">
                          <div className="flex items-start justify-between gap-2 md:gap-3">
                            <div className="flex items-center gap-2">
                              <Badge className="bg-[#0a84ff]/20 text-[#0a84ff] border-[#0a84ff]/30 text-[10px] sm:text-xs">
                                #{task.taskNumber}
                              </Badge>
                              <Badge className={`text-[10px] sm:text-xs ${priorityColors[task.priority as keyof typeof priorityColors]}`}>
                                {task.priority}
                              </Badge>
                            </div>
                            {task.completed && (
                              <CheckCircle2 className="w-5 h-5 md:w-6 md:h-6 text-[#32d74b]" />
                            )}
                          </div>
                          <h4 className="text-sm md:text-base font-semibold text-white/95 mt-2 md:mt-3 line-clamp-2">
                            {task.title}
                          </h4>
                          <p className="text-xs md:text-sm text-white/50 line-clamp-2 mt-1 md:mt-2">
                            {task.description}
                          </p>
                        </CardHeader>
                        <CardContent className="space-y-3 md:space-y-4">
                          <div className="flex items-center gap-2 text-xs md:text-sm text-white/60">
                            <Calendar className="w-3 h-3 md:w-4 md:h-4" />
                            <span>{task.projectTitle}</span>
                          </div>
                          
                          {task.deadline && (
                            <div className="flex items-center gap-2 text-xs md:text-sm">
                              <Clock className="w-3 h-3 md:w-4 md:h-4 text-white/60" />
                              <span className={task.deadline < new Date() && !task.completed ? "text-red-400" : "text-white/70"}>
                                {format(task.deadline, "dd MMM yyyy", { locale: it })}
                              </span>
                            </div>
                          )}

                          <div className="pt-2 md:pt-3 border-t border-white/[0.06]">
                            <div className="flex items-center gap-2 text-xs md:text-sm">
                              <User className="w-3 h-3 md:w-4 md:h-4 text-white/60" />
                              <span className="text-white/70">Owner:</span>
                              <span className="text-white/90 font-medium">{task.owner}</span>
                            </div>
                            {task.approver && (
                              <div className="flex items-center gap-2 text-xs md:text-sm mt-1 md:mt-2">
                                <CheckCircle2 className="w-3 h-3 md:w-4 md:h-4 text-white/60" />
                                <span className="text-white/70">Approver:</span>
                                <span className="text-white/90 font-medium">{task.approver}</span>
                              </div>
                            )}
                            {task.coOwners.length > 0 && (
                              <div className="flex items-center gap-2 text-xs md:text-sm mt-1 md:mt-2">
                                <Users className="w-3 h-3 md:w-4 md:h-4 text-white/60" />
                                <span className="text-white/70">Co-owners:</span>
                                <span className="text-white/90 font-medium">{task.coOwners.join(", ")}</span>
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Projects View */}
        {selectedView === "projects" && (
          <div>
            <div className="flex items-center gap-3 md:gap-4 mb-6 md:mb-8">
              <Users className="w-5 h-5 md:w-6 md:h-6 text-[#0a84ff]" />
              <h2 className="text-lg md:text-xl font-bold text-white/95">Panoramica Progetti</h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6">
              {mockProjects.map((project) => {
                const progress = (project.completedTasks / project.totalTasks) * 100;
                return (
                  <Card 
                    key={project.id} 
                    className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] border-white/[0.08] shadow-[0_4px_12px_rgba(0,0,0,0.4)] hover-elevate"
                    data-testid={`card-project-${project.id}`}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <h3 className="text-base md:text-lg font-bold text-white/95 mb-2">{project.title}</h3>
                          <p className="text-xs md:text-sm text-white/60 line-clamp-2">{project.description}</p>
                        </div>
                        <Badge className="bg-[#0a84ff]/20 text-[#0a84ff] border-[#0a84ff]/30 text-xs">
                          {statusLabels[project.status as keyof typeof statusLabels]}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4 md:space-y-6">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs md:text-sm text-white/70">Progresso</span>
                          <span className="text-xs md:text-sm font-semibold text-white/90">
                            {project.completedTasks}/{project.totalTasks} task
                          </span>
                        </div>
                        <Progress value={progress} className="h-2 md:h-3 bg-white/10" />
                        <p className="text-xs text-white/50 mt-1 md:mt-2">{Math.round(progress)}% completato</p>
                      </div>

                      <div className="pt-3 md:pt-4 border-t border-white/[0.06]">
                        <p className="text-xs md:text-sm text-white/70 mb-2">Team Members</p>
                        <div className="flex flex-wrap gap-2">
                          {project.teamMembers.map((member, idx) => (
                            <Badge 
                              key={idx} 
                              className="bg-white/[0.05] text-white/80 border-white/10 text-xs"
                            >
                              {member}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <div className="mt-6 md:mt-8 p-4 md:p-6 bg-gradient-to-r from-[#0a84ff]/10 to-[#007aff]/10 border border-[#0a84ff]/20 rounded-2xl md:rounded-3xl">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
                <Sparkles className="w-5 h-5 md:w-6 md:h-6 text-[#0a84ff]" />
                <div className="flex-1">
                  <h4 className="text-sm md:text-base font-semibold text-white/95 mb-1">Gestione Progetti Democratica</h4>
                  <p className="text-xs md:text-sm text-white/70">
                    Tutti gli utenti autenticati possono gestire task all'interno dei progetti. Gli admin possono creare e gestire i progetti.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Recordings View */}
        {selectedView === "recordings" && (
          <div>
            <div className="flex items-center justify-between gap-3 md:gap-4 mb-6 md:mb-8">
              <div className="flex items-center gap-3 md:gap-4">
                <FileAudio className="w-5 h-5 md:w-6 md:h-6 text-[#0a84ff]" />
                <h2 className="text-lg md:text-xl font-bold text-white/95">Registrazioni Riunioni con AI</h2>
              </div>
              <Button
                onClick={() => setShowUploadForm(!showUploadForm)}
                className="gap-2 bg-[#0a84ff] hover:bg-[#007aff] text-white"
                data-testid="button-toggle-upload-form"
              >
                <Upload className="w-4 h-4" />
                <span className="hidden sm:inline">Carica Registrazione</span>
              </Button>
            </div>

            {/* Upload Form */}
            {showUploadForm && (
              <Card className="mb-6 bg-gradient-to-br from-[#111111] to-[#0d0d0d] border-white/[0.08]">
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <Upload className="w-5 h-5 text-[#0a84ff]" />
                    <h3 className="text-base font-bold text-white/95">Carica Nuova Registrazione</h3>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {!uploadingFile ? (
                    <>
                      <div>
                        <label className="text-sm text-white/70 mb-2 block">Titolo Riunione</label>
                        <Input
                          placeholder="Es: Planning Sprint Q2"
                          className="bg-white/[0.05] border-white/10 text-white/90 placeholder:text-white/40"
                          data-testid="input-recording-title"
                        />
                      </div>
                      <div>
                        <label className="text-sm text-white/70 mb-2 block">File Audio</label>
                        <div className="relative">
                          <Input
                            type="file"
                            accept="audio/*"
                            onChange={handleFileUpload}
                            className="bg-white/[0.05] border-white/10 text-white/90 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-[#0a84ff] file:text-white file:text-sm hover:file:bg-[#007aff]"
                            data-testid="input-recording-file"
                          />
                        </div>
                        <p className="text-xs text-white/50 mt-2">Formati supportati: MP3, WAV, M4A, OGG (max 200MB)</p>
                      </div>
                      <div className="flex items-center gap-2 p-3 bg-[#0a84ff]/10 border border-[#0a84ff]/20 rounded-lg">
                        <Sparkles className="w-4 h-4 text-[#0a84ff]" />
                        <p className="text-xs text-white/70">
                          L'audio verrà trascritto con Whisper-1 e riassunto automaticamente con GPT-4o
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center gap-3">
                        <FileAudio className="w-8 h-8 text-[#0a84ff]" />
                        <div className="flex-1">
                          <p className="text-sm font-medium text-white/90">{uploadingFile.name}</p>
                          <p className="text-xs text-white/50">{(uploadingFile.size / 1024 / 1024).toFixed(2)} MB</p>
                        </div>
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm text-white/70">Upload in corso...</span>
                          <span className="text-sm font-semibold text-[#0a84ff]">{uploadProgress}%</span>
                        </div>
                        <Progress value={uploadProgress} className="h-2 bg-white/10" />
                      </div>
                      {uploadProgress === 100 && (
                        <div className="flex items-center gap-2 p-3 bg-[#32d74b]/10 border border-[#32d74b]/20 rounded-lg">
                          <CheckCircle2 className="w-4 h-4 text-[#32d74b]" />
                          <p className="text-sm text-white/90">Upload completato! Elaborazione AI in corso...</p>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <Badge variant="outline" className="bg-white/[0.05] border-white/10 text-white/50 text-xs">
                      <Eye className="w-3 h-3 mr-1" />
                      Solo Demo
                    </Badge>
                  </div>
                </CardContent>
              </Card>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
              {mockRecordings.map((recording) => {
                const formatDuration = (seconds: number): string => {
                  const hours = Math.floor(seconds / 3600);
                  const minutes = Math.floor((seconds % 3600) / 60);
                  const secs = seconds % 60;
                  if (hours > 0) return `${hours}h ${minutes}m`;
                  if (minutes > 0) return `${minutes}m ${secs}s`;
                  return `${secs}s`;
                };

                return (
                  <Card 
                    key={recording.id} 
                    className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] border-white/[0.08] shadow-[0_4px_12px_rgba(0,0,0,0.4)] hover-elevate cursor-pointer"
                    onClick={() => setSelectedRecording(recording)}
                    data-testid={`card-recording-${recording.id}`}
                  >
                    <CardHeader>
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-base md:text-lg font-bold text-white/95 flex-1">{recording.title}</h3>
                        <Badge className="bg-[#32d74b]/20 text-[#32d74b] border-[#32d74b]/30 text-xs">
                          Completato
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 mt-3">
                        <div className="flex items-center gap-1.5 text-xs text-white/60">
                          <Clock className="w-3 h-3" />
                          {formatDuration(recording.duration)}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-white/60">
                          <User className="w-3 h-3" />
                          {recording.createdBy}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="text-xs text-white/50">
                        {format(recording.recordedAt, "d MMMM yyyy 'alle' HH:mm", { locale: it })}
                      </div>
                      
                      <div className="pt-3 border-t border-white/[0.06] space-y-3">
                        <div>
                          <div className="flex items-center gap-2 mb-1.5">
                            <FileAudio className="w-3.5 h-3.5 text-white/60" />
                            <span className="text-xs font-medium text-white/70">Trascrizione (Whisper-1)</span>
                          </div>
                          <p className="text-xs text-white/50">Trascrizione automatica completata</p>
                        </div>
                        
                        <div>
                          <div className="flex items-center gap-2 mb-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-[#0a84ff]" />
                            <span className="text-xs font-medium text-white/90">Riassunto (GPT-4o)</span>
                          </div>
                          <p className="text-xs md:text-sm text-white/70 line-clamp-3">
                            {recording.summary.split("\n")[0]}
                          </p>
                        </div>
                      </div>

                      <Button 
                        disabled
                        className="w-full gap-2 bg-white/10 text-white/50 cursor-not-allowed h-9"
                        data-testid={`button-view-recording-${recording.id}`}
                      >
                        Visualizza Dettagli
                        <Eye className="w-3 h-3 md:w-4 md:h-4" />
                      </Button>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            <div className="mt-6 md:mt-8 p-4 md:p-6 bg-gradient-to-r from-[#0a84ff]/10 to-[#007aff]/10 border border-[#0a84ff]/20 rounded-2xl md:rounded-3xl">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
                <Sparkles className="w-5 h-5 md:w-6 md:h-6 text-[#0a84ff]" />
                <div className="flex-1">
                  <h4 className="text-sm md:text-base font-semibold text-white/95 mb-1">Registrazioni con AI Integrata</h4>
                  <p className="text-xs md:text-sm text-white/70">
                    Tutti gli utenti autenticati possono registrare riunioni. Trascrizione automatica con Whisper-1 e riassunti AI generati con GPT-4o per ogni meeting.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Analytics View */}
        {selectedView === "analytics" && (
          <div>
            <div className="flex items-center gap-3 md:gap-4 mb-6 md:mb-8">
              <BarChart3 className="w-5 h-5 md:w-6 md:h-6 text-[#0a84ff]" />
              <h2 className="text-lg md:text-xl font-bold text-white/95">Analytics Progetti e Costi</h2>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 md:gap-6 mb-8">
              <Card className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] border-white/[0.08]">
                <CardHeader className="pb-3">
                  <p className="text-xs text-white/50 uppercase tracking-wider">Progetti Totali</p>
                  <p className="text-2xl md:text-3xl font-bold text-white/95">{mockAnalytics.length}</p>
                </CardHeader>
              </Card>
              
              <Card className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] border-white/[0.08]">
                <CardHeader className="pb-3">
                  <p className="text-xs text-white/50 uppercase tracking-wider">Giorni Lavorativi</p>
                  <p className="text-2xl md:text-3xl font-bold text-[#0a84ff]">
                    {mockAnalytics.reduce((sum, p) => sum + p.totalWorkingDays, 0).toFixed(1)}
                  </p>
                </CardHeader>
              </Card>
              
              <Card className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] border-white/[0.08]">
                <CardHeader className="pb-3">
                  <p className="text-xs text-white/50 uppercase tracking-wider">Costo Totale</p>
                  <p className="text-2xl md:text-3xl font-bold text-[#32d74b]">
                    €{mockAnalytics.reduce((sum, p) => sum + p.totalCost, 0).toLocaleString()}
                  </p>
                </CardHeader>
              </Card>
              
              <Card className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] border-white/[0.08]">
                <CardHeader className="pb-3">
                  <p className="text-xs text-white/50 uppercase tracking-wider">Task Totali</p>
                  <p className="text-2xl md:text-3xl font-bold text-white/95">
                    {mockAnalytics.reduce((sum, p) => sum + p.tasksCount, 0)}
                  </p>
                </CardHeader>
              </Card>
              
              <Card className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] border-white/[0.08]">
                <CardHeader className="pb-3">
                  <p className="text-xs text-white/50 uppercase tracking-wider">Task Completati</p>
                  <p className="text-2xl md:text-3xl font-bold text-[#ffd60a]">
                    {mockAnalytics.reduce((sum, p) => sum + p.completedTasksCount, 0)}
                  </p>
                </CardHeader>
              </Card>
            </div>

            {/* Project Breakdown */}
            <div className="space-y-4">
              {mockAnalytics.map((project) => {
                const isExpanded = expandedProjects.has(project.id);
                const toggleExpand = () => {
                  const newExpanded = new Set(expandedProjects);
                  if (isExpanded) {
                    newExpanded.delete(project.id);
                  } else {
                    newExpanded.add(project.id);
                  }
                  setExpandedProjects(newExpanded);
                };

                return (
                  <Collapsible key={project.id} open={isExpanded} onOpenChange={toggleExpand}>
                    <Card className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] border-white/[0.08] hover-elevate">
                      <CollapsibleTrigger className="w-full" data-testid={`collapsible-project-${project.id}`}>
                        <CardHeader>
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1 text-left">
                              <h3 className="text-base md:text-lg font-bold text-white/95 mb-2">{project.title}</h3>
                              <p className="text-xs md:text-sm text-white/60">{project.description}</p>
                            </div>
                            <ChevronDown 
                              className={`w-5 h-5 text-white/60 transition-transform ${isExpanded ? "rotate-180" : ""}`} 
                            />
                          </div>
                          
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                            <div>
                              <p className="text-xs text-white/50 mb-1">Giorni Lavorativi</p>
                              <p className="text-lg font-bold text-[#0a84ff]">{project.totalWorkingDays.toFixed(1)}</p>
                            </div>
                            <div>
                              <p className="text-xs text-white/50 mb-1">Costo Totale</p>
                              <p className="text-lg font-bold text-[#32d74b]">€{project.totalCost.toLocaleString()}</p>
                            </div>
                            <div>
                              <p className="text-xs text-white/50 mb-1">Task</p>
                              <p className="text-lg font-bold text-white/90">{project.tasksCount}</p>
                            </div>
                            <div>
                              <p className="text-xs text-white/50 mb-1">Completati</p>
                              <p className="text-lg font-bold text-[#ffd60a]">{project.completedTasksCount}</p>
                            </div>
                          </div>
                        </CardHeader>
                      </CollapsibleTrigger>
                      
                      <CollapsibleContent>
                        <CardContent className="pt-0">
                          <div className="border-t border-white/[0.06] pt-4">
                            <h4 className="text-sm font-semibold text-white/90 mb-3">Breakdown per Utente</h4>
                            <div className="overflow-x-auto">
                              <Table>
                                <TableHeader>
                                  <TableRow className="border-white/[0.06] hover:bg-white/[0.02]">
                                    <TableHead className="text-white/70">Utente</TableHead>
                                    <TableHead className="text-right text-white/70">Tariffa (€/g)</TableHead>
                                    <TableHead className="text-right text-white/70">Giorni</TableHead>
                                    <TableHead className="text-right text-white/70">Costo</TableHead>
                                    <TableHead className="text-right text-white/70">Task</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {project.userBreakdown.map((user, idx) => (
                                    <TableRow key={idx} className="border-white/[0.06] hover:bg-white/[0.02]">
                                      <TableCell>
                                        <div>
                                          <p className="font-medium text-white/90 text-sm">{user.userName}</p>
                                          <p className="text-xs text-white/50">{user.userEmail}</p>
                                        </div>
                                      </TableCell>
                                      <TableCell className="text-right text-white/70 text-sm">
                                        €{user.dailyRate}
                                      </TableCell>
                                      <TableCell className="text-right font-medium text-white/90 text-sm">
                                        {user.totalDays.toFixed(1)}
                                      </TableCell>
                                      <TableCell className="text-right font-semibold text-[#32d74b] text-sm">
                                        €{user.totalCost.toLocaleString()}
                                      </TableCell>
                                      <TableCell className="text-right text-white/70 text-sm">
                                        {user.tasksCount}
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          </div>
                        </CardContent>
                      </CollapsibleContent>
                    </Card>
                  </Collapsible>
                );
              })}
            </div>

            <div className="mt-6 md:mt-8 p-4 md:p-6 bg-gradient-to-r from-[#0a84ff]/10 to-[#007aff]/10 border border-[#0a84ff]/20 rounded-2xl md:rounded-3xl">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
                <TrendingUp className="w-5 h-5 md:w-6 md:h-6 text-[#0a84ff]" />
                <div className="flex-1">
                  <h4 className="text-sm md:text-base font-semibold text-white/95 mb-1">Analytics Avanzate con Export Excel</h4>
                  <p className="text-xs md:text-sm text-white/70">
                    Dashboard analytics completa per admin con metriche dettagliate per progetto, calcolo automatico dei costi basato su tariffe giornaliere, giorni lavorativi (esclusi weekend e festività italiane), e export in formato Excel.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Events View */}
        {selectedView === "events" && (
          <div>
            <div className="flex items-center gap-3 md:gap-4 mb-6 md:mb-8">
              <CalendarDays className="w-5 h-5 md:w-6 md:h-6 text-[#0a84ff]" />
              <h2 className="text-lg md:text-xl font-bold text-white/95">Eventi e Registrazioni</h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
              {mockEvents.map((event) => (
                <Card 
                  key={event.id} 
                  className="bg-gradient-to-br from-[#111111] to-[#0d0d0d] border-white/[0.08] shadow-[0_4px_12px_rgba(0,0,0,0.4)] hover-elevate"
                  data-testid={`card-event-${event.id}`}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base md:text-lg font-bold text-white/95">{event.title}</h3>
                      <Calendar className="w-5 h-5 text-[#0a84ff]" />
                    </div>
                    <p className="text-xs md:text-sm text-white/60 line-clamp-3 mt-2">{event.description}</p>
                  </CardHeader>
                  <CardContent className="space-y-3 md:space-y-4">
                    <div className="flex items-center gap-2 text-xs md:text-sm">
                      <Clock className="w-3 h-3 md:w-4 md:h-4 text-white/60" />
                      <span className="text-white/70">
                        {format(event.startDate, "dd MMM yyyy 'alle' HH:mm", { locale: it })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-xs md:text-sm">
                      <Calendar className="w-3 h-3 md:w-4 md:h-4 text-white/60" />
                      <span className="text-white/70">{event.location}</span>
                    </div>

                    <div className="pt-3 md:pt-4 border-t border-white/[0.06]">
                      <div className="flex items-center justify-between">
                        <span className="text-xs md:text-sm text-white/70">Partecipanti</span>
                        <Badge className="bg-[#32d74b]/20 text-[#32d74b] border-[#32d74b]/30">
                          {event.registrations} iscritti
                        </Badge>
                      </div>
                    </div>

                    <Button 
                      disabled
                      className="w-full gap-2 bg-white/10 text-white/50 cursor-not-allowed h-9 md:h-10"
                      data-testid={`button-register-${event.id}`}
                    >
                      Registrati
                      <Eye className="w-3 h-3 md:w-4 md:h-4" />
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="mt-6 md:mt-8 p-4 md:p-6 bg-gradient-to-r from-[#0a84ff]/10 to-[#007aff]/10 border border-[#0a84ff]/20 rounded-2xl md:rounded-3xl">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
                <Sparkles className="w-5 h-5 md:w-6 md:h-6 text-[#0a84ff]" />
                <div className="flex-1">
                  <h4 className="text-sm md:text-base font-semibold text-white/95 mb-1">Sistema Eventi Democratico</h4>
                  <p className="text-xs md:text-sm text-white/70">
                    Tutti gli utenti autenticati possono creare, modificare e gestire eventi. Sistema di registrazione integrato con Google Calendar.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Call to Action */}
        <div className="mt-12 md:mt-16 bg-gradient-to-br from-[#0a84ff] via-[#007aff] to-[#0066cc] rounded-3xl md:rounded-[2rem] p-6 md:p-12 border border-white/10 shadow-[0_20px_60px_rgba(10,132,255,0.3)]">
          <div className="max-w-3xl mx-auto text-center">
            <Sparkles className="w-10 h-10 md:w-12 md:h-12 text-white mx-auto mb-4 md:mb-6 animate-pulse" />
            <h2 className="text-2xl md:text-3xl lg:text-4xl font-bold text-white mb-3 md:mb-4">
              Pronto a potenziare il tuo team?
            </h2>
            <p className="text-base md:text-lg text-white/90 mb-6 md:mb-8 leading-relaxed">
              TeamUpp è la soluzione completa per la gestione di progetti, task ed eventi. Sistema democratico, AI integrata, analytics avanzate e molto altro.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
              <Link href="/info">
                <Button 
                  size="lg" 
                  className="bg-white hover:bg-white/90 text-[#0a84ff] font-bold gap-2 h-12 md:h-14 px-6 md:px-8 text-base md:text-lg w-full sm:w-auto shadow-lg"
                  data-testid="button-scopri-teamupp"
                >
                  Scopri TeamUpp
                  <ArrowRight className="w-4 h-4 md:w-5 md:h-5" />
                </Button>
              </Link>
              <Link href="/login">
                <Button 
                  size="lg" 
                  variant="outline"
                  className="bg-white/10 hover:bg-white/20 text-white border-white/30 font-semibold gap-2 h-12 md:h-14 px-6 md:px-8 text-base md:text-lg w-full sm:w-auto backdrop-blur-sm"
                  data-testid="button-accedi"
                >
                  Accedi alla Piattaforma
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* AI Assistant - Floating Button */}
      <DemoAIAssistant />
    </div>
  );
}
