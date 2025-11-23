import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BundleCard } from "@/components/BundleCard";
import { StepIndicator } from "@/components/StepIndicator";
import { Alert, AlertDescription } from "@/components/ui/alert";
import type { TripContext } from "@/types/trip";

const bundles = [
  {
    id: "keep",
    title: "Keep",
    price: "€0",
    features: [
      "Standard insurance",
      "Basic roadside assistance",
      "200km per day included",
    ],
  },
  {
    id: "smart",
    title: "Smart",
    price: "+€45",
    features: [
      "Full insurance coverage",
      "Premium roadside assistance",
      "Unlimited mileage",
      "Free GPS navigation",
    ],
  },
  {
    id: "premium",
    title: "Premium",
    price: "+€89",
    features: [
      "Zero deductible insurance",
      "Priority support 24/7",
      "Unlimited mileage",
      "Free GPS & child seat",
      "Free additional driver",
    ],
  },
];

const Bundles = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const tripContext = location.state?.tripContext as Partial<TripContext> | undefined;

  // Smart recommendation based on trip context
  const getRecommendedBundle = (): string => {
    if (!tripContext) return "smart";
    
    if (tripContext.riskTolerance === "premium" || 
        tripContext.route?.type === "mountain" ||
        tripContext.hasKids) {
      return "premium";
    }
    
    if (tripContext.riskTolerance === "budget" && 
        tripContext.route?.type === "city") {
      return "keep";
    }
    
    return "smart";
  };

  const recommendedBundleId = getRecommendedBundle();
  const recommendedIndex = bundles.findIndex(b => b.id === recommendedBundleId);
  const [selectedBundle, setSelectedBundle] = useState(recommendedIndex >= 0 ? recommendedIndex : 1);

  const getRecommendationReason = (): string | null => {
    if (!tripContext) return null;
    
    const reasons: string[] = [];
    
    if (tripContext.route?.type === "mountain") {
      reasons.push("Mountain driving requires extra protection");
    }
    if (tripContext.hasKids) {
      reasons.push("Family travel benefits from premium coverage");
    }
    if (tripContext.luggage && (tripContext.luggage.big + tripContext.luggage.cabin) > 4) {
      reasons.push("More luggage means higher vehicle value");
    }
    if (tripContext.purpose === "business") {
      reasons.push("Business trips need reliable coverage");
    }
    if (tripContext.riskTolerance === "premium") {
      reasons.push("You prefer maximum peace of mind");
    }
    
    return reasons.length > 0 ? reasons.join(". ") + "." : null;
  };

  return (
    <div className="min-h-screen bg-sixt-dark">
      {/* Header */}
      <div className="border-b border-border/10 bg-sixt-surface/50 backdrop-blur">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold">
            SIXT <span className="text-sixt-orange">Sense</span>
          </h1>
          <StepIndicator currentStep={2} totalSteps={3} />
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 py-8 max-w-5xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-8"
        >
          <div className="text-center space-y-2">
            <h2 className="text-3xl font-bold text-foreground">Choose Your Bundle</h2>
            <p className="text-muted-foreground">
              {tripContext 
                ? "Based on your trip, here's what we recommend"
                : "Select the protection that suits you best"}
            </p>
          </div>

          {tripContext && getRecommendationReason() && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <Alert className="bg-sixt-orange/10 border-sixt-orange/20">
                <Sparkles className="h-4 w-4 text-sixt-orange" />
                <AlertDescription className="text-foreground">
                  <strong>Smart Recommendation:</strong> {getRecommendationReason()}
                </AlertDescription>
              </Alert>
            </motion.div>
          )}

          <div className="grid md:grid-cols-3 gap-6">
            {bundles.map((bundle, i) => (
              <BundleCard
                key={i}
                title={bundle.title}
                price={bundle.price}
                features={bundle.features}
                selected={selectedBundle === i}
                recommended={bundle.id === recommendedBundleId}
                onSelect={() => setSelectedBundle(i)}
                index={i}
              />
            ))}
          </div>

          <Button
            onClick={() => navigate("/confirmation")}
            size="lg"
            className="w-full h-14 text-lg bg-sixt-orange hover:bg-sixt-orange/90 text-white"
          >
            Continue to Confirmation
            <ArrowRight className="ml-2 h-5 w-5" />
          </Button>
        </motion.div>
      </div>
    </div>
  );
};

export default Bundles;
