import type {
  AppUser,
  Astrologer,
  BankChangeRequest,
  DeletionRequest,
  LiveSession,
  NumberChangeRequest,
  SessionRecord,
  UserConsultation,
} from '../../types';

export const liveSessions: LiveSession[] = [
  { id: '#S-10482', astrologerId: '10001', astrologerName: 'Acharya Ramesh', clientName: 'Ajay K', clientMobile: '+91 •••• 1182', mode: 'Chat', topic: 'Career', category: 'Career', running: '04:12', walletLeft: 1890, rate: 11 },
  { id: '#S-10483', astrologerId: '10004', astrologerName: 'Guruji Anand', clientName: 'Riya S', clientMobile: '+91 •••• 7720', mode: 'Call', topic: 'Love', category: 'Love', running: '06:48', walletLeft: 212, rate: 20 },
  { id: '#S-10484', astrologerId: '10009', astrologerName: 'Dr. Kavita Sharma', clientName: 'Meena P', clientMobile: '+91 •••• 4410', mode: 'Chat', topic: 'Marriage', category: 'Marriage', running: '01:05', walletLeft: 960, rate: 15 },
  { id: '#S-10485', astrologerId: '10012', astrologerName: 'Pandit S. Narayan', clientName: 'Kabir M', clientMobile: '+91 •••• 9035', mode: 'Chat', topic: 'Finance', category: 'Finance', running: '02:40', walletLeft: 0, rate: 0, billing: 'Category' },
  { id: '#S-10486', astrologerId: '10015', astrologerName: 'Acharya Devrat', clientName: 'Sana R', clientMobile: '+91 •••• 3381', mode: 'Chat', topic: 'Free 2-min chat', category: 'Free chat', running: '00:52', walletLeft: 0, rate: 0, billing: 'Free' },
  { id: '#S-10487', astrologerId: '10004', astrologerName: 'Guruji Anand', clientName: 'Dev T', clientMobile: '+91 •••• 6624', mode: 'Call', topic: 'General', category: 'General', running: '11:20', walletLeft: 78, rate: 20 },
  { id: '#S-10488', astrologerId: '10001', astrologerName: 'Acharya Ramesh', clientName: 'Nisha V', clientMobile: '+91 •••• 5017', mode: 'Chat', topic: 'Health', category: 'Health', running: '00:31', walletLeft: 640, rate: 11 },
];

export const sessionHistory: SessionRecord[] = [
  { id: '#S-10502', userName: 'Kabir M', userId: 'U-17005', astrologerName: 'Sri Lakshmi', astrologerId: '10018', mode: 'Chat', type: 'Per-minute', minutes: 8, amount: 160, endReason: 'Balance over', date: '2026-12-07' },
  { id: '#S-10498', userName: 'Riya S', userId: 'U-20977', astrologerName: 'Acharya Ramesh', astrologerId: '10001', mode: 'Chat', type: 'Category', minutes: 6, amount: 190, endReason: 'Time up', date: '2026-12-07' },
  { id: '#S-10495', userName: 'Meena P', userId: 'U-19012', astrologerName: 'Guruji Anand', astrologerId: '10004', mode: 'Call', type: 'Per-minute', minutes: 14, amount: 280, endReason: 'Ended by user', date: '2026-12-06' },
  { id: '#S-10491', userName: 'Asha N', userId: 'U-15521', astrologerName: 'Dr. Kavita Sharma', astrologerId: '10009', mode: 'Chat', type: 'Free chat', minutes: 2, amount: 0, endReason: 'Time up', date: '2026-12-06' },
  { id: '#S-10471', userName: 'Dev T', userId: 'U-16630', astrologerName: 'Guruji Anand', astrologerId: '10004', mode: 'Call', type: 'Per-minute', minutes: 1, amount: 20, endReason: 'Call dropped', refundable: true, date: '2026-12-04' },
  { id: '#S-10466', userName: 'Nisha V', userId: 'U-21104', astrologerName: 'Pandit S. Narayan', astrologerId: '10012', mode: 'Chat', type: 'Per-minute', minutes: 0, amount: 0, endReason: 'Missed', date: '2026-12-03' },
  { id: '#S-10460', userName: 'Ajay K', userId: 'U-20418', astrologerName: 'Acharya Ramesh', astrologerId: '10001', mode: 'Chat', type: 'Per-minute', minutes: 11, amount: 121, endReason: 'Ended by user', date: '2026-12-02' },
  { id: '#S-10455', userName: 'Sana R', userId: 'U-21890', astrologerName: 'Meera Devi', astrologerId: '10031', mode: 'Call', type: 'Category', minutes: 6, amount: 200, endReason: 'Time up', date: '2026-12-01' },
];

