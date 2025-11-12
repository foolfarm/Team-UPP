import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Bot, X, Send, Sparkles, Eye } from "lucide-react";

type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
};

const mockConversations = {
  "crea task": {
    response: "Certo! Per creare un nuovo task, ho bisogno di alcune informazioni:\n\n1. **Titolo del task**: Come vuoi chiamarlo?\n2. **Progetto**: A quale progetto appartiene?\n3. **Owner**: Chi sarà responsabile?\n4. **Deadline**: Quando deve essere completato?\n\nPosso anche utilizzare l'AI per migliorare il titolo e la descrizione una volta che me li fornisci!",
    suggestions: ["Migliora testo con AI", "Mostra progetti aperti", "Suggerisci task per Q1"]
  },
  "migliora": {
    response: "**AI Text Rewriting (GPT-4o-mini)**\n\nEcco un esempio di miglioramento automatico:\n\n**Testo Originale:**\n\"fare sito nuovo\"\n\n**Versione Migliorata:**\n\"Redesign completo del sito web aziendale con nuovo design system\"\n\n---\n\n**Testo Originale:**\n\"meeting cliente domani\"\n\n**Versione Migliorata:**\n\"Riunione strategica con cliente per definire roadmap prodotto Q1 2025\"\n\nPosso migliorare titoli e descrizioni di task/progetti in italiano e inglese!",
    suggestions: ["Crea task", "Mostra progetti", "Analizza costi team"]
  },
  "progetti": {
    response: "Ecco un riepilogo dei progetti attuali:\n\n**Website Redesign** (in corso)\n- 7/12 task completati (58%)\n- Team: Laura, Andrea, Mario\n- Budget: €18,750\n\n**Lancio Prodotto Q1** (pianificazione)\n- 5/18 task completati (28%)\n- Team: Giuseppe, Laura, Francesca\n- Budget: €29,850\n\n**Ottimizzazione SEO** (completato)\n- 8/8 task completati (100%)\n- Costo finale: €12,180\n\nVuoi maggiori dettagli su qualche progetto specifico?",
    suggestions: ["Dettagli Website Redesign", "Crea nuovo progetto", "Esporta analytics in Excel"]
  },
  "aiuto": {
    response: "Sono l'assistente AI di TeamUpp! Posso aiutarti con:\n\n**Gestione Task**\n- Creare nuovi task\n- Assegnare owner e approver\n- Impostare deadline e priorità\n\n**Analytics Progetti**\n- Visualizzare costi e metriche\n- Calcolare giorni lavorativi\n- Esportare report in Excel\n\n**Suggerimenti Intelligenti**\n- Ottimizzare workflow\n- Identificare colli di bottiglia\n- Pianificare sprint\n\n**AI Integration**\n- Migliorare descrizioni task\n- Riassumere riunioni\n- Generare report automatici\n\nCome posso aiutarti oggi?",
    suggestions: ["Crea task", "Mostra progetti", "Analizza costi team"]
  },
  "default": {
    response: "Capisco! Posso aiutarti con la gestione di task e progetti. Prova a chiedermi:\n\n- \"Crea un nuovo task\"\n- \"Mostra i progetti aperti\"\n- \"Analizza i costi del team\"\n- \"Suggerisci task per il progetto X\"\n\nOppure dimmi cosa hai bisogno e ti guiderò!",
    suggestions: ["Crea task", "Mostra progetti", "Aiuto completo"]
  }
};

