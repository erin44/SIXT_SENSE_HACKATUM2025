import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, Target, Mountain, Briefcase, Heart, Baby, Sparkles, Zap, Crown, DollarSign } from "lucide-react";

interface TripDetails {
  trip_purpose?: string;
  number_of_travelers?: number;
  planned_activities?: string[];
  special_requirements?: string;
  budget_preference?: 'budget' | 'standard' | 'premium' | 'luxury';
  driving_experience?: 'beginner' | 'comfortable' | 'experienced';
  additional_notes?: string;
}

interface TripDetailsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (details: TripDetails) => void;
  initialDetails?: TripDetails;
}

const purposeOptions = [
  { value: 'business', label: 'Business', icon: Briefcase },
  { value: 'leisure', label: 'Leisure', icon: Target },
  { value: 'family', label: 'Family vacation', icon: Users },
  { value: 'romantic', label: 'Romantic getaway', icon: Heart },
];

const cargoOptions = [
  'Light luggage only', 'Standard suitcases', 'Sports equipment (skis, bikes)', 
  'Beach gear', 'Golf clubs', 'Shopping bags', 'Strollers/baby gear', 'Work equipment'
];

const destinationOptions = [
  'City center only', 'Suburbs and outskirts', 'Mountain roads', 
  'Coastal highways', 'Long highway drives', 'Mixed terrain', 'Remote areas'
];

const tripEnhancers = [
  'Want to save time on tolls',
  'Need WiFi for work/navigation',
  'Want someone to share driving',
  'Interested in premium vehicle features'
];

const budgetOptions = [
  { value: 'budget', label: 'Budget-friendly', icon: DollarSign, color: 'bg-green-500' },
  { value: 'standard', label: 'Standard', icon: Zap, color: 'bg-blue-500' },
  { value: 'premium', label: 'Premium', icon: Sparkles, color: 'bg-purple-500' },
  { value: 'luxury', label: 'Luxury', icon: Crown, color: 'bg-amber-500' },
];

const experienceOptions = [
  { value: 'beginner', label: 'New to driving', description: 'I prefer easy routes' },
  { value: 'comfortable', label: 'Comfortable driver', description: 'I can handle most roads' },
  { value: 'experienced', label: 'Very experienced', description: 'I love challenging drives' },
];

