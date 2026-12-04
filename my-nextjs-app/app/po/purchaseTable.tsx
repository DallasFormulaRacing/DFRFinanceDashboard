"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PurchaseOrder, POStatus, ColumnDef, Subteam, FALLBACK_DATE } from "@/app/types/po";
import { icColumns } from "./ic/columns";
import { evColumns } from "./ev/columns";
import { adminColumns } from "./admin/columns";
import { f1tenthColumns } from "./f1tenth/columns";
import AddPurchaseOrderForm from "./AddPurchaseOrder";
import { supabase } from "@/lib/supabaseClient";

const normalizeSubteam = (value: unknown): Subteam | null => {
  if (!value || typeof value !== "string") return null;

  const normalized = value.trim().toLowerCase();
  if (normalized === "ev") return "EV";
  if (normalized === "ic") return "IC";
  if (normalized === "admin") return "Admin";
  if (normalized === "f1tenth" || normalized === "f1 tenth") return "F1Tenth";

  return null;
};

// --- Null handling for purchase_orders rows -------------------------------
// Some rows in purchase_orders have null fields. Give them generic placeholders
// so the table and filters never choke on them.
const normalizeDate = (value: unknown): string => {
  if (!value) return FALLBACK_DATE;
  const str = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const parsed = new Date(str);
  return isNaN(parsed.getTime()) ? FALLBACK_DATE : parsed.toISOString().slice(0, 10);
};

const normalizeAmount = (value: unknown): number => {
  if (value === null || value === undefined) return 0;
  const n = Number(String(value).replace(/[^0-9.-]/g, ""));
  return isNaN(n) ? 0 : n;
};

const orDefault = (value: unknown, fallback: string): string => {
  if (value === null || value === undefined) return fallback;
  const str = String(value).trim();
  return str === "" ? fallback : str;
};

// Map a raw purchase_orders row (+ joined purchase_order_subteams) to our UI shape
const mapRowToPO = (item: any): PurchaseOrder => {
  // Subteams come from the join table; fall back to the legacy purchase_orders.subteam column
  const joined: Subteam[] = (item.purchase_order_subteams ?? [])
    .map((r: any) => normalizeSubteam(r.subteam))
    .filter((s: Subteam | null): s is Subteam => s !== null);
  const legacy = normalizeSubteam(item.subteam) ?? normalizeSubteam(item.comp);
  const subteams = joined.length > 0 ? Array.from(new Set(joined)) : legacy ? [legacy] : [];

  return {
    id: String(item.poID),
    poNumber: orDefault(item.purchaseNumber, "N/A"),
    date: normalizeDate(item.dateRequested),
    vendor: orDefault(item.vendor, "Unknown Vendor"),
    description: orDefault(item.description, "No Description"),
    amount: normalizeAmount(item.amount),
    status: orDefault(item.status, "Pending") as POStatus,
    subteams,
  };
};

// Amount a given team is responsible for: PO amount split evenly across its subteams
const shareForTeam = (po: PurchaseOrder, team: Subteam): number =>
  po.subteams.includes(team) ? po.amount / po.subteams.length : 0;

const getStatusVariant = (status: POStatus): "default" | "secondary" | "destructive" | "outline" => {
  const s = (status || "").toLowerCase();
  if (s.includes("pending") || s.includes("open")) return "outline";
  if (s.includes("approv") || s.includes("accept")) return "default"; // Covers "approved", "accepted"
  if (s.includes("reject") || s.includes("deni")) return "destructive"; // Covers "rejected", "denied"
  
  return "secondary"; // Default for unknown statuses
};

const getStatusColor = (status: POStatus): string => {
  const s = (status || "").toLowerCase();
  
  if (s.includes("pending") || s.includes("open")) {
    return "bg-yellow-100 text-yellow-800 border-yellow-300 hover:bg-yellow-100";
  }
  if (s.includes("complet")) {
    return "bg-blue-100 text-blue-800 border-blue-300 hover:bg-blue-100";
  }
  if (s.includes("approv") || s.includes("accept")) {
    return "bg-green-100 text-green-800 border-green-300 hover:bg-green-100";
  }
  if (s.includes("reject") || s.includes("deni")) {
    return "bg-red-100 text-red-800 border-red-300 hover:bg-red-100";
  }
  
  return ""; // Default (gray/secondary)
};

