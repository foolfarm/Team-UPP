import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient } from "@/lib/queryClient";
import { apiRequest } from "@/lib/queryClient";
import type { Lead } from "@shared/schema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Mail, Phone, Building2, Users, Calendar } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useToast } from "@/hooks/use-toast";

export default function AdminLeadsPage() {
  const { toast } = useToast();

  const { data: leads, isLoading } = useQuery<Lead[]>({
    queryKey: ["/api/leads"],
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return await apiRequest("PATCH", `/api/leads/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leads"] });
      toast({
        title: "Status aggiornato",
        description: "Lo status del lead è stato aggiornato con successo.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Errore",
        description: error.message || "Errore durante l'aggiornamento dello status.",
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    const statusConfig = {
      new: { label: "Nuovo", className: "bg-blue-500/10 text-blue-500 border-blue-500/20" },
      contacted: { label: "Contattato", className: "bg-yellow-500/10 text-yellow-500 border-yellow-500/20" },
      converted: { label: "Convertito", className: "bg-green-500/10 text-green-500 border-green-500/20" },
    };

    const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.new;
    return <Badge className={config.className}>{config.label}</Badge>;
  };

  const getPlanBadge = (plan: string) => {
    const planConfig = {
      "Team Piccolo": { className: "bg-primary/10 text-primary border-primary/20" },
      "Team Medio": { className: "bg-primary/20 text-primary border-primary/30" },
      "Team Grande": { className: "bg-primary/30 text-primary border-primary/40" },
    };

    const config = planConfig[plan as keyof typeof planConfig] || planConfig["Team Medio"];
    return <Badge className={config.className}>{plan}</Badge>;
  };

  const stats = {
    total: leads?.length || 0,
    new: leads?.filter((l) => l.status === "new").length || 0,
    contacted: leads?.filter((l) => l.status === "contacted").length || 0,
    converted: leads?.filter((l) => l.status === "converted").length || 0,
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold mb-2">Gestione Lead</h1>
        <p className="text-muted-foreground">
          Gestisci le richieste di informazioni ricevute dalla pagina pubblica
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Totale Lead</p>
                <p className="text-3xl font-bold">{stats.total}</p>
              </div>
              <Users className="w-8 h-8 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Nuovi</p>
                <p className="text-3xl font-bold text-blue-500">{stats.new}</p>
              </div>
              <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20">
                {Math.round((stats.new / (stats.total || 1)) * 100)}%
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Contattati</p>
                <p className="text-3xl font-bold text-yellow-500">{stats.contacted}</p>
              </div>
              <Badge className="bg-yellow-500/10 text-yellow-500 border-yellow-500/20">
                {Math.round((stats.contacted / (stats.total || 1)) * 100)}%
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Convertiti</p>
                <p className="text-3xl font-bold text-green-500">{stats.converted}</p>
              </div>
              <Badge className="bg-green-500/10 text-green-500 border-green-500/20">
                {Math.round((stats.converted / (stats.total || 1)) * 100)}%
              </Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Leads List */}
      <div className="space-y-4">
        {leads && leads.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <Users className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-muted-foreground">Nessun lead presente</p>
            </CardContent>
          </Card>
        ) : (
          leads?.map((lead) => (
            <Card key={lead.id} data-testid={`card-lead-${lead.id}`}>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex items-center gap-3 flex-wrap">
                      <CardTitle className="text-xl">
                        {lead.firstName} {lead.lastName}
                      </CardTitle>
                      {getStatusBadge(lead.status)}
                      {getPlanBadge(lead.plan)}
                    </div>
                    <CardDescription className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4" />
                        <a href={`mailto:${lead.email}`} className="hover:underline">
                          {lead.email}
                        </a>
                      </div>
                      {lead.phone && (
                        <div className="flex items-center gap-2">
                          <Phone className="w-4 h-4" />
                          <a href={`tel:${lead.phone}`} className="hover:underline">
                            {lead.phone}
                          </a>
                        </div>
                      )}
                      {lead.company && (
                        <div className="flex items-center gap-2">
                          <Building2 className="w-4 h-4" />
                          <span>{lead.company}</span>
                        </div>
                      )}
                      {lead.createdAt && (
                        <div className="flex items-center gap-2">
                          <Calendar className="w-4 h-4" />
                          <span>
                            {format(new Date(lead.createdAt), "dd MMMM yyyy 'alle' HH:mm", {
                              locale: it,
                            })}
                          </span>
                        </div>
                      )}
                    </CardDescription>
                  </div>

                  <div className="flex flex-col gap-2 sm:w-48">
                    <Select
                      value={lead.status}
                      onValueChange={(status) =>
                        updateStatusMutation.mutate({ id: lead.id, status })
                      }
                      disabled={updateStatusMutation.isPending}
                    >
                      <SelectTrigger data-testid={`select-status-${lead.id}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="new">Nuovo</SelectItem>
                        <SelectItem value="contacted">Contattato</SelectItem>
                        <SelectItem value="converted">Convertito</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardHeader>

              {lead.message && (
                <CardContent>
                  <div className="bg-muted/50 rounded-lg p-4">
                    <p className="text-sm font-semibold mb-2">Messaggio:</p>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {lead.message}
                    </p>
                  </div>
                </CardContent>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
