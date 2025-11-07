import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mic, Square, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

const MAX_RECORDING_TIME = 60 * 60 * 1000; // 60 minutes in milliseconds

export function RecordingButton() {
  const [isRecording, setIsRecording] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [title, setTitle] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  
  const { toast } = useToast();

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const formatTime = (ms: number): string => {
    const totalSeconds = Math.floor(ms / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
    }
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/ogg",
      });
      
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };
      
      mediaRecorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        setIsDialogOpen(true);
      };
      
      mediaRecorder.start();
      setIsRecording(true);
      startTimeRef.current = Date.now();
      
      timerRef.current = window.setInterval(() => {
        const elapsed = Date.now() - startTimeRef.current;
        setRecordingTime(elapsed);
        
        if (elapsed >= MAX_RECORDING_TIME) {
          stopRecording();
          toast({
            title: "Limite raggiunto",
            description: "La registrazione è stata fermata dopo 60 minuti.",
            variant: "default",
          });
        }
      }, 100);
      
    } catch (error) {
      console.error("Error starting recording:", error);
      toast({
        title: "Errore",
        description: "Impossibile accedere al microfono. Verifica i permessi del browser.",
        variant: "destructive",
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    
    setIsRecording(false);
  };

  const handleSave = async () => {
    if (!title.trim()) {
      toast({
        title: "Errore",
        description: "Inserisci un titolo per la registrazione",
        variant: "destructive",
      });
      return;
    }

    setIsUploading(true);

    try {
      const audioBlob = new Blob(chunksRef.current, { 
        type: mediaRecorderRef.current?.mimeType || "audio/webm" 
      });
      
      const formData = new FormData();
      formData.append("audio", audioBlob, "recording.webm");
      formData.append("title", title);
      formData.append("duration", Math.floor(recordingTime / 1000).toString());

      // Use fetch directly for FormData (apiRequest doesn't support it)
      const response = await fetch("/api/recordings", {
        method: "POST",
        body: formData,
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      queryClient.invalidateQueries({ queryKey: ["/api/recordings"] });

      toast({
        title: "Registrazione salvata",
        description: "La registrazione è in elaborazione. Il riassunto sarà disponibile tra qualche minuto.",
      });

      setIsDialogOpen(false);
      setTitle("");
      setRecordingTime(0);
      chunksRef.current = [];
    } catch (error) {
      console.error("Error uploading recording:", error);
      toast({
        title: "Errore",
        description: "Impossibile salvare la registrazione. Riprova.",
        variant: "destructive",
      });
    } finally {
      setIsUploading(false);
    }
  };

  const handleCancel = () => {
    setIsDialogOpen(false);
    setTitle("");
    setRecordingTime(0);
    chunksRef.current = [];
  };

  return (
    <>
      {!isRecording ? (
        <Button
          onClick={startRecording}
          variant="default"
          size="default"
          data-testid="button-start-recording"
        >
          <Mic className="w-4 h-4 mr-2" />
          Registra Riunione
        </Button>
      ) : (
        <Button
          onClick={stopRecording}
          variant="destructive"
          size="default"
          data-testid="button-stop-recording"
        >
          <Square className="w-4 h-4 mr-2" />
          Ferma ({formatTime(recordingTime)})
        </Button>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent data-testid="dialog-save-recording">
          <DialogHeader>
            <DialogTitle>Salva Registrazione</DialogTitle>
            <DialogDescription>
              Durata: {formatTime(recordingTime)}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="recording-title">Titolo Riunione</Label>
              <Input
                id="recording-title"
                data-testid="input-recording-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="es. Riunione settimanale del team"
                disabled={isUploading}
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={handleCancel}
              disabled={isUploading}
              data-testid="button-cancel-recording"
            >
              Annulla
            </Button>
            <Button
              onClick={handleSave}
              disabled={isUploading}
              data-testid="button-save-recording"
            >
              {isUploading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Salva e Processa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
