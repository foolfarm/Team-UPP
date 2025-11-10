import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Download, TrendingUp, Users, Calendar, CheckCircle2, Euro } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { ChevronDown, ChevronRight } from "lucide-react";

type UserBreakdown = {
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  totalDays: number;
  totalCost: number;
  dailyRate: number;
  tasks: Array<{
    id: string;
    title: string;
    taskNumber: number;
    projectTaskNumber: number;
    days: number;
    cost: number;
    createdAt: Date;
    deadline: Date;
  }>;
};

type ProjectAnalytics = {
  id: string;
  title: string;
  description: string | null;
  startDate: Date | null;
  endDate: Date | null;
  totalWorkingDays: number;
  totalCost: number;
  createdBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  members: Array<{
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  }>;
  userBreakdown: UserBreakdown[];
  tasksCount: number;
  completedTasksCount: number;
};

export default function Analytics() {
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear.toString());
  const { toast } = useToast();
  const { user, isLoading: authLoading } = useAuth();
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());

  const { data: analytics, isLoading } = useQuery<ProjectAnalytics[]>({
    queryKey: ['/api/analytics/projects', selectedYear],
    queryFn: async () => {
      const response = await fetch(`/api/analytics/projects?year=${selectedYear}`);
      if (!response.ok) throw new Error('Failed to fetch analytics');
      return response.json();
    },
    enabled: !!user?.isAdmin,
  });

  const handleExport = async () => {
    try {
      const response = await fetch(`/api/analytics/projects/export?year=${selectedYear}`);
      if (!response.ok) throw new Error('Failed to export');
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `progetti_${selectedYear}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Export completato",
        description: `File progetti_${selectedYear}.xlsx scaricato con successo`,
      });
    } catch (error) {
      toast({
        title: "Errore",
        description: "Impossibile esportare i dati",
        variant: "destructive",
      });
    }
  };

  const toggleProject = (projectId: string) => {
    const newExpanded = new Set(expandedProjects);
    if (newExpanded.has(projectId)) {
      newExpanded.delete(projectId);
    } else {
      newExpanded.add(projectId);
    }
    setExpandedProjects(newExpanded);
  };

  if (authLoading) {
    return null;
  }

  if (!user?.isAdmin) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Accesso Negato</CardTitle>
            <CardDescription>
              Solo gli amministratori possono accedere alle analytics
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

  const totalProjects = analytics?.length || 0;
  const totalWorkingDays = analytics?.reduce((sum, p) => sum + p.totalWorkingDays, 0) || 0;
  const totalTasks = analytics?.reduce((sum, p) => sum + p.tasksCount, 0) || 0;
  const totalCompletedTasks = analytics?.reduce((sum, p) => sum + p.completedTasksCount, 0) || 0;
  const totalCost = analytics?.reduce((sum, p) => sum + p.totalCost, 0) || 0;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('it-IT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  };

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-7xl mx-auto px-4 md:px-6 py-4 md:py-6">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl md:text-3xl font-bold mb-2">Analytics Progetti</h1>
          <p className="text-muted-foreground">
            Analisi dettagliata dei progetti e giorni lavorativi per anno
          </p>
        </div>

        {/* Controls */}
        <div className="flex flex-col sm:flex-row gap-4 mb-6">
          <Select value={selectedYear} onValueChange={setSelectedYear}>
            <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-year">
              <SelectValue placeholder="Seleziona anno" />
            </SelectTrigger>
            <SelectContent>
              {years.map((year) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            onClick={handleExport}
            variant="outline"
            disabled={!analytics || analytics.length === 0}
            className="w-full sm:w-auto"
            data-testid="button-export"
          >
            <Download className="w-4 h-4 mr-2" />
            Esporta Excel
          </Button>
        </div>

        {/* KPI Cards */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-6">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-32" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4 mb-6">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Progetti Totali
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-primary" />
                  <span className="text-2xl font-bold">{totalProjects}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Giorni Lavorativi
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-primary" />
                  <span className="text-2xl font-bold">{totalWorkingDays.toFixed(1)}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Costo Totale
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <Euro className="w-5 h-5 text-primary" />
                  <span className="text-2xl font-bold" data-testid="text-total-cost">
                    {formatCurrency(totalCost)}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Task Totali
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary" />
                  <span className="text-2xl font-bold">{totalTasks}</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  Task Completati
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-primary" />
                  <span className="text-2xl font-bold">
                    {totalCompletedTasks} / {totalTasks}
                  </span>
                </div>
                {totalTasks > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {Math.round((totalCompletedTasks / totalTasks) * 100)}% completato
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Projects Table */}
        <Card>
          <CardHeader>
            <CardTitle>Dettaglio Progetti {selectedYear}</CardTitle>
            <CardDescription>
              Giorni lavorativi calcolati escludendo weekend e festività italiane
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-20" />
                ))}
              </div>
            ) : analytics && analytics.length > 0 ? (
              <div className="space-y-4">
                {analytics.map((project) => (
                  <Collapsible key={project.id}>
                    <Card>
                      <CollapsibleTrigger
                        className="w-full"
                        onClick={() => toggleProject(project.id)}
                        data-testid={`button-toggle-project-${project.id}`}
                      >
                        <CardHeader className="cursor-pointer hover-elevate">
                          <div className="flex items-start justify-between">
                            <div className="flex items-start gap-3 flex-1">
                              {expandedProjects.has(project.id) ? (
                                <ChevronDown className="w-5 h-5 mt-1 shrink-0" />
                              ) : (
                                <ChevronRight className="w-5 h-5 mt-1 shrink-0" />
                              )}
                              <div className="text-left flex-1">
                                <CardTitle className="text-lg mb-2">{project.title}</CardTitle>
                                {project.description && (
                                  <CardDescription className="mb-3">
                                    {project.description}
                                  </CardDescription>
                                )}
                                <div className="flex flex-wrap gap-2">
                                  <Badge variant="outline">
                                    {project.totalWorkingDays.toFixed(1)} giorni lavorativi
                                  </Badge>
                                  <Badge variant="outline" className="font-semibold">
                                    {formatCurrency(project.totalCost)} costo
                                  </Badge>
                                  <Badge variant="outline">
                                    {project.tasksCount} task ({project.completedTasksCount} completati)
                                  </Badge>
                                  {project.startDate && (
                                    <Badge variant="outline">
                                      {format(new Date(project.startDate), "d MMM yyyy", { locale: it })}
                                      {project.endDate && 
                                        ` - ${format(new Date(project.endDate), "d MMM yyyy", { locale: it })}`
                                      }
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        </CardHeader>
                      </CollapsibleTrigger>

                      <CollapsibleContent>
                        <CardContent className="pt-0">
                          <div className="mb-4">
                            <p className="text-sm text-muted-foreground mb-2">
                              <span className="font-medium">Creato da:</span>{" "}
                              {project.createdBy.firstName} {project.createdBy.lastName}
                            </p>
                          </div>

                          {project.userBreakdown.length > 0 ? (
                            <div className="border rounded-md overflow-hidden">
                              <Table>
                                <TableHeader>
                                  <TableRow>
                                    <TableHead>Utente</TableHead>
                                    <TableHead className="text-right">Tariffa (€/g)</TableHead>
                                    <TableHead className="text-right">Giorni Lavorativi</TableHead>
                                    <TableHead className="text-right">Costo Totale</TableHead>
                                    <TableHead className="text-right">N. Task</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {project.userBreakdown.map((breakdown) => (
                                    <TableRow key={breakdown.user.id} data-testid={`row-user-${breakdown.user.id}`}>
                                      <TableCell>
                                        <div>
                                          <p className="font-medium">
                                            {breakdown.user.firstName} {breakdown.user.lastName}
                                          </p>
                                          <p className="text-xs text-muted-foreground">
                                            {breakdown.user.email}
                                          </p>
                                        </div>
                                      </TableCell>
                                      <TableCell className="text-right text-muted-foreground">
                                        {formatCurrency(breakdown.dailyRate)}
                                      </TableCell>
                                      <TableCell className="text-right font-medium">
                                        {breakdown.totalDays.toFixed(1)}
                                      </TableCell>
                                      <TableCell className="text-right font-semibold">
                                        {formatCurrency(breakdown.totalCost)}
                                      </TableCell>
                                      <TableCell className="text-right">
                                        {breakdown.tasks.length}
                                      </TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground text-center py-4">
                              Nessun utente assegnato a questo progetto
                            </p>
                          )}
                        </CardContent>
                      </CollapsibleContent>
                    </Card>
                  </Collapsible>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <TrendingUp className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">
                  Nessun progetto trovato per l'anno {selectedYear}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
