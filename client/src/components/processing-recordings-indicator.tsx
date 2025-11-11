import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Progress } from "@/components/ui/progress";

type Recording = {
  id: string;
  title: string;
  status: "processing" | "completed" | "failed";
  errorMessage?: string | null;
  recordedAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

/**
 * Format elapsed time for display
 * @param milliseconds - Time elapsed in milliseconds
 * @returns Formatted string like "5m 30s" or "1h 15m"
 */
function formatElapsedTime(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const totalMinutes = Math.floor(totalSeconds / 60);
  const totalHours = Math.floor(totalMinutes / 60);
  
  if (totalHours > 0) {
    const minutes = totalMinutes % 60;
    return `${totalHours}h ${minutes}m`;
  } else {
    const seconds = totalSeconds % 60;
    return `${totalMinutes}m ${seconds}s`;
  }
}

export function ProcessingRecordingsIndicator() {
  const { toast } = useToast();
  const previousRecordingsRef = useRef<Map<string, Recording>>(new Map());
  const [currentTime, setCurrentTime] = useState(Date.now());

  // Poll for all recordings every 5 seconds
  const { data: allRecordings = [] } = useQuery<Recording[]>({
    queryKey: ["/api/recordings"],
    refetchInterval: 5000, // Poll every 5 seconds
  });

  // Update current time every second to refresh elapsed time display
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);
    
    return () => clearInterval(interval);
  }, []);

  // Check for status changes and show notifications
  useEffect(() => {
    allRecordings.forEach((recording) => {
      const previous = previousRecordingsRef.current.get(recording.id);
      
      if (previous) {
        // Check if status changed from processing to completed/failed
        if (previous.status === "processing" && recording.status === "completed") {
          toast({
            title: "Registrazione completata",
            description: `"${recording.title}" - La trascrizione e il riassunto sono pronti.`,
            duration: 5000,
          });
        } else if (previous.status === "processing" && recording.status === "failed") {
          toast({
            title: "Errore elaborazione",
            description: recording.errorMessage || `Impossibile elaborare "${recording.title}". Riprova.`,
            variant: "destructive",
            duration: 7000,
          });
        }
      }
    });
    
    // Update the tracking map
    previousRecordingsRef.current = new Map(
      allRecordings.map((r) => [r.id, r])
    );
  }, [allRecordings, toast]);

  // Filter only processing recordings for display
  const processingRecordings = allRecordings.filter((r) => r.status === "processing");

  if (processingRecordings.length === 0) {
    return null;
  }

  return (
    <div className="border-b border-border bg-muted/30" data-testid="processing-recordings-indicator">
      <div className="max-w-7xl mx-auto px-4 py-3">
        <Alert className="border-primary/50 bg-primary/5">
          <div className="flex items-start gap-3">
            <Loader2 className="w-5 h-5 text-primary animate-spin flex-shrink-0 mt-0.5" />
            <div className="flex-1 space-y-2">
              <AlertDescription className="text-sm">
                <span className="font-medium">
                  {processingRecordings.length === 1
                    ? "Elaborazione registrazione in corso..."
                    : `Elaborazione ${processingRecordings.length} registrazioni in corso...`}
                </span>
              </AlertDescription>
              
              <div className="space-y-2">
                {processingRecordings.map((recording) => {
                  const elapsedTime = currentTime - new Date(recording.updatedAt).getTime();
                  const formattedElapsedTime = formatElapsedTime(elapsedTime);
                  
                  return (
                    <div key={recording.id} className="space-y-1.5" data-testid={`processing-recording-${recording.id}`}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground truncate max-w-[250px]">
                          {recording.title} <span className="text-muted-foreground/70">({formattedElapsedTime})</span>
                        </span>
                        <span className="text-primary font-medium flex-shrink-0 ml-2">
                          Trascrizione e riassunto AI...
                        </span>
                      </div>
                      <Progress value={undefined} className="h-1.5" />
                    </div>
                  );
                })}
              </div>
              
              <p className="text-xs text-muted-foreground">
                Puoi continuare a navigare, l'elaborazione proseguirà in background.
              </p>
            </div>
          </div>
        </Alert>
      </div>
    </div>
  );
}
