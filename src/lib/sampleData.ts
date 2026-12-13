import type { ParsedTransaction } from './types';
import { normalizeMerchantAndCategory } from './parsers/normalize';

interface SeedTx {
  dateISO: string;
  time: string;
  rawMerchant: string;
  amount: number;
  direction: 'DEBIT' | 'CREDIT';
}

const RAW_SAMPLE_2026: SeedTx[] = [
  // Jan 2026
  { dateISO: '2026-01-03', time: '09:15', rawMerchant: 'Raju Chai Tapri', amount: 20, direction: 'DEBIT' },
  { dateISO: '2026-01-04', time: '23:45', rawMerchant: 'ZOMATO ONLINE', amount: 540, direction: 'DEBIT' },
  { dateISO: '2026-01-07', time: '14:20', rawMerchant: 'Uber India', amount: 285, direction: 'DEBIT' },
  { dateISO: '2026-01-10', time: '18:05', rawMerchant: 'Salary Credit', amount: 85000, direction: 'CREDIT' },
  { dateISO: '2026-01-12', time: '01:12', rawMerchant: 'Blinkit', amount: 410, direction: 'DEBIT' },
  { dateISO: '2026-01-15', time: '09:30', rawMerchant: 'Raju Chai Tapri', amount: 25, direction: 'DEBIT' },
  { dateISO: '2026-01-19', time: '20:40', rawMerchant: 'Amazon Pay', amount: 3499, direction: 'DEBIT' },
  { dateISO: '2026-01-24', time: '23:55', rawMerchant: 'Swiggy', amount: 620, direction: 'DEBIT' },

  // Feb 2026
  { dateISO: '2026-02-02', time: '09:10', rawMerchant: 'Raju Chai Tapri', amount: 15, direction: 'DEBIT' },
  { dateISO: '2026-02-05', time: '00:35', rawMerchant: 'Zomato Ltd', amount: 790, direction: 'DEBIT' },
  { dateISO: '2026-02-08', time: '16:10', rawMerchant: 'Rapido', amount: 89, direction: 'DEBIT' },
  { dateISO: '2026-02-14', time: '21:15', rawMerchant: 'ZOMATO*', amount: 1850, direction: 'DEBIT' },
  { dateISO: '2026-02-18', time: '11:45', rawMerchant: 'Raju Chai Tapri', amount: 30, direction: 'DEBIT' },
  { dateISO: '2026-02-21', time: '23:30', rawMerchant: 'Zepto', amount: 340, direction: 'DEBIT' },
  { dateISO: '2026-02-26', time: '19:00', rawMerchant: 'Netflix', amount: 649, direction: 'DEBIT' },

  // Mar 2026 (Goa + Holi damage!)
  { dateISO: '2026-03-04', time: '10:00', rawMerchant: 'IndiGo', amount: 11400, direction: 'DEBIT' },
  { dateISO: '2026-03-08', time: '02:10', rawMerchant: 'ZOMATO ONLINE', amount: 960, direction: 'DEBIT' },
  { dateISO: '2026-03-11', time: '15:20', rawMerchant: 'Myntra', amount: 4299, direction: 'DEBIT' },
  { dateISO: '2026-03-14', time: '09:05', rawMerchant: 'Raju Chai Tapri', amount: 20, direction: 'DEBIT' },
  { dateISO: '2026-03-19', time: '22:10', rawMerchant: 'Splitwise Rohan', amount: 3200, direction: 'CREDIT' },
  { dateISO: '2026-03-22', time: '23:48', rawMerchant: 'Swiggy', amount: 520, direction: 'DEBIT' },
  { dateISO: '2026-03-28', time: '18:30', rawMerchant: 'Flipkart', amount: 6800, direction: 'DEBIT' },

  // Apr 2026
  { dateISO: '2026-04-02', time: '09:20', rawMerchant: 'Raju Chai Tapri', amount: 20, direction: 'DEBIT' },
  { dateISO: '2026-04-06', time: '01:05', rawMerchant: 'Blinkit', amount: 290, direction: 'DEBIT' },
  { dateISO: '2026-04-10', time: '10:00', rawMerchant: 'Salary Credit', amount: 85000, direction: 'CREDIT' },
  { dateISO: '2026-04-14', time: '13:40', rawMerchant: 'Uber India', amount: 340, direction: 'DEBIT' },
  { dateISO: '2026-04-19', time: '23:25', rawMerchant: 'Zomato Ltd', amount: 615, direction: 'DEBIT' },
  { dateISO: '2026-04-25', time: '16:50', rawMerchant: 'Raju Chai Tapri', amount: 40, direction: 'DEBIT' },

  // May 2026
  { dateISO: '2026-05-03', time: '09:12', rawMerchant: 'Raju Chai Tapri', amount: 20, direction: 'DEBIT' },
  { dateISO: '2026-05-09', time: '00:22', rawMerchant: 'ZOMATO ONLINE', amount: 480, direction: 'DEBIT' },
  { dateISO: '2026-05-14', time: '20:10', rawMerchant: 'Airtel', amount: 799, direction: 'DEBIT' },
  { dateISO: '2026-05-18', time: '12:30', rawMerchant: 'Swiggy Instamart', amount: 550, direction: 'DEBIT' },
  { dateISO: '2026-05-24', time: '17:15', rawMerchant: 'Raju Chai Tapri', amount: 35, direction: 'DEBIT' },

  // Jun 2026
  { dateISO: '2026-06-02', time: '01:40', rawMerchant: 'ZOMATO*', amount: 710, direction: 'DEBIT' },
  { dateISO: '2026-06-07', time: '11:20', rawMerchant: 'Uber India', amount: 420, direction: 'DEBIT' },
  { dateISO: '2026-06-12', time: '09:08', rawMerchant: 'Raju Chai Tapri', amount: 25, direction: 'DEBIT' },
  { dateISO: '2026-06-19', time: '21:55', rawMerchant: 'Amazon Pay', amount: 4999, direction: 'DEBIT' },
  { dateISO: '2026-06-27', time: '23:18', rawMerchant: 'Zepto', amount: 380, direction: 'DEBIT' },

  // Jul 2026
  { dateISO: '2026-07-04', time: '09:14', rawMerchant: 'Raju Chai Tapri', amount: 20, direction: 'DEBIT' },
  { dateISO: '2026-07-10', time: '00:50', rawMerchant: 'Swiggy', amount: 670, direction: 'DEBIT' },
  { dateISO: '2026-07-15', time: '14:10', rawMerchant: 'IRCTC', amount: 2450, direction: 'DEBIT' },
  { dateISO: '2026-07-22', time: '16:40', rawMerchant: 'Raju Chai Tapri', amount: 30, direction: 'DEBIT' },
  { dateISO: '2026-07-29', time: '23:35', rawMerchant: 'ZOMATO ONLINE', amount: 530, direction: 'DEBIT' },

  // Aug 2026
  { dateISO: '2026-08-03', time: '09:05', rawMerchant: 'Raju Chai Tapri', amount: 20, direction: 'DEBIT' },
  { dateISO: '2026-08-09', time: '19:45', rawMerchant: 'Spotify', amount: 119, direction: 'DEBIT' },
  { dateISO: '2026-08-15', time: '01:25', rawMerchant: 'Blinkit', amount: 490, direction: 'DEBIT' },
  { dateISO: '2026-08-21', time: '12:50', rawMerchant: 'Rapido', amount: 110, direction: 'DEBIT' },
  { dateISO: '2026-08-28', time: '17:20', rawMerchant: 'Raju Chai Tapri', amount: 45, direction: 'DEBIT' },

  // Sep 2026
  { dateISO: '2026-09-05', time: '09:30', rawMerchant: 'Raju Chai Tapri', amount: 20, direction: 'DEBIT' },
  { dateISO: '2026-09-11', time: '23:52', rawMerchant: 'Zomato Ltd', amount: 840, direction: 'DEBIT' },
  { dateISO: '2026-09-16', time: '15:10', rawMerchant: 'ChatGPT / OpenAI', amount: 1950, direction: 'DEBIT' },
  { dateISO: '2026-09-22', time: '10:00', rawMerchant: 'Freelance Client', amount: 25000, direction: 'CREDIT' },
  { dateISO: '2026-09-27', time: '18:25', rawMerchant: 'Uber India', amount: 390, direction: 'DEBIT' },

  // Oct 2026 (Broke-est Month: Festive Sale + iPhone/Gadget EMI!)
  { dateISO: '2026-10-02', time: '09:10', rawMerchant: 'Raju Chai Tapri', amount: 25, direction: 'DEBIT' },
  { dateISO: '2026-10-06', time: '00:15', rawMerchant: 'Amazon Pay', amount: 28999, direction: 'DEBIT' },
  { dateISO: '2026-10-12', time: '23:40', rawMerchant: 'ZOMATO*', amount: 1120, direction: 'DEBIT' },
  { dateISO: '2026-10-18', time: '20:05', rawMerchant: 'Flipkart', amount: 8499, direction: 'DEBIT' },
  { dateISO: '2026-10-24', time: '16:30', rawMerchant: 'Swiggy', amount: 1450, direction: 'DEBIT' },
  { dateISO: '2026-10-29', time: '09:40', rawMerchant: 'Raju Chai Tapri', amount: 30, direction: 'DEBIT' },

  // Nov 2026
  { dateISO: '2026-11-04', time: '09:15', rawMerchant: 'Raju Chai Tapri', amount: 20, direction: 'DEBIT' },
  { dateISO: '2026-11-09', time: '01:05', rawMerchant: 'ZOMATO ONLINE', amount: 590, direction: 'DEBIT' },
  { dateISO: '2026-11-15', time: '14:40', rawMerchant: 'Rapido', amount: 95, direction: 'DEBIT' },
  { dateISO: '2026-11-21', time: '23:12', rawMerchant: 'Zepto', amount: 460, direction: 'DEBIT' },
  { dateISO: '2026-11-28', time: '17:00', rawMerchant: 'Raju Chai Tapri', amount: 25, direction: 'DEBIT' },

  // Dec 2026
  { dateISO: '2026-12-02', time: '09:18', rawMerchant: 'Raju Chai Tapri', amount: 20, direction: 'DEBIT' },
  { dateISO: '2026-12-05', time: '00:42', rawMerchant: 'Swiggy', amount: 740, direction: 'DEBIT' },
  { dateISO: '2026-12-08', time: '18:20', rawMerchant: 'Uber India', amount: 510, direction: 'DEBIT' },
  { dateISO: '2026-12-11', time: '23:28', rawMerchant: 'ZOMATO ONLINE', amount: 880, direction: 'DEBIT' },
];

export function getSample2026Transactions(): ParsedTransaction[] {
  return RAW_SAMPLE_2026.map((item, idx) => {
    const [y, m, d] = item.dateISO.split('-').map(Number);
    const [hh, mm] = item.time.split(':').map(Number);
    const date = new Date(y, m - 1, d, hh, mm, 0, 0);
    const { merchant, category } = normalizeMerchantAndCategory(
      item.rawMerchant,
      item.amount
    );
    return {
      id: `sample-${idx}`,
      date,
      dateISO: item.dateISO,
      time: item.time,
      hour: hh,
      rawMerchant: item.rawMerchant,
      merchant,
      amount: item.amount,
      direction: item.direction,
      category,
      source: 'sample',
    };
  });
}
