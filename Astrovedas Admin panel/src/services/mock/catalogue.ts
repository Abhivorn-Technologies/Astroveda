import type {
  AstrologerOffer,
  Category,
  Coupon,
  Pandit,
  PoojaOrder,
  Product,
  Remedy,
  RemedyOrder,
  RemedySuggestion,
  StoreOrder,
} from '../../types';

const cat = (
  id: string,
  name: string,
  shortLine: string,
  modes: Category['modes'],
  duration: number,
  price: number,
  astrologers: number,
  booked: number,
  visible = true,
): Category => ({
  id,
  name,
  shortLine,
  headline: `Know the right time for your next ${name.split(' ')[0].toLowerCase()} move`,
  explore: ['', '', ''],
  disclaimer: '',
  modes,
  duration,
  price,
  premiumPrice: Math.round(price * 0.95),
  astrologers,
  booked,
  visible,
});

export const categories: Category[] = [
  cat('love', 'Love & relationships', 'Marriage, partner, break-up', ['Chat', 'Call'], 6, 200, 42, 412),
  {
    ...cat('career', 'Career & job', 'Job change, promotion', ['Chat', 'Call'], 6, 200, 38, 308),
    shortLine: 'Purpose & professional growth',
    headline: 'Know the right time for your next career move',
    explore: ['Career strengths and the right field', 'Job change and promotion timing', 'Business or job: which suits you'],
  },
  cat('finance', 'Finance', 'Money, debt, investment', ['Chat', 'Call'], 6, 200, 25, 196),
  cat('health', 'Health', 'Wellbeing and remedies', ['Chat'], 6, 200, 19, 121),
  cat('matching', 'Marriage matching', 'Kundli milan', ['Chat', 'Call'], 10, 300, 22, 164),
  cat('education', 'Education', 'Studies, exams, abroad', ['Chat'], 6, 200, 14, 83),
  cat('property', 'Property', 'Home, land, Vastu', ['Chat', 'Call'], 6, 200, 12, 64),
  cat('muhurtas', 'Muhurtas', 'Good dates and times', ['Chat'], 6, 200, 16, 92),
  cat('doshas', 'Doshas', 'Mangal, Kaal Sarp, Pitra', ['Chat', 'Call'], 6, 200, 18, 110, false),
];

const remedy = (r: Partial<Remedy> & Pick<Remedy, 'id' | 'name' | 'sub' | 'price' | 'commission' | 'ordered'>): Remedy => ({
  mode: 'Both',
  duration: '1.5 hours',
  visible: true,
  planet: 'Jupiter (Guru)',
  helpsWith: '',
  description: '',
  howToUse: 'Our team calls you within 24 hours to fix the date, time and mode. The pandit takes your name and gotra for the sankalp.',
  ...r,
});

export const remedies: Remedy[] = [
  remedy({ id: 'R-101', name: 'Guru Graha Shanti Pooja', sub: 'Jupiter · sankalp with name and gotra', price: 2100, commission: 100, ordered: 34, planet: 'Jupiter (Guru)', helpsWith: 'Career, marriage delays', duration: '1.5 hours', description: 'Pooja to strengthen Jupiter, performed on a Thursday by our pandits with Guru mantra jaap.' }),
  remedy({ id: 'R-102', name: 'Shani Shanti Pooja', sub: 'Saturn · on a Saturday', price: 2500, commission: 100, ordered: 12, planet: 'Saturn (Shani)', helpsWith: 'Sade sati, delays', duration: '2 hours', description: 'Shani shanti with til abhishek and Shani mantra jaap, done on a Saturday.' }),
  remedy({ id: 'R-103', name: 'Mangal Dosh Nivaran Pooja', sub: 'Mars · for marriage', price: 3100, commission: 150, ordered: 41, planet: 'Mars (Mangal)', helpsWith: 'Manglik dosh, marriage', duration: '2.5 hours', mode: 'At home', description: 'Pooja to reduce Mangal dosh before marriage, done at home by our pandit.' }),
  remedy({ id: 'R-104', name: 'Satyanarayan Pooja', sub: 'All planets · Purnima', price: 1800, commission: 80, ordered: 26, planet: 'All nine planets', helpsWith: 'Peace, new beginnings', duration: '2 hours', description: 'Satyanarayan katha and pooja for family peace, best on Purnima.' }),
  remedy({ id: 'R-105', name: 'Navagraha Shanti Pooja', sub: 'All nine planets', price: 3100, commission: 100, ordered: 29, planet: 'All nine planets', helpsWith: 'Overall peace', duration: '3 hours', description: 'Pooja to calm all nine planets, performed by our pandits.' }),
  remedy({ id: 'R-106', name: 'Rahu & Ketu Graha Shanti Pooja', sub: 'Rahu and Ketu', price: 2500, commission: 100, ordered: 9, planet: 'Rahu and Ketu', helpsWith: 'Confusion, sudden obstacles', duration: '2 hours', mode: 'Online', description: 'Shanti pooja for Rahu and Ketu.' }),
];

