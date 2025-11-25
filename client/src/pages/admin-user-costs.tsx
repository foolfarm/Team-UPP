import { useQuery } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Euro, Download, Search, ArrowUp, ArrowDown } from "lucide-react";
import ExcelJS from "exceljs";
import { useEffect } from "react";

type UserCostData = {
  userId: string;
  firstName: string | null;
  lastName: string | null;
  email: string;
  totalHours: number;
  totalCost: number;
  currentHourlyRate: number;
};

type SortField = "name" | "hours" | "cost" | "rate";
type SortDirection = "asc" | "desc";

export default function AdminUserCosts() {
  const { user, isLoading: authLoading } = useAuth();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");

  // Redirect non-admin users
  useEffect(() => {
    if (!authLoading && !user?.isAdmin) {
      setLocation("/");
    }
  }, [user, authLoading, setLocation]);

  const { data: userCosts, isLoading } = useQuery<UserCostData[]>({
    queryKey: ["/api/admin/user-costs"],
    enabled: !!user?.isAdmin,
  });

  // Filter users by search query
  const filteredUsers = useMemo(() => {
    if (!userCosts) return [];

    const query = searchQuery.toLowerCase().trim();
    if (!query) return userCosts;

    return userCosts.filter((user) => {
      const fullName = `${user.firstName || ""} ${user.lastName || ""}`.toLowerCase();
      const email = (user.email || "").toLowerCase();
      return fullName.includes(query) || email.includes(query);
    });
  }, [userCosts, searchQuery]);

  // Sort filtered users
  const sortedUsers = useMemo(() => {
    const sorted = [...filteredUsers];

    sorted.sort((a, b) => {
      let aValue: any, bValue: any;

      switch (sortField) {
        case "name":
          aValue = `${a.lastName || ""} ${a.firstName || ""}`.toLowerCase();
          bValue = `${b.lastName || ""} ${b.firstName || ""}`.toLowerCase();
          break;
        case "hours":
          aValue = a.totalHours;
          bValue = b.totalHours;
          break;
        case "cost":
          aValue = a.totalCost;
          bValue = b.totalCost;
          break;
        case "rate":
          aValue = a.currentHourlyRate;
          bValue = b.currentHourlyRate;
          break;
        default:
          return 0;
      }

      if (sortDirection === "asc") {
        return aValue < bValue ? -1 : aValue > bValue ? 1 : 0;
      } else {
        return aValue > bValue ? -1 : aValue < bValue ? 1 : 0;
      }
    });

    return sorted;
  }, [filteredUsers, sortField, sortDirection]);

  // Calculate totals
  const totals = useMemo(() => {
    if (!sortedUsers || sortedUsers.length === 0) {
      return {
        userCount: 0,
        totalHours: 0,
        totalCost: 0,
      };
    }

    const totalHours = sortedUsers.reduce((sum, user) => sum + user.totalHours, 0);
    const totalCost = sortedUsers.reduce((sum, user) => sum + user.totalCost, 0);

    return {
      userCount: sortedUsers.length,
      totalHours,
      totalCost,
    };
  }, [sortedUsers]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  };

  const handleExportExcel = async () => {
    try {
      if (!sortedUsers || sortedUsers.length === 0) {
        return;
      }

      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet("Costi per Utente");

      // Define columns
      sheet.columns = [
        { header: "Nome", key: "name", width: 25 },
        { header: "Email", key: "email", width: 30 },
        { header: "Ore Totali", key: "totalHours", width: 15 },
        { header: "Costo Orario (€/h)", key: "hourlyRate", width: 18 },
        { header: "Costo Totale (€)", key: "totalCost", width: 18 },
      ];

      // Add data rows
      sortedUsers.forEach((user) => {
        sheet.addRow({
          name: `${user.lastName || ""} ${user.firstName || ""}`.trim(),
          email: user.email,
          totalHours: user.totalHours.toFixed(2),
          hourlyRate: user.currentHourlyRate.toFixed(2),
          totalCost: user.totalCost.toFixed(2),
        });
      });

      // Add totals row
      sheet.addRow({});
      const totalsRow = sheet.addRow({
        name: "TOTALI",
        email: "",
        totalHours: totals.totalHours.toFixed(2),
        hourlyRate: "",
        totalCost: totals.totalCost.toFixed(2),
      });

      // Style header row
      sheet.getRow(1).font = { bold: true };
      sheet.getRow(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE0E0E0" },
      };

      // Style totals row
      totalsRow.font = { bold: true };
      totalsRow.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF0F0F0" },
      };

      // Generate buffer and download
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `costi_utenti_${new Date().toISOString().split("T")[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error("Export error:", error);
    }
  };

  const SortableHeader = ({
    field,
    label,
    className = "",
  }: {
    field: SortField;
    label: string;
    className?: string;
  }) => (
    <TableHead
      className={`cursor-pointer select-none hover-elevate ${className}`}
      onClick={() => handleSort(field)}
      data-testid={`header-sort-${field}`}
    >
      <div className="flex items-center gap-1">
        {label}
        {sortField === field &&
          (sortDirection === "asc" ? (
            <ArrowUp className="w-4 h-4" data-testid={`icon-sort-${field}-asc`} />
          ) : (
            <ArrowDown className="w-4 h-4" data-testid={`icon-sort-${field}-desc`} />
          ))}
      </div>
    </TableHead>
  );

  if (authLoading || isLoading) {
    return (
      <div className="container mx-auto p-4 sm:p-6 md:p-8 max-w-7xl">
        <div className="mb-6">
          <Skeleton className="h-10 w-64 mb-2" />
          <Skeleton className="h-4 w-48" />
        </div>
        <Card>
          <CardContent className="p-6">
            <div className="space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!user?.isAdmin) {
    return null;
  }

  return (
    <div className="container mx-auto p-4 sm:p-6 md:p-8 max-w-7xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <Euro className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold" data-testid="text-page-title">
              Costi per Utente
            </h1>
            <p className="text-sm text-muted-foreground" data-testid="text-user-count">
              {userCosts?.length || 0} utenti totali
            </p>
          </div>
        </div>
        <Button
          variant="default"
          onClick={handleExportExcel}
          disabled={!sortedUsers || sortedUsers.length === 0}
          data-testid="button-export-excel"
        >
          <Download className="w-4 h-4 mr-2" />
          Export Excel
        </Button>
      </div>

      {/* Search */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Cerca per nome o email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-search"
            />
          </div>
        </CardContent>
      </Card>

      {/* Totals Banner */}
      <Card className="mb-6" data-testid="card-totals">
        <CardContent className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <p className="text-sm text-muted-foreground">Utenti</p>
              <p className="text-2xl font-bold" data-testid="total-users">
                {totals.userCount}
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Ore Totali</p>
              <p className="text-2xl font-bold" data-testid="total-hours">
                {totals.totalHours.toFixed(2)}h
              </p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Costo Totale</p>
              <p className="text-2xl font-bold" data-testid="total-cost">
                €{totals.totalCost.toFixed(2)}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card data-testid="card-data-grid">
        <CardContent className="p-0">
          {!sortedUsers || sortedUsers.length === 0 ? (
            <div className="text-center py-12 px-4" data-testid="empty-state">
              <Euro className="w-12 h-12 mx-auto mb-4 text-muted-foreground opacity-50" />
              <p className="text-lg font-medium mb-1">Nessun utente trovato</p>
              <p className="text-sm text-muted-foreground">
                {searchQuery
                  ? "Prova a modificare la ricerca"
                  : "Non ci sono ancora dati sui costi degli utenti"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <SortableHeader field="name" label="Nome" />
                    <TableHead>Email</TableHead>
                    <SortableHeader field="hours" label="Ore Totali" className="text-right" />
                    <SortableHeader field="rate" label="Costo Orario (€/h)" className="text-right" />
                    <SortableHeader field="cost" label="Costo Totale (€)" className="text-right" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedUsers.map((user) => (
                    <TableRow
                      key={user.userId}
                      className="hover-elevate"
                      data-testid={`row-user-${user.userId}`}
                    >
                      <TableCell className="font-medium">
                        {user.lastName && user.firstName
                          ? `${user.lastName} ${user.firstName}`
                          : user.email}
                      </TableCell>
                      <TableCell className="text-muted-foreground">{user.email}</TableCell>
                      <TableCell className="text-right font-mono" data-testid={`hours-${user.userId}`}>
                        {user.totalHours.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right font-mono" data-testid={`rate-${user.userId}`}>
                        €{user.currentHourlyRate.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right font-mono font-semibold" data-testid={`cost-${user.userId}`}>
                        €{user.totalCost.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell className="font-bold">TOTALI</TableCell>
                    <TableCell></TableCell>
                    <TableCell className="text-right font-bold font-mono">
                      {totals.totalHours.toFixed(2)}
                    </TableCell>
                    <TableCell></TableCell>
                    <TableCell className="text-right font-bold font-mono">
                      €{totals.totalCost.toFixed(2)}
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
