import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Loader2, Square, ArrowLeft, MessageSquare, Mic } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useConversation } from "@elevenlabs/react";
import { ScrollArea } from "@/components/ui/scroll-area";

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
  selected_vehicle?: any;
  selected_protection?: any;
  selected_addons?: any[];
  total_price?: number;
}

interface TranscriptMessage {
  id: string;
  role: 'agent' | 'user';
  message: string;
  timestamp: Date;
}

const Agent = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();

  // Booking state
  const [bookingId, setBookingId] = useState<string>(searchParams.get('id') || '');
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(false);
  const [sessionStarted, setSessionStarted] = useState(false);

  // Transcript state
  const [transcripts, setTranscripts] = useState<TranscriptMessage[]>([]);
  const [showTranscript, setShowTranscript] = useState(true);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll transcript to bottom
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts]);

  // ElevenLabs conversation
  const conversation = useConversation({
    onConnect: () => {
      console.log('✅ Connected to ElevenLabs');
    },
    onDisconnect: () => {
      console.log('❌ Disconnected from ElevenLabs');
      setSessionStarted(false);
    },
    onMessage: (props: { message: string; source: 'user' | 'ai' }) => {
      console.log('📨 Message received:', JSON.stringify(props));

      const role = props.source === 'ai' ? 'agent' : 'user';

      // Only add messages that have actual content (not empty, not just dots/ellipsis)
      const cleanMessage = props.message?.trim() || '';
      const isValidMessage = cleanMessage.length > 0 &&
        cleanMessage !== '...' &&
        cleanMessage !== '…' &&
        !cleanMessage.match(/^\.+$/);

      if (isValidMessage) {
        console.log(`${role === 'agent' ? '🤖' : '👤'} ${role} said:`, cleanMessage);
        setTranscripts(prev => [...prev, {
          id: Date.now().toString(),
          role: role,
          message: cleanMessage,
          timestamp: new Date(),
        }]);
      } else {
        console.log(`Skipping empty/interim message from ${role}:`, props.message);
      }
    },
    onDebug: (props: any) => {
      console.log('🔍 Debug event:', JSON.stringify(props));
    },
    onModeChange: (props: { mode: 'speaking' | 'listening' }) => {
      console.log('🎤 Mode changed:', props.mode);
    },
    onError: (error) => {
      console.error('❌ Conversation error:', error);
      toast({
        title: "Voice Error",
        description: String(error),
        variant: "destructive",
      });
    },
  });

  // Load booking data on mount or redirect to home if no ID
  useEffect(() => {
    const id = searchParams.get('id');
    if (id) {
      setBookingId(id);
      fetchBookingData(id);
    } else {
      // No booking ID provided, redirect to home page
      navigate('/');
    }
  }, [searchParams, navigate]);

  const fetchBookingData = async (id: string) => {
    setLoading(true);
    console.log('Fetching booking data for ID:', id);

    try {
      // Fetch booking details from local Python backend
      // Note: Vite proxy should handle /api -> http://localhost:8000/api
      const response = await fetch(`/api/booking/${id}`);

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`API error: ${response.status}`, errorText);
        throw new Error(`Failed to load booking: ${response.statusText}`);
      }

      const bookingData = await response.json();
      console.log('API response:', bookingData);

      // Transform Python backend response to match expected frontend format if needed
      // Python backend returns the booking object directly
      const fetchedBooking = bookingData;

      if (!fetchedBooking) {
        throw new Error('No booking data returned');
      }

      // Ensure booking_id is set (Python backend uses booking_id field)
      const bookingToUse = {
        ...fetchedBooking,
        booking_id: fetchedBooking.booking_id || id,
        id: fetchedBooking.id || id,
      };

      setBooking(bookingToUse);
      console.log('Booking set:', bookingToUse);

      toast({
        title: "Booking loaded!",
        description: `Click 'Start Conversation' to begin`,
      });
    } catch (error: any) {
      console.error('Error fetching booking:', error);
      const errorMessage = error?.message || 'Failed to load booking data';
      toast({
        title: "Error",
        description: errorMessage,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const startConversation = async () => {
    try {
      console.log('Starting conversation with booking:', booking);
      console.log('Booking ID to pass:', booking?.booking_id);

      // Check if microphone API is available (Safari requires HTTPS for getUserMedia)
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const isHTTPS = window.location.protocol === 'https:';
        toast({
          title: "Microphone Not Available",
          description: isHTTPS
            ? "Your browser doesn't support microphone access."
            : "Voice features require HTTPS. Please use a secure connection or try Chrome/Firefox.",
          variant: "destructive",
        });
        return;
      }

      // Request microphone permission explicitly before starting conversation
      console.log('Requesting microphone permission...');
      let micStream;
      try {
        micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        console.log('✅ Microphone permission granted');

        // Release the stream immediately - ElevenLabs will request it again
        micStream.getTracks().forEach(track => track.stop());
      } catch (micError: any) {
        console.error('❌ Microphone permission denied:', micError);

        let errorDescription = "Microphone access was denied. Please check your browser settings and allow microphone access for this site.";

        if (micError.name === 'NotAllowedError') {
          errorDescription = "Microphone permission denied. Click the 🔒 or ⓘ icon in your browser's address bar to allow microphone access.";
        } else if (micError.name === 'NotFoundError') {
          errorDescription = "No microphone detected. Please connect a microphone and try again.";
        } else if (micError.name === 'NotReadableError') {
          errorDescription = "Microphone is already in use by another application. Please close other apps using the microphone.";
        }

        toast({
          title: "Microphone Permission Required",
          description: errorDescription,
          variant: "destructive",
        });
        return;
      }

      const agentId = import.meta.env.VITE_ELEVENLABS_AGENT_ID as string;
      if (!agentId) {
        throw new Error('ElevenLabs Agent ID is missing in configuration');
      }

      const sessionConfig = {
        agentId: agentId,
        connectionType: "webrtc" as const,
        clientTools: {
          navigateToBooking: {
            description: 'Navigate the customer to the full booking page where they can see vehicles, protections, and add-ons visually. Call this when they want to see options or browse the UI.',
            parameters: {
              type: 'object',
              properties: {
                tab: {
                  type: 'string',
                  description: 'Which tab to open: "vehicles", "protection", or "addons". Defaults to "vehicles".',
                },
              },
            },
            handler: async ({ tab }: { tab?: string }) => {
              console.log('🔧 navigateToBooking called with tab:', tab);
              const tabParam = tab ? `&tab=${tab}` : '';
              navigate(`/booking?id=${booking?.booking_id}${tabParam}&from=agent`);
              return { success: true, message: `Navigated to booking page${tab ? ` (${tab} tab)` : ''}` };
            },
          },
          assignVehicle: {
            description: 'Assign a specific vehicle to the customer\'s booking. Use this when the customer wants to select or change their vehicle.',
            parameters: {
              type: 'object',
              properties: {
                vehicleId: {
                  type: 'string',
                  description: 'The ID of the vehicle to assign (e.g., "FDMR", "EDMR")',
                },
                vehicleName: {
                  type: 'string',
                  description: 'The name of the vehicle for confirmation (e.g., "Volkswagen T-Cross")',
                },
              },
              required: ['vehicleId'],
            },
            handler: async ({ vehicleId, vehicleName }: { vehicleId: string; vehicleName?: string }) => {
              console.log('🔧 assignVehicle called:', vehicleId, vehicleName);

              try {
                const response = await fetch(`/api/booking/${booking?.booking_id}/assign/vehicle?item_id=${vehicleId}`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' }
                });

                if (!response.ok) {
                  const errorText = await response.text();
                  throw new Error(`Failed to assign vehicle: ${errorText}`);
                }

                toast({
                  title: 'Vehicle Selected!',
                  description: `${vehicleName || 'Vehicle'} has been added to your booking.`,
                });

                return { success: true, message: `Successfully assigned ${vehicleName || 'vehicle'} to booking` };
              } catch (error: any) {
                console.error('❌ Error assigning vehicle:', error);
                const errorMsg = error?.message || 'Failed to assign vehicle';

                toast({
                  title: 'Error',
                  description: errorMsg,
                  variant: 'destructive',
                });

                return { success: false, message: errorMsg };
              }
            },
          },
          assignProtection: {
            description: 'Assign a protection package to the customer\'s booking. Use this when the customer wants to add or change their protection coverage.',
            parameters: {
              type: 'object',
              properties: {
                protectionId: {
                  type: 'string',
                  description: 'The ID of the protection package to assign',
                },
                protectionName: {
                  type: 'string',
                  description: 'The name of the protection package for confirmation',
                },
              },
              required: ['protectionId'],
            },
            handler: async ({ protectionId, protectionName }: { protectionId: string; protectionName?: string }) => {
              console.log('🔧 assignProtection called:', protectionId, protectionName);

              try {
                const response = await fetch(`/api/booking/${booking?.booking_id}/assign/protection?item_id=${protectionId}`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' }
                });

                if (!response.ok) {
                  const errorText = await response.text();
                  throw new Error(`Failed to assign protection: ${errorText}`);
                }

                toast({
                  title: 'Protection Added!',
                  description: `${protectionName || 'Protection package'} has been added to your booking.`,
                });

                return { success: true, message: `Successfully assigned ${protectionName || 'protection'} to booking` };
              } catch (error: any) {
                console.error('❌ Error assigning protection:', error);
                const errorMsg = error?.message || 'Failed to assign protection';

                toast({
                  title: 'Error',
                  description: errorMsg,
                  variant: 'destructive',
                });

                return { success: false, message: errorMsg };
              }
            },
          },
          assignAddon: {
            description: 'Assign an add-on (extra) to the customer\'s booking. Use this when the customer wants to add optional extras like GPS, child seat, etc.',
            parameters: {
              type: 'object',
              properties: {
                addonId: {
                  type: 'string',
                  description: 'The ID of the add-on to assign',
                },
                addonName: {
                  type: 'string',
                  description: 'The name of the add-on for confirmation',
                },
              },
              required: ['addonId'],
            },
            handler: async ({ addonId, addonName }: { addonId: string; addonName?: string }) => {
              console.log('🔧 assignAddon called:', addonId, addonName);

              try {
                const response = await fetch(`/api/booking/${booking?.booking_id}/assign/addon?item_id=${addonId}`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' }
                });

                if (!response.ok) {
                  const errorText = await response.text();
                  throw new Error(`Failed to assign add-on: ${errorText}`);
                }

                toast({
                  title: 'Add-on Selected!',
                  description: `${addonName || 'Add-on'} has been added to your booking.`,
                });

                return { success: true, message: `Successfully assigned ${addonName || 'add-on'} to booking` };
              } catch (error: any) {
                console.error('❌ Error assigning add-on:', error);
                const errorMsg = error?.message || 'Failed to assign add-on';

                toast({
                  title: 'Error',
                  description: errorMsg,
                  variant: 'destructive',
                });

                return { success: false, message: errorMsg };
              }
            },
          },
          completeBooking: {
            description: 'Complete the booking after the customer has confirmed all their selections (vehicle, protection, and add-ons). This will show them a confirmation screen with their final booking details and car control features.',
            parameters: {
              type: 'object',
              properties: {},
            },
            handler: async () => {
              console.log('🔧 completeBooking called for booking:', booking?.booking_id);

              try {
                // Fetch latest booking data to ensure we have current selections
                console.log('📡 Fetching latest booking data...');
                const fetchResponse = await fetch(`/api/booking/${booking?.booking_id}`);

                if (!fetchResponse.ok) {
                  throw new Error('Failed to fetch booking data');
                }

                const latestBooking = await fetchResponse.json();
                console.log('✅ Latest booking data:', {
                  booking_id: latestBooking?.booking_id,
                  status: latestBooking?.status,
                  has_vehicle: !!latestBooking?.selected_vehicle_data,
                  has_protection: !!latestBooking?.selected_protection_data,
                });

                // Complete the booking via Python backend
                // Note: We need to implement a completion endpoint in Python or just update status
                // Assuming we can just update the status for now, or call a complete endpoint
                // Let's check if there is a complete endpoint in booking.py. 
                // If not, we might need to create one.
                // For now, let's assume we update the booking status to 'confirmed'

                console.log('📡 Completing booking...');
                const completeResponse = await fetch(`/api/booking/${booking?.booking_id}/complete`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    selected_vehicle_data: latestBooking?.selected_vehicle_data,
                    selected_protection_data: latestBooking?.selected_protection_data,
                    selected_addons: latestBooking?.selected_addons || [],
                    total_price: latestBooking?.total_price,
                  })
                });

                if (!completeResponse.ok) {
                  const errorText = await completeResponse.text();
                  throw new Error(`Failed to complete booking: ${errorText}`);
                }

                const completeData = await completeResponse.json();

                console.log('✅ Booking completed!', completeData);

                toast({
                  title: 'Booking Completed!',
                  description: 'Your booking has been finalized successfully.',
                });

                // Navigate to confirmation page with booking data
                console.log('🚀 Navigating to confirmation page');
                navigate('/confirmation', {
                  state: {
                    booking: completeData,
                    fromAgent: true,
                  },
                });

                return { success: true, message: 'Booking completed successfully!' };
              } catch (error: any) {
                console.error('❌ Exception in completeBooking:', error);
                const errorMsg = error?.message || 'An unexpected error occurred';

                toast({
                  title: 'Error',
                  description: errorMsg,
                  variant: 'destructive',
                });

                return { success: false, message: errorMsg };
              }
            },
          },
        },
        dynamicVariables: {
          booking_id: booking?.booking_id || '',
          customer_name: booking?.customer_name || '',
          customer_email: booking?.customer_email || '',
          vehicle_category: booking?.vehicle_category || '',
          pickup_location: booking?.pickup_location || '',
          pickup_date: booking?.pickup_date || '',
          return_location: booking?.return_location || '',
          return_date: booking?.return_date || '',
          base_price: booking?.base_price?.toString() || '',
          currency: booking?.currency || 'EUR',
        }
      };

      console.log('Session config:', JSON.stringify(sessionConfig, null, 2));

      await conversation.startSession(sessionConfig);

      setSessionStarted(true);
      console.log('Session started successfully with booking ID:', booking?.booking_id);
    } catch (error: any) {
      console.error('Error starting conversation:', error);
      toast({
        title: "Connection Error",
        description: error?.message || "Failed to connect",
        variant: "destructive",
      });
    }
  };


  const handleStopConversation = async () => {
    try {
      console.log('Stopping conversation, status:', conversation.status);
      if (conversation.status === 'connected' || conversation.status === 'connecting') {
        await conversation.endSession();
      }
      setSessionStarted(false);
      setTranscripts([]);
      toast({
        title: "Conversation ended",
        description: "The voice session has been stopped",
      });
    } catch (error) {
      console.error('Error stopping conversation:', error);
      setSessionStarted(false);
    }
  };

  const handleNavigateBack = async () => {
    if (conversation.status === 'connected' || conversation.status === 'connecting') {
      try {
        await conversation.endSession();
      } catch (error) {
        console.error('Error ending session:', error);
      }
    }
    setSessionStarted(false);
    navigate(`/?id=${bookingId}`);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (conversation.status === 'connected' || conversation.status === 'connecting') {
        conversation.endSession().catch(console.error);
      }
    };
  }, []);

  // Get orb state based on conversation status
  const getOrbState = () => {
    if (conversation.status === 'connected') {
      if (conversation.isSpeaking) return 'speaking';
      return 'listening';
    }
    return 'idle';
  };

  const orbState = getOrbState();

  return (
    <div className="min-h-screen bg-sixt-dark flex items-center justify-center p-4 relative">
      {/* Loading State */}
      {loading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <Loader2 className="w-16 h-16 animate-spin text-sixt-orange" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </motion.div>
      )}

      {/* Orb - Centered and animated */}
      {booking && !loading && (
        <div className="flex flex-col items-center justify-center gap-8">
          {/* Booking ID Badge */}
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            className="px-4 py-2 bg-sixt-surface/30 border border-sixt-orange/20 rounded-full"
          >
            <p className="text-xs text-muted-foreground">
              Booking: <span className="text-sixt-orange font-mono font-semibold">{booking.booking_id}</span>
            </p>
          </motion.div>

          {/* Orb Visualization */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5 }}
            className="relative flex items-center justify-center"
          >
            {/* Outer glow rings */}
            <AnimatePresence>
              {orbState === 'listening' && (
                <>
                  <motion.div
                    initial={{ scale: 1, opacity: 0.5 }}
                    animate={{ scale: 1.5, opacity: 0 }}
                    exit={{ scale: 1, opacity: 0 }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeOut" }}
                    className="absolute w-64 h-64 rounded-full bg-sixt-orange/20"
                  />
                  <motion.div
                    initial={{ scale: 1, opacity: 0.5 }}
                    animate={{ scale: 1.5, opacity: 0 }}
                    exit={{ scale: 1, opacity: 0 }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeOut", delay: 0.5 }}
                    className="absolute w-64 h-64 rounded-full bg-sixt-orange/20"
                  />
                </>
              )}
            </AnimatePresence>

            {/* Main orb */}
            <motion.div
              animate={{
                scale: orbState === 'speaking' ? [1, 1.1, 1] : 1,
                boxShadow: orbState === 'speaking'
                  ? ['0 0 40px rgba(255, 121, 0, 0.6)', '0 0 60px rgba(255, 121, 0, 0.8)', '0 0 40px rgba(255, 121, 0, 0.6)']
                  : orbState === 'listening'
                    ? '0 0 50px rgba(255, 121, 0, 0.5)'
                    : '0 0 30px rgba(255, 121, 0, 0.3)',
              }}
              transition={{
                scale: { duration: 0.5, repeat: orbState === 'speaking' ? Infinity : 0 },
                boxShadow: { duration: 0.5, repeat: orbState === 'speaking' ? Infinity : 0 },
              }}
              className="relative w-48 h-48 rounded-full bg-gradient-to-br from-sixt-orange to-orange-600 flex items-center justify-center cursor-pointer"
              onClick={() => {
                // Allow clicking orb to start when not connected
                if (conversation.status === 'disconnected' && !sessionStarted) {
                  startConversation();
                }
              }}
            >
              {/* Inner gradient */}
              <div className="absolute inset-4 rounded-full bg-gradient-to-br from-orange-400 to-sixt-orange opacity-60" />

              {/* Center highlight */}
              <div className="absolute inset-8 rounded-full bg-gradient-to-br from-white/40 to-transparent" />
            </motion.div>
          </motion.div>

          {/* Status text */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3, delay: 0.2 }}
            className="text-center"
          >
            <p className="text-sm font-medium text-foreground">
              {orbState === 'speaking' && 'Max is speaking...'}
              {orbState === 'listening' && 'Listening...'}
              {orbState === 'idle' && conversation.status === 'disconnected' && 'Ready to start'}
              {orbState === 'idle' && conversation.status === 'connecting' && 'Connecting...'}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {conversation.status === 'connected' ? 'Voice assistant ready' :
                conversation.status === 'connecting' ? 'Starting conversation...' :
                  'Click "Start Conversation" to begin'}
            </p>
          </motion.div>

          {/* Control Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.3 }}
            className="flex gap-3"
          >
            <Button
              variant="outline"
              onClick={handleNavigateBack}
              className="border-border/40 hover:bg-sixt-surface/50"
            >
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to UI
            </Button>
            {conversation.status === 'disconnected' && !sessionStarted && (
              <Button
                onClick={startConversation}
                className="bg-sixt-orange hover:bg-sixt-orange/90"
              >
                <Mic className="w-4 h-4 mr-2" />
                Start Conversation
              </Button>
            )}
            {conversation.status === 'connected' && (
              <Button
                variant="destructive"
                onClick={handleStopConversation}
                className="bg-red-600 hover:bg-red-700"
              >
                <Square className="w-4 h-4 mr-2" />
                Stop
              </Button>
            )}
          </motion.div>
        </div>
      )}

      {/* Transcript Panel - Fixed position on right side */}
      {booking && !loading && showTranscript && transcripts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 20 }}
          transition={{ duration: 0.3 }}
          className="fixed right-4 top-4 bottom-4 w-80 max-w-[90vw] md:w-96"
        >
          <Card className="h-full bg-sixt-surface/90 backdrop-blur border-border/20 flex flex-col">
            {/* Header */}
            <div className="p-4 border-b border-border/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-sixt-orange" />
                <h3 className="font-semibold text-foreground">Conversation</h3>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowTranscript(false)}
                className="h-8 w-8 p-0"
              >
                <Square className="w-4 h-4" />
              </Button>
            </div>

            {/* Transcript Messages */}
            <ScrollArea className="flex-1 p-4">
              <div className="space-y-4">
                {transcripts.map((transcript) => (
                  <motion.div
                    key={transcript.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className={`flex ${transcript.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-lg p-3 ${transcript.role === 'agent'
                        ? 'bg-sixt-orange/10 border border-sixt-orange/20'
                        : 'bg-sixt-surface border border-border/40'
                        }`}
                    >
                      <p className="text-xs text-muted-foreground mb-1">
                        {transcript.role === 'agent' ? 'Max' : 'You'}
                      </p>
                      <p className="text-sm text-foreground leading-relaxed">
                        {transcript.message}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {transcript.timestamp.toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </p>
                    </div>
                  </motion.div>
                ))}
                <div ref={transcriptEndRef} />
              </div>
            </ScrollArea>
          </Card>
        </motion.div>
      )}

      {/* Toggle Transcript Button - Show when hidden */}
      {booking && !loading && !showTranscript && transcripts.length > 0 && (
        <motion.div
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="fixed right-4 top-4"
        >
          <Button
            onClick={() => setShowTranscript(true)}
            className="bg-sixt-orange hover:bg-sixt-orange/90"
          >
            <MessageSquare className="w-4 h-4 mr-2" />
            Show Transcript
          </Button>
        </motion.div>
      )}
    </div>
  );
};

export default Agent;