export function DemoAIAssistant() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "assistant",
      content: "Ciao! Sono l'Assistente AI di TeamUpp. Posso aiutarti a gestire progetti, creare task e analizzare metriche. Come posso aiutarti oggi?",
      timestamp: new Date()
    }
  ]);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollAreaRef.current) {
      const scrollContainer = scrollAreaRef.current.querySelector('[data-radix-scroll-area-viewport]');
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [messages]);

  const handleSend = (text?: string) => {
    const messageText = text || inputValue.trim();
    if (!messageText) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: messageText,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue("");
    setIsTyping(true);

    setTimeout(() => {
      const lowerText = messageText.toLowerCase();
      let response = mockConversations.default;

      if (lowerText.includes("aiuto") || lowerText.includes("help") || lowerText.includes("completo")) {
        response = mockConversations.aiuto;
      } else if (lowerText.includes("migliora") || lowerText.includes("testo") || lowerText.includes("rewriting")) {
        response = mockConversations.migliora;
      } else if (lowerText.includes("task") || lowerText.includes("crea")) {
        response = mockConversations["crea task"];
      } else if (lowerText.includes("progett")) {
        response = mockConversations.progetti;
      }

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: response.response,
        timestamp: new Date()
      };

      setMessages(prev => [...prev, assistantMessage]);
      setIsTyping(false);
    }, 1000 + Math.random() * 1000);
  };

  const handleSuggestionClick = (suggestion: string) => {
    handleSend(suggestion);
  };

  if (!isOpen) {
    return (
      <Button
        onClick={() => setIsOpen(true)}
        size="icon"
        className="fixed bottom-6 right-6 h-14 w-14 rounded-full bg-gradient-to-r from-[#0a84ff] to-[#007aff] hover:from-[#007aff] hover:to-[#0066cc] shadow-[0_8px_24px_rgba(10,132,255,0.4)] z-50"
        data-testid="button-open-ai-assistant"
      >
        <Bot className="w-6 h-6 text-white" />
      </Button>
    );
  }

  return (
    <Card 
      role="dialog" 
      aria-labelledby="ai-assistant-title"
      aria-modal="true"
      className="fixed bottom-6 right-6 w-[380px] h-[600px] shadow-[0_20px_60px_rgba(0,0,0,0.5)] border-white/10 bg-gradient-to-br from-[#111111] to-[#0d0d0d] z-50 flex flex-col"
    >
      <CardHeader className="border-b border-white/10 pb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-gradient-to-r from-[#0a84ff] to-[#007aff] flex items-center justify-center">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div>
              <CardTitle id="ai-assistant-title" className="text-base text-white/95">Assistente AI</CardTitle>
              <div className="flex items-center gap-1.5 mt-1">
                <div className="w-2 h-2 rounded-full bg-[#32d74b] animate-pulse" />
                <span className="text-xs text-white/60">Online</span>
              </div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsOpen(false)}
            className="h-8 w-8 text-white/70 hover:text-white/95"
            data-testid="button-close-ai-assistant"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </CardHeader>

      <ScrollArea ref={scrollAreaRef} className="flex-1 p-4">
        <div className="space-y-4">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 ${
                  message.role === "user"
                    ? "bg-[#0a84ff] text-white"
                    : "bg-white/[0.08] text-white/90 border border-white/10"
                }`}
              >
                {message.role === "assistant" && (
                  <div className="flex items-center gap-2 mb-2">
                    <Sparkles className="w-3 h-3 text-[#0a84ff]" />
                    <span className="text-xs text-white/50">AI Assistant</span>
                  </div>
                )}
                <p className="text-sm whitespace-pre-line leading-relaxed">{message.content}</p>
                <p className="text-xs mt-2 opacity-60">
                  {message.timestamp.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                </p>
              </div>
            </div>
          ))}

          {isTyping && (
            <div className="flex justify-start">
              <div className="max-w-[85%] rounded-2xl px-4 py-3 bg-white/[0.08] border border-white/10">
                <div className="flex items-center gap-2">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 rounded-full bg-white/40 animate-bounce" style={{ animationDelay: "0ms" }} />
                    <div className="w-2 h-2 rounded-full bg-white/40 animate-bounce" style={{ animationDelay: "150ms" }} />
                    <div className="w-2 h-2 rounded-full bg-white/40 animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                  <span className="text-xs text-white/50">Sto pensando...</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>

      <CardContent className="border-t border-white/10 pt-4 pb-4">
        <div className="flex gap-2 mb-3">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleSuggestionClick("Crea task")}
            className="text-xs bg-white/[0.05] border-white/10 text-white/70 hover:text-white/95 hover:bg-white/10"
            data-testid="button-suggestion-crea-task"
          >
            Crea task
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleSuggestionClick("Mostra progetti")}
            className="text-xs bg-white/[0.05] border-white/10 text-white/70 hover:text-white/95 hover:bg-white/10"
            data-testid="button-suggestion-progetti"
          >
            Progetti
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleSuggestionClick("Aiuto")}
            className="text-xs bg-white/[0.05] border-white/10 text-white/70 hover:text-white/95 hover:bg-white/10"
            data-testid="button-suggestion-aiuto"
          >
            Aiuto
          </Button>
        </div>

        <div className="flex gap-2">
          <Input
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Scrivi un messaggio..."
            className="bg-white/[0.05] border-white/10 text-white/90 placeholder:text-white/40 focus-visible:ring-[#0a84ff]"
            disabled={isTyping}
            data-testid="input-ai-message"
          />
          <Button
            onClick={() => handleSend()}
            disabled={!inputValue.trim() || isTyping}
            className="bg-[#0a84ff] hover:bg-[#007aff] text-white"
            data-testid="button-send-message"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>

        <div className="mt-3 flex items-center justify-center gap-2">
          <Badge variant="outline" className="bg-white/[0.05] border-white/10 text-white/50 text-xs">
            <Eye className="w-3 h-3 mr-1" />
            Solo Demo
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
