import { useQuery } from "@tanstack/react-query";
import { useState, Fragment } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ChevronDown, ChevronRight, TrendingUp } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";

type ProjectTask = {
  id: string;
  taskNumber: string;
  title: string;
  ownerName: string;
  completionDate: string | null;
  totalHours: number;
  totalCost: number;
};

type ProjectCost = {
  id: string;
  title: string;
  description: string;
  completedTasksCount: number;
  totalHours: number;
  totalCost: number;
  tasks: ProjectTask[];
};

export default function AdminProjectCosts() {
  const [expandedProjects, setExpandedProjects] = useState<Set<string>>(new Set());

  const { data: projects, isLoading } = useQuery<ProjectCost[]>({
    queryKey: ["/api/admin/projects/costs"],
  });

  const toggleProject = (projectId: string) => {
    const newExpanded = new Set(expandedProjects);
    if (newExpanded.has(projectId)) {
      newExpanded.delete(projectId);
    } else {
      newExpanded.add(projectId);
    }
    setExpandedProjects(newExpanded);
  };

  // Calculate totals across all projects
  const grandTotalTasks = projects?.reduce((sum, p) => sum + p.completedTasksCount, 0) || 0;
  const grandTotalHours = projects?.reduce((sum, p) => sum + p.totalHours, 0) || 0;
  const grandTotalCost = projects?.reduce((sum, p) => sum + p.totalCost, 0) || 0;
  const avgCostPerTask = grandTotalTasks > 0 ? grandTotalCost / grandTotalTasks : 0;

  return (
    <Card className="border-border/40 shadow-lg" data-testid="card-project-costs">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-2xl font-bold" data-testid="title-project-costs">
              Costi per Progetto
            </CardTitle>
            <CardDescription data-testid="description-project-costs">
              Visualizza i costi aggregati di tutti i task completati per ogni progetto
            </CardDescription>
          </div>
          <TrendingUp className="w-8 h-8 text-primary" />
        </div>
      </CardHeader>
      <CardContent>
        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <Card className="border-border/40" data-testid="card-stat-projects">
            <CardHeader className="pb-2">
              <CardDescription className="text-xs">Progetti</CardDescription>
              <CardTitle className="text-2xl" data-testid="stat-projects-count">
                {projects?.length || 0}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-border/40" data-testid="card-stat-tasks">
            <CardHeader className="pb-2">
              <CardDescription className="text-xs">Task Completati</CardDescription>
              <CardTitle className="text-2xl" data-testid="stat-tasks-count">
                {grandTotalTasks}
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-border/40" data-testid="card-stat-hours">
            <CardHeader className="pb-2">
              <CardDescription className="text-xs">Ore Totali</CardDescription>
              <CardTitle className="text-2xl" data-testid="stat-hours-total">
                {grandTotalHours.toFixed(1)}h
              </CardTitle>
            </CardHeader>
          </Card>
          <Card className="border-border/40" data-testid="card-stat-cost">
            <CardHeader className="pb-2">
              <CardDescription className="text-xs">Costo Totale</CardDescription>
              <CardTitle className="text-2xl text-primary" data-testid="stat-cost-total">
                €{grandTotalCost.toFixed(2)}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        <div className="mb-4 flex items-center justify-between">
          <p className="text-sm text-muted-foreground" data-testid="text-avg-cost">
            Media costo per task: <span className="font-semibold">€{avgCostPerTask.toFixed(2)}</span>
          </p>
        </div>

        {isLoading ? (
          <div className="space-y-2" data-testid="loading-skeleton">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : !projects || projects.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground" data-testid="empty-state">
            <p className="text-lg">Nessun progetto con task completati</p>
          </div>
        ) : (
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50">
                  <TableHead className="w-12"></TableHead>
                  <TableHead data-testid="header-project">Progetto</TableHead>
                  <TableHead className="text-right" data-testid="header-tasks">Task</TableHead>
                  <TableHead className="text-right" data-testid="header-hours">Ore</TableHead>
                  <TableHead className="text-right" data-testid="header-cost">Costo</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {projects.map((project) => (
                  <Fragment key={project.id}>
                    <TableRow
                      className="cursor-pointer hover-elevate"
                      onClick={() => toggleProject(project.id)}
                      data-testid={`row-project-${project.id}`}
                    >
                      <TableCell>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="w-6 h-6"
                          data-testid={`button-expand-${project.id}`}
                        >
                          {expandedProjects.has(project.id) ? (
                            <ChevronDown className="w-4 h-4" />
                          ) : (
                            <ChevronRight className="w-4 h-4" />
                          )}
                        </Button>
                      </TableCell>
                      <TableCell data-testid={`text-project-title-${project.id}`}>
                        <div>
                          <p className="font-semibold">{project.title}</p>
                          {project.description && (
                            <p className="text-xs text-muted-foreground line-clamp-1">
                              {project.description}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right" data-testid={`text-tasks-count-${project.id}`}>
                        <Badge variant="secondary">
                          {project.completedTasksCount}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right" data-testid={`text-hours-${project.id}`}>
                        <Badge variant="secondary">
                          {project.totalHours.toFixed(2)}h
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right" data-testid={`text-cost-${project.id}`}>
                        <Badge variant="default" className="bg-primary/10 text-primary border-primary/20">
                          €{project.totalCost.toFixed(2)}
                        </Badge>
                      </TableCell>
                    </TableRow>

                    {/* Expandable Task Details */}
                    {expandedProjects.has(project.id) && (
                      <TableRow data-testid={`row-tasks-${project.id}`}>
                        <TableCell colSpan={5} className="bg-muted/30 p-6">
                          <div className="space-y-4">
                            <h4 className="text-sm font-semibold">Task Completati</h4>
                            
                            {project.tasks.length > 0 ? (
                              <div className="border rounded-lg overflow-hidden">
                                <Table>
                                  <TableHeader>
                                    <TableRow className="bg-background">
                                      <TableHead data-testid={`header-task-number-${project.id}`}>Task #</TableHead>
                                      <TableHead data-testid={`header-task-title-${project.id}`}>Titolo</TableHead>
                                      <TableHead data-testid={`header-task-owner-${project.id}`}>Owner</TableHead>
                                      <TableHead data-testid={`header-task-completion-${project.id}`}>Completato</TableHead>
                                      <TableHead className="text-right" data-testid={`header-task-hours-${project.id}`}>Ore</TableHead>
                                      <TableHead className="text-right" data-testid={`header-task-cost-${project.id}`}>Costo</TableHead>
                                    </TableRow>
                                  </TableHeader>
                                  <TableBody>
                                    {project.tasks.map((task) => (
                                      <TableRow key={task.id} data-testid={`row-task-${task.id}`}>
                                        <TableCell className="font-mono text-sm" data-testid={`text-task-number-${task.id}`}>
                                          #{task.taskNumber}
                                        </TableCell>
                                        <TableCell data-testid={`text-task-title-${task.id}`}>
                                          {task.title}
                                        </TableCell>
                                        <TableCell className="text-muted-foreground" data-testid={`text-task-owner-${task.id}`}>
                                          {task.ownerName}
                                        </TableCell>
                                        <TableCell data-testid={`text-task-completion-${task.id}`}>
                                          {task.completionDate
                                            ? format(new Date(task.completionDate), "dd MMM yyyy", { locale: it })
                                            : "N/A"}
                                        </TableCell>
                                        <TableCell className="text-right" data-testid={`text-task-hours-${task.id}`}>
                                          <Badge variant="outline" className="font-mono">
                                            {task.totalHours.toFixed(2)}h
                                          </Badge>
                                        </TableCell>
                                        <TableCell className="text-right" data-testid={`text-task-cost-${task.id}`}>
                                          <Badge variant="outline" className="font-mono">
                                            €{task.totalCost.toFixed(2)}
                                          </Badge>
                                        </TableCell>
                                      </TableRow>
                                    ))}
                                  </TableBody>
                                </Table>
                              </div>
                            ) : (
                              <p className="text-sm text-muted-foreground" data-testid={`text-no-tasks-${project.id}`}>
                                Nessun task completato per questo progetto
                              </p>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
