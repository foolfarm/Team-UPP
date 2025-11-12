import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertLeadSchema, type InsertLead } from "@shared/schema";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Loader2, CheckCircle2, ArrowLeft, Eye } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

export default function RichiediInformazioniPage() {
  const [isSuccess, setIsSuccess] = useState(false);
  const { toast } = useToast();

  const form = useForm<InsertLead>({
    resolver: zodResolver(insertLeadSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      company: "",
      plan: "Team Medio",
      message: "",
    },
  });

  const createLeadMutation = useMutation({
    mutationFn: async (data: InsertLead) => {
      return await apiRequest("POST", "/api/leads", data);
    },
    onSuccess: () => {
      setIsSuccess(true);
      form.reset();
      toast({
        title: "Richiesta inviata con successo!",
        description: "Ti contatteremo presto per discutere le tue esigenze.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Errore",
        description: error.message || "Si è verificato un errore durante l'invio della richiesta.",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: InsertLead) => {
    createLeadMutation.mutate(data);
  };

  if (isSuccess) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl">
          <CardHeader className="text-center space-y-6 pb-8">
            <div className="mx-auto w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
              <CheckCircle2 className="w-10 h-10 text-primary" />
            </div>
            <div className="space-y-2">
              <CardTitle className="text-3xl">Richiesta Inviata!</CardTitle>
              <CardDescription className="text-base">
                Grazie per il tuo interesse in TeamUpp. Il nostro team ti contatterà presto per discutere come possiamo aiutarti a gestire il tuo team.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              <Button
                asChild
                className="flex-1"
                data-testid="button-back-to-info"
              >
                <a href="/info">
                  <ArrowLeft className="mr-2 w-4 h-4" />
                  Torna alla Home
                </a>
              </Button>
              <Button
                asChild
                variant="outline"
                className="flex-1"
                data-testid="button-view-demo"
              >
                <a href="/demo">
                  <Eye className="mr-2 w-4 h-4" />
                  Vedi la Demo
                </a>
              </Button>
            </div>
            <Button
              variant="ghost"
              onClick={() => setIsSuccess(false)}
              className="w-full"
              data-testid="button-send-another"
            >
              Invia un'altra richiesta
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted/30 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8 space-y-4">
          <Button
            asChild
            variant="ghost"
            size="sm"
            className="mb-4"
            data-testid="button-back-to-landing"
          >
            <a href="/info">
              <ArrowLeft className="mr-2 w-4 h-4" />
              Torna alla pagina principale
            </a>
          </Button>
          <div className="flex items-center justify-center gap-3 mb-6">
            <img 
              src="/logo.png" 
              alt="TeamUpp Logo" 
              className="w-12 h-12 rounded-lg"
            />
            <h1 className="text-3xl font-bold">TeamUpp</h1>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold">
            Richiedi Informazioni
          </h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Compila il form per ricevere maggiori informazioni su TeamUpp e scoprire come possiamo aiutarti a gestire il tuo team con l'intelligenza artificiale.
          </p>
        </div>

        {/* Demo Banner */}
        <Card className="mb-6 border-primary/20 bg-primary/5">
          <CardContent className="p-6">
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="flex-1">
                <h3 className="font-semibold mb-1">Vuoi provare TeamUpp prima?</h3>
                <p className="text-sm text-muted-foreground">
                  Esplora la nostra demo interattiva e scopri tutte le funzionalità
                </p>
              </div>
              <Button
                asChild
                variant="outline"
                data-testid="button-demo-banner"
              >
                <a href="/demo">
                  <Eye className="mr-2 w-4 h-4" />
                  Vedi la Demo
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Form */}
        <Card>
          <CardHeader>
            <CardTitle>I tuoi dati</CardTitle>
            <CardDescription>
              Ti contatteremo presto per una consulenza personalizzata
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Nome *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Mario"
                            data-testid="input-first-name"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Cognome *</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Rossi"
                            data-testid="input-last-name"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email *</FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="mario.rossi@azienda.it"
                          data-testid="input-email"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Telefono</FormLabel>
                        <FormControl>
                          <Input
                            type="tel"
                            placeholder="+39 123 456 7890"
                            data-testid="input-phone"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="company"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Azienda</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Nome azienda"
                            data-testid="input-company"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="plan"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Piano di interesse *</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-plan">
                            <SelectValue placeholder="Seleziona un piano" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="Team Piccolo">Team Piccolo (99€/mese - fino a 10 persone)</SelectItem>
                          <SelectItem value="Team Medio">Team Medio (249€/mese - fino a 25 persone)</SelectItem>
                          <SelectItem value="Team Grande">Team Grande (499€/mese - fino a 100 persone)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="message"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Messaggio (opzionale)</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Raccontaci le tue esigenze..."
                          className="min-h-[120px] resize-none"
                          data-testid="textarea-message"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="flex flex-col gap-3 pt-4">
                  <Button
                    type="submit"
                    size="lg"
                    className="w-full"
                    disabled={createLeadMutation.isPending}
                    data-testid="button-submit-lead"
                  >
                    {createLeadMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 w-4 h-4 animate-spin" />
                        Invio in corso...
                      </>
                    ) : (
                      "Invia Richiesta"
                    )}
                  </Button>
                  <p className="text-xs text-center text-muted-foreground">
                    Inviando questa richiesta accetti di essere contattato dal team Foolfarm
                  </p>
                </div>
              </form>
            </Form>
          </CardContent>
        </Card>

        {/* Footer */}
        <div className="mt-8 text-center text-sm text-muted-foreground">
          <p>
            Hai domande?{" "}
            <a
              href="https://foolfarm.com/richiedi-informazioni"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:underline"
            >
              Contatta il team Foolfarm
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
