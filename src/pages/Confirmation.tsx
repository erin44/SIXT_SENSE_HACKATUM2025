import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle2, MapPin, Car, Calendar, Shield, Package, Zap, Lock, Unlock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

const Confirmation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const booking = location.state?.booking;
  const [isBlinking, setIsBlinking] = useState(false);
  const [isLocking, setIsLocking] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);

  if (!booking) {
    // Redirect to home if no booking data
    setTimeout(() => navigate('/'), 100);
    return null;
  }

  const handleBlink = async () => {
    setIsBlinking(true);
    try {
      const { error } = await supabase.functions.invoke('sixt-car-control', {
        body: {
          action: 'blink',
          bookingId: booking.booking_id
        }
      });

      if (error) throw error;

      toast({
        title: "Car Located!",
        description: "Your car's lights are blinking. Look for the flashing lights.",
      });
    } catch (error) {
      console.error('Error blinking car:', error);
      toast({
        title: "Note",
        description: "Car blink feature will be available when you arrive at the location.",
      });
    } finally {
      setTimeout(() => setIsBlinking(false), 3000);
    }
  };

  const handleLock = async () => {
    setIsLocking(true);
    try {
      const { error } = await supabase.functions.invoke('sixt-car-control', {
        body: {
          action: 'lock',
          bookingId: booking.booking_id
        }
      });

      if (error) throw error;

      toast({
        title: "Car Locked!",
        description: "Your vehicle has been securely locked.",
      });
    } catch (error) {
      console.error('Error locking car:', error);
      toast({
        title: "Error",
        description: "Unable to lock the car. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLocking(false);
    }
  };

  const handleUnlock = async () => {
    setIsUnlocking(true);
    try {
      const { error } = await supabase.functions.invoke('sixt-car-control', {
        body: {
          action: 'unlock',
          bookingId: booking.booking_id
        }
      });

      if (error) throw error;

      toast({
        title: "Car Unlocked!",
        description: "Your vehicle is now unlocked and ready to use.",
      });
    } catch (error) {
      console.error('Error unlocking car:', error);
      toast({
        title: "Error",
        description: "Unable to unlock the car. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsUnlocking(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/40 bg-background/95 backdrop-blur">
        <div className="container mx-auto px-4 py-3 md:py-4">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 md:gap-3 hover:opacity-80 transition-opacity"
          >
            <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Car className="w-4 h-4 md:w-5 md:h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-base md:text-lg font-semibold text-foreground">SIXT Sense</h1>
              <p className="text-xs text-muted-foreground">All set!</p>
            </div>
          </button>
        </div>
      </header>

      {/* Content */}
      <div className="container mx-auto px-4 py-8 max-w-3xl">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="space-y-8"
        >
          <div className="text-center space-y-3 md:space-y-4">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
              className="inline-flex"
            >
              <CheckCircle2 className="w-16 h-16 md:w-20 md:h-20 text-primary" />
            </motion.div>
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">Booking confirmed!</h2>
            <p className="text-muted-foreground text-base md:text-lg">
              Your reservation has been successfully updated
            </p>
            <Badge variant="outline" className="text-xs md:text-sm">
              Booking ID: {booking.booking_id}
            </Badge>
          </div>

          <Card className="p-6 space-y-6">
            <div className="space-y-4">
              {/* Booking Details */}
              <div className="pb-4 border-b border-border">
                <h3 className="text-lg font-semibold text-foreground mb-3">Booking Details</h3>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm text-muted-foreground">Pick-up Location</p>
                      <p className="text-base font-medium text-foreground">
                        {booking.pickup_location || 'N/A'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Calendar className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm text-muted-foreground">Pick-up Date</p>
                      <p className="text-base font-medium text-foreground">
                        {booking.pickup_date
                          ? new Date(booking.pickup_date).toLocaleDateString()
                          : 'N/A'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <MapPin className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm text-muted-foreground">Return Location</p>
                      <p className="text-base font-medium text-foreground">
                        {booking.return_location || booking.pickup_location || 'N/A'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <Calendar className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm text-muted-foreground">Return Date</p>
                      <p className="text-base font-medium text-foreground">
                        {booking.return_date
                          ? new Date(booking.return_date).toLocaleDateString()
                          : 'N/A'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Selected Items */}
              {(booking.selected_vehicle_data || booking.selected_protection_data || (booking.selected_addons && booking.selected_addons.length > 0)) && (
                <div className="pb-4 border-b border-border">
                  <h3 className="text-lg font-semibold text-foreground mb-3">Your Selections</h3>
                  <div className="space-y-3">
                    {booking.selected_vehicle_data && (
                      <div className="flex items-start gap-3">
                        <Car className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm text-muted-foreground">Vehicle</p>
                          <p className="text-base font-medium text-foreground">
                            {booking.selected_vehicle_data.name || 'Selected Vehicle'}
                          </p>
                        </div>
                      </div>
                    )}

                    {booking.selected_protection_data && (
                      <div className="flex items-start gap-3">
                        <Shield className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm text-muted-foreground">Protection</p>
                          <p className="text-base font-medium text-foreground">
                            {booking.selected_protection_data.name || 'Selected Protection'}
                          </p>
                        </div>
                      </div>
                    )}

                    {booking.selected_addons && booking.selected_addons.length > 0 && (
                      <div className="flex items-start gap-3">
                        <Package className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm text-muted-foreground">Add-ons</p>
                          <div className="flex flex-wrap gap-2 mt-1">
                            {booking.selected_addons.map((addon: any, idx: number) => (
                              <Badge key={idx} variant="secondary">
                                {addon.name || `Add-on ${idx + 1}`}
                              </Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Total */}
              <div className="flex justify-between items-center pt-2">
                <span className="text-lg font-semibold text-foreground">Total</span>
                <span className="text-3xl font-bold text-primary">
                  €{(booking.total_price || booking.base_price || 0).toFixed(2)}
                </span>
              </div>
            </div>
          </Card>

          <div className="space-y-4">
            <Card className="p-4 bg-card/50">
              <h3 className="text-base font-semibold text-foreground mb-3">Car Controls</h3>
              <div className="grid grid-cols-2 gap-3 mb-3">
                <Button
                  onClick={handleUnlock}
                  size="lg"
                  disabled={isUnlocking}
                  variant="outline"
                  className="h-12"
                >
                  {isUnlocking ? (
                    <>
                      <Unlock className="mr-2 h-4 w-4 animate-pulse" />
                      Unlocking...
                    </>
                  ) : (
                    <>
                      <Unlock className="mr-2 h-4 w-4" />
                      Unlock
                    </>
                  )}
                </Button>

                <Button
                  onClick={handleLock}
                  size="lg"
                  disabled={isLocking}
                  variant="outline"
                  className="h-12"
                >
                  {isLocking ? (
                    <>
                      <Lock className="mr-2 h-4 w-4 animate-pulse" />
                      Locking...
                    </>
                  ) : (
                    <>
                      <Lock className="mr-2 h-4 w-4" />
                      Lock
                    </>
                  )}
                </Button>
              </div>

              <Button
                onClick={handleBlink}
                size="lg"
                disabled={isBlinking}
                className="w-full h-12"
              >
                {isBlinking ? (
                  <>
                    <Zap className="mr-2 h-4 w-4 animate-pulse" />
                    Blinking...
                  </>
                ) : (
                  <>
                    <Zap className="mr-2 h-4 w-4" />
                    Find My Car
                  </>
                )}
              </Button>

              <p className="text-center text-xs text-muted-foreground mt-3">
                Control your vehicle remotely when you arrive at the pickup location
              </p>
            </Card>

            <Button
              onClick={() => navigate('/')}
              variant="outline"
              size="lg"
              className="w-full"
            >
              Confirm New Booking
            </Button>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Confirmation;
