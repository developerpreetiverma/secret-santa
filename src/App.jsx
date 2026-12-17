import { lazy, Suspense, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { SettingsProvider } from "./context/SettingsContext";
import { EventProvider } from "./context/EventContext";
import { FavoritesProvider, ToastProvider } from "./context/AppContext";
import Navbar from "./components/Navbar";
import { Footer } from "./components/ui";
import CreateEvent from "./pages/CreateEvent";

// The setup screen is the front door, so it ships in the main bundle; the rest loads on demand.
const DrawNames = lazy(() => import("./pages/DrawNames"));
const Reveal = lazy(() => import("./pages/Reveal"));
const GiftDiscovery = lazy(() => import("./pages/GiftDiscovery"));
const SantaMe = lazy(() => import("./pages/SantaMe"));

// Full-screen tools (Santa Me) fit the phone screen exactly, so they skip the footer.
function PageFooter() {
  const { pathname } = useLocation();
  return pathname.startsWith("/santa-me") ? null : <Footer />;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <SettingsProvider>
      <EventProvider>
        <FavoritesProvider>
          <ToastProvider>
            <ScrollToTop />
            <a href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }} className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[80] focus:rounded-full focus:bg-gold focus:px-4 focus:py-2 focus:text-pine">
              Skip to content
            </a>
            <div className="flex min-h-dvh flex-col">
              <Navbar />
              <main id="main" tabIndex={-1} className="flex-1 outline-none">
                <Suspense fallback={<div className="night min-h-[calc(100dvh-4rem)]" />}>
                <Routes>
                  <Route path="/" element={<CreateEvent />} />
                  <Route path="/draw" element={<DrawNames />} />
                  <Route path="/reveal/:token" element={<Reveal />} />
                  <Route path="/gifts" element={<GiftDiscovery />} />
                  <Route path="/santa-me" element={<SantaMe />} />
                  {/* Old links (/create, /share) and anything unknown land on the setup screen or the draw. */}
                  <Route path="/share" element={<Navigate to="/draw?view=links" replace />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
                </Suspense>
              </main>
              <PageFooter />
            </div>
          </ToastProvider>
        </FavoritesProvider>
      </EventProvider>
    </SettingsProvider>
  );
}