export const remedySuggestions: RemedySuggestion[] = [
  { id: 'SG-612', suggested: '7 Dec, 8:47 PM', astrologerName: 'Sri Lakshmi', astrologerId: '10018', clientName: 'Kabir M', clientId: 'U-17005', remedy: 'Navagraha Shanti Pooja', price: '₹3,100', status: 'New', commission: '—' },
  { id: 'SG-611', suggested: '7 Dec, 11:10 AM', astrologerName: 'Acharya Ramesh', astrologerId: '10001', clientName: 'Riya S', clientId: 'U-20977', remedy: 'Guru Graha Shanti Pooja', price: '₹2,100', status: 'Ordered', commission: '₹100' },
  { id: 'SG-608', suggested: '6 Dec, 7:02 PM', astrologerName: 'Guruji Anand', astrologerId: '10004', clientName: 'Meena P', clientId: 'U-19012', remedy: 'Shani Shanti Pooja', price: '₹2,500', status: 'Accepted', commission: '—' },
  { id: 'SG-601', suggested: '5 Dec, 9:30 PM', astrologerName: 'Dr. Kavita Sharma', astrologerId: '10009', clientName: 'Asha N', clientId: 'U-15521', remedy: 'Mangal Dosh Nivaran Pooja', price: '₹3,100', status: 'Declined', commission: '—' },
  { id: 'SG-577', suggested: '29 Nov, 6:15 PM', astrologerName: 'Acharya Devrat', astrologerId: '10015', clientName: 'Dev T', clientId: 'U-16630', remedy: 'Satyanarayan Pooja', price: '₹1,800', status: 'Expired', commission: '—' },
];

/** Remedy orders always link to a booking in Pooja orders. */
export const remedyOrders: RemedyOrder[] = [
  { ref: 'RS-2291', remedy: 'Satyanarayan Pooja', by: 'Acharya Ramesh', byId: '10001', user: 'Ravi Sharma', userId: 'U-18220', linkedOrder: 'PJ-261209-04', orderStatus: 'New · call due', commission: 80, commissionStatus: 'Pending', paid: 3100, suggestedIn: 'Chat · 9 Dec, 9:42 AM', ordered: '9 Dec, 10:20 AM', stepsDone: 2 },
  { ref: 'RS-2290', remedy: 'Rahu & Ketu Graha Shanti Pooja', by: 'Sri Lakshmi', byId: '10018', user: 'Kabir M', userId: 'U-17005', linkedOrder: 'PJ-261207-09', orderStatus: 'Contacted', commission: 100, commissionStatus: 'Pending', paid: 2500, suggestedIn: 'Chat · 4 Dec, 8:10 PM', ordered: '7 Dec, 9:02 PM', stepsDone: 2 },
  { ref: 'RS-2287', remedy: 'Rudrabhishek', by: 'Acharya Ramesh', byId: '10001', user: 'Ajay K', userId: 'U-20418', linkedOrder: 'PJ-261206-02', orderStatus: 'Scheduled · 12 Dec', commission: 100, commissionStatus: 'Pending', paid: 1199, suggestedIn: 'Call · 6 Dec, 5:40 PM', ordered: '6 Dec, 6:10 PM', stepsDone: 3 },
  { ref: 'RS-2280', remedy: 'Navagraha Shanti Pooja', by: 'Guruji Anand', byId: '10004', user: 'Riya S', userId: 'U-20977', linkedOrder: 'PJ-261201-03', orderStatus: 'Completed', commission: 100, commissionStatus: 'Credited', paid: 2100, suggestedIn: 'Chat · 28 Nov, 5:15 PM', ordered: '1 Dec, 4:00 PM', stepsDone: 5 },
  { ref: 'RS-2271', remedy: 'Kaal Sarp Dosh Pooja', by: 'Sri Lakshmi', byId: '10018', user: 'Sana R', userId: 'U-21890', linkedOrder: 'PJ-261130-06', orderStatus: 'Refunded', commission: 0, commissionStatus: 'Refunded', paid: 2300, suggestedIn: 'Chat · 30 Nov, 7:00 PM', ordered: '30 Nov, 7:30 PM', stepsDone: 2 },
];

