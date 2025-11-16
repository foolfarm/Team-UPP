import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { CheckCircle2, Clock, Euro, AlertCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface TaskCompletionModalProps {
  taskId: string;
  taskTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (confirmedHours: number) => void;
  isLoading?: boolean;
}

export function TaskCompletionModal({
  taskId,
  taskTitle,
  open,
  onOpenChange,
  onConfirm,
  isLoading = false,
}: TaskCompletionModalProps) {
  const [confirmedHours, setConfirmedHours] = useState<string>("");
  const [error, setError] = useState<string>("");

  const { data: suggestedData, isLoading: loadingSuggested } = useQuery<{
    suggestedHours: number;
    entryCount: number;
  }>({
    queryKey: [`/api/tasks/${taskId}/suggested-hours`],
    enabled: open && !!taskId,
  });

  useEffect(() => {
    if (suggestedData?.suggestedHours !== undefined) {
      setConfirmedHours(suggestedData.suggestedHours.toString());
    }
  }, [suggestedData]);

  const handleConfirm = () => {
    const hours = parseFloat(confirmedHours);
    
    if (isNaN(hours) || hours <= 0) {
      setError("Inserisci un numero di ore valido (maggiore di 0)");
      return;
    }
    
    setError("");
    onConfirm(hours);
  };

  const handleCancel = () => {
    setError("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]" data-testid="dialog-task-completion">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <CheckCircle2 className="w-6 h-6 text-green-600 dark:text-green-500" />
            Conferma Chiusura Task
          </DialogTitle>
          <DialogDescription className="pt-2">
            Conferma le ore totali lavorate su questo task per completarlo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium text-muted-foreground">Task</Label>
            <p className="text-base font-semibold" data-testid="text-task-title">
              {taskTitle}
            </p>
          </div>

          {loadingSuggested ? (
            <div className="space-y-2">
              <Label className="text-sm font-medium">Ore Suggerite</Label>
              <Skeleton className="h-10 w-full" />
            </div>
          ) : (
            <>
              {suggestedData && suggestedData.entryCount > 0 && (
                <Alert className="bg-blue-500/10 border-blue-500/30">
                  <Clock className="w-4 h-4 text-blue-600 dark:text-blue-500" />
                  <AlertDescription className="text-sm">
                    <span className="font-semibold">{suggestedData.suggestedHours} ore</span> calcolate da{" "}
                    {suggestedData.entryCount} {suggestedData.entryCount === 1 ? "registrazione" : "registrazioni"}
                  </AlertDescription>
                </Alert>
              )}

              <div className="space-y-2">
                <Label htmlFor="confirmed-hours" className="text-sm font-medium">
                  Ore Totali Confermate <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    id="confirmed-hours"
                    type="number"
                    step="0.5"
                    min="0.5"
                    value={confirmedHours}
                    onChange={(e) => {
                      setConfirmedHours(e.target.value);
                      setError("");
                    }}
                    className="pl-10"
                    placeholder="Es: 8.5"
                    data-testid="input-confirmed-hours"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  Puoi modificare il valore suggerito se necessario
                </p>
              </div>
            </>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="w-4 h-4" />
              <AlertDescription data-testid="text-error-message">{error}</AlertDescription>
            </Alert>
          )}

          <div className="pt-2 border-t border-border">
            <p className="text-sm text-muted-foreground">
              Il costo verrà calcolato automaticamente in base alla tua tariffa oraria e alle ore confermate.
            </p>
          </div>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={isLoading}
            className="w-full sm:w-auto"
            data-testid="button-cancel-completion"
          >
            Annulla
          </Button>
          <Button
            variant="default"
            onClick={handleConfirm}
            disabled={isLoading || loadingSuggested || !confirmedHours}
            className="w-full sm:w-auto bg-green-600 hover:bg-green-700 text-white"
            data-testid="button-confirm-completion"
          >
            {isLoading ? (
              <>
                <Clock className="w-4 h-4 mr-2 animate-spin" />
                Completamento...
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Completa Task
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
