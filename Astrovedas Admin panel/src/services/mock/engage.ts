import type { Banner, HoroscopeEntry, Notice, NoticeAck, PushNotification, SupportIssue, Video } from '../../types';

export const videos: Video[] = [
  { id: 'V-201', title: 'Saturn transit 2027: what changes', by: 'Acharya Ramesh', topic: 'Planets', length: '12:40', views: 6210, access: 'Premium', status: 'Live', app: 'User', description: 'How Saturn moving into Aries affects each sign, with simple remedies.', added: '2 Dec', order: 1 },
  { id: 'V-202', title: 'Kundli basics in 10 minutes', by: 'Dr. Kavita Sharma', topic: 'Basics', length: '10:05', views: 9830, access: 'Free', status: 'Live', app: 'User', description: 'Read your own birth chart: houses, signs and planets.', added: '28 Nov', order: 2 },
  { id: 'V-203', title: 'Mangal dosh: myths and remedies', by: 'Guruji Anand', topic: 'Remedies', length: '15:22', views: 4402, access: 'Premium', status: 'Live', app: 'User', description: 'What Mangal dosh really means and what to do about it.', added: '20 Nov', order: 3 },
  { id: 'V-204', title: 'Daily panchang explained', by: 'Pandit S. Narayan', topic: 'Panchang', length: '08:12', views: 3118, access: 'Premium', status: 'Live', app: 'User', description: 'Tithi, nakshatra, yoga and karana in plain words.', added: '14 Nov', order: 4 },
  { id: 'V-205', title: 'Choosing a gemstone safely', by: 'Acharya Devrat', topic: 'Remedies', length: '11:48', views: null, access: 'Premium', status: 'Draft', app: 'User', description: 'How to check certificates and pick the right carat.', added: '—', order: 5 },
  { id: 'V-301', title: 'Welcome to ASTROVEDAS Partner', by: 'How the app works', topic: 'Getting started', length: '3:10', views: 412, access: 'Free', status: 'Live', app: 'Partner', description: 'How the app works', added: '2 Dec', order: 1 },
  { id: 'V-302', title: 'Going online and setting your status', by: 'Online, busy, offline', topic: 'Getting started', length: '4:25', views: 388, access: 'Free', status: 'Live', app: 'Partner', description: 'Online, busy, offline', added: '2 Dec', order: 2 },
  { id: 'V-303', title: 'Accepting a chat or call request', by: '30-second countdown', topic: 'Sessions', length: '5:02', views: 356, access: 'Free', status: 'Live', app: 'Partner', description: 'What happens when a client requests you, and how the 30-second countdown works.', added: '28 Nov', order: 3 },
  { id: 'V-304', title: 'How you are paid every month', by: 'Earned vs settled by admin', topic: 'Earnings', length: '4:12', views: 341, access: 'Free', status: 'Live', app: 'Partner', description: 'Earned vs settled by admin', added: '20 Nov', order: 4 },
  { id: 'V-305', title: 'Suggesting a remedy to a client', by: 'Using the admin remedy list', topic: 'Remedies', length: '3:48', views: 298, access: 'Free', status: 'Live', app: 'Partner', description: 'Using the admin remedy list', added: '14 Nov', order: 5 },
  { id: 'V-306', title: 'Good chat etiquette', by: 'Tone, privacy, timing', topic: 'Sessions', length: '6:05', views: null, access: 'Free', status: 'Draft', app: 'Partner', description: 'Tone, privacy, timing', added: '—', order: 6 },
];

export const banners: Banner[] = [
  { id: 'B-1', title: 'Get Premium: all videos + 5% off', sub: 'Image 1080 × 400', opens: 'Premium – what you get', shows: '1 Dec – 31 Dec', live: true },
  { id: 'B-2', title: 'First chat free for 2 minutes', sub: 'New users only', opens: 'Free chat', shows: 'Always', live: true },
  { id: 'B-3', title: 'Book Satyanarayan pooja on Purnima', sub: '23 Dec', opens: 'Pooja · Satyanarayan', shows: '15 Dec – 23 Dec', live: true },
  { id: 'B-4', title: 'New year rudraksha sale', sub: 'Store', opens: 'Store · Rudraksha', shows: '26 Dec – 2 Jan', live: false },
];

const SIGNS = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'];

export const horoscope: HoroscopeEntry[] = SIGNS.map((sign, i) => ({
  sign,
  done: i < 7,
  text:
    sign === 'Leo'
      ? 'A good day to finish pending work. Elders support your plans. Avoid quick money decisions after sunset; talk it over with family first.'
      : i < 7
        ? `A steady day for ${sign}. Keep commitments small and finish what you start.`
        : '',
  colour: sign === 'Leo' ? 'Saffron' : i < 7 ? 'White' : '',
  number: sign === 'Leo' ? '5' : i < 7 ? String((i % 9) + 1) : '',
  time: sign === 'Leo' ? '10:30 – 11:45 AM' : i < 7 ? '9:00 – 10:30 AM' : '',
  scores: sign === 'Leo' ? { Love: 4, Career: 5, Health: 3, Finance: 2 } : { Love: 3, Career: 3, Health: 3, Finance: 3 },
}));

