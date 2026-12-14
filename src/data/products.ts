import bfbProductIcon from '../assets/product-bfb.png';
import cameraProductIcon from '../assets/product-camera.png';
import vethalamProductIcon from '../assets/product-vethalam.webp';

export interface TrustBenefit {
  id: 'free' | 'no-login' | 'track-progress';
  lines: [string, string];
}

export interface ProductItem {
  id: string;
  name: string;
  description: string;
  status: string;
  imageSrc: string;
  imageAlt: string;
  hasLightTile?: boolean;
}

export interface ProcessStage {
  step: number;
  id: 'discover' | 'define' | 'design' | 'demo' | 'development' | 'delivery';
  title: string;
  description: string;
}

export const HERO_TRUST_BENEFITS: TrustBenefit[] = [
  { id: 'free', lines: ['Free', 'learning'] },
  { id: 'no-login', lines: ['No login', 'required'] },
  { id: 'track-progress', lines: ['Login only if you', 'want to track progress'] },
];

export const UPCOMING_PRODUCTS: ProductItem[] = [
  {
    id: 'build-from-base',
    name: 'Build From BASE',
    description: 'A free learning platform for web and mobile design and creative digital skills.',
    status: 'In development',
    imageSrc: bfbProductIcon,
    imageAlt: 'Build From BASE square app icon',
    hasLightTile: true,
  },
  {
    id: 'camera-app',
    name: 'Camera App',
    description: 'A simple, creative camera app for taking photos for everyday storytellers.',
    status: 'In development',
    imageSrc: cameraProductIcon,
    imageAlt: 'Camera App icon',
  },
  {
    id: 'vethalam',
    name: 'Vethalam',
    description: 'A gamified challenge experience to step out of your comfort zone.',
    status: 'In development',
    imageSrc: vethalamProductIcon,
    imageAlt: 'Vethalam app icon',
  },
];

export const WORK_PROCESS_STAGES: ProcessStage[] = [
  {
    step: 1,
    id: 'discover',
    title: 'Discover',
    description: 'Find the real problem',
  },
  {
    step: 2,
    id: 'define',
    title: 'Define',
    description: 'Turn research insight into direction',
  },
  {
    step: 3,
    id: 'design',
    title: 'Design',
    description: 'Build the experience',
  },
  {
    step: 4,
    id: 'demo',
    title: 'Demo',
    description: 'Prototype, test, gather feedback and iterate',
  },
  {
    step: 5,
    id: 'development',
    title: 'Development',
    description: 'Build and implement the approved experience',
  },
  {
    step: 6,
    id: 'delivery',
    title: 'Delivery',
    description: 'Make it ready for real-world use',
  },
];

export const CONTACT_INFO = {
  heading: 'Connect Me',
  intro: "Have a question, an idea, or want to work together? I'd love to hear from you.",
  email: 'founder@buildfrombase.com',
};
