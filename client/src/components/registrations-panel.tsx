import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { UserPlus, Calendar, MapPin, Users } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

type Registration = {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
  email: string;
  eventId: string;
  registeredAt: Date;
  event: {
    id: string;
    title: string;
    eventDate: Date;
    location: string | null;
  };
};

export function RegistrationsPanel() {
  const { data: registrations = [], isLoading } = useQuery<Registration[]>({
    queryKey: ["/api/registrations/upcoming"],
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  // Group registrations by event
  const groupedByEvent = registrations.reduce((acc, reg) => {
    const eventId = reg.eventId;
    if (!acc[eventId]) {
      acc[eventId] = {
        event: reg.event,
        registrations: []
      };
    }
    acc[eventId].registrations.push(reg);
    return acc;
  }, {} as Record<string, { event: Registration['event'], registrations: Registration[] }>);

  const eventCount = Object.keys(groupedByEvent).length;
  const totalRegistrations = registrations.length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold flex items-center gap-3">
          <Users className="w-6 h-6 text-primary" />
          Registrazioni Riunioni
        </h2>
        {totalRegistrations > 0 && (
          <Badge variant="secondary">
            {totalRegistrations} {totalRegistrations === 1 ? 'partecipante' : 'partecipanti'}
          </Badge>
        )}
      </div>

      {isLoading ? (
        <Card>
          <CardContent className="py-12">
            <p className="text-center text-muted-foreground">
              Caricamento registrazioni...
            </p>
          </CardContent>
        </Card>
      ) : totalRegistrations === 0 ? (
        <Card>
          <CardContent className="py-12">
            <UserPlus className="w-12 h-12 text-muted-foreground mx-auto mb-4 opacity-50" />
            <p className="text-center text-muted-foreground">
              Nessuna registrazione per i prossimi eventi
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-muted-foreground">
                {eventCount} {eventCount === 1 ? 'evento' : 'eventi'} con registrazioni
              </p>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <ScrollArea className="h-[400px]">
              <div className="space-y-4 p-6 pt-2">
                {Object.entries(groupedByEvent)
                  .sort((a, b) => new Date(a[1].event.eventDate).getTime() - new Date(b[1].event.eventDate).getTime())
                  .map(([eventId, { event, registrations }]) => (
                  <div 
                    key={eventId} 
                    className="space-y-3 pb-4 border-b last:border-0"
                    data-testid={`registrations-event-${eventId}`}
                  >
                    <div className="space-y-2">
                      <h3 className="font-semibold text-sm">
                        {event.title}
                      </h3>
                      <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{format(new Date(event.eventDate), "EEEE d MMMM 'alle' HH:mm", { locale: it })}</span>
                        </div>
                        {event.location && (
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>{event.location}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-muted-foreground">
                          Partecipanti ({registrations.length})
                        </span>
                      </div>
                      <div className="grid gap-2">
                        {registrations.map((reg) => (
                          <div 
                            key={reg.id}
                            className="flex items-center gap-2 p-2 rounded-md bg-muted/50 text-sm"
                            data-testid={`registration-${reg.id}`}
                          >
                            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                              <span className="text-xs font-medium text-primary">
                                {reg.firstName[0]}{reg.lastName[0]}
                              </span>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="font-medium truncate">
                                {reg.firstName} {reg.lastName}
                              </div>
                              <div className="text-xs text-muted-foreground truncate">
                                {reg.role} • {reg.email}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
}