const pooja = (p: Partial<PoojaOrder> & Pick<PoojaOrder, 'id' | 'placedLabel' | 'userName' | 'mobile' | 'pooja' | 'source' | 'paid' | 'status' | 'statusLabel' | 'modeLabel' | 'timeLabel'>): PoojaOrder => ({
  placedAt: 'Today, 10:20 AM',
  suggestedBy: p.source.startsWith('Suggested by ') ? p.source.replace('Suggested by ', '') : null,
  payment: 'UPI · ref 4589 2210',
  mode: null,
  city: 'Hyderabad, Telangana',
  address: 'Plot 22, Kondapur, Hyderabad 500084',
  gotra: 'Kashyap',
  note: '—',
  commission: p.source.startsWith('Suggested by ') ? 100 : 0,
  suggestedIn: '—',
  calls: [],
  ...p,
});

export const poojaOrders: PoojaOrder[] = [
  pooja({ id: 'PJ-261209-04', placedLabel: 'Placed 2 h ago', placedAt: 'Today, 10:20 AM', userName: 'Ravi Sharma', mobile: '+91 98480 22115', pooja: 'Satyanarayan Pooja', source: 'Suggested by Acharya Ramesh', paid: 3100, status: 'New', statusLabel: 'New · call due', modeLabel: 'Not decided yet', timeLabel: '—', note: 'Please bring samagri', suggestedIn: 'Chat · 9 Dec, 9:42 AM' }),
  pooja({ id: 'PJ-261208-11', placedLabel: 'Placed 26 h ago', placedAt: 'Yesterday, 8:05 AM', userName: 'Meena Patel', mobile: '+91 70130 55810', pooja: 'Navagraha Shanti', source: 'Booked by user', paid: 2100, status: 'New', statusLabel: 'New · over 24 h', overdue: true, modeLabel: 'Not decided yet', timeLabel: '—', city: 'Ahmedabad, Gujarat', address: '14 Shanti Nagar, Navrangpura, Ahmedabad 380009', gotra: 'Bharadwaj' }),
  pooja({ id: 'PJ-261207-09', placedLabel: '2 calls · today', placedAt: '7 Dec, 9:02 PM', userName: 'Kabir Mehta', mobile: '+91 90000 47235', pooja: 'Rahu & Ketu Shanti Pooja', source: 'Suggested by Sri Lakshmi', paid: 2500, status: 'Contacted', statusLabel: 'Contacted', modeLabel: 'Asked to call after 6 PM', timeLabel: 'Waiting for user', city: 'Pune, Maharashtra', address: 'B-12 Kalyani Nagar, Pune 411006', gotra: 'Vashishtha', suggestedIn: 'Chat · 4 Dec, 8:10 PM', calls: [ { time: 'Today, 11:00 AM', result: 'No answer', note: 'Rang twice.' }, { time: 'Today, 1:30 PM', result: 'Call back later', note: 'Asked to call after 6 PM.' } ] }),
  pooja({ id: 'PJ-261206-02', placedLabel: 'Scheduled 8 Dec', placedAt: '6 Dec, 6:10 PM', userName: 'Ajay Kumar', mobile: '+91 93816 31182', pooja: 'Rudrabhishek', source: 'Suggested by Acharya Ramesh', paid: 1199, status: 'Scheduled', statusLabel: 'Scheduled', mode: 'Online', modeLabel: 'Online · live video', timeLabel: '12 Dec, 7:00 AM', scheduleDate: 'Fri, 12 Dec 2026', scheduleTime: '7:00 AM', pandit: 'Pt. Hari Prasad · Hyderabad', city: 'Karimnagar, Telangana', address: 'H.No 4-12, Mukarampura, Karimnagar 505001', gotra: 'Kaundinya' }),
  pooja({ id: 'PJ-261205-07', placedLabel: 'Scheduled 3 Dec', placedAt: '3 Dec, 11:45 AM', userName: 'Dev Thakur', mobile: '+91 99887 13524', pooja: 'Ganesh Pooja', source: 'Booked by user', paid: 1500, status: 'Scheduled', statusLabel: 'Scheduled', mode: 'Offline', modeLabel: 'Offline · Pt. Shastri', timeLabel: '10 Dec, 8:00 AM · home', scheduleDate: 'Wed, 10 Dec 2026', scheduleTime: '8:00 AM', pandit: 'Pt. Shastri · Hyderabad', city: 'Shimla, Himachal Pradesh', address: 'Mall Road, Shimla 171001', gotra: 'Atri' }),
  pooja({ id: 'PJ-261201-03', placedLabel: 'Completed 5 Dec', placedAt: '1 Dec, 4:00 PM', userName: 'Riya Sharma', mobile: '+91 98480 20415', pooja: 'Navagraha Shanti', source: 'Suggested by Guruji Anand', paid: 2100, status: 'Completed', statusLabel: 'Completed', mode: 'Online', modeLabel: 'Online · live video', timeLabel: '5 Dec, 6:30 AM', scheduleDate: 'Fri, 5 Dec 2026', scheduleTime: '6:30 AM', pandit: 'Pt. Hari Prasad · Hyderabad' }),
  pooja({ id: 'PJ-261130-06', placedLabel: 'Refunded 2 Dec', placedAt: '30 Nov, 7:30 PM', userName: 'Sana Rao', mobile: '+91 81234 69081', pooja: 'Kaal Sarp Dosh Pooja', source: 'Suggested by Sri Lakshmi', paid: 2300, status: 'Refunded', statusLabel: 'Refunded', modeLabel: 'User declined', timeLabel: 'Not available this month', city: 'Vijayawada, Andhra Pradesh', address: 'Benz Circle, Vijayawada 520010', gotra: 'Gautam' }),
  pooja({ id: 'PJ-261209-02', placedLabel: 'Placed 5 h ago', placedAt: 'Today, 7:10 AM', userName: 'Nisha Verma', mobile: '+91 98110 45501', pooja: 'Lakshmi Pooja', source: 'Booked by user', paid: 1800, status: 'New', statusLabel: 'New · call due', modeLabel: 'Not decided yet', timeLabel: '—', city: 'Delhi, Delhi', address: 'C-44 Lajpat Nagar, New Delhi 110024', gotra: 'Kashyap' }),
  pooja({ id: 'PJ-261208-07', placedLabel: 'Placed 20 h ago', placedAt: 'Yesterday, 4:30 PM', userName: 'Pooja Iyer', mobile: '+91 90030 77412', pooja: 'Navagraha Shanti', source: 'Suggested by Guruji Anand', paid: 2100, status: 'New', statusLabel: 'New · call due', modeLabel: 'Not decided yet', timeLabel: '—', city: 'Chennai, Tamil Nadu', address: '12 TTK Road, Alwarpet, Chennai 600018', gotra: 'Bharadwaj' }),
  pooja({ id: 'PJ-261207-15', placedLabel: 'Placed 30 h ago', placedAt: '7 Dec, 6:40 AM', userName: 'Arjun Reddy', mobile: '+91 96660 31158', pooja: 'Rudrabhishek', source: 'Booked by user', paid: 1199, status: 'New', statusLabel: 'New · over 24 h', overdue: true, modeLabel: 'Not decided yet', timeLabel: '—', city: 'Warangal, Telangana', address: 'Hanamkonda, Warangal 506001', gotra: 'Vashishtha' }),
];

