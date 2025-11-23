import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Car, Loader2, Calendar, MapPin, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { format } from "date-fns";

const Index = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [bookingId, setBookingId] = useState("");
  const [loading, setLoading] = useState(false);
  const [showNotFoundHelp, setShowNotFoundHelp] = useState(false);
  const [storedBookings, setStoredBookings] = useState<any[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  useEffect(() => {
    fetchStoredBookings();

    // Subscribe to real-time booking changes
    const channel = supabase
      .channel('schema-db-changes')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'bookings'
        },
        () => {
          fetchStoredBookings();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchStoredBookings = async () => {
    setLoadingBookings(true);
    try {
      const { data, error } = await supabase
        .from('bookings')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;
      setStoredBookings(data || []);
    } catch (error) {
      console.error('Error fetching stored bookings:', error);
    } finally {
      setLoadingBookings(false);
    }
  };

  const handleBookingClick = (booking: any) => {
    if (booking.status === 'completed' || booking.status === 'confirmed') {
      navigate('/confirmation', { state: { booking } });
    } else {
      navigate('/booking?id=' + booking.booking_id, { state: { booking } });
    }
  };

  const handleFetchBooking = async (useVoiceAgent: boolean = false) => {
    if (!bookingId.trim()) {
      toast({
        title: "Error",
        description: "Please enter a booking ID",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    setShowNotFoundHelp(false);
    try {
      const { data, error } = await supabase.functions.invoke('sixt-booking', {
        body: {
          action: 'fetch',
          bookingId: bookingId.trim(),
        },
      });

      if (error) throw error;

      // Check for error in response data
      if (data?.error) {
        throw new Error(data.error);
      }

      if (data?.booking) {
        // Use existing DB record if available, otherwise store the fetched booking
        let bookingToUse = data.booking.existingDbRecord;

        if (!bookingToUse) {
          // Store the booking in database for the first time
          const { data: newBooking, error: insertError } = await supabase
            .from('bookings')
            .insert({
              booking_id: bookingId.trim(),
              customer_email: data.booking.customerEmail,
              customer_name: data.booking.customerName,
              vehicle_category: data.booking.vehicleCategory,
              pickup_location: data.booking.pickupLocation,
              pickup_date: data.booking.pickupDate,
              return_location: data.booking.returnLocation,
              return_date: data.booking.returnDate,
              base_price: data.booking.vehicleData?.price || data.booking.basePrice,
              currency: data.booking.vehicleData?.currency || data.booking.currency || 'EUR',
              status: 'pending',
              raw_booking_data: data.booking,
              selected_vehicle_data: data.booking.vehicleData,
              selected_vehicle_id: data.booking.vehicleData?.id,
            })
            .select()
            .single();

          if (insertError) throw insertError;
          bookingToUse = newBooking;
        }

        toast({
          title: "Booking Retrieved",
          description: "Your booking details have been loaded successfully.",
        });

        // Route based on user choice or booking status
        if (useVoiceAgent) {
          navigate('/agent?id=' + bookingToUse.booking_id);
        } else if (bookingToUse.status === 'completed' || bookingToUse.status === 'confirmed') {
          navigate('/confirmation', { state: { booking: bookingToUse } });
        } else {
          navigate('/booking?id=' + bookingToUse.booking_id, { state: { booking: bookingToUse } });
        }
      } else {
        throw new Error('No booking data received from SIXT');
      }
    } catch (error) {
      console.error('Error fetching booking:', error);
      const errorMessage = error instanceof Error ? error.message : "Failed to retrieve booking. Please try again.";

      setShowNotFoundHelp(true);

      toast({
        title: "Booking Not Found",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
        <div className="container mx-auto px-3 md:px-4 py-3 md:py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-primary/10 flex items-center justify-center">
              <Car className="w-4 h-4 md:w-5 md:h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-base md:text-lg font-semibold text-foreground">SIXT Sense</h1>
              <p className="text-[10px] md:text-xs text-muted-foreground">Your quick check-in</p>
            </div>
          </div>
        </div>
      </header>

      {/* Main Section */}
      <main className="flex-1 flex items-center justify-center px-3 md:px-4 py-8 md:py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="max-w-2xl w-full space-y-6 md:space-y-8"
        >
          <Tabs defaultValue="lookup" className="w-full">
            <TabsList className="grid w-full grid-cols-2 h-10 md:h-11">
              <TabsTrigger value="lookup" className="text-xs md:text-sm">Enter Booking ID</TabsTrigger>
              <TabsTrigger value="stored" className="text-xs md:text-sm">My Bookings</TabsTrigger>
            </TabsList>

            <TabsContent value="lookup" className="space-y-8 mt-8">
          <div className="text-center space-y-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, duration: 0.5 }}
              className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 mb-6"
            >
              <Car className="w-10 h-10 text-primary" />
            </motion.div>

            <h2 className="text-3xl md:text-4xl font-bold text-foreground tracking-tight">
              Quick check-in
            </h2>
            
            <p className="text-lg text-muted-foreground">
              Enter your booking ID to check in and grab your keys
            </p>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.5 }}
            className="space-y-4"
          >
            <Input
              placeholder="Enter booking ID (e.g., BK123456)"
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleFetchBooking(false)}
              className="h-12 text-lg"
              disabled={loading}
            />

            <div className="grid grid-cols-2 gap-3">
              <Button
                size="lg"
                variant="outline"
                onClick={() => handleFetchBooking(false)}
                className="h-12"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <Car className="mr-2 h-5 w-5" />
                    Manual
                  </>
                )}
              </Button>
              <Button
                size="lg"
                onClick={() => handleFetchBooking(true)}
                className="h-12"
                disabled={loading}
              >
                {loading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <>
                    <Mic className="mr-2 h-5 w-5" />
                    Voice Agent
                  </>
                )}
              </Button>
            </div>

            {showNotFoundHelp && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-6 p-4 rounded-lg border border-border/50 bg-muted/30"
              >
                <p className="text-sm text-muted-foreground text-center mb-3">
                  Don't have a booking yet?
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => window.open('https://www.sixt.de', '_blank')}
                >
                  Create a Booking on SIXT
                </Button>
              </motion.div>
            )}
          </motion.div>
            </TabsContent>

            <TabsContent value="stored" className="mt-6 md:mt-8">
              <div className="text-center mb-4 md:mb-6">
                <h2 className="text-xl md:text-2xl font-bold text-foreground">
                  Your Bookings
                </h2>
                <p className="text-sm md:text-base text-muted-foreground mt-1 md:mt-2">
                  Previously retrieved bookings
                </p>
              </div>

              {loadingBookings ? (
                <div className="flex justify-center py-12">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : storedBookings.length === 0 ? (
                <Card className="border-dashed">
                  <CardContent className="flex flex-col items-center justify-center py-12">
                    <Car className="h-12 w-12 text-muted-foreground mb-4" />
                    <p className="text-sm md:text-base text-muted-foreground text-center px-4">
                      No bookings found. Enter a booking ID to get started.
                    </p>
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {storedBookings.map((booking) => (
                    <motion.div
                      key={booking.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      whileHover={{ scale: 1.01 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Card
                        className="cursor-pointer hover:border-primary/50 transition-colors"
                        onClick={() => handleBookingClick(booking)}
                      >
                        <CardContent className="p-3 md:p-4">
                          {/* Mobile Layout: Vertical Stack */}
                          <div className="flex flex-col sm:hidden space-y-3">
                            {/* Top Row: ID and Status */}
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-sm text-foreground">
                                {booking.booking_id}
                              </span>
                              <span className={`text-xs px-2 py-0.5 rounded-full ${
                                booking.status === 'confirmed' || booking.status === 'completed'
                                  ? 'bg-green-500/10 text-green-500'
                                  : 'bg-yellow-500/10 text-yellow-500'
                              }`}>
                                {booking.status || 'pending'}
                              </span>
                            </div>

                            {/* Vehicle Image and Category */}
                            <div className="flex items-center gap-3">
                              <div className="flex-shrink-0 w-20 h-16 rounded-lg bg-muted/50 flex items-center justify-center overflow-hidden">
                                {booking.selected_vehicle_data?.image ? (
                                  <img
                                    src={booking.selected_vehicle_data.image}
                                    alt={booking.vehicle_category || 'Vehicle'}
                                    className="w-full h-full object-contain"
                                  />
                                ) : (
                                  <Car className="h-8 w-8 text-muted-foreground" />
                                )}
                              </div>
                              {booking.vehicle_category && (
                                <p className="text-sm font-medium text-foreground flex-1">
                                  {booking.vehicle_category}
                                </p>
                              )}
                            </div>

                            {/* Dates and Location */}
                            <div className="flex flex-col gap-2 text-xs text-muted-foreground">
                              {booking.pickup_date && (
                                <div className="flex items-center gap-1.5">
                                  <Calendar className="h-3 w-3 flex-shrink-0" />
                                  <span>
                                    {format(new Date(booking.pickup_date), 'MMM d, yyyy')}
                                  </span>
                                </div>
                              )}
                              {booking.pickup_location && (
                                <div className="flex items-center gap-1.5">
                                  <MapPin className="h-3 w-3 flex-shrink-0" />
                                  <span className="truncate">
                                    {booking.pickup_location}
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Price with Breakdown */}
                            {booking.total_price ? (
                              <div className="pt-2 border-t border-border/50 space-y-1">
                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                  <span>Vehicle</span>
                                  <span>€{booking.base_price || 0}</span>
                                </div>
                                {booking.selected_protection_data && (
                                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                                    <span>Protection</span>
                                    <span>€{(booking.selected_protection_data.price * ((booking.pickup_date && booking.return_date) ? Math.ceil((new Date(booking.return_date).getTime() - new Date(booking.pickup_date).getTime()) / (1000 * 60 * 60 * 24)) : 1)).toFixed(0)}</span>
                                  </div>
                                )}
                                {booking.selected_addons && Array.isArray(booking.selected_addons) && booking.selected_addons.length > 0 && (
                                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                                    <span>Add-ons</span>
                                    <span>€{booking.selected_addons.reduce((sum: number, addon: any) => sum + (addon.price || 0) * ((booking.pickup_date && booking.return_date) ? Math.ceil((new Date(booking.return_date).getTime() - new Date(booking.pickup_date).getTime()) / (1000 * 60 * 60 * 24)) : 1), 0).toFixed(0)}</span>
                                  </div>
                                )}
                                <div className="flex items-baseline justify-between pt-1 border-t border-border/30">
                                  <span className="text-xs font-medium text-foreground">Total</span>
                                  <span className="font-semibold text-base text-foreground">
                                    €{booking.total_price}
                                  </span>
                                </div>
                              </div>
                            ) : null}
                          </div>

                          {/* Desktop/Tablet Layout: Horizontal */}
                          <div className="hidden sm:flex gap-4">
                            {/* Vehicle Image */}
                            <div className="flex-shrink-0 w-24 h-20 rounded-lg bg-muted/50 flex items-center justify-center overflow-hidden">
                              {booking.selected_vehicle_data?.image ? (
                                <img
                                  src={booking.selected_vehicle_data.image}
                                  alt={booking.vehicle_category || 'Vehicle'}
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                <Car className="h-10 w-10 text-muted-foreground" />
                              )}
                            </div>

                            {/* Booking Details */}
                            <div className="flex-1 min-w-0 space-y-2">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-foreground">
                                  {booking.booking_id}
                                </span>
                                <span className={`text-xs px-2 py-0.5 rounded-full ${
                                  booking.status === 'confirmed' || booking.status === 'completed'
                                    ? 'bg-green-500/10 text-green-500'
                                    : 'bg-yellow-500/10 text-yellow-500'
                                }`}>
                                  {booking.status || 'pending'}
                                </span>
                              </div>
                              
                              {booking.vehicle_category && (
                                <p className="text-sm font-medium text-foreground">
                                  {booking.vehicle_category}
                                </p>
                              )}

                              <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                                {booking.pickup_date && (
                                  <div className="flex items-center gap-1">
                                    <Calendar className="h-3 w-3" />
                                    <span>
                                      {format(new Date(booking.pickup_date), 'MMM d, yyyy')}
                                    </span>
                                  </div>
                                )}
                                {booking.pickup_location && (
                                  <div className="flex items-center gap-1">
                                    <MapPin className="h-3 w-3" />
                                    <span className="truncate max-w-[200px]">
                                      {booking.pickup_location}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Price */}
                            {booking.total_price && (
                              <div className="flex-shrink-0 text-right space-y-0.5">
                                <p className="text-xs text-muted-foreground">Vehicle: €{booking.base_price || 0}</p>
                                {booking.selected_protection_data && (
                                  <p className="text-xs text-muted-foreground">
                                    Protection: €{(booking.selected_protection_data.price * ((booking.pickup_date && booking.return_date) ? Math.ceil((new Date(booking.return_date).getTime() - new Date(booking.pickup_date).getTime()) / (1000 * 60 * 60 * 24)) : 1)).toFixed(0)}
                                  </p>
                                )}
                                {booking.selected_addons && Array.isArray(booking.selected_addons) && booking.selected_addons.length > 0 && (
                                  <p className="text-xs text-muted-foreground">
                                    Add-ons: €{booking.selected_addons.reduce((sum: number, addon: any) => sum + (addon.price || 0) * ((booking.pickup_date && booking.return_date) ? Math.ceil((new Date(booking.return_date).getTime() - new Date(booking.pickup_date).getTime()) / (1000 * 60 * 60 * 24)) : 1), 0).toFixed(0)}
                                  </p>
                                )}
                                <div className="pt-1 border-t border-border/30">
                                  <p className="font-semibold text-foreground">
                                    €{booking.total_price}
                                  </p>
                                  <p className="text-xs text-muted-foreground">total</p>
                                </div>
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    </motion.div>
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </motion.div>
      </main>
    </div>
  );
};

export default Index;