export const notices: Notice[] = [
  { id: 'N-41', subject: 'Update your bank details', message: 'Please add or confirm your bank account before 10 Dec so your November settlement is not delayed.', sentLabel: '4 Dec · due 10 Dec', type: 'Action required', sentTo: 'All · 128', read: 96, total: 128, dueDate: '10 Dec 2026', acknowledge: true },
  { id: 'N-40', subject: 'New settlement window: 1st–5th', message: 'Settlements now run between the 1st and 5th of every month.', sentLabel: '1 Dec', type: 'Terms update', sentTo: 'All · 128', read: 121, total: 128, acknowledge: true },
  { id: 'N-39', subject: 'Missed requests limit reached', message: 'You missed 6 requests this week. Please go offline when you are not available.', sentLabel: '28 Nov', type: 'Warning', sentTo: '1 astrologer', read: 1, total: 1, acknowledge: true },
  { id: 'N-38', subject: 'Remedy list updated', message: 'Two new pujas were added to the remedy list.', sentLabel: '20 Nov', type: 'Terms update', sentTo: 'All · 128', read: 119, total: 128, acknowledge: false },
];

export const noticeAcks: NoticeAck[] = [
  { astrologerId: '10012', astrologerName: 'Pandit S. Narayan', read: true, acknowledged: '5 Dec, 9:14 AM' },
  { astrologerId: '10018', astrologerName: 'Sri Lakshmi', read: false, acknowledged: null },
  { astrologerId: '10015', astrologerName: 'Acharya Devrat', read: true, acknowledged: null },
];

export const pushes: PushNotification[] = [
  { id: 'PU-31', title: 'Your free 2-minute chat is waiting', message: 'Ask any question about career, love or health. First 2 minutes are on us.', opens: 'Free chat', audience: 'No recharge yet · 6,840', when: '8 Dec, 7:00 PM', opened: '—', status: 'Scheduled' },
  { id: 'PU-30', title: 'Purnima pooja: book your slot', message: 'Book the Satyanarayan pooja for Purnima.', opens: 'Satyanarayan pooja', audience: 'All users · 48,210', when: '5 Dec, 8:00 AM', opened: '6.2%', status: 'Sent' },
  { id: 'PU-29', title: 'Your wallet is low', message: 'Recharge now to keep talking to your astrologer.', opens: 'Recharge', audience: 'Low balance · 3,112', when: '4 Dec, 6:30 PM', opened: '11.8%', status: 'Sent' },
];

export const supportIssues: SupportIssue[] = [
  { id: 'IS-3021', fromName: 'Riya S', fromId: 'U-20977', fromKind: 'user', problem: 'Paid ₹500 but wallet not updated', context: 'UPI ref 4410 2219 8830', via: 'WhatsApp', received: 'Today, 10:12', status: 'Open' },
  { id: 'IS-3019', fromName: 'Kabir M', fromId: 'U-17005', fromKind: 'user', problem: 'Chat ended early, want refund', context: 'Session #S-10502', via: 'WhatsApp', received: 'Today, 9:40', status: 'Open' },
  { id: 'IS-3014', fromName: 'Meena P', fromId: 'U-19012', fromKind: 'user', problem: 'Gemstone order not delivered', context: 'Store #AV10261', via: 'WhatsApp', received: 'Yesterday', status: 'In progress' },
  { id: 'IS-3010', fromName: 'Asha N', fromId: 'U-15521', fromKind: 'user', problem: 'Pooja video link not received', context: 'Booking AR-08110', via: 'WhatsApp', received: '6 Dec', status: 'In progress' },
  { id: 'IS-3006', fromName: 'Dev T', fromId: 'U-16630', fromKind: 'user', problem: 'Cannot change birth time', context: 'Profile', via: 'WhatsApp', received: '5 Dec', status: 'Open' },
  { id: 'IS-3002', fromName: 'Sana K', fromId: 'U-21890', fromKind: 'user', problem: 'Premium videos still locked', context: 'Yearly plan, paid 4 Dec', via: 'WhatsApp', received: '4 Dec', status: 'Open' },
  { id: 'IS-3018', fromName: 'Sri Lakshmi', fromId: '10018', fromKind: 'partner', problem: 'Cannot add bank account', context: 'Partner app · Settings', via: 'WhatsApp', received: 'Today, 9:05', status: 'Open' },
  { id: 'IS-3011', fromName: 'Swami Prakash', fromId: '10040', fromKind: 'partner', problem: 'Hours today not counted', context: 'Online since 7 AM', via: 'WhatsApp', received: '6 Dec', status: 'Open' },
  { id: 'IS-3004', fromName: 'Pandit Venkat', fromId: '10022', fromKind: 'partner', problem: 'Login OTP not received', context: '+91 81210 77046', via: 'WhatsApp', received: '5 Dec', status: 'Open' },
  { id: 'IS-2990', fromName: 'Ajay K', fromId: 'U-20418', fromKind: 'user', problem: 'Wrong category charged', context: 'Session #S-10398', via: 'WhatsApp', received: '1 Dec', status: 'Resolved', resolution: 'Refunded ₹200 to wallet' },
];
