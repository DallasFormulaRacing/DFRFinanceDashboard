// types/po.ts

// Matches the status_type enum in Supabase (Pending, Approved, Rejected, Completed).
export type POStatus = "Pending" | "Approved" | "Rejected" | "Completed" | (string & {});

// Team/subteam options
export type Subteam = "EV" | "IC" | "Admin" | "F1Tenth";

export const SUBTEAMS: Subteam[] = ["IC", "EV", "Admin", "F1Tenth"];

// Placeholder used when a purchase_orders row has a null/unparseable date
export const FALLBACK_DATE = "2000-01-01";

// Purchase Order as shown in the UI (mapped from the purchase_orders table)
//
//   DB column          -> field
//   poID               -> id
//   purchaseNumber     -> poNumber
//   dateRequested      -> date
//   vendor             -> vendor
//   description        -> description
//   amount             -> amount
//   status             -> status
//   purchase_order_subteams.subteam (many rows per PO) -> subteams
export interface PurchaseOrder {
  id: string;
  poNumber: string;
  date: string;          // YYYY-MM-DD
  vendor: string;
  description: string;
  amount: number;        // full PO amount (not split)
  status: POStatus;
  subteams: Subteam[];   // one or more subteams the PO is split across
}

// Column definition interface - used by columns.ts files
export interface ColumnDef {
  key: keyof PurchaseOrder;
  label: string;
  width?: string;
}