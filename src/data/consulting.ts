export const BOOKING_TIME_SLOTS = [
  '09:30 AM',
  '11:00 AM',
  '02:00 PM',
  '03:30 PM',
  '05:00 PM',
  '06:30 PM',
] as const;

export const POPULAR_TIME_SLOT = '02:00 PM';

export const CONSULTING_TOPICS = [
  'App or website idea',
  'Business and product strategy',
  'UX/UI design feedback',
  'Visual design',
  'AI-assisted product development',
  'Other',
] as const;

export const CONSULTING_SESSION_META = {
  title: 'One-to-one online session',
  subtitle: "Bring one question, idea or challenge you'd like to make progress on.",
  format: 'Online · Video call',
  feeDisplay: '₹999',
  feeNote: '(demo price)',
  disclaimer:
    'This prototype uses mock availability and a simulated payment. No real appointment or charge is created.',
};

export const BOOKING_STEPS = [
  { step: 1 as const, label: 'Choose time' },
  { step: 2 as const, label: 'Details' },
  { step: 3 as const, label: 'Payment' },
];
