import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { Navbar } from "@/components/navbar";
import { Footer } from "@/components/footer";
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
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <ThemeProvider>
          <div className="flex flex-col min-h-screen">
            <Navbar />
            <main className="flex-1">
              <Router />
            </main>
            <Footer />
          </div>
          <Toaster />
        </ThemeProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
