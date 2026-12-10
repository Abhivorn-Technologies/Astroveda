import type { PremiumSubscription, Settlement, SettlementHistoryRow, Transaction } from '../../types';

export const settlements: Settlement[] = [
  { id: 'ST-2611-031', astrologerId: '10012', astrologerName: 'Pandit S. Narayan', bank: 'SBI ••••9921', bankHolder: 'S NARAYAN', minutes: 540, consultations: 5920, remedy: 100, referral: 100, status: 'Pending' },
  { id: 'ST-2611-032', astrologerId: '10015', astrologerName: 'Acharya Devrat', bank: 'ICICI ••••1180', bankHolder: 'DEVRAT SHARMA', minutes: 310, consultations: 3410, remedy: 50, referral: 20, status: 'Pending' },
  { id: 'ST-2611-021', astrologerId: '10018', astrologerName: 'Sri Lakshmi', bank: null, bankHolder: '', minutes: 110, consultations: 1540, remedy: 20, referral: 0, status: 'On hold' },
  { id: 'ST-2611-001', astrologerId: '10001', astrologerName: 'Acharya Ramesh', bank: 'HDFC ••••4821', bankHolder: 'RAMESH ACHARYA', minutes: 1020, consultations: 10890, remedy: 200, referral: 100, status: 'Settled', settledOn: '3 Dec', utr: '4589 2210 7731' },
  { id: 'ST-2611-002', astrologerId: '10004', astrologerName: 'Guruji Anand', bank: 'Axis ••••7720', bankHolder: 'ANAND KUMAR', minutes: 880, consultations: 9420, remedy: 300, referral: 150, status: 'Settled', settledOn: '3 Dec', utr: '4589 2210 7745' },
  { id: 'ST-2611-009', astrologerId: '10009', astrologerName: 'Dr. Kavita Sharma', bank: 'HDFC ••••6650', bankHolder: 'KAVITA SHARMA', minutes: 760, consultations: 8120, remedy: 150, referral: 100, status: 'Settled', settledOn: '2 Dec', utr: '4589 2210 7702' },
];

export const settlementHistory: SettlementHistoryRow[] = [
  { ref: 'ST-2611-001', astrologerId: '10001', astrologerName: 'Acharya Ramesh', month: 'Nov 2026', earned: 11190, settled: 11190, settledOn: '3 Dec', bank: 'HDFC ••••4821', utr: '4589 2210 7731', status: 'Paid' },
  { ref: 'ST-2611-002', astrologerId: '10004', astrologerName: 'Guruji Anand', month: 'Nov 2026', earned: 9870, settled: 9870, settledOn: '3 Dec', bank: 'Axis ••••7720', utr: '4589 2210 7745', status: 'Paid' },
  { ref: 'ST-2611-014', astrologerId: '10020', astrologerName: 'Abhivorn', month: 'Nov 2026', earned: 1090, settled: 763, settledOn: '3 Dec', bank: 'SBI ••••1043', utr: '4589 2210 7790', status: 'Paid' },
  { ref: 'ST-2611-021', astrologerId: '10018', astrologerName: 'Sri Lakshmi', month: 'Nov 2026', earned: 1560, settled: null, settledOn: null, bank: null, utr: null, status: 'Hold' },
  { ref: 'ST-2610-001', astrologerId: '10001', astrologerName: 'Acharya Ramesh', month: 'Oct 2026', earned: 10240, settled: 10240, settledOn: '2 Nov', bank: 'HDFC ••••4821', utr: '4471 9902 1180', status: 'Paid' },
  { ref: 'ST-2610-014', astrologerId: '10020', astrologerName: 'Abhivorn', month: 'Oct 2026', earned: 820, settled: 574, settledOn: '2 Nov', bank: 'SBI ••••1043', utr: '4471 9902 1263', status: 'Paid' },
  { ref: 'ST-2610-002', astrologerId: '10004', astrologerName: 'Guruji Anand', month: 'Oct 2026', earned: 8410, settled: 8410, settledOn: '2 Nov', bank: 'Axis ••••7720', utr: '4471 9902 1191', status: 'Paid' },
  { ref: 'ST-2609-001', astrologerId: '10001', astrologerName: 'Acharya Ramesh', month: 'Sep 2026', earned: 9340, settled: 9340, settledOn: '2 Oct', bank: 'HDFC ••••4821', utr: '4310 7765 0021', status: 'Paid' },
];