export const users: AppUser[] = [
  { id: 'U-20418', name: 'Ajay Kumar', mobile: '+91 93816 31182', gender: 'Male', dob: '2000-07-15', tob: '10:30 AM', city: 'Karimnagar', state: 'Telangana', joined: '2026-11-02', wallet: 2350, sessions: 14, premium: 'Yearly', status: 'Active', language: 'English', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 02 Nov' },
  { id: 'U-20977', name: 'Riya Sharma', mobile: '+91 98480 20415', gender: 'Female', dob: '1997-03-03', tob: '06:15 AM', city: 'Hyderabad', state: 'Telangana', joined: '2026-11-28', wallet: 212, sessions: 6, premium: 'Yearly', status: 'Active', language: 'Hindi', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 28 Nov' },
  { id: 'U-19012', name: 'Meena Patel', mobile: '+91 70130 55810', gender: 'Female', dob: '1989-09-22', tob: '04:40 PM', city: 'Ahmedabad', state: 'Gujarat', joined: '2026-10-15', wallet: 960, sessions: 22, premium: 'Free', status: 'Active', language: 'Gujarati', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 15 Oct' },
  { id: 'U-17005', name: 'Kabir Mehta', mobile: '+91 90000 47235', gender: 'Male', dob: '1994-01-11', tob: '11:05 PM', city: 'Pune', state: 'Maharashtra', joined: '2026-09-09', wallet: 0, sessions: 3, premium: 'Free', status: 'Active', language: 'English', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 09 Sep' },
  { id: 'U-21890', name: 'Sana Rao', mobile: '+91 81234 69081', gender: 'Female', dob: '2001-06-28', tob: '08:20 AM', city: 'Vijayawada', state: 'Andhra Pradesh', joined: '2026-12-06', wallet: 0, sessions: 1, premium: 'Free', status: 'New', language: 'Telugu', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 06 Dec' },
  { id: 'U-16630', name: 'Dev Thakur', mobile: '+91 99887 13524', gender: 'Male', dob: '1985-02-05', tob: '02:10 PM', city: 'Shimla', state: 'Himachal Pradesh', joined: '2026-08-21', wallet: 78, sessions: 41, premium: 'Yearly', status: 'Active', language: 'Hindi', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 21 Aug' },
  { id: 'U-14220', name: 'Vikram Joshi', mobile: '+91 77009 82760', gender: 'Male', dob: '1979-11-19', tob: '07:45 AM', city: 'Nagpur', state: 'Maharashtra', joined: '2026-07-11', wallet: 0, sessions: 2, premium: 'Free', status: 'Blocked', language: 'Marathi', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 11 Jul' },
  { id: 'U-15521', name: 'Asha Nair', mobile: '+91 94470 22914', gender: 'Female', dob: '1992-04-14', tob: '05:30 AM', city: 'Kochi', state: 'Kerala', joined: '2026-06-02', wallet: 310, sessions: 9, premium: 'Free', status: 'Active', language: 'Malayalam', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 02 Jun' },
  { id: 'U-21104', name: 'Nisha Verma', mobile: '+91 98110 45501', gender: 'Female', dob: '1996-12-01', tob: '09:00 PM', city: 'Delhi', state: 'Delhi', joined: '2026-12-01', wallet: 500, sessions: 2, premium: 'Free', status: 'New', language: 'Hindi', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 01 Dec' },
  { id: 'U-18220', name: 'Ravi Sharma', mobile: '+91 99592 12201', gender: 'Male', dob: '1990-08-08', tob: '12:30 PM', city: 'Hyderabad', state: 'Telangana', joined: '2026-10-02', wallet: 1200, sessions: 17, premium: 'Yearly', status: 'Active', language: 'Telugu', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 02 Oct' },
  { id: 'U-13987', name: 'Pooja Iyer', mobile: '+91 90030 77412', gender: 'Female', dob: '1988-05-27', tob: '03:15 AM', city: 'Chennai', state: 'Tamil Nadu', joined: '2026-05-19', wallet: 45, sessions: 28, premium: 'Yearly', status: 'Active', language: 'Tamil', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 19 May' },
  { id: 'U-12002', name: 'Arjun Reddy', mobile: '+91 96660 31158', gender: 'Male', dob: '1993-10-10', tob: '10:10 AM', city: 'Warangal', state: 'Telangana', joined: '2026-04-04', wallet: 0, sessions: 5, premium: 'Free', status: 'Active', language: 'Telugu', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 04 Apr' },
  { id: 'U-11450', name: 'Kavya Menon', mobile: '+91 97450 66018', gender: 'Female', dob: '1999-02-17', tob: '06:50 PM', city: 'Bengaluru', state: 'Karnataka', joined: '2026-03-22', wallet: 890, sessions: 12, premium: 'Free', status: 'Active', language: 'English', signupMethod: 'Mobile OTP', freeChatUsed: 'Used on 22 Mar' },
  { id: 'U-10988', name: 'Rahul Gupta', mobile: '+91 93120 88047', gender: 'Male', dob: '1983-07-30', tob: '01:25 PM', city: 'Lucknow', state: 'Uttar Pradesh', joined: '2026-02-14', wallet: 0, sessions: 0, premium: 'Free', status: 'Blocked', language: 'Hindi', signupMethod: 'Mobile OTP', freeChatUsed: 'Not used' },
];

export const userConsultations: UserConsultation[] = [
  { date: '06 Nov 09:30', astrologer: 'Acharya Ramesh', sub: '₹11/min', mode: 'Chat', topic: 'Career', minutes: 2, amount: '₹22' },
  { date: '04 Nov 18:15', astrologer: 'Guruji Anand', sub: 'Category', mode: 'Chat', topic: 'Love', minutes: 6, amount: '₹200' },
  { date: '03 Nov 11:20', astrologer: 'Dr. Kavita Sharma', sub: 'Category', mode: 'Call', topic: 'Marriage', minutes: 6, amount: '₹200' },
  { date: '02 Nov 08:05', astrologer: 'Acharya Ramesh', sub: 'Free chat', mode: 'Chat', topic: 'Career', minutes: 2, amount: 'Free' },
  { date: '28 Oct 21:40', astrologer: 'Guruji Anand', sub: '₹20/min', mode: 'Call', topic: 'General', minutes: 9, amount: '₹180' },
];

const baseAstro = {
  email: '',
  experience: 8,
  gender: 'Male' as const,
  city: 'Hyderabad',
  about: '',
  joined: '2025-03-12',
  rating: 4.8,
  reviews: 640,
  categories: ['Career', 'Love'],
};

export const astrologers: Astrologer[] = [
  { ...baseAstro, id: '10001', name: 'Acharya Ramesh', displayName: 'Acharya Ramesh', mobile: '+91 98480 22115', email: 'ramesh@example.com', skills: ['Vedic', 'Vastu', 'Horoscope'], categories: ['Career', 'Marriage', 'Property'], rate: 25, status: 'Online', hoursToday: 320, avg7: 5.1, lastActive: 'Now', decEarnings: 48200, alert: null, referralId: 'AV10001', bank: 'HDFC ••••4821', rating: 4.9, reviews: 1240, experience: 15, about: 'Vedic and Vastu expert with 15 years of practice.' },
  { ...baseAstro, id: '10004', name: 'Guruji Anand', displayName: 'Guruji Anand', mobile: '+91 70130 55810', email: 'anand@example.com', skills: ['Tarot', 'Love', 'Career'], rate: 20, status: 'In session', hoursToday: 190, avg7: 4.3, lastActive: 'Now', decEarnings: 31900, alert: 'Below 4 h today', referralId: 'AV10004', bank: 'Axis ••••7720', rating: 4.9, reviews: 980 },
  { ...baseAstro, id: '10031', name: 'Meera Devi', displayName: 'Meera Devi', mobile: '+91 90000 41235', skills: ['KP'], gender: 'Female', rate: 18, status: 'Online', hoursToday: 285, avg7: 4.6, lastActive: 'Now', decEarnings: 22400, alert: null, referralId: 'AV10031', bank: 'ICICI ••••3302' },
  { ...baseAstro, id: '10040', name: 'Swami Prakash', displayName: 'Swami Prakash', mobile: '+91 99120 63308', skills: ['Vedic'], rate: 22, status: 'Offline', hoursToday: 150, avg7: 3.8, lastActive: 'Today, 1:10 PM', decEarnings: 14700, alert: 'Below 4 h today', referralId: 'AV10040', bank: 'SBI ••••4417' },
  { ...baseAstro, id: '10018', name: 'Sri Lakshmi', displayName: 'Sri Lakshmi', mobile: '+91 93470 11902', skills: ['Numerology'], gender: 'Female', rate: 15, status: 'Offline', hoursToday: 65, avg7: 2.4, lastActive: 'Today, 8:40 AM', decEarnings: 9850, alert: 'Below 4 h · 3 days', referralId: 'AV10018', bank: 'SBI ••••1190' },
  { ...baseAstro, id: '10022', name: 'Pandit Venkat', displayName: 'Pandit Venkat', mobile: '+91 81210 77046', skills: ['Vastu'], rate: 30, status: 'Offline', hoursToday: 0, avg7: 0, lastActive: '4 days ago', decEarnings: 2100, alert: 'Inactive 4 days', referralId: 'AV10022', bank: 'Canara ••••8812' },
  { ...baseAstro, id: '10009', name: 'Dr. Kavita Sharma', displayName: 'Dr. Kavita Sharma', mobile: '+91 98660 41009', skills: ['Numerology', 'Tarot'], gender: 'Female', rate: 15, status: 'Online', hoursToday: 260, avg7: 4.4, lastActive: 'Now', decEarnings: 40575, alert: null, referralId: 'AV10009', bank: 'HDFC ••••6650' },
  { ...baseAstro, id: '10015', name: 'Acharya Devrat', displayName: 'Acharya Devrat', mobile: '+91 90100 21015', skills: ['Vedic', 'Prashna'], rate: 12, status: 'Paused', hoursToday: 0, avg7: 4.1, lastActive: 'Yesterday', decEarnings: 3480, alert: null, referralId: 'AV10015', bank: 'ICICI ••••1180' },
  { ...baseAstro, id: '10012', name: 'Pandit S. Narayan', displayName: 'Pandit S. Narayan', mobile: '+91 98480 10012', skills: ['Vedic', 'Horary'], rate: 16, status: 'Online', hoursToday: 300, avg7: 4.9, lastActive: 'Now', decEarnings: 6120, alert: null, referralId: 'AV10012', bank: 'SBI ••••9921' },
];

export const numberChangeRequests: NumberChangeRequest[] = [
  { id: 'CN-20481', astrologerId: '10001', astrologerName: 'Acharya Ramesh', currentNumber: '+91 93816 31182', newNumber: '+91 98480 22715', reason: 'New SIM', requested: 'Today, 10:42', status: 'Pending' },
  { id: 'CN-20476', astrologerId: '10018', astrologerName: 'Sri Lakshmi', currentNumber: '+91 98490 22755', newNumber: '+91 70950 11834', reason: 'Lost my phone', requested: 'Yesterday', status: 'Pending' },
  { id: 'CN-20431', astrologerId: '10009', astrologerName: 'Dr. Kavita Sharma', currentNumber: '+91 98660 41000', newNumber: '+91 98660 41009', reason: 'Changed operator', requested: '22 Nov', status: 'Approved' },
  { id: 'CN-20402', astrologerId: '10040', astrologerName: 'Swami Prakash', currentNumber: '+91 99120 63300', newNumber: '+91 99120 63308', reason: 'New SIM', requested: '14 Nov', status: 'Rejected', rejectReason: 'Aadhaar not verified in person' },
];

export const deletionRequests: DeletionRequest[] = [
  { id: 'DL-1039', astrologerId: '10031', astrologerName: 'Meera Iyer', mobile: '+91 98765 10031', joined: '14 Jun 2025', sessions: 486, rating: 4.7, requested: '28 Nov 2026', reason: 'Taking a break', closesOn: '28 Dec 2026', unsettled: 0, lastSettlement: 'November · paid 3 Dec', status: 'Pending' },
  { id: 'DL-1042', astrologerId: '10022', astrologerName: 'Pandit Ravi Joshi', mobile: '+91 81210 77046', joined: '02 Jan 2026', sessions: 212, rating: 4.5, requested: '02 Dec 2026', reason: 'Settlement issues', closesOn: '1 Jan 2027', unsettled: 1240, lastSettlement: 'October · paid 2 Nov', status: 'Pending' },
  { id: 'DL-1031', astrologerId: '10027', astrologerName: 'Vikram Rao', mobile: '+91 90321 10027', joined: '21 Sep 2025', sessions: 98, rating: 4.3, requested: '20 Nov 2026', reason: 'Too few clients', closesOn: '20 Dec 2026', unsettled: 420, lastSettlement: 'October · paid 2 Nov', status: 'Pending' },
  { id: 'DL-1012', astrologerId: '10033', astrologerName: 'Rekha Sinha', mobile: '+91 93910 10033', joined: '10 Feb 2025', sessions: 340, rating: 4.6, requested: '02 Oct 2026', reason: 'Moving abroad', closesOn: '01 Nov 2026', unsettled: 0, lastSettlement: 'September · paid 2 Oct', status: 'Approved' },
];

export const bankChangeRequests: BankChangeRequest[] = [
  { id: 'BK-1207', astrologerId: '10004', astrologerName: 'Guruji Anand', currentBank: 'HDFC ••••4821', newBank: 'ICICI ••••7730', newBankDetail: 'ICIC0004512 · Savings', nameMatches: true, requested: 'Today, 9:15', status: 'Pending' },
  { id: 'BK-1203', astrologerId: '10018', astrologerName: 'Sri Lakshmi', currentBank: 'SBI ••••1190', newBank: 'Axis ••••5521', newBankDetail: 'UTIB0000431 · Savings', nameMatches: false, requested: 'Yesterday', status: 'Pending' },
  { id: 'BK-1188', astrologerId: '10012', astrologerName: 'Pandit S. Narayan', currentBank: 'Canara ••••0042', newBank: 'SBI ••••9921', newBankDetail: 'SBIN0020133 · Savings', nameMatches: true, requested: '18 Nov', status: 'Approved' },
];

/** "Remedies suggested to Ajay" card on A04 User detail. */
export const userRemedies: Record<string, Array<{ remedy: string; sub: string; by: string; price: string; status: 'New' | 'Ordered' | 'Accepted' | 'Declined'; commission: string }>> = {
  'U-20418': [
    { remedy: 'Rahu & Ketu Graha Shanti Pooja', sub: 'Pooja · online', by: 'Acharya Ramesh', price: '₹2,500', status: 'New', commission: '₹50' },
    { remedy: 'Shani Shanti Pooja', sub: 'Pooja · at home', by: 'Dr. Kavita Sharma', price: '₹2,500', status: 'Ordered', commission: '₹100' },
  ],
};
