export type TransactionDirection = 'DEBIT' | 'CREDIT';

export type StatementSource =
  | 'paytm'
  | 'phonepe'
  | 'gpay'
  | 'bank_fallback'
  | 'sample'
  | 'self_reported';

export type SpendCategory =
  | 'Food Delivery'
  | 'Travel & Rides'
  | 'Shopping'
  | 'Chai & Tapri'
  | 'Subscriptions & Bills'
  | 'P2P & Others';

export interface ParsedTransaction {
  id: string;
  date: Date;
  dateISO: string; // YYYY-MM-DD
  time?: string; // HH:MM (24h)
  hour?: number; // 0..23
  rawMerchant: string;
  merchant: string;
  amount: number; // positive INR
  direction: TransactionDirection;
  category: SpendCategory;
  remarks?: string;
  source: StatementSource;
}

export interface ParserDiagnostics {
  fileType: 'pdf' | 'xlsx' | 'csv' | 'unknown';
  detectedSource: StatementSource;
  extractedLineCount: number;
  redactedSampleLines: string[];
}

export interface ParseResult {
  transactions: ParsedTransaction[];
  source: StatementSource;
  fileName: string;
  hasTimestamps: boolean;
  warnings: string[];
  diagnostics?: ParserDiagnostics;
}