export const pandits: Pandit[] = [
  { id: 'P-01', name: 'Pt. Hari Prasad', poojas: 42, mobile: '+91 98•••• 4410', modes: 'Both', city: 'Hyderabad', active: true },
  { id: 'P-02', name: 'Pt. Shastri', poojas: 31, mobile: '+91 90•••• 1188', modes: 'Offline', city: 'Hyderabad', active: true },
  { id: 'P-03', name: 'Pt. Venkat Rao', poojas: 27, mobile: '+91 97•••• 5521', modes: 'Online', city: 'Vijayawada', active: true },
  { id: 'P-04', name: 'Pt. Ramakrishna', poojas: 0, mobile: '+91 94•••• 0912', modes: 'Offline', city: 'Warangal', active: false },
];

export const storeOrders: StoreOrder[] = [
  { id: 'OD-10901', userName: 'Ravi Sharma', userId: 'U-18220', item: 'Navagraha yantra + Rudraksha mala', itemSub: '2 items', suggestedBy: null, commission: null, amount: 1978, paidOn: '6 Dec', status: 'To ship', placed: '6 Dec 2026, 4:12 PM', mobile: '+91 99•••• 2201', address: 'Flat 402, Sai Residency, Madhapur, Hyderabad 500084', payment: 'UPI · AV0611261612 · Successful', coupon: { code: 'NEWYEAR10', amount: 220 }, items: [ { name: 'Navagraha yantra', sub: 'Copper · 6 inch', variant: '6 inch', qty: 1, amount: 1299 }, { name: '5 Mukhi Rudraksha mala', sub: 'Sankalp: Ravi Sharma, Kashyap', variant: '8 mm', qty: 1, amount: 899 } ] },
  { id: 'OD-10899', userName: 'Kabir M', userId: 'U-17005', item: 'Blue sapphire (Neelam)', itemSub: '4 carat', suggestedBy: 'Sri Lakshmi', commission: 300, amount: 6800, paidOn: '6 Dec', status: 'To ship', placed: '6 Dec 2026, 1:40 PM', mobile: '+91 90•••• 7235', address: 'B-12 Kalyani Nagar, Pune 411006', payment: 'Card · AV0611261340 · Successful', items: [ { name: 'Blue sapphire (Neelam)', sub: 'Certified', variant: '4 carat', qty: 1, amount: 6800 } ] },
  { id: 'OD-10893', userName: 'Meena P', userId: 'U-19012', item: 'Shani mantra jaap', itemSub: 'Digital · audio', suggestedBy: 'Acharya Ramesh', commission: 50, amount: 1100, paidOn: '5 Dec', status: 'To ship', digital: true, placed: '5 Dec 2026, 8:15 PM', mobile: '+91 70•••• 5810', address: 'Digital delivery · in app', payment: 'UPI · AV0512262015 · Successful', items: [ { name: 'Shani mantra jaap', sub: 'Audio recording', variant: 'Digital', qty: 1, amount: 1100 } ] },
  { id: 'OD-10890', userName: 'Dev T', userId: 'U-16630', item: '5 Mukhi Rudraksha mala', itemSub: '8 mm', suggestedBy: null, commission: null, amount: 899, paidOn: '5 Dec', status: 'To ship', placed: '5 Dec 2026, 10:05 AM', mobile: '+91 99•••• 3524', address: 'Mall Road, Shimla 171001', payment: 'UPI · AV0512261005 · Successful', items: [ { name: '5 Mukhi Rudraksha mala', sub: '108 + 1 beads', variant: '8 mm', qty: 1, amount: 899 } ] },
  { id: 'OD-10884', userName: 'Asha N', userId: 'U-15521', item: 'Navagraha pooja kit', itemSub: '21 items', suggestedBy: null, commission: null, amount: 649, paidOn: '4 Dec', status: 'To ship', placed: '4 Dec 2026, 6:30 PM', mobile: '+91 94•••• 2914', address: '22 Marine Drive, Kochi 682031', payment: 'Google Pay · AV0412261830 · Successful', items: [ { name: 'Navagraha pooja kit', sub: '21 items', variant: 'Standard', qty: 1, amount: 649 } ] },
  { id: 'OD-10261', userName: 'Meena P', userId: 'U-19012', item: 'Yellow sapphire (Pukhraj)', itemSub: '5 carat', suggestedBy: 'Acharya Ramesh', commission: 50, amount: 4500, paidOn: '6 Dec', status: 'Shipped', courier: 'Delhivery', tracking: '1490 2231 7781', placed: '6 Dec 2026, 7:20 PM', mobile: '+91 70•••• 5810', address: '14 Shanti Nagar, Navrangpura, Ahmedabad 380009', payment: 'UPI · AV0612261920 · Successful', items: [ { name: 'Yellow sapphire (Pukhraj)', sub: 'Lab certified', variant: '5 carat', qty: 1, amount: 4500 } ] },
  { id: 'OD-10248', userName: 'Kabir M', userId: 'U-17005', item: 'Blue sapphire ring', itemSub: '4 carat', suggestedBy: 'Dr. Kavita Sharma', commission: 30, amount: 2499, paidOn: '1 Dec', status: 'Delivered', courier: 'Bluedart', tracking: '7781 2245 001', placed: '1 Dec 2026, 7:05 PM', mobile: '+91 90•••• 7235', address: 'B-12 Kalyani Nagar, Pune 411006', payment: 'UPI · AV0112261905 · Successful', items: [ { name: 'Blue sapphire ring', sub: 'Silver', variant: '4 carat', qty: 1, amount: 2499 } ] },
  { id: 'OD-10233', userName: 'Dev T', userId: 'U-16630', item: 'Yellow sapphire (Pukhraj)', itemSub: '5 carat', suggestedBy: 'Acharya Devrat', commission: 0, amount: 4500, paidOn: '22 Nov', status: 'Cancelled', placed: '22 Nov 2026, 9:30 PM', mobile: '+91 99•••• 3524', address: 'Mall Road, Shimla 171001', payment: 'UPI · AV2211262130 · Refunded', items: [ { name: 'Yellow sapphire (Pukhraj)', sub: 'Lab certified', variant: '5 carat', qty: 1, amount: 4500 } ] },
];