export const transactions: Transaction[] = [
  { id: 'AV0711261042', userName: 'Ajay K', userId: 'U-20418', type: 'Recharges', description: 'Wallet recharge', method: 'UPI · okaxis', amount: '+ ₹500', walletAfter: '₹2,850', time: '10:42 AM', status: 'Successful' },
  { id: 'AV0711260930', userName: 'Ajay K', userId: 'U-20418', type: 'Consultations', description: 'Chat · Acharya Ramesh', method: 'Wallet', amount: '− ₹22', walletAfter: '₹2,350', time: '09:30 AM', status: 'Completed' },
  { id: 'PR-0711-0091', userName: 'Riya S', userId: 'U-20977', type: 'Premium', description: 'Premium · Yearly', method: 'Google Pay', amount: '₹999', walletAfter: '—', time: '09:12 AM', status: 'Successful' },
  { id: 'CT-0711-2048', userName: 'Meena P', userId: 'U-19012', type: 'Consultations', description: 'Category · Love chat', method: 'UPI', amount: '₹190', walletAfter: '—', time: '08:55 AM', status: 'Premium 5% off' },
  { id: 'PJ-261121-01', userName: 'Ravi Sharma', userId: 'U-18220', type: 'Orders & pooja', description: 'Online pooja', method: 'Google Pay', amount: '₹1,199', walletAfter: '—', time: '08:40 AM', status: 'Successful' },
  { id: 'AV0711260811', userName: 'Kabir M', userId: 'U-17005', type: 'Recharges', description: 'Wallet recharge', method: 'Card', amount: '₹1,000', walletAfter: '₹1,000', time: '08:11 AM', status: 'Failed' },
  { id: 'OD-0711-0109', userName: 'Ravi Sharma', userId: 'U-18220', type: 'Orders & pooja', description: 'Store order · OD-10901', method: 'UPI', amount: '₹1,978', walletAfter: '—', time: '07:58 AM', status: 'Successful' },
  { id: 'AV0711260702', userName: 'Dev T', userId: 'U-16630', type: 'Recharges', description: 'Wallet recharge', method: 'UPI · ybl', amount: '+ ₹200', walletAfter: '₹278', time: '07:02 AM', status: 'Successful' },
];

export const premiumSubscriptions: PremiumSubscription[] = [
  { userName: 'Riya S', userId: 'U-20977', plan: 'Yearly', amount: 500, date: '07 Dec', referralId: 'AV10004', referrer: 'Guruji Anand', commission: 125, status: 'Active' },
  { userName: 'Ajay K', userId: 'U-20418', plan: 'Yearly', amount: 500, date: '06 Dec', referralId: 'AV10001', referrer: 'Acharya Ramesh', commission: 125, status: 'Active' },
  { userName: 'Kabir M', userId: 'U-17005', plan: 'Yearly', amount: 500, date: '28 Nov', referralId: 'AV10001', referrer: 'Acharya Ramesh', commission: 125, status: 'Active' },
  { userName: 'Dev T', userId: 'U-16630', plan: 'Yearly', amount: 500, date: '21 Nov', referralId: null, referrer: null, commission: null, status: 'Active' },
  { userName: 'Asha N', userId: 'U-15521', plan: 'Yearly', amount: 500, date: '02 Nov', referralId: null, referrer: null, commission: null, status: 'Ended' },
];

export const topReferrers = [
  { name: 'Guruji Anand', referralId: 'AV10004', referred: 21, subscribed: 14, commission: 1750 },
  { name: 'Acharya Ramesh', referralId: 'AV10001', referred: 8, subscribed: 5, commission: 625 },
  { name: 'Dr. Kavita Sharma', referralId: 'AV10009', referred: 6, subscribed: 4, commission: 500 },
];
