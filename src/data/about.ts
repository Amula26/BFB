export interface FounderSocialProfile {
  id: 'portfolio' | 'linkedin' | 'instagram';
  title: string;
  subtitle: string;
  href: string;
  ariaLabel: string;
}

export const FOUNDER_CONTENT = {
  heading: 'About me',
  statement:
    'I believe more people can make meaningful things when knowledge is shared clearly and openly.',
  roleLabel: 'FOUNDER',
  name: 'Raji Amula',
  portraitAlt: 'Portrait of Raji Amula, founder of Build From BASE',
  paragraphs: [
    'I’m a UX educator, facilitator, and independent creator interested in design, technology, and learning. I enjoy teaching people, simplifying complex concepts, and helping them understand design through practical experiences.',
    'Alongside teaching, I’m exploring my own ideas and building digital products and apps. I also enjoy experimenting with small business ideas, travelling, and discovering new experiences.',
    'I like learning by doing, trying things out, and turning ideas into something real.',
  ],
};

export const FOUNDER_PROFILES: FounderSocialProfile[] = [
  {
    id: 'portfolio',
    title: 'Portfolio',
    subtitle: 'Explore my work',
    href: 'https://rajiamula.in/',
    ariaLabel: "View Raji Amula's portfolio",
  },
  {
    id: 'linkedin',
    title: 'LinkedIn',
    subtitle: 'Connect professionally',
    href: 'https://linkedin.com/in/rajiamula',
    ariaLabel: 'View Raji Amula on LinkedIn',
  },
  {
    id: 'instagram',
    title: 'Instagram',
    subtitle: 'Follow my updates',
    href: 'https://www.instagram.com/rajiamula/',
    ariaLabel: 'View Raji Amula on Instagram',
  },
];