const extraNames = [
  ['Kavya Menon', 'U-11450', '5 Mukhi Rudraksha mala', '6 mm', 699],
  ['Pooja Iyer', 'U-13987', 'Shree Yantra (copper)', '6 inch', 1599],
  ['Arjun Reddy', 'U-12002', 'Navagraha pooja kit', '21 items', 649],
  ['Nisha V', 'U-21104', 'Karungali mala', '8 mm', 749],
  ['Rahul G', 'U-10988', '5 Mukhi Rudraksha mala', '10 mm', 1199],
  ['Ajay K', 'U-20418', 'Gomti chakra (11 pcs)', 'Natural', 299],
  ['Riya S', 'U-20977', 'Navagraha pooja kit', '21 items', 649],
  ['Sana R', 'U-21890', 'Shree Yantra (copper)', '6 inch', 1599],
  ['Dev T', 'U-16630', 'Karungali mala', '8 mm', 749],
] as const;

storeOrders.push(
  ...extraNames.map(([userName, userId, item, variant, amount], i): StoreOrder => ({
    id: `OD-108${String(80 - i).padStart(2, '0')}`,
    userName,
    userId,
    item,
    itemSub: variant,
    suggestedBy: null,
    commission: null,
    amount,
    paidOn: i < 4 ? '4 Dec' : '3 Dec',
    status: 'To ship',
    placed: `${i < 4 ? 4 : 3} Dec 2026, ${9 + (i % 8)}:15 AM`,
    mobile: '+91 9•••• ••••',
    address: 'Address on file',
    payment: 'UPI · Successful',
    items: [{ name: item, sub: variant, variant, qty: 1, amount }],
  })),
);

