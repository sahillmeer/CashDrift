export type PrimaryRouteId = 'home' | 'activity' | 'goals' | 'insights' | 'you';
export type SubRouteId = 'studio' | 'bills' | 'categories' | 'reminders';
export type RouteId = PrimaryRouteId | SubRouteId | 'design-system';

export const PRIMARY_ROUTES: readonly PrimaryRouteId[] = [
  'home',
  'activity',
  'goals',
  'insights',
  'you',
] as const;

export const SUB_ROUTES: readonly SubRouteId[] = [
  'studio',
  'bills',
  'categories',
  'reminders',
] as const;

export const IS_DEV = import.meta.env.DEV;

export function isPrimaryRoute(route: RouteId): route is PrimaryRouteId {
  return (PRIMARY_ROUTES as readonly string[]).includes(route);
}

export function parseHashToRoute(hash: string): RouteId {
  const cleaned = hash.replace(/^#\/?/, '').split('?')[0].toLowerCase();
  if (cleaned === 'design-system' && IS_DEV) return 'design-system';
  if ((SUB_ROUTES as readonly string[]).includes(cleaned)) return cleaned as SubRouteId;
  if ((PRIMARY_ROUTES as readonly string[]).includes(cleaned)) {
    return cleaned as PrimaryRouteId;
  }
  return 'home';
}

export function routeToHash(route: RouteId): string {
  return `#/${route}`;
}
