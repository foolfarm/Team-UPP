import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sparkles, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface AiRewriteButtonProps {
  currentValue: string;
  onRewrite: (improvedText: string) => void;
  disabled?: boolean;
  size?: "default" | "sm" | "lg" | "icon";
}

export function AiRewriteButton({ 
  currentValue, 
  onRewrite, 
  disabled = false,
  size = "sm"
}: AiRewriteButtonProps) {
  const [isRewriting, setIsRewriting] = useState(false);
  const { toast } = useToast();

  const handleRewrite = async () => {
    if (!currentValue || currentValue.trim().length < 3) {
      toast({
        title: "Testo troppo breve",
        description: "Inserisci almeno 3 caratteri per usare l'AI",
        variant: "destructive",
      });
      return;
    }

    if (currentValue.length > 2000) {
      toast({
        title: "Testo troppo lungo",
        description: "Massimo 2000 caratteri",
        variant: "destructive",
      });
      return;
    }

    setIsRewriting(true);

    try {
      const response = await apiRequest("POST", "/api/ai/rewrite-text", {
        text: currentValue,
      });

      const data = await response.json();

      if (data.improvedText) {
        onRewrite(data.improvedText);
        toast({
          title: "Testo migliorato",
          description: "L'AI ha rielaborato il tuo testo",
        });
      }
    } catch (error: any) {
      console.error("Error rewriting text:", error);
      
      // Handle rate limiting
      if (error.message?.includes("429") || error.message?.includes("Troppe richieste")) {
        toast({
          title: "Troppe richieste",
          description: "Attendere un momento prima di riprovare",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Errore",
          description: "Impossibile migliorare il testo. Riprova più tardi.",
          variant: "destructive",
        });
      }
    } finally {
      setIsRewriting(false);
    }
  };

  return (
    <Button
      type="button"
      variant="outline"
      size={size}
      onClick={handleRewrite}
      disabled={disabled || isRewriting || !currentValue || currentValue.trim().length < 3}
      className="gap-2"
      data-testid="button-ai-rewrite"
    >
      {isRewriting ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-xs">Elaborazione...</span>
        </>
      ) : (
        <>
          <Sparkles className="w-4 h-4" />
          <span className="text-xs">Aiutami a scriverlo meglio</span>
        </>
      )}
    </Button>
  );
}