const v = (size: string, mrp: number, price: number, stock: number) => ({ size, mrp, price, stock });

export const products: Product[] = [
  { id: 'PR-01', name: '5 Mukhi Rudraksha mala', sub: '3 variants · 108 beads', category: 'Rudraksha', variants: [v('6 mm', 999, 699, 62), v('8 mm (default)', 1299, 899, 54), v('10 mm', 1699, 1199, 32)], bestseller: true, visible: true, benefits: 'Calms the mind, supports focus and health', description: 'Original 5 mukhi Rudraksha beads from Nepal, 108 + 1 beads strung in cotton thread. Energised at our temple before shipping.', delivery: 'Courier · 5–7 days', sankalp: true },
  { id: 'PR-02', name: 'Shree Yantra (copper)', sub: '6 inch · energised', category: 'Yantras', variants: [v('6 inch', 2100, 1599, 36)], bestseller: true, visible: true, benefits: 'Wealth and prosperity', description: 'Copper Shree Yantra, energised before shipping.', delivery: 'Courier · 5–7 days', sankalp: false },
  { id: 'PR-03', name: 'Yellow sapphire ring', sub: 'Silver · 5 carat', category: 'Gemstones', variants: [v('5 carat', 6500, 4500, 0)], bestseller: false, visible: true, benefits: 'Jupiter remedy', description: 'Natural yellow sapphire in a silver ring.', delivery: 'Courier · 5–7 days', sankalp: false },
  { id: 'PR-04', name: 'Navagraha pooja kit', sub: '21 items', category: 'Pooja items', variants: [v('Standard', 799, 649, 212)], bestseller: false, visible: true, benefits: 'Everything for a Navagraha pooja at home', description: '21 pooja items in one kit.', delivery: 'Courier · 3–5 days', sankalp: false },
  { id: 'PR-05', name: 'Karungali mala', sub: 'Ebony wood · 8 mm', category: 'Rudraksha', variants: [v('8 mm', 999, 749, 9)], bestseller: false, visible: true, benefits: 'Protection and focus', description: 'Ebony wood (Karungali) mala, 108 beads.', delivery: 'Courier · 5–7 days', sankalp: false },
  { id: 'PR-06', name: 'Gomti chakra (11 pcs)', sub: 'Natural', category: 'Pooja items', variants: [v('11 pcs', 399, 299, 40)], bestseller: false, visible: false, benefits: 'Luck and protection', description: 'Natural Gomti chakra, set of 11.', delivery: 'Courier · 3–5 days', sankalp: false },
];

