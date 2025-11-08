import { useQuery, useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { StickyNote, Plus, Pin, X } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

type Announcement = {
  id: string;
  title: string;
  content: string;
  isPinned: boolean;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: {
    id: string;
    username: string;
    firstName: string | null;
    lastName: string | null;
  };
};

type AnnouncementsPanelProps = {
  isAdmin: boolean;
};

export function AnnouncementsPanel({ isAdmin }: AnnouncementsPanelProps) {
  const { toast } = useToast();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newIsPinned, setNewIsPinned] = useState(false);

  const { data: announcements, isLoading } = useQuery<Announcement[]>({
    queryKey: ["/api/announcements"],
  });

  const createMutation = useMutation({
    mutationFn: async (data: { title: string; content: string; isPinned: boolean }) => {
      return await apiRequest("/api/announcements", {
        method: "POST",
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/announcements"] });
      toast({ title: "Avviso creato con successo" });
      setShowCreateDialog(false);
      setNewTitle("");
      setNewContent("");
      setNewIsPinned(false);
    },
    onError: () => {
      toast({ title: "Errore nella creazione dell'avviso", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return await apiRequest(`/api/announcements/${id}`, {
        method: "DELETE",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/announcements"] });
      toast({ title: "Avviso eliminato" });
    },
    onError: () => {
      toast({ title: "Errore nell'eliminazione", variant: "destructive" });
    },
  });

  const togglePinMutation = useMutation({
    mutationFn: async ({ id, isPinned }: { id: string; isPinned: boolean }) => {
      return await apiRequest(`/api/announcements/${id}`, {
        method: "PUT",
        body: JSON.stringify({ isPinned: !isPinned }),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/announcements"] });
    },
    onError: () => {
      toast({ title: "Errore nell'aggiornamento", variant: "destructive" });
    },
  });

  const handleCreate = () => {
    if (!newTitle.trim() || !newContent.trim()) {
      toast({ title: "Compila tutti i campi", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      title: newTitle.trim(),
      content: newContent.trim(),
      isPinned: newIsPinned,
    });
  };

  // Sort: pinned first, then by date
  const sortedAnnouncements = announcements
    ? [...announcements].sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
    : [];

  const postItColors = [
    "bg-yellow-100 dark:bg-yellow-900/30 border-yellow-300 dark:border-yellow-700",
    "bg-blue-100 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700",
    "bg-green-100 dark:bg-green-900/30 border-green-300 dark:border-green-700",
    "bg-pink-100 dark:bg-pink-900/30 border-pink-300 dark:border-pink-700",
    "bg-purple-100 dark:bg-purple-900/30 border-purple-300 dark:border-purple-700",
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-semibold flex items-center gap-3">
          <StickyNote className="w-6 h-6 text-primary" />
          Avvisi
        </h2>
        {isAdmin && (
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button
                size="sm"
                variant="default"
                data-testid="button-create-announcement"
              >
                <Plus className="w-4 h-4 mr-2" />
                Nuovo Avviso
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>Crea Nuovo Avviso</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 mt-4">
                <div>
                  <Input
                    placeholder="Titolo"
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    data-testid="input-announcement-title"
                  />
                </div>
                <div>
                  <Textarea
                    placeholder="Contenuto..."
                    value={newContent}
                    onChange={(e) => setNewContent(e.target.value)}
                    rows={4}
                    data-testid="input-announcement-content"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="pin-announcement"
                    checked={newIsPinned}
                    onChange={(e) => setNewIsPinned(e.target.checked)}
                    className="w-4 h-4"
                    data-testid="checkbox-pin-announcement"
                  />
                  <label htmlFor="pin-announcement" className="text-sm">
                    Fissa in alto
                  </label>
                </div>
                <div className="flex gap-2 justify-end">
                  <Button
                    variant="outline"
                    onClick={() => setShowCreateDialog(false)}
                    data-testid="button-cancel-create-announcement"
                  >
                    Annulla
                  </Button>
                  <Button
                    onClick={handleCreate}
                    disabled={createMutation.isPending}
                    data-testid="button-submit-create-announcement"
                  >
                    {createMutation.isPending ? "Creazione..." : "Crea"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader>
                <div className="h-4 bg-muted rounded w-3/4"></div>
              </CardHeader>
              <CardContent>
                <div className="h-3 bg-muted rounded w-full mb-2"></div>
                <div className="h-3 bg-muted rounded w-2/3"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : sortedAnnouncements.length === 0 ? (
        <Card className="p-6 text-center">
          <StickyNote className="w-12 h-12 mx-auto mb-3 text-muted-foreground opacity-50" />
          <p className="text-muted-foreground">Nessun avviso pubblicato</p>
        </Card>
      ) : (
        <div className="space-y-4">
          {sortedAnnouncements.map((announcement, index) => {
            const colorClass = postItColors[index % postItColors.length];
            const userName = announcement.createdBy.firstName && announcement.createdBy.lastName
              ? `${announcement.createdBy.firstName} ${announcement.createdBy.lastName}`
              : announcement.createdBy.username;

            return (
              <Card
                key={announcement.id}
                className={`relative ${colorClass} border-2 shadow-md hover-elevate transition-all`}
                data-testid={`announcement-${announcement.id}`}
              >
                {announcement.isPinned && (
                  <div className="absolute -top-2 -right-2">
                    <Badge
                      variant="secondary"
                      className="rounded-full h-8 w-8 flex items-center justify-center"
                    >
                      <Pin className="w-4 h-4 text-primary" />
                    </Badge>
                  </div>
                )}
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-lg leading-tight" data-testid={`announcement-title-${announcement.id}`}>
                      {announcement.title}
                    </h3>
                    {isAdmin && (
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => togglePinMutation.mutate({
                            id: announcement.id,
                            isPinned: announcement.isPinned
                          })}
                          data-testid={`button-toggle-pin-${announcement.id}`}
                        >
                          <Pin className={`w-4 h-4 ${announcement.isPinned ? 'text-primary' : 'text-muted-foreground'}`} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => deleteMutation.mutate(announcement.id)}
                          data-testid={`button-delete-announcement-${announcement.id}`}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p
                    className="text-sm leading-relaxed whitespace-pre-wrap"
                    data-testid={`announcement-content-${announcement.id}`}
                  >
                    {announcement.content}
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-current/10">
                    <span className="text-xs text-muted-foreground">
                      {userName}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {format(new Date(announcement.createdAt), "dd MMM yyyy", { locale: it })}
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
