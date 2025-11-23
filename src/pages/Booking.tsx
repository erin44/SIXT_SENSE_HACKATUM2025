import { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation, useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, MapPin, Calendar, Car, Shield, Package, Loader2, Sparkles, Users, Luggage, Fuel, Star, Edit, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { TripDetailsDialog } from "@/components/TripDetailsDialog";
import { BookingSkeleton } from "@/components/BookingSkeleton";

interface Booking {
  id: string;
  booking_id: string;
  customer_email?: string;
  customer_name?: string;
  vehicle_category?: string;
  pickup_location?: string;
  pickup_date?: string;
  return_location?: string;
  return_date?: string;
  base_price?: number;
  currency?: string;
  selected_vehicle_id?: string;
  selected_protection_id?: string;
  selected_addons?: any[];
  trip_purpose?: string;
  number_of_travelers?: number;
  planned_activities?: string[];
  special_requirements?: string;
  budget_preference?: 'budget' | 'standard' | 'premium' | 'luxury';
  driving_experience?: 'beginner' | 'comfortable' | 'experienced';
  additional_notes?: string;
}

interface Vehicle {
  id: string;
  name: string;
  category: string;
  price: number;
  currency?: string;
  features: string[];
  image?: string;
  isRecommended?: boolean;
  passengersCount?: number;
  bagsCount?: number;
  transmissionType?: string;
  fuelType?: string;
  isNewCar?: boolean;
  discountPercentage?: number;
}

interface Protection {
  id: string;
  name: string;
  description: string;
  price: number;
  currency?: string;
  coverage: string[];
  coverageDetails?: Array<{ title: string; description: string }>;
  ratingStars?: number;
  deductible?: number;
  discountPercentage?: number;
}

interface Addon {
  id: string;
  name: string;
  description: string;
  price: number;
  currency?: string;
  iconUrl?: string;
  groupName?: string;
}

interface Recommendations {
  currentVehicleInsight?: string;
  recommendedVehicle?: { id: string; name: string; bullets: string[] };
  recommendedProtection?: { id: string; name: string; bullets: string[] };
  recommendedAddons?: Array<{ id: string; name: string; bullets: string[] }>;
  totalUpgradeValue?: string;
  summary?: string;
}

interface CurrentVehicle extends Vehicle {
  // extends Vehicle interface
}

const Booking = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  const [booking, setBooking] = useState<Booking | null>(location.state?.booking || null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [protections, setProtections] = useState<Protection[]>([]);
  const [addons, setAddons] = useState<Addon[]>([]);
  const [recommendations, setRecommendations] = useState<Recommendations | null>(null);
  const [currentVehicle, setCurrentVehicle] = useState<CurrentVehicle | null>(null);

  const [selectedVehicle, setSelectedVehicle] = useState<string | null>(null);
  const [selectedProtection, setSelectedProtection] = useState<string | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [completing, setCompleting] = useState(false);
  const [showTripDetails, setShowTripDetails] = useState(false);

  // Support tab navigation from voice agent
  const defaultTab = searchParams.get('tab') || 'vehicles';
  const [activeTab, setActiveTab] = useState<string>(defaultTab);
  const fromAgent = searchParams.get('from') === 'agent';

  // Helper functions for calculations
  const convertToEUR = (price: number, currency?: string) => {
    if (!currency || currency === 'EUR') return price;
    if (currency === 'USD') return price * 0.92;
    return price;
  };

  const getRentalDays = () => {
    if (!booking?.pickup_date || !booking?.return_date) return 1;
    const pickup = new Date(booking.pickup_date);
    const returnDate = new Date(booking.return_date);
    const diffTime = Math.abs(returnDate.getTime() - pickup.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays || 1;
  };

  // Memoized total calculation - recalculates only when dependencies change
  const calculateTotal = useMemo(() => {
    if (!booking) return '0.00';

    console.log('=== PRICE CALCULATION START ===');

    const rentalDays = getRentalDays();
    console.log('Rental days:', rentalDays);

    // Selected vehicle - use its DAILY rate and multiply by days
    const selectedVeh = vehicles.find(v => v.id === selectedVehicle);
    console.log('Selected vehicle:', selectedVeh?.name, 'ID:', selectedVehicle);

    let vehicleCost = 0;
    if (selectedVeh) {
      const dailyRate = convertToEUR(selectedVeh.price, selectedVeh.currency);
      vehicleCost = dailyRate * rentalDays;
      console.log('Vehicle cost:', dailyRate, '/day x', rentalDays, 'days =', vehicleCost);
    } else {
      // Fallback to base_price if no vehicle selected
      const dailyRate = typeof booking.base_price === 'string'
        ? parseFloat(booking.base_price)
        : (booking.base_price || 0);
      vehicleCost = dailyRate * rentalDays;
      console.log('Using base_price:', dailyRate, '/day x', rentalDays, 'days =', vehicleCost);
    }

    let total = vehicleCost;

    // Protection - DAILY rate multiplied by days
    const selectedProt = protections.find(p => p.id === selectedProtection);
    let protectionCost = 0;
    if (selectedProt) {
      const protPrice = convertToEUR(selectedProt.price, selectedProt.currency);
      protectionCost = protPrice * rentalDays;
      total += protectionCost;
      console.log('Protection cost:', protPrice, '/day x', rentalDays, '=', protectionCost);
    }

    // Add-ons - DAILY rate multiplied by days
    let addonsCost = 0;
    selectedAddons.forEach(addonId => {
      const addon = addons.find(a => a.id === addonId);
      if (addon) {
        const addonPrice = convertToEUR(addon.price, addon.currency);
        const cost = addonPrice * rentalDays;
        addonsCost += cost;
        console.log('Addon:', addon.name, addonPrice, '/day x', rentalDays, '=', cost);
      }
    });
    total += addonsCost;

    console.log('=== PRICE BREAKDOWN ===');
    console.log('Vehicle:', vehicleCost, `(${selectedVeh?.price || booking.base_price}/day * ${rentalDays})`);
    console.log('Protection:', protectionCost);
    console.log('Addons:', addonsCost);
    console.log('TOTAL:', total.toFixed(2));
    console.log('=== PRICE CALCULATION END ===');

    return total.toFixed(2);
  }, [booking, selectedVehicle, selectedProtection, selectedAddons, vehicles, protections, addons, getRentalDays]);

  useEffect(() => {
    // Fetch booking data if not in state but bookingId is available
    if (!booking) {
      const params = new URLSearchParams(location.search);
      const bookingIdFromUrl = params.get('id');

      if (bookingIdFromUrl) {
        // Fetch booking from API using the ID from URL
        fetchBookingById(bookingIdFromUrl);
      } else {
        navigate('/');
      }
      return;
    }
    // Fetch options and wait for everything to load before showing content
    fetchOptionsWithRecommendations();
  }, [booking, location.search]);

  const fetchBookingById = async (bookingIdParam: string) => {
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('sixt-booking', {
        body: {
          action: 'fetch',
          bookingId: bookingIdParam,
        },
      });

      if (error) throw error;

      if (data?.booking) {
        // Use existing DB record if available
        const bookingToUse = data.booking.existingDbRecord || data.booking;
        setBooking(bookingToUse);
      } else {
        throw new Error('No booking data received');
      }
    } catch (error) {
      console.error('Error fetching booking:', error);
      toast({
        title: "Error",
        description: "Failed to retrieve booking. Redirecting to home.",
        variant: "destructive",
      });
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const fetchOptionsWithRecommendations = async () => {
    if (!booking) return;

    setLoading(true);
    try {
      // Fetch AI-powered recommendations with all options
      const { data, error } = await supabase.functions.invoke('booking-recommendations', {
        body: {
          bookingId: booking.booking_id,
          bookingData: booking
        }
      });

      if (error) throw error;

      if (data?.vehicles) setVehicles(Array.isArray(data.vehicles) ? data.vehicles : []);
      if (data?.protections) setProtections(Array.isArray(data.protections) ? data.protections : []);
      if (data?.addons) setAddons(Array.isArray(data.addons) ? data.addons : []);

      // Set currentVehicle only once on initial load
      if (data?.currentVehicle && !currentVehicle) {
        setCurrentVehicle(data.currentVehicle);
        // Initialize with current/default vehicle only on first load
        setSelectedVehicle(data.currentVehicle.id);
      }

      // Protection is mandatory - initialize with booking's protection if exists
      if (booking.selected_protection_id && !selectedProtection) {
        setSelectedProtection(booking.selected_protection_id);
      }

      // Don't auto-load addon selections - start fresh for add-ons
      // User must manually select upgrades through personalize modal

      if (data?.recommendations) {
        console.log('AI Recommendations received:', {
          vehicleId: data.recommendations.recommendedVehicle?.id,
          protectionId: data.recommendations.recommendedProtection?.id,
          addonIds: data.recommendations.recommendedAddons?.map((a: any) => a.id),
          availableVehicleIds: data.vehicles?.slice(0, 3).map((v: any) => v.id),
          availableProtectionIds: data.protections?.slice(0, 3).map((p: any) => p.id),
          availableAddonIds: data.addons?.slice(0, 5).map((a: any) => a.id)
        });

        setRecommendations(data.recommendations);

        // Don't auto-select AI recommendations - let user choose to upgrade

        toast({
          title: "Smart Recommendations Ready",
          description: "AI has analyzed your trip. Check out personalized upgrade suggestions!",
        });
      }
    } catch (error) {
      console.error('Error fetching recommendations:', error);
      toast({
        title: "Note",
        description: "Using standard options. Recommendations unavailable.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSelectVehicle = (vehicleId: string) => {
    setSelectedVehicle(vehicleId);
    const vehicle = vehicles.find(v => v.id === vehicleId);

    // Try to assign via API, but don't block on failure (mock data may not exist in API)
    supabase.functions.invoke('sixt-assign', {
      body: {
        bookingId: booking?.booking_id,
        type: 'vehicle',
        itemId: vehicleId,
        itemData: vehicle,
      }
    }).catch(error => {
      console.log('Vehicle assignment not available, storing locally:', error);
    });
  };

  const handleSelectProtection = (protectionId: string) => {
    setSelectedProtection(protectionId);
    const protection = protections.find(p => p.id === protectionId);

    // Try to assign via API, but don't block on failure
    supabase.functions.invoke('sixt-assign', {
      body: {
        bookingId: booking?.booking_id,
        type: 'protection',
        itemId: protectionId,
        itemData: protection,
      }
    }).catch(error => {
      console.log('Protection assignment not available, storing locally:', error);
    });
  };

  const handleToggleAddon = (addonId: string) => {
    const isSelected = selectedAddons.includes(addonId);
    const newSelected = isSelected
      ? selectedAddons.filter(id => id !== addonId)
      : [...selectedAddons, addonId];

    setSelectedAddons(newSelected);

    if (!isSelected) {
      const addon = addons.find(a => a.id === addonId);
      // Try to assign via API, but don't block on failure
      supabase.functions.invoke('sixt-assign', {
        body: {
          bookingId: booking?.booking_id,
          type: 'addon',
          itemId: addonId,
          itemData: addon,
        }
      }).catch(error => {
        console.log('Addon assignment not available, storing locally:', error);
      });
    }
  };

  const handleSaveTripDetails = async (details: any) => {
    if (!booking) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('bookings')
        .update({
          trip_purpose: details.trip_purpose,
          number_of_travelers: details.number_of_travelers,
          planned_activities: details.planned_activities,
          special_requirements: details.special_requirements,
          budget_preference: details.budget_preference,
          driving_experience: details.driving_experience,
          additional_notes: details.additional_notes,
        })
        .eq('id', booking.id);

      if (error) throw error;

      // Create updated booking object with new details
      const updatedBooking = { ...booking, ...details };
      setBooking(updatedBooking);

      toast({
        title: "Trip details saved!",
        description: "Generating personalized recommendations...",
      });

      // Fetch fresh AI recommendations with updated trip details
      const { data, error: recError } = await supabase.functions.invoke('booking-recommendations', {
        body: {
          bookingId: booking.booking_id,
          bookingData: updatedBooking
        }
      });

      if (recError) throw recError;

      if (data?.vehicles) setVehicles(Array.isArray(data.vehicles) ? data.vehicles : []);
      if (data?.protections) setProtections(Array.isArray(data.protections) ? data.protections : []);
      if (data?.addons) setAddons(Array.isArray(data.addons) ? data.addons : []);
      // Don't update currentVehicle - keep it as the original baseline

      if (data?.recommendations) {
        setRecommendations(data.recommendations);

        toast({
          title: "Recommendations Updated",
          description: "Your selections have been tailored to your trip details!",
        });
      }
    } catch (error) {
      console.error('Error saving trip details:', error);
      toast({
        title: "Error",
        description: "Failed to save trip details. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteBooking = async () => {
    if (!booking) return;

    // Validate that protection is selected
    if (!selectedProtection) {
      toast({
        title: "Protection Required",
        description: "Please select a protection package before completing your booking.",
        variant: "destructive",
      });
      return;
    }

    setCompleting(true);
    try {
      console.log('🔄 Starting booking completion for:', booking.booking_id);
      console.log('📦 Current booking state:', booking);
      console.log('💰 PRICE DEBUG - booking.base_price:', booking.base_price);
      console.log('💰 PRICE DEBUG - calculateTotal (memoized):', calculateTotal);
      console.log('💰 PRICE DEBUG - rental days:', getRentalDays());

      // Get the full data for selected items
      const selectedVeh = vehicles.find(v => v.id === selectedVehicle);
      const selectedProt = protections.find(p => p.id === selectedProtection);
      const selectedAddonsData = selectedAddons.map(addonId =>
        addons.find(a => a.id === addonId)
      ).filter(Boolean);

      console.log('✅ Selected vehicle:', selectedVeh?.name, selectedVeh?.id);
      console.log('✅ Selected protection:', selectedProt?.name, selectedProt?.id);
      console.log('✅ Selected addons:', selectedAddonsData.map(a => a.name));
      console.log('💰 Total price:', calculateTotal);

      // Complete the booking via API with selections
      const { data, error } = await supabase.functions.invoke('sixt-complete', {
        body: {
          bookingId: booking.booking_id,
          selectedVehicleData: selectedVeh,
          selectedProtectionData: selectedProt,
          selectedAddonsData: selectedAddonsData,
          totalPrice: parseFloat(calculateTotal)
        }
      });

      console.log('📡 API Response - Full Details:');
      console.log('  - data:', JSON.stringify(data, null, 2));
      console.log('  - data type:', typeof data);
      console.log('  - data.booking:', data?.booking);
      console.log('  - data.booking_id:', data?.booking_id);
      console.log('  - data.error:', data?.error);
      console.log('  - error:', JSON.stringify(error, null, 2));
      console.log('  - error type:', typeof error);
      console.log('  - error.message:', error?.message);

      // CRITICAL: Handle both possible response structures
      // Expected: { booking: {...}, sixtResponse, sixtApiWarning }
      // Actual (sometimes): { id, booking_id, ... } (booking data directly)
      const finalBooking = data?.booking || (data?.booking_id ? data : null);

      if (finalBooking) {
        console.log('✅ Booking completed in database! Status:', finalBooking.status);

        console.log('✅ Final booking data:', finalBooking);
        console.log('🎯 Booking ID:', finalBooking.booking_id);
        console.log('📊 Status:', finalBooking.status);

        // Show warning toast if SIXT API had issues, but don't fail
        if (data?.sixtApiWarning) {
          console.warn('⚠️ SIXT API Warning:', data.sixtApiWarning);
          toast({
            title: 'Booking Confirmed!',
            description: 'Your selections have been saved. (Note: External API sync pending)',
          });
        } else {
          toast({
            title: 'Booking Confirmed!',
            description: 'Your selections have been saved successfully.',
          });
        }

        // Validate that we have essential data for confirmation page
        if (!finalBooking.booking_id) {
          console.error('❌ Final booking missing booking_id');
          // Fallback: merge with current booking to ensure we have all data
          const mergedBooking = {
            ...booking,
            ...finalBooking,
            booking_id: booking.booking_id, // Ensure booking_id is present
            status: 'completed',
          };
          console.log('🔧 Using merged booking:', mergedBooking);

          console.log('🚀 Navigating to confirmation with merged booking');
          navigate('/confirmation', { state: { booking: mergedBooking } });
          return;
        }

        console.log('🚀 Navigating to confirmation page');
        navigate('/confirmation', { state: { booking: finalBooking } });
        return;
      }

      // Only reach here if we truly don't have booking data
      console.error('❌ No booking data in response');
      console.error('❌ Full error details:', { data, error });

      // Try to extract the most meaningful error message
      const errorMsg = data?.error || error?.message || 'Failed to complete booking - no data returned';

      toast({
        title: 'Unable to Complete Booking',
        description: errorMsg,
        variant: 'destructive',
      });
    } catch (error) {
      console.error('❌ Exception in handleCompleteBooking:', error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to complete booking. Please try again.",
        variant: "destructive",
      });
    } finally {
      setCompleting(false);
    }
  };

  if (!booking || loading) {
    return <BookingSkeleton />;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/40 bg-background/95 backdrop-blur sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3 md:py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-2 md:gap-3 hover:opacity-80 transition-opacity"
            >
              <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Car className="w-4 h-4 md:w-5 md:h-5 text-primary" />
              </div>
              <div>
                <h1 className="text-base md:text-lg font-semibold text-foreground">SIXT Sense</h1>
                <p className="text-xs text-muted-foreground">Your quick check-in</p>
              </div>
            </button>
            {fromAgent && booking && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(`/agent?id=${booking.booking_id}`)}
                className="border-primary/40 hover:bg-primary/10"
              >
                <Mic className="w-4 h-4 mr-2" />
                <span className="hidden sm:inline">Back to Voice Assistant</span>
                <span className="sm:hidden">Voice</span>
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="container mx-auto px-4 py-6 md:py-8 max-w-5xl">
        <div className="grid md:grid-cols-3 gap-6 md:gap-8">
          {/* Main Content */}
          <div className="md:col-span-2 space-y-4 md:space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-2xl md:text-3xl font-bold text-foreground mb-2">Enhance Your Booking</h2>
                  <p className="text-sm md:text-base text-muted-foreground">Select upgrades and add-ons for your rental</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowTripDetails(true)}
                  className="gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span className="hidden sm:inline">Last chance to personalize</span>
                </Button>
              </div>
            </motion.div>


            {/* Current Booking - Compact */}
            {currentVehicle && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, duration: 0.5 }}
              >
                <Card
                  className={`p-3 md:p-4 bg-muted/30 border-muted cursor-pointer transition-all hover:shadow-md hover:border-primary/30 ${selectedVehicle === currentVehicle.id ? 'ring-2 ring-primary border-primary' : ''
                    }`}
                  onClick={() => {
                    // Reset to default configuration
                    setSelectedVehicle(currentVehicle.id);
                    setSelectedAddons([]);
                    // Keep protection as it's mandatory
                    toast({
                      title: "Reset to Default",
                      description: "Your booking has been reset to the default configuration.",
                    });
                  }}
                >
                  <div className="flex items-center gap-3">
                    {currentVehicle.image && (
                      <div className="w-16 h-14 md:w-20 md:h-16 flex-shrink-0 bg-background rounded overflow-hidden">
                        <img
                          src={currentVehicle.image}
                          alt={currentVehicle.name}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <Badge variant="secondary" className="text-xs font-normal">Default</Badge>
                        <span className="text-sm font-semibold text-foreground truncate">{currentVehicle.name}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3" />
                          {currentVehicle.passengersCount}
                        </span>
                        <span className="flex items-center gap-1">
                          <Luggage className="w-3 h-3" />
                          {currentVehicle.bagsCount}
                        </span>
                        <span className="flex items-center gap-1">
                          <Fuel className="w-3 h-3" />
                          {currentVehicle.fuelType}
                        </span>
                      </div>
                    </div>
                  </div>
                </Card>
              </motion.div>
            )}

            {/* AI Recommendation - Featured Card with Enhanced Visuals */}
            {recommendations?.recommendedVehicle && selectedVehicle !== recommendations.recommendedVehicle.id && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.5 }}
              >
                <Card className="p-4 md:p-6 border-2 border-primary bg-gradient-to-br from-primary/15 via-primary/10 to-background relative overflow-hidden shadow-lg">
                  {/* Animated glow effects */}
                  <div className="absolute top-0 right-0 w-64 h-64 bg-primary/20 rounded-full blur-3xl animate-pulse" />
                  <div className="absolute bottom-0 left-0 w-48 h-48 bg-primary/15 rounded-full blur-2xl animate-pulse" style={{ animationDelay: '1s' }} />

                  {/* Shimmer effect */}
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/10 to-transparent animate-shimmer" />

                  <div className="relative z-10">
                    <div className="flex items-start gap-3 mb-4">
                      <motion.div
                        className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shrink-0 shadow-lg"
                        animate={{
                          scale: [1, 1.1, 1],
                          rotate: [0, 5, -5, 0]
                        }}
                        transition={{
                          duration: 3,
                          repeat: Infinity,
                          ease: "easeInOut"
                        }}
                      >
                        <Sparkles className="w-6 h-6 text-primary-foreground" />
                      </motion.div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-base md:text-lg font-bold text-foreground mb-1">Perfect upgrade for your trip</h3>
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <Badge className="bg-gradient-to-r from-primary to-primary/70 text-primary-foreground border-0 animate-pulse text-xs">
                            AI Powered
                          </Badge>
                          <p className="text-xs md:text-sm text-muted-foreground">Personalized for {booking?.pickup_location || 'your destination'}</p>
                        </div>
                      </div>
                    </div>

                    {/* Vehicle Recommendation */}
                    <div className="bg-background/90 backdrop-blur-sm rounded-xl p-3 md:p-4 mb-4 border border-primary/30 shadow-md">
                      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                        {vehicles.find(v => v.id === recommendations.recommendedVehicle?.id)?.image && (
                          <div className="w-full sm:w-24 h-20 sm:h-20 md:w-32 md:h-24 flex-shrink-0 bg-muted rounded-lg overflow-hidden ring-2 ring-primary/20">
                            <img
                              src={vehicles.find(v => v.id === recommendations.recommendedVehicle?.id)?.image}
                              alt={recommendations.recommendedVehicle.name}
                              className="w-full h-full object-contain"
                            />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <h4 className="text-base md:text-lg font-bold text-foreground">{recommendations.recommendedVehicle.name}</h4>
                            <Badge className="bg-gradient-to-r from-primary to-primary/70 text-primary-foreground border-0 shrink-0 text-xs">
                              Recommended
                            </Badge>
                          </div>
                          <div className="space-y-2 mb-3">
                            {recommendations.recommendedVehicle.bullets?.map((bullet, idx) => (
                              <div key={idx} className="flex items-start gap-2 text-xs md:text-sm">
                                <div className="w-1.5 h-1.5 rounded-full bg-primary shrink-0 mt-1.5" />
                                <span className="text-foreground/90 leading-relaxed break-words">{bullet}</span>
                              </div>
                            ))}
                          </div>
                          <Button
                            onClick={() => {
                              // Select AI-recommended vehicle
                              if (recommendations.recommendedVehicle?.id) {
                                setSelectedVehicle(recommendations.recommendedVehicle.id);
                              }
                              // Select AI-recommended protection
                              if (recommendations.recommendedProtection?.id) {
                                setSelectedProtection(recommendations.recommendedProtection.id);
                              }
                              // Select AI-recommended add-ons
                              if (recommendations.recommendedAddons && recommendations.recommendedAddons.length > 0) {
                                const addonIds = recommendations.recommendedAddons.map(addon => addon.id);
                                setSelectedAddons(addonIds);
                              }

                              // Use setTimeout to ensure state updates are applied before showing toast
                              setTimeout(() => {
                                toast({
                                  title: "AI Recommendations Applied",
                                  description: "Vehicle, protection and add-ons have been selected. Check the total below.",
                                });
                              }, 100);
                            }}
                            className="w-full sm:w-auto bg-gradient-to-r from-primary to-primary/80 hover:from-primary/90 hover:to-primary/70 shadow-md text-sm"
                            size="sm"
                          >
                            <Sparkles className="w-4 h-4 mr-2" />
                            Choose AI recommendations
                          </Button>
                        </div>
                      </div>
                    </div>

                    {/* Protection Recommendation */}
                    {recommendations.recommendedProtection && (
                      <div className="bg-background/90 backdrop-blur-sm rounded-xl p-3 md:p-4 mb-4 border border-primary/30 shadow-md">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center shrink-0">
                            <Shield className="w-5 h-5 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-2">
                              <h4 className="text-base md:text-lg font-bold text-foreground">{recommendations.recommendedProtection.name}</h4>
                              <Badge className="bg-gradient-to-r from-primary to-primary/70 text-primary-foreground border-0 shrink-0 text-xs">
                                Recommended
                              </Badge>
                            </div>
                            <div className="space-y-2">
                              {recommendations.recommendedProtection.bullets?.map((bullet, idx) => (
                                <div key={idx} className="flex items-start gap-2 text-xs md:text-sm">
                                  <div className="w-1.5 h-1.5 rounded-full bg-primary shrink-0 mt-1.5" />
                                  <span className="text-foreground/90 leading-relaxed break-words">{bullet}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Add-ons Recommendations */}
                    {recommendations.recommendedAddons && recommendations.recommendedAddons.length > 0 && (
                      <div className="bg-background/90 backdrop-blur-sm rounded-xl p-3 md:p-4 mb-4 border border-primary/30 shadow-md">
                        <div className="space-y-3">
                          {recommendations.recommendedAddons.map((addon, addonIdx) => (
                            <div key={addonIdx} className="flex items-start gap-3">
                              <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center shrink-0">
                                <Package className="w-5 h-5 text-primary" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex flex-wrap items-center gap-2 mb-2">
                                  <h4 className="text-base font-semibold text-foreground">{addon.name}</h4>
                                  <Badge className="bg-gradient-to-r from-primary to-primary/70 text-primary-foreground border-0 shrink-0 text-xs">
                                    Recommended
                                  </Badge>
                                </div>
                                <div className="space-y-1">
                                  {addon.bullets?.map((bullet, idx) => (
                                    <div key={idx} className="flex items-start gap-2 text-xs md:text-sm">
                                      <div className="w-1.5 h-1.5 rounded-full bg-primary shrink-0 mt-1.5" />
                                      <span className="text-foreground/90 leading-relaxed break-words">{bullet}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Calculate actual incremental upgrade costs based on current selections */}
                    {(() => {
                      let upgradeTotal = 0;
                      const tripDays = getRentalDays();

                      // Vehicle: only count upgrade if AI recommends different vehicle than currently selected
                      const recommendedVeh = vehicles.find(v => v.id === recommendations.recommendedVehicle?.id);
                      const currentlySelectedVeh = vehicles.find(v => v.id === selectedVehicle);
                      const aiVehicleDifferent = recommendedVeh && recommendedVeh.id !== selectedVehicle;

                      let vehicleUpgradeCost = 0;
                      if (aiVehicleDifferent) {
                        // If user has selected something, show difference. If not selected yet, show upgrade from current vehicle
                        const fromPrice = currentlySelectedVeh ? convertToEUR(currentlySelectedVeh.price, currentlySelectedVeh.currency) : 0;
                        vehicleUpgradeCost = (convertToEUR(recommendedVeh.price, recommendedVeh.currency) - fromPrice) * tripDays;
                        upgradeTotal += vehicleUpgradeCost;
                      }

                      // Protection: only count if AI recommends different protection than currently selected
                      const recommendedProt = protections.find(p => p.id === recommendations.recommendedProtection?.id);
                      const currentlySelectedProt = protections.find(p => p.id === selectedProtection);
                      const aiProtectionDifferent = recommendedProt && recommendedProt.id !== selectedProtection;

                      let protectionUpgradeCost = 0;
                      if (aiProtectionDifferent) {
                        const fromPrice = currentlySelectedProt ? convertToEUR(currentlySelectedProt.price, currentlySelectedProt.currency) : 0;
                        protectionUpgradeCost = (convertToEUR(recommendedProt.price, recommendedProt.currency) - fromPrice) * tripDays;
                        upgradeTotal += protectionUpgradeCost;
                      }

                      // Add-ons: only count add-ons that aren't already selected
                      const aiRecommendedAddonIds = (recommendations.recommendedAddons || []).map(a => a.id);
                      const newAddonsOnly = aiRecommendedAddonIds.filter(id => !selectedAddons.includes(id));

                      const addonsUpgradeCost = newAddonsOnly.reduce((sum, addonId) => {
                        const addonData = addons.find(a => a.id === addonId);
                        return sum + (addonData ? convertToEUR(addonData.price, addonData.currency) * tripDays : 0);
                      }, 0);
                      upgradeTotal += addonsUpgradeCost;

                      // Calculate what the new total would be with AI recommendations
                      const currentTotal = parseFloat(calculateTotal);
                      const newTotal = currentTotal + upgradeTotal;

                      return (
                        <div className="mt-4 pt-4 border-t border-primary/30 space-y-3">
                          <div className="space-y-2">
                            {/* Vehicle upgrade cost */}
                            {aiVehicleDifferent && vehicleUpgradeCost !== 0 && recommendedVeh && (
                              <div className="flex justify-between items-center text-sm">
                                <span className="text-muted-foreground flex items-center gap-2">
                                  <Car className="w-4 h-4" />
                                  {currentlySelectedVeh ? `Upgrade to ${recommendedVeh.name}` : `${recommendedVeh.name} upgrade`}
                                </span>
                                <span className="font-medium text-foreground">
                                  +€{vehicleUpgradeCost.toFixed(2)}
                                </span>
                              </div>
                            )}

                            {/* Protection upgrade cost */}
                            {aiProtectionDifferent && protectionUpgradeCost !== 0 && recommendedProt && (
                              <div className="flex justify-between items-center text-sm">
                                <span className="text-muted-foreground flex items-center gap-2">
                                  <Shield className="w-4 h-4" />
                                  {currentlySelectedProt ? `Upgrade to ${recommendations.recommendedProtection?.name}` : recommendations.recommendedProtection?.name}
                                </span>
                                <span className="font-medium text-foreground">
                                  +€{protectionUpgradeCost.toFixed(2)}
                                </span>
                              </div>
                            )}

                            {/* New add-ons costs (only ones not already selected) */}
                            {newAddonsOnly.map((addonId) => {
                              const addon = recommendations.recommendedAddons?.find(a => a.id === addonId);
                              const addonData = addons.find(a => a.id === addonId);
                              if (!addonData || !addon) return null;
                              const cost = convertToEUR(addonData.price, addonData.currency) * tripDays;
                              return (
                                <div key={addonId} className="flex justify-between items-center text-sm">
                                  <span className="text-muted-foreground flex items-center gap-2">
                                    <Package className="w-4 h-4" />
                                    {addon.name}
                                  </span>
                                  <span className="font-medium text-foreground">
                                    +€{cost.toFixed(2)}
                                  </span>
                                </div>
                              );
                            })}

                            {/* Show message if all AI recommendations already selected */}
                            {upgradeTotal === 0 && (
                              <div className="text-sm text-muted-foreground text-center py-2">
                                ✓ You've already selected all AI recommendations
                              </div>
                            )}
                          </div>

                          {upgradeTotal > 0 && (
                            <>
                              <div className="pt-2 border-t border-border/50">
                                <div className="flex justify-between items-center">
                                  <span className="text-sm font-medium text-muted-foreground">Additional upgrade cost</span>
                                  <span className="text-lg font-semibold text-primary">€{upgradeTotal.toFixed(2)}</span>
                                </div>
                              </div>

                              <div className="pt-2 border-t border-primary/30">
                                <div className="flex justify-between items-center">
                                  <span className="text-base font-semibold text-foreground">New total</span>
                                  <span className="text-xl font-bold text-primary">
                                    €{newTotal.toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </Card>
              </motion.div>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
              </div>
            ) : (
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="vehicles">
                    <Car className="w-4 h-4 mr-2" />
                    Vehicles
                  </TabsTrigger>
                  <TabsTrigger value="protection">
                    <Shield className="w-4 h-4 mr-2" />
                    Protection
                  </TabsTrigger>
                  <TabsTrigger value="addons">
                    <Package className="w-4 h-4 mr-2" />
                    Add-ons
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="vehicles" className="space-y-3 mt-6">
                  {Array.isArray(vehicles) && vehicles.length > 0 ? (
                    vehicles
                      .filter(vehicle => vehicle.id !== currentVehicle?.id) // Remove default vehicle from list
                      .map((vehicle) => {
                        const isAIRecommended = recommendations?.recommendedVehicle?.id === vehicle.id;
                        const isSelected = selectedVehicle === vehicle.id;

                        return (
                          <Card
                            key={vehicle.id}
                            className={`p-3 md:p-4 cursor-pointer transition-all hover:shadow-md relative ${isSelected
                              ? 'border-primary ring-2 ring-primary bg-primary/5'
                              : isAIRecommended
                                ? 'border-border bg-gradient-to-br from-primary/10 to-background'
                                : 'hover:border-primary/50'
                              }`}
                            onClick={() => handleSelectVehicle(vehicle.id)}
                          >
                            {isAIRecommended && (
                              <>
                                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-2xl animate-pulse pointer-events-none" />
                                <div className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/5 to-transparent animate-shimmer pointer-events-none" />
                              </>
                            )}

                            <div className="flex gap-3 relative z-10">
                              {vehicle.image && (
                                <div className={`w-20 h-16 sm:w-24 sm:h-20 md:w-32 md:h-24 flex-shrink-0 bg-muted rounded overflow-hidden ${isAIRecommended ? 'ring-2 ring-primary/30' : ''}`}>
                                  <img
                                    src={vehicle.image}
                                    alt={vehicle.name}
                                    className="w-full h-full object-contain"
                                  />
                                </div>
                              )}

                              <div className="flex-1 min-w-0">
                                <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-2 mb-2">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                                      <h3 className="text-sm md:text-base font-bold text-foreground break-words">{vehicle.name}</h3>
                                      {isAIRecommended && (
                                        <motion.div
                                          animate={{ scale: [1, 1.05, 1] }}
                                          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                                        >
                                          <Badge className="bg-gradient-to-r from-primary to-primary/70 text-primary-foreground text-xs h-5 px-1.5 shadow-md shrink-0">
                                            <Sparkles className="w-3 h-3 mr-0.5 animate-pulse" />
                                            AI Pick
                                          </Badge>
                                        </motion.div>
                                      )}
                                      {vehicle.discountPercentage > 0 && (
                                        <Badge variant="destructive" className="text-xs h-5 shrink-0">-{vehicle.discountPercentage}%</Badge>
                                      )}
                                      {vehicle.isNewCar && (
                                        <Badge variant="secondary" className="text-xs h-5 shrink-0">New</Badge>
                                      )}
                                    </div>
                                    <div className="flex items-center gap-2 text-xs text-muted-foreground flex-wrap">
                                      <span className="flex items-center gap-1 shrink-0">
                                        <Users className="w-3 h-3" />
                                        {vehicle.passengersCount}
                                      </span>
                                      {vehicle.bagsCount > 0 && (
                                        <span className="flex items-center gap-1 shrink-0">
                                          <Luggage className="w-3 h-3" />
                                          {vehicle.bagsCount}
                                        </span>
                                      )}
                                      <span className="truncate">{vehicle.transmissionType}</span>
                                    </div>
                                  </div>

                                  <div className="text-left sm:text-right shrink-0">
                                    <p className="text-sm md:text-base font-bold text-primary">
                                      <span className="text-xs md:text-sm font-normal text-muted-foreground">{getRentalDays()}d × </span>
                                      €{convertToEUR(vehicle.price || 0, vehicle.currency).toFixed(2)}
                                      <span className="text-xs font-normal text-muted-foreground"> = €{(convertToEUR(vehicle.price || 0, vehicle.currency) * getRentalDays()).toFixed(2)}</span>
                                    </p>
                                  </div>
                                </div>

                                {vehicle.features && vehicle.features.length > 0 && (
                                  <div className="flex flex-wrap gap-1">
                                    {vehicle.features.slice(0, 3).map((feature, idx) => (
                                      <Badge key={idx} variant="outline" className="text-xs py-0 h-5">
                                        {feature}
                                      </Badge>
                                    ))}
                                    {vehicle.features.length > 3 && (
                                      <Badge variant="outline" className="text-xs py-0 h-5">
                                        +{vehicle.features.length - 3}
                                      </Badge>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>
                          </Card>
                        );
                      })
                  ) : (
                    <p className="text-center text-muted-foreground py-8 text-sm">No vehicle options available</p>
                  )}
                </TabsContent>

                <TabsContent value="protection" className="space-y-3 mt-6">
                  {Array.isArray(protections) && protections.length > 0 ? (
                    protections.map((protection) => {
                      const isAIRecommended = recommendations?.recommendedProtection?.id === protection.id;

                      return (
                        <Card
                          key={protection.id}
                          className={`p-3 md:p-4 cursor-pointer transition-all hover:shadow-md relative ${selectedProtection === protection.id
                            ? 'border-primary ring-2 ring-primary bg-primary/5'
                            : isAIRecommended
                              ? 'border-border bg-gradient-to-br from-primary/10 to-background'
                              : 'hover:border-primary/50'
                            }`}
                          onClick={() => handleSelectProtection(protection.id)}
                        >
                          {isAIRecommended && (
                            <>
                              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-2xl animate-pulse pointer-events-none" />
                              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/5 to-transparent animate-shimmer pointer-events-none" />
                            </>
                          )}

                          <div className="flex justify-between items-start gap-3 mb-3 relative z-10">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                                <h3 className="text-sm md:text-base font-bold text-foreground">{protection.name}</h3>
                                {isAIRecommended && (
                                  <motion.div
                                    animate={{ scale: [1, 1.05, 1] }}
                                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                                  >
                                    <Badge className="bg-gradient-to-r from-primary to-primary/70 text-primary-foreground text-xs h-5 px-1.5 shadow-md">
                                      <Sparkles className="w-3 h-3 mr-0.5 animate-pulse" />
                                      AI Pick
                                    </Badge>
                                  </motion.div>
                                )}
                                {protection.ratingStars > 0 && (
                                  <div className="flex items-center gap-0.5">
                                    {Array.from({ length: protection.ratingStars }).map((_, i) => (
                                      <Star key={i} className="w-3 h-3 fill-primary text-primary" />
                                    ))}
                                  </div>
                                )}
                              </div>
                              {protection.deductible !== undefined && (
                                <p className="text-xs text-muted-foreground">
                                  Deductible: {protection.deductible === 0 ? 'None' : `${protection.currency || '€'}${protection.deductible}`}
                                </p>
                              )}
                            </div>

                            <div className="text-right shrink-0">
                              <p className="text-base md:text-lg font-bold text-primary">
                                <span className="text-sm font-normal text-muted-foreground">{getRentalDays()}d × </span>
                                €{convertToEUR(protection.price || 0, protection.currency).toFixed(2)}
                                <span className="text-xs font-normal text-muted-foreground"> = €{(convertToEUR(protection.price || 0, protection.currency) * getRentalDays()).toFixed(2)}</span>
                              </p>
                            </div>
                          </div>

                          {protection.coverageDetails && protection.coverageDetails.length > 0 && (
                            <div className="grid gap-1.5 relative z-10">
                              {protection.coverageDetails.slice(0, 3).map((detail, idx) => (
                                <div key={idx} className="flex items-start gap-2 text-xs">
                                  <Shield className="w-3 h-3 text-primary shrink-0 mt-0.5" />
                                  <span className="text-muted-foreground">{detail.title}</span>
                                </div>
                              ))}
                              {protection.coverageDetails.length > 3 && (
                                <p className="text-xs text-muted-foreground pl-5">
                                  +{protection.coverageDetails.length - 3} more
                                </p>
                              )}
                            </div>
                          )}
                        </Card>
                      );
                    })
                  ) : (
                    <p className="text-center text-muted-foreground py-8 text-sm">No protection options available</p>
                  )}
                </TabsContent>

                <TabsContent value="addons" className="grid sm:grid-cols-2 gap-3 mt-6">
                  {Array.isArray(addons) && addons.length > 0 ? (
                    addons.map((addon) => {
                      const isSelected = selectedAddons.includes(addon.id);
                      const aiAddon = recommendations?.recommendedAddons?.find(a => a.id === addon.id);
                      const isAIRecommended = !!aiAddon;

                      return (
                        <Card
                          key={addon.id}
                          className={`p-3 cursor-pointer transition-all hover:shadow-md relative ${isSelected
                            ? 'border-primary ring-2 ring-primary bg-primary/5'
                            : isAIRecommended
                              ? 'border-border bg-gradient-to-br from-primary/10 to-background'
                              : 'hover:border-primary/50'
                            }`}
                          onClick={() => handleToggleAddon(addon.id)}
                        >
                          {isAIRecommended && (
                            <>
                              <div className="absolute top-0 right-0 w-24 h-24 bg-primary/20 rounded-full blur-xl animate-pulse pointer-events-none" />
                              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-primary/5 to-transparent animate-shimmer pointer-events-none" />
                            </>
                          )}

                          <div className="space-y-2 relative z-10">
                            <div className="flex items-start gap-2">
                              {addon.iconUrl && (
                                <div className={`w-8 h-8 flex-shrink-0 rounded bg-muted flex items-center justify-center ${isAIRecommended ? 'ring-2 ring-primary/30' : ''}`}>
                                  <img
                                    src={addon.iconUrl}
                                    alt={addon.name}
                                    className="w-5 h-5 object-contain"
                                  />
                                </div>
                              )}

                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5 mb-1">
                                  <h3 className="text-sm font-semibold text-foreground truncate">{addon.name}</h3>
                                  {isAIRecommended && (
                                    <motion.div
                                      animate={{ scale: [1, 1.05, 1] }}
                                      transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                                    >
                                      <Badge className="bg-gradient-to-r from-primary to-primary/70 text-primary-foreground text-xs h-5 px-1.5 shadow-md shrink-0">
                                        <Sparkles className="w-3 h-3 animate-pulse" />
                                      </Badge>
                                    </motion.div>
                                  )}
                                </div>
                                <p className="text-sm font-bold text-primary">
                                  <span className="text-xs font-normal text-muted-foreground">{getRentalDays()}d × </span>
                                  €{convertToEUR(addon.price || 0, addon.currency).toFixed(2)}
                                  <span className="text-xs font-normal text-muted-foreground"> = €{(convertToEUR(addon.price || 0, addon.currency) * getRentalDays()).toFixed(2)}</span>
                                </p>
                              </div>
                            </div>

                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {addon.description}
                            </p>
                          </div>
                        </Card>
                      );
                    })
                  ) : (
                    <p className="text-center text-muted-foreground py-8 text-sm col-span-2">No add-ons available</p>
                  )}
                </TabsContent>
              </Tabs>
            )}
          </div>

          {/* Summary Sidebar */}
          <div className="md:col-span-1">
            <Card className="p-4 md:p-6 space-y-4 md:space-y-6 md:sticky md:top-20">
              <div>
                <h3 className="text-base md:text-lg font-bold text-foreground mb-4">Booking summary</h3>

                <div className="space-y-3 text-xs md:text-sm">
                  <div className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-muted-foreground">Pick-up</p>
                      <p className="font-medium break-words">{booking.pickup_location}</p>
                    </div>
                  </div>

                  <div className="flex items-start gap-2">
                    <Calendar className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-muted-foreground">Dates</p>
                      <p className="font-medium break-words">
                        {booking.pickup_date ? new Date(booking.pickup_date).toLocaleDateString() : 'N/A'}
                        {' to '}
                        {booking.return_date ? new Date(booking.return_date).toLocaleDateString() : 'N/A'}
                        <span className="text-xs text-muted-foreground ml-1">({getRentalDays()} days)</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-border">
                <div className="space-y-2 text-xs md:text-sm">
                  <div className="flex justify-between gap-2">
                    <span className="text-muted-foreground">Base price</span>
                    <span className="font-medium shrink-0">€{(booking.base_price || 0).toFixed(2)}</span>
                  </div>

                  {selectedVehicle && currentVehicle?.id !== selectedVehicle && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Vehicle upgrade</span>
                      <span className="font-medium shrink-0">
                        +€{(() => {
                          const veh = vehicles.find(v => v.id === selectedVehicle);
                          return veh ? (convertToEUR(veh.price, veh.currency) * getRentalDays()).toFixed(2) : '0.00';
                        })()}
                      </span>
                    </div>
                  )}

                  {selectedProtection && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Protection</span>
                      <span className="font-medium shrink-0">
                        +€{(() => {
                          const prot = protections.find(p => p.id === selectedProtection);
                          return prot ? (convertToEUR(prot.price, prot.currency) * getRentalDays()).toFixed(2) : '0.00';
                        })()}
                      </span>
                    </div>
                  )}

                  {selectedAddons.length > 0 && (
                    <div className="flex justify-between gap-2">
                      <span className="text-muted-foreground">Add-ons ({selectedAddons.length})</span>
                      <span className="font-medium shrink-0">
                        +€{selectedAddons.reduce((sum, id) => {
                          const addon = addons.find(a => a.id === id);
                          return sum + (addon ? (convertToEUR(addon.price, addon.currency) * getRentalDays()) : 0);
                        }, 0).toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex justify-between items-center pt-4 border-t border-border mt-4">
                  <span className="text-base md:text-lg font-bold">Total</span>
                  <span className="text-xl md:text-2xl font-bold text-primary">€{calculateTotal}</span>
                </div>
              </div>

              <Button
                onClick={handleCompleteBooking}
                size="lg"
                className="w-full text-sm md:text-base"
                disabled={completing}
              >
                {completing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 md:h-5 md:w-5 animate-spin" />
                    Completing...
                  </>
                ) : (
                  <>
                    Confirm booking
                    <ArrowRight className="ml-2 h-4 w-4 md:h-5 md:w-5" />
                  </>
                )}
              </Button>
            </Card>
          </div>
        </div>
      </div>

      <TripDetailsDialog
        open={showTripDetails}
        onOpenChange={setShowTripDetails}
        onSave={handleSaveTripDetails}
        initialDetails={{
        }}
      />
    </div>
  );
};

export default Booking;