export const TripDetailsDialog = ({ open, onOpenChange, onSave, initialDetails }: TripDetailsDialogProps) => {
  const [details, setDetails] = useState<TripDetails>({});
  const [selectedActivities, setSelectedActivities] = useState<string[]>([]);

  // Only populate when booking data is loaded
  useEffect(() => {
    if (initialDetails && Object.keys(initialDetails).length > 0) {
      setDetails(initialDetails);
      setSelectedActivities(initialDetails.planned_activities || []);
    }
  }, [initialDetails]);

  const handleSave = () => {
    onSave({
      ...details,
      planned_activities: selectedActivities,
    });
    onOpenChange(false);
  };

  const toggleActivity = (activity: string) => {
    setSelectedActivities(prev =>
      prev.includes(activity)
        ? prev.filter(a => a !== activity)
        : [...prev, activity]
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-4 sm:p-6">
        <DialogHeader>
          <DialogTitle className="text-xl sm:text-2xl">Get better recommendations</DialogTitle>
          <DialogDescription className="text-sm sm:text-base">
            Tell us what matters most to you so we can suggest the perfect upgrades for your trip
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 sm:space-y-6 py-2 sm:py-4">
          {/* Trip Purpose - Keep for context */}
          <div className="space-y-2 sm:space-y-3">
            <Label className="text-sm sm:text-base font-semibold">What type of trip is this?</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
              {purposeOptions.map(({ value, label, icon: Icon }) => (
                <Card
                  key={value}
                  className={`p-3 sm:p-4 cursor-pointer transition-all hover:shadow-md ${
                    details.trip_purpose === value
                      ? 'border-primary ring-2 ring-primary bg-primary/5'
                      : 'hover:border-primary/50'
                  }`}
                  onClick={() => setDetails({ ...details, trip_purpose: value })}
                >
                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
                    </div>
                    <span className="font-medium text-sm sm:text-base">{label}</span>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          {/* Number of Travelers - Keep for space needs */}
          <div className="space-y-2 sm:space-y-3">
            <Label className="text-sm sm:text-base font-semibold">How many people?</Label>
            <div className="flex flex-wrap gap-2">
              {[1, 2, 3, 4, 5, 6, 7, 8].map(num => (
                <Badge
                  key={num}
                  variant={details.number_of_travelers === num ? "default" : "outline"}
                  className="cursor-pointer text-sm sm:text-base py-2 px-3 sm:px-4 hover:bg-primary hover:text-primary-foreground transition-colors"
                  onClick={() => setDetails({ ...details, number_of_travelers: num })}
                >
                  {num}
                </Badge>
              ))}
            </div>
          </div>

          {/* Comfort Priority - Upsell focus */}
          <div className="space-y-2 sm:space-y-3">
            <Label className="text-sm sm:text-base font-semibold">What's most important for your comfort?</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
              {budgetOptions.map(({ value, label, icon: Icon }) => (
                <Card
                  key={value}
                  className={`p-3 sm:p-4 cursor-pointer transition-all hover:shadow-md ${
                    details.budget_preference === value
                      ? 'border-primary ring-2 ring-primary bg-primary/5'
                      : 'hover:border-primary/50'
                  }`}
                  onClick={() => setDetails({ ...details, budget_preference: value as 'budget' | 'standard' | 'premium' | 'luxury' })}
                >
                  <div className="flex items-center gap-2 sm:gap-3">
                    <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <Icon className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
                    </div>
                    <span className="font-medium text-sm sm:text-base">{label}</span>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          {/* Cargo/Luggage Needs */}
          <div className="space-y-2 sm:space-y-3">
            <Label className="text-sm sm:text-base font-semibold">How much cargo space do you need?</Label>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {cargoOptions.map(cargo => {
                const isSelected = selectedActivities.includes(cargo);
                return (
                  <Badge
                    key={cargo}
                    variant={isSelected ? "default" : "outline"}
                    className="cursor-pointer text-sm py-2 px-3 hover:bg-primary hover:text-primary-foreground transition-colors"
                    onClick={() => toggleActivity(cargo)}
                  >
                    {cargo}
                  </Badge>
                );
              })}
            </div>
          </div>

          {/* Destination Type */}
          <div className="space-y-2 sm:space-y-3">
            <Label className="text-sm sm:text-base font-semibold">What kind of roads will you be driving?</Label>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {destinationOptions.map(dest => {
                const isSelected = selectedActivities.includes(dest);
                return (
                  <Badge
                    key={dest}
                    variant={isSelected ? "default" : "outline"}
                    className="cursor-pointer text-sm py-2 px-3 hover:bg-primary hover:text-primary-foreground transition-colors"
                    onClick={() => toggleActivity(dest)}
                  >
                    {dest}
                  </Badge>
                );
              })}
            </div>
          </div>



          {/* Driving Experience - Upsell opportunities */}
          <div className="space-y-2 sm:space-y-3">
            <Label className="text-sm sm:text-base font-semibold">What's your driving experience?</Label>
            <div className="space-y-2">
              {experienceOptions.map(({ value, label, description }) => (
                <Card
                  key={value}
                  className={`p-3 sm:p-4 cursor-pointer transition-all hover:shadow-md ${
                    details.driving_experience === value
                      ? 'border-primary ring-2 ring-primary bg-primary/5'
                      : 'hover:border-primary/50'
                  }`}
                  onClick={() => setDetails({ ...details, driving_experience: value as 'beginner' | 'comfortable' | 'experienced' })}
                >
                  <div>
                    <span className="font-medium block text-sm sm:text-base">{label}</span>
                    <span className="text-xs sm:text-sm text-muted-foreground">{description}</span>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          {/* What would enhance the trip - Direct upsell drivers */}
          <div className="space-y-2 sm:space-y-3">
            <Label className="text-sm sm:text-base font-semibold">What would make this trip better? (select all that apply)</Label>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {tripEnhancers.map(enhancer => {
                const isSelected = details.additional_notes?.includes(enhancer);
                return (
                  <Badge
                    key={enhancer}
                    variant={isSelected ? "default" : "outline"}
                    className="cursor-pointer text-sm py-2 px-3 hover:bg-primary hover:text-primary-foreground transition-colors"
                    onClick={() => {
                      const current = details.additional_notes || '';
                      const notes = current.split(', ').filter(n => n);
                      if (isSelected) {
                        setDetails({ ...details, additional_notes: notes.filter(n => n !== enhancer).join(', ') });
                      } else {
                        setDetails({ ...details, additional_notes: [...notes, enhancer].join(', ') });
                      }
                    }}
                  >
                    {enhancer}
                  </Badge>
                );
              })}
            </div>
          </div>

          {/* Special Requirements */}
          <div className="space-y-2 sm:space-y-3">
            <Label className="text-sm sm:text-base font-semibold">Any special needs or requirements?</Label>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {['Child seat needed', 'Wheelchair accessible', 'Pet-friendly', 'Extra luggage space', 'GPS navigation', 'Automatic transmission only'].map(req => {
                const isSelected = details.special_requirements?.includes(req);
                return (
                  <Badge
                    key={req}
                    variant={isSelected ? "default" : "outline"}
                    className="cursor-pointer text-sm py-2 px-3 hover:bg-primary hover:text-primary-foreground transition-colors"
                    onClick={() => {
                      const current = details.special_requirements || '';
                      const reqs = current.split(', ').filter(r => r);
                      if (isSelected) {
                        setDetails({ ...details, special_requirements: reqs.filter(r => r !== req).join(', ') });
                      } else {
                        setDetails({ ...details, special_requirements: [...reqs, req].join(', ') });
                      }
                    }}
                  >
                    {req}
                  </Badge>
                );
              })}
            </div>
          </div>

        </div>

        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 pt-4 sticky bottom-0 bg-background pb-2 -mb-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} className="flex-1 order-2 sm:order-1">
            Cancel
          </Button>
          <Button onClick={handleSave} className="flex-1 order-1 sm:order-2">
            Get personalized recommendations
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
