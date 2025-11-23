import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { useEffect } from "react";
import ErrorBoundary from "./components/ErrorBoundary";
import Index from "./pages/Index";
import Booking from "./pages/Booking";
import Voice from "./pages/Voice";
import Agent from "./pages/Agent";
import Bundles from "./pages/Bundles";
import Confirmation from "./pages/Confirmation";
import Location from "./pages/Location";
import TripPlanning from "./pages/TripPlanning";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => {
  useEffect(() => {
    // Force dark mode for Sixt Sense
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/booking" element={<Booking />} />
              <Route path="/voice" element={<Voice />} />
              <Route path="/agent" element={<Agent />} />
              <Route path="/bundles" element={<Bundles />} />
              <Route path="/confirmation" element={<Confirmation />} />
              <Route path="/trip-planning" element={<TripPlanning />} />
              <Route path="/location" element={<Location />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </TooltipProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;
