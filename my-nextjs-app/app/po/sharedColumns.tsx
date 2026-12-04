import { ColumnDef } from "@/app/types/po";

export const baseColumns: ColumnDef[] = [
  { key: 'poNumber', label: 'PO #', width: 'w-28' },
  { key: 'date', label: 'Date', width: 'w-28' },
  { key: 'vendor', label: 'Vendor', width: 'w-40' },
  { key: 'description', label: 'Description', width: 'w-64' },
  { key: 'amount', label: 'Amount', width: 'w-28' },
  { key: 'subteams', label: 'Subteams', width: 'w-40' },
  { key: 'status', label: 'Status', width: 'w-28' },
];