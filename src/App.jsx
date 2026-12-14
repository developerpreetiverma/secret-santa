import { lazy, Suspense, useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import { SettingsProvider } from "./context/SettingsContext";
import { EventProvider } from "./context/EventContext";
import { FavoritesProvider, ToastProvider } from "./context/AppContext";
import Navbar from "./components/Navbar";
import { Footer } from "./components/ui";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";

// The landing page ships in the main bundle; everything else loads on demand.
const CreateEvent = lazy(() => import("./pages/CreateEvent"));
const DrawNames = lazy(() => import("./pages/DrawNames"));
const ShareLinks = lazy(() => import("./pages/ShareLinks"));
const Reveal = lazy(() => import("./pages/Reveal"));
const GiftDiscovery = lazy(() => import("./pages/GiftDiscovery"));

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
                  <Route path="/" element={<Home />} />
                  <Route path="/create" element={<CreateEvent />} />
                  <Route path="/draw" element={<DrawNames />} />
                  <Route path="/share" element={<ShareLinks />} />
                  <Route path="/reveal/:token" element={<Reveal />} />
                  <Route path="/gifts" element={<GiftDiscovery />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
                </Suspense>
              </main>
              <Footer />
            </div>
          </ToastProvider>
        </FavoritesProvider>
      </EventProvider>
    </SettingsProvider>
  );
}