export const astrologerOffers: AstrologerOffer[] = [
  { id: 'OF-1', name: 'First 2 minutes free', sub: 'Astrologer is still paid for the time', who: 'New clients of that astrologer', value: '2 min free', dates: 'Always', live: true },
  { id: 'OF-2', name: 'Loyal client', sub: '10% off every session, always', who: 'Clients with 5+ sessions', value: '10% off', dates: 'Always', live: true },
  { id: 'OF-3', name: 'Festival offer', sub: 'Sankranti', who: 'All clients', value: '20% off', dates: '13 – 15 Jan 2027', live: true },
];

export const coupons: Coupon[] = [
  { code: 'NEWYEAR10', usedOn: 'Store', off: '10%', minOrder: 999, used: 212, limit: 500, validTill: '2 Jan', live: true },
  { code: 'POOJA200', usedOn: 'Pooja', off: '₹200', minOrder: 1500, used: 88, limit: 300, validTill: '31 Dec', live: true },
  { code: 'RUDRA15', usedOn: 'Store', off: '10%', minOrder: 1299, used: 140, limit: 200, validTill: '15 Dec', live: true },
  { code: 'FIRSTORDER', usedOn: 'Both', off: '₹100', minOrder: 499, used: 1020, limit: null, validTill: 'No end', live: true },
  { code: 'DIWALI25', usedOn: 'Store', off: '25%', minOrder: 999, used: 500, limit: 500, validTill: '5 Nov', live: false },
];
