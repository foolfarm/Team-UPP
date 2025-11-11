import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FileAudio, Trash2, Clock, User, Loader2, RefreshCw, AlertCircle } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { useState } from "react";
import { RecordingSummaryDialog } from "./recording-summary-dialog";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Recording } from "@shared/schema";

interface RecordingWithCreator extends Recording {
  createdBy: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    username: string;
  };
}

interface RecordingsSectionProps {
  isAdmin: boolean;
}

export function RecordingsSection({ isAdmin }: RecordingsSectionProps) {
  const [selectedRecording, setSelectedRecording] = useState<RecordingWithCreator | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  
  const { toast } = useToast();

  const { data: recordings, isLoading } = useQuery<RecordingWithCreator[]>({
    queryKey: ["/api/recordings"],
    refetchInterval: (query) => {
      // Poll every 5 seconds if there are any recordings in "processing" state
      const data = query.state.data;
      const hasProcessing = data?.some(r => r.status === "processing");
      return hasProcessing ? 5000 : false;
    },
  });

  const handleDelete = async (id: string) => {
    if (!confirm("Sei sicuro di voler eliminare questa registrazione?")) {
      return;
    }

    setDeletingId(id);
    try {
      const response = await fetch(`/api/recordings/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      queryClient.invalidateQueries({ queryKey: ["/api/recordings"] });

      toast({
        title: "Registrazione eliminata",
        description: "La registrazione è stata eliminata con successo",
      });
    } catch (error) {
      console.error("Error deleting recording:", error);
      toast({
        title: "Errore",
        description: "Impossibile eliminare la registrazione",
        variant: "destructive",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleRetry = async (id: string) => {
    setRetryingId(id);
    try {
      const response = await apiRequest("POST", `/api/recordings/${id}/retry`, undefined);

      toast({
        title: "Elaborazione riavviata",
        description: "La registrazione verrà elaborata nuovamente",
      });

      // Refresh recordings list to show updated status
      queryClient.invalidateQueries({ queryKey: ["/api/recordings"] });
    } catch (error: any) {
      console.error("Error retrying recording:", error);
      const errorMessage = error.message || "Impossibile riavviare l'elaborazione";
      toast({
        title: "Errore",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setRetryingId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "completed":
        return <Badge variant="default" data-testid={`badge-status-completed`}>Completato</Badge>;
      case "processing":
        return <Badge variant="secondary" data-testid={`badge-status-processing`}><Loader2 className="w-3 h-3 mr-1 animate-spin" />Elaborazione</Badge>;
      case "failed":
        return <Badge variant="destructive" data-testid={`badge-status-failed`}>Errore</Badge>;
      default:
        return <Badge variant="outline" data-testid={`badge-status-pending`}>In attesa</Badge>;
    }
  };

  const formatDuration = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    }
    return `${secs}s`;
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardHeader>
              <Skeleton className="h-6 w-3/4" />
              <Skeleton className="h-4 w-1/2" />
            </CardHeader>
            <CardContent>
              <Skeleton className="h-20" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!recordings || recordings.length === 0) {
    return (
      <Card>
        <CardContent className="pt-12 pb-12 text-center">
          <FileAudio className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground">Nessuna registrazione disponibile</p>
          <p className="text-sm text-muted-foreground mt-2">
            Le registrazioni delle riunioni appariranno qui
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {recordings.map((recording) => (
          <Card 
            key={recording.id} 
            className="hover-elevate active-elevate-2 cursor-pointer"
            onClick={() => recording.status === "completed" && setSelectedRecording(recording)}
            data-testid={`card-recording-${recording.id}`}
          >
            <CardHeader className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-lg leading-tight">{recording.title}</CardTitle>
                {getStatusBadge(recording.status)}
              </div>
              <CardDescription>
                <div className="flex items-center gap-1 text-xs">
                  <Clock className="w-3 h-3" />
                  {formatDuration(recording.duration)}
                </div>
                <div className="flex items-center gap-1 text-xs mt-1">
                  <User className="w-3 h-3" />
                  {recording.createdBy.firstName && recording.createdBy.lastName
                    ? `${recording.createdBy.firstName} ${recording.createdBy.lastName}`
                    : recording.createdBy.username}
                </div>
              </CardDescription>
            </CardHeader>
            
            <CardContent>
              <div className="text-sm text-muted-foreground">
                {format(new Date(recording.recordedAt!), "d MMMM yyyy 'alle' HH:mm", { locale: it })}
              </div>
              
              {recording.status === "completed" && recording.summary && (
                <p className="text-sm mt-3 line-clamp-3">
                  {recording.summary.split("\n")[0]}
                </p>
              )}
              
              {recording.status === "processing" && (
                <p className="text-sm text-muted-foreground mt-3">
                  La registrazione è in elaborazione. Il riassunto sarà pronto tra qualche minuto...
                </p>
              )}
              
              {recording.status === "failed" && (
                <div className="mt-3 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 text-destructive mt-0.5" />
                    <p className="text-sm text-destructive">
                      {recording.errorMessage || "Errore durante l'elaborazione della registrazione"}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
            
            {(isAdmin || recording.status === "failed") && (
              <CardFooter className="flex justify-end gap-2">
                {recording.status === "failed" && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRetry(recording.id);
                    }}
                    disabled={retryingId === recording.id}
                    data-testid={`button-retry-recording-${recording.id}`}
                  >
                    {retryingId === recording.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    <span className="ml-1">Riprova</span>
                  </Button>
                )}
                {isAdmin && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(recording.id);
                    }}
                    disabled={deletingId === recording.id}
                    data-testid={`button-delete-recording-${recording.id}`}
                  >
                    {deletingId === recording.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </Button>
                )}
              </CardFooter>
            )}
          </Card>
        ))}
      </div>

      {selectedRecording && (
        <RecordingSummaryDialog
          recording={selectedRecording}
          open={!!selectedRecording}
          onOpenChange={(open: boolean) => !open && setSelectedRecording(null)}
        />
      )}
    </>
  );
}