const formatCurrency = (amount: number): string => {
  return `$${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const renderCellValue = (po: PurchaseOrder, columnKey: keyof PurchaseOrder) => {
  const value = po[columnKey];

  // if (value === null || value === undefined) return "-"; // Removed this check to allow status logic to run

  switch (columnKey) {
    case "amount":
      return formatCurrency(value as number);
    case "subteams":
      return (
        <div className="flex flex-wrap gap-1">
          {(value as Subteam[]).map((s) => (
            <Badge key={s} variant="secondary">{s}</Badge>
          ))}
        </div>
      );
    case "status":
      // Use the raw value, defaulting to 'Unknown' if truly missing
      const statusValue = (value as POStatus) || "Unknown";
      return (
        <Badge variant={getStatusVariant(statusValue)} className={getStatusColor(statusValue)}>
          {statusValue.charAt(0).toUpperCase() + statusValue.slice(1)}
        </Badge>
      );
    default:
      if (value === null || value === undefined) return "-";
      return value as React.ReactNode;
  }
};

const getColumnsForTeam = (team: string): ColumnDef[] => {
  switch (team) {
    case "IC":
      return icColumns;
    case "EV":
      return evColumns;
    case "Admin":
      return adminColumns;
    case "F1Tenth":
      return f1tenthColumns;
    default:
      return icColumns;
  }
};

export default function PurchaseTable({ team }: { team: Subteam }) {
  const [poList, setPoList] = useState<PurchaseOrder[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);
  
  // Filter states
  const [vendorFilter, setVendorFilter] = useState<string>("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [dateFromFilter, setDateFromFilter] = useState<string>("");
  const [dateToFilter, setDateToFilter] = useState<string>("");

  // Fetch data from Supabase (purchase_orders + the subteams each PO is split across)
  const fetchPOs = async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const { data, error } = await supabase
        .from("purchase_orders")
        .select("*, purchase_order_subteams(subteam)")
        .order("poID", { ascending: false });

      if (error) {
        setFetchError(error.message || "Failed to fetch purchase orders.");
        setPoList([]);
        console.error("Error fetching POs details:", JSON.stringify(error, null, 2));
        return;
      }

      if (data) {
        // A PO shows up in every subteam it's split across
        const mapped = data.map(mapRowToPO);
        setPoList(mapped.filter((po) => po.subteams.includes(team)));
      }
    } catch (err) {
      setFetchError("Unexpected error while loading purchase orders.");
      setPoList([]);
      console.error("Unexpected error:", err);
    } finally {
      setLoading(false);
    }
  };

  // Load initial data when team changes
  useEffect(() => {
    fetchPOs();
  }, [team]);

  // Get unique vendors for filter dropdowns
  const uniqueVendors = useMemo(() => {
    return Array.from(new Set(poList.map(po => po.vendor))).sort();
  }, [poList]);

  // Statuses actually present in the data (DB values aren't limited to pending/approved/rejected)
  const uniqueStatuses = useMemo(() => {
    return Array.from(new Set(poList.map(po => po.status.toLowerCase()))).sort();
  }, [poList]);

  // Apply filters
  const filteredPOs = useMemo(() => {
    return poList.filter((po) => {
      // Vendor filter
      if (vendorFilter && !po.vendor.toLowerCase().includes(vendorFilter.toLowerCase())) {
        return false;
      }

      // Status filter
      if (statusFilter !== "all" && po.status.toLowerCase() !== statusFilter) {
        return false;
      }

      // Date from filter
      if (dateFromFilter && po.date < dateFromFilter) {
        return false;
      }

      // Date to filter
      if (dateToFilter && po.date > dateToFilter) {
        return false;
      }

      return true;
    });
  }, [poList, vendorFilter, statusFilter, dateFromFilter, dateToFilter]);

  const columns = getColumnsForTeam(team);
  const totalSpend = filteredPOs.reduce((sum, po) => sum + shareForTeam(po, team), 0);

  const handleAddPO = async (newPO: PurchaseOrder) => {
    try {
      // One atomic DB call: inserts the PO and one purchase_order_subteams row per subteam
      // (see add_purchase_order() in supabase_migration_po_subteams.sql)
      const { error } = await supabase.rpc("add_purchase_order", {
        p_purchase_number: newPO.poNumber,
        p_date_requested: newPO.date,
        p_vendor: newPO.vendor,
        p_description: newPO.description,
        p_amount: newPO.amount,
        p_subteams: newPO.subteams,
      });

      if (error) {
        console.error("Error adding PO:", error);
        alert("Failed to add PO: " + error.message);
        return;
      }

      setShowForm(false);
      fetchPOs();
    } catch (err) {
      console.error("Error adding PO:", err);
    }
  };

  const handleClearFilters = () => {
    setVendorFilter("");
    setStatusFilter("all");
    setDateFromFilter("");
    setDateToFilter("");
  };

  const activeFilterCount = [
    vendorFilter,
    statusFilter !== "all",
    dateFromFilter,
    dateToFilter
  ].filter(Boolean).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between bg-muted/50 p-4 rounded-lg">
        <div>
          <p className="text-sm text-muted-foreground">
            Showing <strong className="text-foreground">{filteredPOs.length}</strong> of <strong className="text-foreground">{poList.length}</strong> purchase order{poList.length !== 1 ? "s" : ""} for{" "}
            <strong className="text-foreground">{team}</strong>
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            Total Spend: <strong className="text-foreground">{formatCurrency(totalSpend)}</strong>
            <span className="ml-1">(POs split across subteams count proportionally)</span>
          </p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>{showForm ? "Cancel" : "Add Purchase Order"}</Button>
      </div>

      {showForm && <AddPurchaseOrderForm subteam={team} onAdd={handleAddPO} onCancel={() => setShowForm(false)} />}

      {fetchError && (
        <div className="border border-red-300 bg-red-50 text-red-700 rounded-lg p-3 text-sm">
          Failed to load purchase orders: {fetchError}
        </div>
      )}

      {/* FILTER BAR: filter table by subparameters */}
      <div className="border rounded-lg p-4 bg-card space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">Filters</h3>
          {activeFilterCount > 0 && (
            <Button variant="ghost" size="sm" onClick={handleClearFilters}>
              Clear all ({activeFilterCount})
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Vendor Search */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Vendor</label>
            <Input
              placeholder="Search vendor..."
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              className="h-9"
            />
          </div>

          {/* Status Filter */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Status</label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="h-9">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {uniqueStatuses.map((status) => (
                  <SelectItem key={status} value={status}>
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date From */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Date From</label>
            <Input
              type="date"
              value={dateFromFilter}
              onChange={(e) => setDateFromFilter(e.target.value)}
              className="h-9"
            />
          </div>

          {/* Date To */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Date To</label>
            <Input
              type="date"
              value={dateToFilter}
              onChange={(e) => setDateToFilter(e.target.value)}
              className="h-9"
            />
          </div>
        </div>
      </div>

      <div className="border rounded-lg overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              {columns.map((col) => (
                <TableHead key={String(col.key)} className={col.width}>
                  {col.label}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredPOs.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="text-center py-8 text-muted-foreground">
                  {poList.length === 0 
                    ? `No purchase orders found for ${team}`
                    : "No purchase orders match the current filters"}
                </TableCell>
              </TableRow>
            ) : (
              filteredPOs.map((po) => (
                <TableRow key={po.id} className="hover:bg-muted/50">
                  {columns.map((col) => (
                    <TableCell key={String(col.key)}>
                      {renderCellValue(po, col.key)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}