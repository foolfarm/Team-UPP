import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Clock, User, Calendar } from "lucide-react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import type { Recording } from "@shared/schema";

interface RecordingWithCreator extends Recording {
  createdBy: {
    id: string;
    firstName: string | null;
    lastName: string | null;
    username: string;
  };
}

interface RecordingSummaryDialogProps {
  recording: RecordingWithCreator;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function RecordingSummaryDialog({
  recording,
  open,
  onOpenChange,
}: RecordingSummaryDialogProps) {
  const formatDuration = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m ${secs}s`;
    } else if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    }
    return `${secs}s`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-2rem)] sm:w-full sm:max-w-3xl max-h-[90vh]" data-testid="dialog-recording-summary">
        <DialogHeader>
          <DialogTitle className="text-2xl" data-testid="text-recording-title">
            {recording.title}
          </DialogTitle>
          <DialogDescription className="space-y-2">
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <div className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                {format(new Date(recording.recordedAt!), "d MMMM yyyy 'alle' HH:mm", { locale: it })}
              </div>
              <div className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                {formatDuration(recording.duration)}
              </div>
              <div className="flex items-center gap-1">
                <User className="w-4 h-4" />
                {recording.createdBy.firstName && recording.createdBy.lastName
                  ? `${recording.createdBy.firstName} ${recording.createdBy.lastName}`
                  : recording.createdBy.username}
              </div>
            </div>
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="h-[60vh] pr-4">
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold mb-3">Riassunto Riunione</h3>
              {recording.summary ? (
                <div className="prose prose-sm dark:prose-invert max-w-none">
                  <div 
                    className="whitespace-pre-wrap text-sm leading-relaxed"
                    data-testid="text-recording-summary"
                  >
                    {recording.summary}
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Riassunto non disponibile
                </p>
              )}
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
