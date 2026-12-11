export interface NavDestination {
  id: 'home' | 'consulting' | 'courses' | 'about';
  label: string;
  mobileLabel?: string;
  to: string;
}

export interface SocialLink {
  id: 'youtube' | 'instagram';
  label: string;
  ariaLabel: string;
  href: string;
}

export const DESKTOP_NAV_ITEMS: NavDestination[] = [
  { id: 'home', label: 'Our Products', to: '/' },
  { id: 'consulting', label: 'Consulting', to: '/consulting' },
  { id: 'courses', label: 'Free Course', to: '/courses' },
  { id: 'about', label: 'About Me', to: '/about' },
];

export const MOBILE_BOTTOM_NAV_ITEMS: NavDestination[] = [
  { id: 'home', label: 'Our Products', to: '/' },
  { id: 'consulting', label: 'Consulting', to: '/consulting' },
  { id: 'courses', label: 'Free Course', to: '/courses' },
  { id: 'about', label: 'About Me', to: '/about' },
];

export const SOCIAL_LINKS: SocialLink[] = [
  {
    id: 'youtube',
    label: 'YouTube',
    ariaLabel: 'Build From BASE on YouTube',
    href: 'https://www.youtube.com/channel/UCXlSJnuCtvwEnmYyy7OXfKg',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    ariaLabel: 'Build From BASE on Instagram',
    href: 'https://www.instagram.com/buildfrombase',
  },
];
