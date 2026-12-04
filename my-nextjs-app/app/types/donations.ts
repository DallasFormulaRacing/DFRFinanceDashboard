export interface Donation {
  donor: string;
  amount: number;
  time: string;      // ideally use ISO string from DB later
  status: string;
  comment: string;
}

// Shape of a donation being created from the Add form (same fields, no DB id yet)
export type NewDonation = Donation;

export type DonationsByMonth = Record<string, Donation[]>;

export interface DonationSummaryData {
  totalDonations: number;
  totalSpent: number;
}
