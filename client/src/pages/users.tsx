import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Loader2, Pencil, Trash2, UserCog, Shield, ShieldOff, AlertCircle, ShieldAlert, Phone, PhoneOff, Send } from "lucide-react";
import type { User } from "@shared/schema";

export default function Users() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { user: currentUser, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [deletingUser, setDeletingUser] = useState<User | null>(null);
  const [showAdminConfirm, setShowAdminConfirm] = useState(false);
  const [pendingAdminChange, setPendingAdminChange] = useState(false);
  const [editForm, setEditForm] = useState({
    username: "",
    email: "",
    firstName: "",
    lastName: "",
    phoneNumber: "",
    status: "",
    isAdmin: false,
    dailyRate: "0",
  });

  const { data: users, isLoading } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const updateUserMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<User> }) => {
      const response = await apiRequest("PATCH", `/api/users/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Utente aggiornato",
        description: "Le modifiche sono state salvate con successo.",
      });
      setEditingUser(null);
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Errore",
        description: error.message || "Impossibile aggiornare l'utente",
      });
    },
  });

  const testSMSMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/test-sms");
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || "Failed to send test SMS");
      }
      return response.json();
    },
    onSuccess: (data) => {
      toast({
        title: "SMS di test inviato",
        description: `Il messaggio è stato inviato con successo. Tasks inclusi: ${data.tasksCount}`,
      });
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Errore SMS",
        description: error.message || "Impossibile inviare SMS di test",
      });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiRequest("DELETE", `/api/users/${id}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/users"] });
      toast({
        title: "Utente eliminato",
        description: "L'utente è stato rimosso dal sistema.",
      });
      setDeletingUser(null);
    },
    onError: (error: any) => {
      toast({
        variant: "destructive",
        title: "Errore",
        description: error.message || "Impossibile eliminare l'utente",
      });
    },
  });

  const handleEditClick = (user: User) => {
    setEditingUser(user);
    setEditForm({
      username: user.username || "",
      email: user.email || "",
      firstName: user.firstName || "",
      lastName: user.lastName || "",
      phoneNumber: user.phoneNumber || "",
      status: user.status,
      isAdmin: user.isAdmin,
      dailyRate: user.dailyRate || "0",
    });
  };

  const handleSaveEdit = () => {
    if (!editingUser) return;
    
    // Basic validation
    if (!editForm.username || editForm.username.trim().length < 3) {
      toast({
        variant: "destructive",
        title: "Errore di validazione",
        description: "Lo username deve essere di almeno 3 caratteri",
      });
      return;
    }
    
    if (editForm.email && editForm.email.trim() && !editForm.email.includes('@')) {
      toast({
        variant: "destructive",
        title: "Errore di validazione",
        description: "L'email non è valida",
      });
      return;
    }
    
    // Validate phone number if provided
    if (editForm.phoneNumber && editForm.phoneNumber.trim()) {
      const phoneRegex = /^\+[1-9]\d{1,14}$/;
      if (!phoneRegex.test(editForm.phoneNumber.trim())) {
        toast({
          variant: "destructive",
          title: "Errore di validazione",
          description: "Il numero di telefono deve essere in formato E.164 (es. +39123456789)",
        });
        return;
      }
    }
    
    updateUserMutation.mutate({
      id: editingUser.id,
      data: editForm,
    });
  };

  const handleDeleteConfirm = () => {
    if (!deletingUser) return;
    deleteUserMutation.mutate(deletingUser.id);
  };

  const handleAdminToggle = (checked: boolean) => {
    // Se l'utente sta cercando di rimuovere i propri privilegi admin
    if (editingUser?.id === currentUser?.id && !checked) {
      toast({
        variant: "destructive",
        title: "Operazione non consentita",
        description: "Non puoi rimuovere i tuoi privilegi amministratore",
      });
      return;
    }
    
    // Mostra dialogo di conferma per qualsiasi cambio di ruolo
    setPendingAdminChange(checked);
    setShowAdminConfirm(true);
  };

  const confirmAdminChange = () => {
    setEditForm({ ...editForm, isAdmin: pendingAdminChange });
    setShowAdminConfirm(false);
  };

  useEffect(() => {
    if (!authLoading && !currentUser?.isAdmin) {
      toast({
        variant: "destructive",
        title: "Accesso negato",
        description: "Solo gli amministratori possono accedere a questa pagina",
      });
      setLocation("/");
    }
  }, [currentUser, authLoading, setLocation, toast]);

  if (authLoading || isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loader-users" />
      </div>
    );
  }

  if (!currentUser?.isAdmin) {
    return (
      <div className="flex items-center justify-center h-full p-8">
        <div className="text-center max-w-md">
          <AlertCircle className="h-12 w-12 text-destructive mx-auto mb-4" />
          <h2 className="text-2xl font-bold mb-2">Accesso Negato</h2>
          <p className="text-muted-foreground">
            Solo gli amministratori possono accedere alla gestione utenti.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold" data-testid="heading-users">Gestione Utenti</h1>
          <p className="text-muted-foreground mt-2">
            Gestisci gli utenti registrati nel sistema
          </p>
        </div>
        <Button
          onClick={() => testSMSMutation.mutate()}
          disabled={testSMSMutation.isPending || !currentUser?.phoneNumber}
          variant="outline"
          data-testid="button-test-sms"
        >
          {testSMSMutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Invio in corso...
            </>
          ) : (
            <>
              <Send className="mr-2 h-4 w-4" />
              Test SMS
            </>
          )}
        </Button>
      </div>

      <div className="bg-card rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Username</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Nome</TableHead>
              <TableHead>Telefono</TableHead>
              <TableHead>Codice Accesso</TableHead>
              <TableHead>Ruolo</TableHead>
              <TableHead>Stato</TableHead>
              <TableHead>Ultimo Accesso</TableHead>
              <TableHead className="text-right">Azioni</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {users?.map((user) => (
              <TableRow key={user.id} data-testid={`row-user-${user.id}`}>
                <TableCell className="font-medium" data-testid={`text-username-${user.id}`}>
                  {user.username}
                </TableCell>
                <TableCell data-testid={`text-email-${user.id}`}>{user.email || "-"}</TableCell>
                <TableCell>
                  {user.firstName || user.lastName
                    ? `${user.firstName || ""} ${user.lastName || ""}`.trim()
                    : "-"}
                </TableCell>
                <TableCell>
                  {user.phoneNumber ? (
                    <Badge variant="outline" className="gap-1" data-testid={`badge-phone-${user.id}`}>
                      <Phone className="h-3 w-3" />
                      SMS
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">
                      <PhoneOff className="h-4 w-4" />
                    </span>
                  )}
                </TableCell>
                <TableCell>
                  {user.accessCode ? (
                    <Badge variant="outline" className="font-mono tracking-wider" data-testid={`badge-access-code-${user.id}`}>
                      {user.accessCode}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </TableCell>
                <TableCell>
                  {user.isAdmin ? (
                    <Badge variant="default" className="gap-1" data-testid={`badge-admin-${user.id}`}>
                      <Shield className="h-3 w-3" />
                      Admin
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="gap-1" data-testid={`badge-user-${user.id}`}>
                      <ShieldOff className="h-3 w-3" />
                      User
                    </Badge>
                  )}
                </TableCell>
                <TableCell>
                  <Badge
                    variant={user.status === "active" ? "default" : "secondary"}
                    data-testid={`badge-status-${user.id}`}
                  >
                    {user.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {user.lastLoginAt
                    ? new Date(user.lastLoginAt).toLocaleString("it-IT")
                    : "Mai"}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleEditClick(user)}
                      data-testid={`button-edit-${user.id}`}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setDeletingUser(user)}
                      data-testid={`button-delete-${user.id}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Edit User Dialog */}
      <Dialog open={!!editingUser} onOpenChange={() => setEditingUser(null)}>
        <DialogContent data-testid="dialog-edit-user">
          <DialogHeader>
            <DialogTitle>Modifica Utente</DialogTitle>
            <DialogDescription>
              Modifica i dettagli dell'utente selezionato
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="edit-username">Username</Label>
              <Input
                id="edit-username"
                value={editForm.username}
                onChange={(e) =>
                  setEditForm({ ...editForm, username: e.target.value })
                }
                data-testid="input-edit-username"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-email">Email</Label>
              <Input
                id="edit-email"
                type="email"
                value={editForm.email}
                onChange={(e) =>
                  setEditForm({ ...editForm, email: e.target.value })
                }
                data-testid="input-edit-email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-phoneNumber">Numero di Telefono</Label>
              <Input
                id="edit-phoneNumber"
                type="tel"
                placeholder="+39123456789"
                value={editForm.phoneNumber}
                onChange={(e) =>
                  setEditForm({ ...editForm, phoneNumber: e.target.value })
                }
                data-testid="input-edit-phoneNumber"
              />
              <p className="text-xs text-muted-foreground">
                Formato E.164 (es. +39123456789) per notifiche SMS giornaliere
              </p>
            </div>
            {editingUser?.accessCode && (
              <div className="space-y-2">
                <Label htmlFor="edit-accessCode">Codice di Accesso</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="edit-accessCode"
                    value={editingUser.accessCode}
                    readOnly
                    disabled
                    className="font-mono text-lg tracking-widest text-center"
                    data-testid="input-access-code"
                  />
                  <Badge variant="secondary" className="font-mono text-sm">
                    {editingUser.accessCode}
                  </Badge>
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-firstName">Nome</Label>
                <Input
                  id="edit-firstName"
                  value={editForm.firstName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, firstName: e.target.value })
                  }
                  data-testid="input-edit-firstName"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-lastName">Cognome</Label>
                <Input
                  id="edit-lastName"
                  value={editForm.lastName}
                  onChange={(e) =>
                    setEditForm({ ...editForm, lastName: e.target.value })
                  }
                  data-testid="input-edit-lastName"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-status">Stato</Label>
              <Select
                value={editForm.status}
                onValueChange={(value) =>
                  setEditForm({ ...editForm, status: value })
                }
              >
                <SelectTrigger id="edit-status" data-testid="select-edit-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-dailyRate">Costo Giornaliero (€/giorno)</Label>
              <Input
                id="edit-dailyRate"
                type="number"
                step="0.01"
                min="0"
                value={editForm.dailyRate}
                onChange={(e) =>
                  setEditForm({ ...editForm, dailyRate: e.target.value })
                }
                placeholder="0.00"
                data-testid="input-edit-dailyRate"
              />
              <p className="text-xs text-muted-foreground">
                Tariffa giornaliera utilizzata per il calcolo dei costi nei progetti
              </p>
            </div>
            <div className="flex items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  {editForm.isAdmin ? (
                    <Shield className="h-4 w-4 text-primary" />
                  ) : (
                    <ShieldOff className="h-4 w-4 text-muted-foreground" />
                  )}
                  <Label htmlFor="edit-isAdmin" className="font-medium">
                    Privilegi Amministratore
                  </Label>
                </div>
                <p className="text-sm text-muted-foreground">
                  {editForm.isAdmin 
                    ? "L'utente ha accesso completo al sistema" 
                    : "L'utente ha accesso limitato"}
                </p>
              </div>
              <Switch
                id="edit-isAdmin"
                checked={editForm.isAdmin}
                onCheckedChange={handleAdminToggle}
                data-testid="switch-edit-isAdmin"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditingUser(null)}
              data-testid="button-cancel-edit"
            >
              Annulla
            </Button>
            <Button
              onClick={handleSaveEdit}
              disabled={updateUserMutation.isPending}
              data-testid="button-save-edit"
            >
              {updateUserMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Salvataggio...
                </>
              ) : (
                "Salva Modifiche"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete User Alert Dialog */}
      <AlertDialog open={!!deletingUser} onOpenChange={() => setDeletingUser(null)}>
        <AlertDialogContent data-testid="dialog-delete-user">
          <AlertDialogHeader>
            <AlertDialogTitle>Conferma Eliminazione</AlertDialogTitle>
            <AlertDialogDescription>
              Sei sicuro di voler eliminare l'utente{" "}
              <strong>{deletingUser?.username}</strong>? Questa azione non può
              essere annullata.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">
              Annulla
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteUserMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Eliminazione...
                </>
              ) : (
                "Elimina"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Admin Role Change Confirmation Dialog */}
      <AlertDialog open={showAdminConfirm} onOpenChange={setShowAdminConfirm}>
        <AlertDialogContent data-testid="dialog-admin-confirm">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-primary" />
              Conferma Modifica Privilegi
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAdminChange ? (
                <>
                  Stai per concedere i <strong>privilegi amministratore</strong> a{" "}
                  <strong>{editingUser?.username}</strong>.
                  <br /><br />
                  L'utente avrà accesso completo al sistema, inclusa la gestione di:
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    <li>Tutti gli utenti e inviti</li>
                    <li>Eventi e registrazioni</li>
                    <li>Registrazioni di meeting</li>
                    <li>Annunci del team</li>
                  </ul>
                </>
              ) : (
                <>
                  Stai per <strong>rimuovere i privilegi amministratore</strong> da{" "}
                  <strong>{editingUser?.username}</strong>.
                  <br /><br />
                  L'utente manterrà l'accesso al sistema ma con permessi limitati.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-admin-change">
              Annulla
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmAdminChange}
              data-testid="button-confirm-admin-change"
            >
              Conferma Modifica
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
