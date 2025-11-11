import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { UserPlus, Calendar } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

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

export function RegistrationsSidebarSection() {
  const { data: registrations = [], isLoading } = useQuery<Registration[]>({
    queryKey: ["/api/registrations/upcoming"],
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  if (isLoading) {
    return (
      <div className="px-3 py-2 text-xs text-muted-foreground" data-testid="text-loading-registrations">
        Caricamento registrazioni...
      </div>
    );
  }

  if (registrations.length === 0) {
    return (
      <div className="px-3 py-2 text-xs text-muted-foreground" data-testid="text-no-registrations">
        Nessuna registrazione recente
      </div>
    );
  }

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

  return (
    <ScrollArea className="h-[200px]">
      <div className="space-y-3 px-3">
        {Object.entries(groupedByEvent).map(([eventId, { event, registrations }]) => (
          <div key={eventId} className="space-y-1">
            <div className="flex items-start justify-between gap-2 mb-1">
              <div className="flex-1 min-w-0">
                <div className="font-medium text-xs text-sidebar-foreground line-clamp-1">
                  {event.title}
                </div>
                <div className="flex items-center gap-1 text-[10px] text-muted-foreground">
                  <Calendar className="w-3 h-3" />
                  <span>{format(new Date(event.eventDate), "d MMM HH:mm", { locale: it })}</span>
                </div>
              </div>
              <Badge variant="secondary" className="shrink-0 text-[10px] px-1.5 py-0">
                {registrations.length}
              </Badge>
            </div>
            <div className="space-y-0.5 ml-2">
              {registrations.slice(0, 3).map((reg) => (
                <div 
                  key={reg.id}
                  className="text-[10px] text-muted-foreground flex items-center gap-1.5 py-0.5"
                  data-testid={`registration-${reg.id}`}
                >
                  <UserPlus className="w-3 h-3 shrink-0" />
                  <span className="truncate">
                    {reg.firstName} {reg.lastName}
                    {reg.role && <span className="ml-1">({reg.role})</span>}
                  </span>
                </div>
              ))}
              {registrations.length > 3 && (
                <div className="text-[10px] text-muted-foreground italic ml-4">
                  +{registrations.length - 3} altre registrazioni
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </ScrollArea>
  );
}