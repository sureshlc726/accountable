import * as Tooltip from "@radix-ui/react-tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { Toaster } from "sonner";
import { MetaProvider } from "./api/meta";
import { AuthGate } from "./auth/AuthGate";
import { AppShell } from "./components/AppShell";
import { LoadingPanel } from "./components/Display";
import { NotFound } from "./components/NotFound";
import { ContactPage } from "./features/contacts/ContactPage";
import { ContactsPage } from "./features/contacts/ContactsPage";
import { DashboardPage } from "./features/dashboard/DashboardPage";
import { DealPage } from "./features/deals/DealPage";
import { DealsPage } from "./features/deals/DealsPage";
import { OrganizationPage } from "./features/organizations/OrganizationPage";
import { OrganizationsPage } from "./features/organizations/OrganizationsPage";
import { PipelinePage } from "./features/pipeline/PipelinePage";
import { useMode } from "./lib/theme";

const router = createBrowserRouter([
  {
    path: "/",
    element: <AppShell />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: "organizations", element: <OrganizationsPage /> },
      { path: "organizations/:id", element: <OrganizationPage /> },
      { path: "contacts", element: <ContactsPage /> },
      { path: "contacts/:id", element: <ContactPage /> },
      { path: "deals", element: <DealsPage /> },
      { path: "deals/:id", element: <DealPage /> },
      { path: "pipeline", element: <PipelinePage /> },
      { path: "*", element: <NotFound /> },
    ],
  },
]);

export function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      // Coming back to the window shows what others changed meanwhile (R-AUTH-10).
      queries: { retry: 1, refetchOnWindowFocus: true, staleTime: 0 },
      mutations: { retry: 0 },
    },
  });
}

const queryClient = makeQueryClient();

// Token colors, so toasts follow the mode (spec §2.6). Error toasts set their own.
const TOAST_STYLE = {
  fontFamily: "var(--font-sans)",
  background: "var(--panel)",
  color: "var(--toast-ink)",
  borderColor: "var(--toast-line)",
};

/** Sonner's own theme follows the mode too, for the parts our token colors don't cover.
 * Its own component, so a switch re-renders only the toaster. */
function ThemedToaster() {
  return <Toaster theme={useMode()} position="bottom-right" toastOptions={{ style: TOAST_STYLE }} />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Tooltip.Provider delayDuration={300}>
        <AuthGate>
          <MetaProvider
            fallback={
              <div style={{ padding: 24 }}>
                <LoadingPanel rows={4} />
              </div>
            }
          >
            <RouterProvider router={router} />
          </MetaProvider>
        </AuthGate>
        <ThemedToaster />
      </Tooltip.Provider>
    </QueryClientProvider>
  );
}
