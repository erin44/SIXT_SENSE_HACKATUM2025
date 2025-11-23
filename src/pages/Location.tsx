import { motion } from "framer-motion";
import { Navigation, Phone, MapPin, CheckCircle2, Home } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

const Location = () => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-sixt-dark">
      {/* Header */}
      <div className="border-b border-border/10 bg-sixt-surface/50 backdrop-blur">
        <div className="container mx-auto px-4 py-4">
          <h1 className="text-xl font-bold">
            SIXT <span className="text-sixt-orange">Sense</span>
          </h1>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 py-8 max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-8"
        >
          <div className="text-center space-y-4">
            <motion.div
              animate={{
                scale: [1, 1.05, 1],
              }}
              transition={{
                duration: 2,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              className="inline-flex"
            >
              <MapPin className="w-20 h-20 text-sixt-orange" />
            </motion.div>
            <h2 className="text-3xl font-bold text-foreground">Your Car is Ready</h2>
            <p className="text-muted-foreground text-lg">
              Look for the flashing lights at your parking bay
            </p>
          </div>

          <Card className="p-6 bg-sixt-surface border-border/20">
            <div className="space-y-6">
              <div className="flex items-center gap-4 p-4 bg-sixt-orange/10 border border-sixt-orange/20 rounded-lg">
                <Navigation className="w-8 h-8 text-sixt-orange shrink-0" />
                <div>
                  <p className="text-sm text-muted-foreground">Walk to</p>
                  <p className="text-xl font-bold text-foreground">Level 2, Bay 47</p>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-sixt-orange shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">BMW 3 Series</p>
                    <p className="text-sm text-muted-foreground">License: M-AB 1234</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-sixt-orange shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">Comfort Bundle Active</p>
                    <p className="text-sm text-muted-foreground">
                      Full insurance & unlimited mileage
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-sixt-orange shrink-0 mt-0.5" />
                  <div>
                    <p className="font-medium text-foreground">Keys in Vehicle</p>
                    <p className="text-sm text-muted-foreground">
                      Unlock with your phone via SIXT app
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </Card>

          <div className="space-y-3">
            <Button
              size="lg"
              className="w-full h-14 text-lg bg-sixt-orange hover:bg-sixt-orange/90 text-white"
            >
              <Phone className="mr-2 h-5 w-5" />
              Unlock Car via App
            </Button>

            <Button
              onClick={() => navigate("/booking")}
              variant="outline"
              size="lg"
              className="w-full border-border/20 hover:bg-sixt-surface"
            >
              <Home className="mr-2 h-5 w-5" />
              Start New Booking
            </Button>

            <p className="text-center text-sm text-muted-foreground">
              Need help? Call support: <span className="text-sixt-orange">+49 89 66060</span>
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Location;
