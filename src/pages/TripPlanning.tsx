import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { Car, MapPin, Calendar, Shield, Package, ArrowLeft, X, Navigation, Phone, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { WeatherWidget } from "@/components/WeatherWidget";

interface POI {
  name: string;
  address: string;
  coordinates: [number, number];
  type: 'restaurant' | 'gas_station';
}

const TripPlanning = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<mapboxgl.Map | null>(null);
  const [mapboxToken, setMapboxToken] = useState<string>("");
  const [selectedPOI, setSelectedPOI] = useState<POI | null>(null);
  
  const booking = location.state?.booking;

  useEffect(() => {
    const fetchMapboxToken = async () => {
      const { data } = await supabase.functions.invoke('get-mapbox-token');
      if (data?.token) {
        setMapboxToken(data.token);
      }
    };
    fetchMapboxToken();
  }, []);

  useEffect(() => {
    if (!mapContainer.current || !mapboxToken || !booking?.pickup_location) return;

    mapboxgl.accessToken = mapboxToken;
    
    // Geocode the pickup location to get coordinates
    const geocodeLocation = async () => {
      try {
        const response = await fetch(
          `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(booking.pickup_location)}.json?access_token=${mapboxToken}&limit=1`
        );
        const data = await response.json();
        
        if (data.features && data.features.length > 0) {
          const [lng, lat] = data.features[0].center;
          
          map.current = new mapboxgl.Map({
            container: mapContainer.current!,
            style: 'mapbox://styles/mapbox/dark-v11',
            center: [lng, lat],
            zoom: 13,
          });

          // Add navigation controls
          map.current.addControl(new mapboxgl.NavigationControl(), 'top-right');

          // Fetch and display POIs
          const fetchPOIs = async () => {
            try {
              console.log('Fetching POIs for location:', { lng, lat });
              
              const { data: poisData, error } = await supabase.functions.invoke('get-pois', {
                body: { location: { lng, lat } }
              });

              console.log('POI response:', { poisData, error });

              if (error) {
                console.error('Error fetching POIs:', error);
                return;
              }

              if (!poisData) {
                console.error('No POI data received');
                return;
              }

              console.log('Restaurants:', poisData.restaurants?.length || 0);
              console.log('Gas stations:', poisData.gasStations?.length || 0);

              // Add restaurant markers
              poisData?.restaurants?.forEach((poi: any) => {
                console.log('Adding restaurant marker:', poi.name);
                const el = document.createElement('div');
                el.innerHTML = '🍴';
                el.style.fontSize = '24px';
                el.style.cursor = 'pointer';
                el.onclick = () => setSelectedPOI(poi);

                new mapboxgl.Marker({ element: el })
                  .setLngLat(poi.coordinates)
                  .addTo(map.current!);
              });

              // Add gas station markers
              poisData?.gasStations?.forEach((poi: any) => {
                console.log('Adding gas station marker:', poi.name);
                const el = document.createElement('div');
                el.innerHTML = '⛽';
                el.style.fontSize = '24px';
                el.style.cursor = 'pointer';
                el.onclick = () => setSelectedPOI(poi);

                new mapboxgl.Marker({ element: el })
                  .setLngLat(poi.coordinates)
                  .addTo(map.current!);
              });
            } catch (error) {
              console.error('Error in fetchPOIs:', error);
            }
          };

          fetchPOIs();
        }
      } catch (error) {
        console.error('Error geocoding location:', error);
      }
    };

    geocodeLocation();

    return () => {
      map.current?.remove();
    };
  }, [mapboxToken, booking?.pickup_location]);

  if (!booking) {
    setTimeout(() => navigate('/'), 100);
    return null;
  }

  const rentalDays = booking.pickup_date && booking.return_date
    ? Math.ceil((new Date(booking.return_date).getTime() - new Date(booking.pickup_date).getTime()) / (1000 * 60 * 60 * 24))
    : 0;

  // Calculate total price including all selected items
  const calculateTotalPrice = () => {
    let total = booking.base_price || 0;

    // Add vehicle upgrade cost if different from base
    if (booking.selected_vehicle_data?.price && rentalDays > 0) {
      // Only add upgrade cost, not replace the base price
      const vehicleUpgradeCost = booking.selected_vehicle_data.price * rentalDays;
      total += vehicleUpgradeCost;
    }

    // Add protection price
    if (booking.selected_protection_data?.price && rentalDays > 0) {
      // Convert USD to EUR (0.92 rate)
      const protectionPriceEUR = booking.selected_protection_data.currency === 'USD' 
        ? booking.selected_protection_data.price * 0.92 
        : booking.selected_protection_data.price;
      total += protectionPriceEUR * rentalDays;
    }

    // Add addons prices
    if (booking.selected_addons && Array.isArray(booking.selected_addons)) {
      booking.selected_addons.forEach((addon: any) => {
        if (addon.price && rentalDays > 0) {
          // Convert USD to EUR (0.92 rate)
          const addonPriceEUR = addon.currency === 'USD' 
            ? addon.price * 0.92 
            : addon.price;
          total += addonPriceEUR * rentalDays;
        }
      });
    }

    return total;
  };

  const totalPrice = calculateTotalPrice();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border/40 bg-background/95 backdrop-blur sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3 md:py-4">
          <div className="flex items-center justify-between gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate('/')}
              className="shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div className="flex items-center gap-2 md:gap-3 flex-1 min-w-0">
              <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Car className="w-4 h-4 md:w-5 md:h-5 text-primary" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base md:text-lg font-semibold text-foreground truncate">SIXT Sense</h1>
                <p className="text-xs text-muted-foreground hidden sm:block">Your quick check-in</p>
              </div>
            </div>
            <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 shrink-0 text-xs">
              Confirmed
            </Badge>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="container mx-auto px-4 py-6 max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-6"
        >
          {/* Booking Summary */}
          <Card className="p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h2 className="text-2xl font-bold text-foreground mb-1">Your Trip</h2>
                <p className="text-sm text-muted-foreground">
                  Booking ID: {booking.booking_id}
                </p>
              </div>
              <div className="text-right space-y-2">
                <div className="space-y-1 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Base vehicle:</span>
                    <span>€{(booking.base_price || 0).toFixed(2)}</span>
                  </div>
                  {booking.selected_vehicle_data?.price > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Vehicle upgrade:</span>
                      <span>€{(booking.selected_vehicle_data.price * rentalDays).toFixed(2)}</span>
                    </div>
                  )}
                  {booking.selected_protection_data && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Protection:</span>
                      <span>€{((booking.selected_protection_data.currency === 'USD' ? booking.selected_protection_data.price * 0.92 : booking.selected_protection_data.price) * rentalDays).toFixed(2)}</span>
                    </div>
                  )}
                  {booking.selected_addons && Array.isArray(booking.selected_addons) && booking.selected_addons.length > 0 && (
                    <div className="flex justify-between text-muted-foreground">
                      <span>Add-ons:</span>
                      <span>€{booking.selected_addons.reduce((sum: any, addon: any) => {
                        const priceEUR = addon.currency === 'USD' ? addon.price * 0.92 : addon.price;
                        return sum + (priceEUR || 0) * rentalDays;
                      }, 0).toFixed(2)}</span>
                    </div>
                  )}
                </div>
                <div className="pt-2 border-t border-border/50">
                  <p className="text-sm text-muted-foreground">Total</p>
                  <p className="text-3xl font-bold text-primary">
                    €{totalPrice.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4 mb-6">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MapPin className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Pick-up</p>
                    <p className="text-sm font-medium text-foreground">{booking.pickup_location}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Pick-up Date</p>
                    <p className="text-sm font-medium text-foreground">
                      {booking.pickup_date ? new Date(booking.pickup_date).toLocaleDateString() : 'N/A'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <MapPin className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Return</p>
                    <p className="text-sm font-medium text-foreground">
                      {booking.return_location || booking.pickup_location}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <p className="text-xs text-muted-foreground">Return Date</p>
                    <p className="text-sm font-medium text-foreground">
                      {booking.return_date ? new Date(booking.return_date).toLocaleDateString() : 'N/A'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {rentalDays > 0 && (
              <div className="flex items-center gap-2 p-3 bg-primary/5 rounded-lg border border-primary/10">
                <Calendar className="w-4 h-4 text-primary" />
                <p className="text-sm text-foreground">
                  <span className="font-semibold">{rentalDays} day{rentalDays > 1 ? 's' : ''}</span> rental period
                </p>
              </div>
            )}

            {/* Selected Items */}
            {(booking.selected_vehicle_data || booking.selected_protection_data || (booking.selected_addons && booking.selected_addons.length > 0)) && (
              <div className="grid md:grid-cols-3 gap-4 mt-6 pt-6 border-t border-border">
                {booking.selected_vehicle_data && (
                  <div className="flex items-start gap-3">
                    <Car className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">Vehicle</p>
                      <p className="text-sm font-medium text-foreground">
                        {booking.selected_vehicle_data.name}
                      </p>
                    </div>
                  </div>
                )}
                
                {booking.selected_protection_data && (
                  <div className="flex items-start gap-3">
                    <Shield className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">Protection</p>
                      <p className="text-sm font-medium text-foreground">
                        {booking.selected_protection_data.name}
                      </p>
                    </div>
                  </div>
                )}
                
                {booking.selected_addons && booking.selected_addons.length > 0 && (
                  <div className="flex items-start gap-3">
                    <Package className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs text-muted-foreground">Add-ons</p>
                      <div className="flex flex-wrap gap-1 mt-1">
                        {booking.selected_addons.map((addon: any, idx: number) => (
                          <Badge key={idx} variant="secondary" className="text-xs">
                            {addon.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Weather Widget */}
          <WeatherWidget 
            location={booking.pickup_location}
            startDate={booking.pickup_date}
            endDate={booking.return_date}
          />

          {/* Map */}
          <Card className="overflow-hidden">
            <div className="p-4 border-b border-border">
              <h3 className="text-lg font-semibold text-foreground">Explore Your Destination</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Discover restaurants and gas stations near {booking.pickup_location}
              </p>
            </div>
            <div className="relative w-full" style={{ height: '500px' }}>
              {!mapboxToken && (
                <div className="absolute inset-0 flex items-center justify-center bg-muted">
                  <p className="text-muted-foreground">Loading map...</p>
                </div>
              )}
              <div ref={mapContainer} className="absolute inset-0 w-full h-full" />
              
              {/* POI Details Panel */}
              <AnimatePresence>
                {selectedPOI && (
                  <motion.div
                    initial={{ x: 300, opacity: 0 }}
                    animate={{ x: 0, opacity: 1 }}
                    exit={{ x: 300, opacity: 0 }}
                    transition={{ type: "spring", damping: 20 }}
                    className="absolute right-4 top-4 bottom-4 w-80 bg-background border border-border rounded-lg shadow-lg overflow-hidden z-10"
                  >
                    <div className="flex items-center justify-between p-4 border-b border-border bg-muted/50">
                      <h4 className="font-semibold text-foreground flex items-center gap-2">
                        <span className="text-2xl">{selectedPOI.type === 'restaurant' ? '🍴' : '⛽'}</span>
                        {selectedPOI.type === 'restaurant' ? 'Restaurant' : 'Gas Station'}
                      </h4>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setSelectedPOI(null)}
                        className="h-8 w-8"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                    
                    <div className="p-4 space-y-4 overflow-y-auto max-h-[calc(100%-64px)]">
                      <div>
                        <h5 className="text-lg font-semibold text-foreground mb-1">
                          {selectedPOI.name}
                        </h5>
                        <div className="flex items-start gap-2 text-sm text-muted-foreground">
                          <MapPin className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{selectedPOI.address}</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => {
                            const [lng, lat] = selectedPOI.coordinates;
                            window.open(`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`, '_blank');
                          }}
                        >
                          <Navigation className="w-4 h-4 mr-2" />
                          Directions
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => {
                            const [lng, lat] = selectedPOI.coordinates;
                            window.open(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`, '_blank');
                          }}
                        >
                          <MapPin className="w-4 h-4 mr-2" />
                          View on Map
                        </Button>
                      </div>

                      {selectedPOI.type === 'restaurant' && (
                        <div className="p-3 bg-muted/50 rounded-lg">
                          <p className="text-xs text-muted-foreground mb-2">Common amenities</p>
                          <div className="flex flex-wrap gap-2">
                            <Badge variant="secondary" className="text-xs">Dine-in</Badge>
                            <Badge variant="secondary" className="text-xs">Takeaway</Badge>
                          </div>
                        </div>
                      )}

                      {selectedPOI.type === 'gas_station' && (
                        <div className="p-3 bg-muted/50 rounded-lg">
                          <p className="text-xs text-muted-foreground mb-2">Services</p>
                          <div className="flex flex-wrap gap-2">
                            <Badge variant="secondary" className="text-xs">Fuel</Badge>
                            <Badge variant="secondary" className="text-xs">Shop</Badge>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Card>
        </motion.div>
      </div>
    </div>
  );
};

export default TripPlanning;
