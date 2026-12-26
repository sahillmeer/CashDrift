import { Activity, BarChart3, Home, Target, User } from 'lucide-react';
import { NavigationDock, type DockItem } from '@/components';
import { useRouter } from '@/navigation/RouterContext';
import { isPrimaryRoute, type PrimaryRouteId } from '@/navigation/routes';
import { HomeScreen } from '@/screens/HomeScreen';
import { ActivityScreen } from '@/screens/ActivityScreen';
import { GoalsScreen } from '@/screens/GoalsScreen';
import { InsightsScreen } from '@/screens/InsightsScreen';
import { YouScreen } from '@/screens/YouScreen';
import '@/screens/screens.css';

const PRIMARY_DOCK_ITEMS: DockItem<PrimaryRouteId>[] = [
  { id: 'home', label: 'Home', icon: <Home /> },
  { id: 'activity', label: 'Activity', icon: <Activity /> },
  { id: 'goals', label: 'Goals', icon: <Target /> },
  { id: 'insights', label: 'Insights', icon: <BarChart3 /> },
  { id: 'you', label: 'You', icon: <User /> },
];

export function AppShell() {
  const { route, lastPrimaryRoute, visitedTabs, navigate, quickAddOpen, openQuickAdd, closeQuickAdd } =
    useRouter();
  const activeTab: PrimaryRouteId = isPrimaryRoute(route) ? route : lastPrimaryRoute;

  return (
    <div className="cd-app-shell">
      <main className="cd-app-viewport">
        {visitedTabs.home && (
          <section hidden={activeTab !== 'home'} aria-hidden={activeTab !== 'home'}>
            <HomeScreen />
          </section>
        )}
        {visitedTabs.activity && (
          <section hidden={activeTab !== 'activity'} aria-hidden={activeTab !== 'activity'}>
            <ActivityScreen />
          </section>
        )}
        {visitedTabs.goals && (
          <section hidden={activeTab !== 'goals'} aria-hidden={activeTab !== 'goals'}>
            <GoalsScreen />
          </section>
        )}
        {visitedTabs.insights && (
          <section hidden={activeTab !== 'insights'} aria-hidden={activeTab !== 'insights'}>
            <InsightsScreen />
          </section>
        )}
        {visitedTabs.you && (
          <section hidden={activeTab !== 'you'} aria-hidden={activeTab !== 'you'}>
            <YouScreen />
          </section>
        )}
      </main>

      <div className="cd-dock-fade" aria-hidden="true" />

      <NavigationDock
        items={PRIMARY_DOCK_ITEMS}
        activeId={activeTab}
        onSelect={(id) => navigate(id)}
        quickAddOpen={quickAddOpen}
        onQuickAdd={() => (quickAddOpen ? closeQuickAdd() : openQuickAdd('menu'))}
      />
    </div>
  );
}
