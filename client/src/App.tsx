import { useState } from "react";
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { Navbar } from "@/components/navbar";
import { AppSidebar } from "@/components/app-sidebar";
import { Footer } from "@/components/footer";
import { useAuth } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";
import { lazy, Suspense } from "react";

const HomePage = lazy(() => import("@/pages/home"));
const ExplorePage = lazy(() => import("@/pages/explore"));
const DetailPage = lazy(() => import("@/pages/detail"));
const CreatePage = lazy(() => import("@/pages/create"));
const ProfilePage = lazy(() => import("@/pages/profile"));
const DashboardPage = lazy(() => import("@/pages/dashboard"));
const DashboardPromptsPage = lazy(() => import("@/pages/dashboard-prompts"));
const DashboardCollectionsPage = lazy(() => import("@/pages/dashboard-collections"));
const RunPage = lazy(() => import("@/pages/run"));
const RunHistoryPage = lazy(() => import("@/pages/run-history"));
const CollectionRunPage = lazy(() => import("@/pages/collection-run"));
const CreditsPage = lazy(() => import("@/pages/credits"));
const PayoutsPage = lazy(() => import("@/pages/payouts"));

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[50vh]">
      <div className="text-muted-foreground text-sm">Loading...</div>
    </div>
  );
}

function Router() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Switch>
        <Route path="/" component={HomePage} />
        <Route path="/explore" component={ExplorePage} />
        <Route path="/p/:id" component={DetailPage} />
        <Route path="/create" component={CreatePage} />
        <Route path="/u/:id" component={ProfilePage} />
        <Route path="/dashboard" component={DashboardPage} />
        <Route path="/dashboard/prompts" component={DashboardPromptsPage} />
        <Route path="/dashboard/collections" component={DashboardCollectionsPage} />
        <Route path="/run" component={RunPage} />
        <Route path="/run-history" component={RunHistoryPage} />
        <Route path="/collections/:id/run" component={CollectionRunPage} />
        <Route path="/credits" component={CreditsPage} />
        <Route path="/payouts" component={PayoutsPage} />
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function AuthenticatedLayout({ sidebarOpen, onSidebarClose }: { sidebarOpen: boolean; onSidebarClose: () => void }) {
  return (
    <div className="flex flex-1">
      <AppSidebar open={sidebarOpen} onClose={onSidebarClose} />
      <main className="flex-1 min-w-0">
        <Router />
      </main>
    </div>
  );
}

function AppContent() {
  const { isAuthenticated } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex flex-col min-h-screen">
      <Navbar onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />
      {isAuthenticated ? (
        <AuthenticatedLayout sidebarOpen={sidebarOpen} onSidebarClose={() => setSidebarOpen(false)} />
      ) : (
        <main className="flex-1">
          <Router />
        </main>
      )}
      <Footer />
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ThemeProvider>
          <AppContent />
          <Toaster />
        </ThemeProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
