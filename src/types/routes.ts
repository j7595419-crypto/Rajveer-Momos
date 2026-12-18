export type PageRoute = '/' | '/about' | '/menu' | '/gallery' | '/contact' | '/admin';

export interface RouteMeta {
  path: PageRoute;
  label: string;
  title: string;
  description: string;
}

export const ROUTES: Record<PageRoute, RouteMeta> = {
  '/': {
    path: '/',
    label: 'Home',
    title: 'Rajbir Momos Center (राजबीर मोमोज सेंटर) — City Centre, Dhanbad',
    description:
      'Welcome to Rajbir Momos Center at City Centre, Dhanbad, Jharkhand. स्वाद ऐसा... बार-बार आएँ! Fresh Fried, Tandoori, Steamed, Veg & Non-Veg Momos.',
  },
  '/about': {
    path: '/about',
    label: 'About Us',
    title: 'About Us — Rajbir Momos Center | City Centre, Dhanbad',
    description:
      'Learn about Rajbir Momos Center at City Centre, Dhanbad—our story, food philosophy, mission, and signature momo specialties.',
  },
  '/menu': {
    path: '/menu',
    label: 'Our Menu',
    title: 'Our Menu — Rajbir Momos Center | 12 Momos Categories',
    description:
      'Explore the complete digital momos menu at Rajbir Momos Center: Fried, Tandoori, Steamed, Veg, Non-Veg, Kurkure, Afghani, Peri Peri, Chilli, Gravy, Cheese & Special Momos.',
  },
  '/gallery': {
    path: '/gallery',
    label: 'Gallery',
    title: 'Gallery — Rajbir Momos Center | Food Photography',
    description:
      'Browse mouth-watering photography of Fried, Tandoori, Steamed, Veg, Non-Veg, Special Momos, and food platters from Rajbir Momos Center.',
  },
  '/contact': {
    path: '/contact',
    label: 'Contact Us',
    title: 'Contact Us — Rajbir Momos Center | City Centre, Dhanbad',
    description:
      'Contact Rajbir Momos Center at City Centre, Dhanbad, Jharkhand. Get directions on Google Maps, opening hours, WhatsApp order, and contact details.',
  },
  '/admin': {
    path: '/admin',
    label: 'Admin Panel',
    title: 'Admin Dashboard — Rajbir Momos Center',
    description: 'Centralized content management dashboard for Rajbir Momos Center.',
  },
};

export function normalizeRoute(pathname: string): PageRoute {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/' || clean === '/home') return '/';
  if (clean === '/about' || clean === '/about-us') return '/about';
  if (clean === '/menu' || clean === '/our-menu') return '/menu';
  if (clean === '/gallery') return '/gallery';
  if (clean === '/contact' || clean === '/contact-us') return '/contact';
  if (clean === '/admin') return '/admin';
  return '/';
}
