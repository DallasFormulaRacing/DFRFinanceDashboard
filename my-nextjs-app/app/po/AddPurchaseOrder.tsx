"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

import { PurchaseOrder, Subteam, SUBTEAMS } from "@/app/types/po";

interface AddPurchaseOrderFormProps {
  /** Subteam currently being viewed - pre-selected in the form */
  subteam: Subteam;
  onAdd: (po: PurchaseOrder) => void;
  onCancel: () => void;
}

function createEmptyPO(subteam: Subteam): PurchaseOrder {
  return {
    id: "",
    poNumber: "",
    date: "",
    vendor: "",
    description: "",
    amount: 0,
    status: "Pending",
    subteams: [subteam],
  };
}

export default function AddPurchaseOrderForm({ subteam, onAdd, onCancel }: AddPurchaseOrderFormProps) {
  const [newPO, setNewPO] = useState<PurchaseOrder>(createEmptyPO(subteam));

  const handleInputChange = (field: keyof PurchaseOrder, value: string | number) => {
    setNewPO({ ...newPO, [field]: value });
  };

  // Subteam select: each pick is added as a chip, so a PO can be split across several
  const addSubteam = (value: string) => {
    if (!value || newPO.subteams.includes(value as Subteam)) return;
    setNewPO({ ...newPO, subteams: [...newPO.subteams, value as Subteam] });
  };

  const removeSubteam = (value: Subteam) => {
    setNewPO({ ...newPO, subteams: newPO.subteams.filter((s) => s !== value) });
  };

  const remainingSubteams = SUBTEAMS.filter((s) => !newPO.subteams.includes(s));

  const handleSubmit = () => {
    if (
      !newPO.poNumber ||
      !newPO.date ||
      !newPO.vendor ||
      !newPO.description ||
      newPO.amount <= 0 ||
      newPO.subteams.length === 0
    ) {
      alert("Please fill all fields with valid values (and pick at least one subteam).");
      return;
    }
    onAdd(newPO);
    setNewPO(createEmptyPO(subteam));
  };

  return (
    <div className="border rounded-lg p-6 bg-card space-y-6">
      <h2 className="text-lg font-semibold">Add New Purchase Order</h2>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="po-number">PO Number</Label>
          <Input
            id="po-number"
            placeholder="Enter PO Number"
            value={newPO.poNumber}
            onChange={(e) => handleInputChange("poNumber", e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="date">Date Requested</Label>
          <Input
            id="date"
            type="date"
            value={newPO.date}
            onChange={(e) => handleInputChange("date", e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="vendor">Vendor</Label>
          <Input
            id="vendor"
            placeholder="Enter Vendor Name"
            value={newPO.vendor}
            onChange={(e) => handleInputChange("vendor", e.target.value)}
          />
        </div>

        <div className="col-span-2 space-y-2">
          <Label htmlFor="description">Description</Label>
          <Input
            id="description"
            placeholder="Enter Description"
            value={newPO.description}
            onChange={(e) => handleInputChange("description", e.target.value)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="amount">Amount</Label>
          <Input
            id="amount"
            type="number"
            step="0.01"
            min="0"
            placeholder="0.00"
            value={newPO.amount || ""}
            onChange={(e) => handleInputChange("amount", parseFloat(e.target.value) || 0)}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="status">Status</Label>
          <Input id="status" value="Pending" disabled className="bg-muted" />
        </div>

        <div className="col-span-2 space-y-2">
          <Label htmlFor="subteam">Subteams</Label>
          <select
            id="subteam"
            value=""
            onChange={(e) => addSubteam(e.target.value)}
            disabled={remainingSubteams.length === 0}
            className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-xs disabled:opacity-50"
          >
            <option value="">
              {remainingSubteams.length === 0 ? "All subteams added" : "Add a subteam..."}
            </option>
            {remainingSubteams.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-2 pt-1">
            {newPO.subteams.map((s) => (
              <Badge key={s} variant="secondary" className="gap-1">
                {s}
                <button
                  type="button"
                  aria-label={`Remove ${s}`}
                  className="ml-1 hover:text-destructive"
                  onClick={() => removeSubteam(s)}
                >
                  ×
                </button>
              </Badge>
            ))}
          </div>
          {newPO.subteams.length > 1 && (
            <p className="text-xs text-muted-foreground">
              This PO&apos;s amount will be split evenly across {newPO.subteams.length} subteams in spend totals.
            </p>
          )}
        </div>
      </div>

      <div className="flex space-x-4 pt-4">
        <Button onClick={handleSubmit}>Add Purchase Order</Button>
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}