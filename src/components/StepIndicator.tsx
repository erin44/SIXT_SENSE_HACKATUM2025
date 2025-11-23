import { motion } from "framer-motion";

interface StepIndicatorProps {
  currentStep: number;
  totalSteps: number;
}

export const StepIndicator = ({ currentStep, totalSteps }: StepIndicatorProps) => {
  return (
    <div className="flex items-center justify-center gap-2">
      {Array.from({ length: totalSteps }).map((_, i) => (
        <motion.div
          key={i}
          className={`h-1 rounded-full transition-all duration-300 ${
            i < currentStep
              ? "bg-sixt-orange w-8"
              : i === currentStep
              ? "bg-sixt-orange w-12"
              : "bg-muted w-8"
          }`}
          initial={{ width: 0 }}
          animate={{ width: i <= currentStep ? (i === currentStep ? 48 : 32) : 32 }}
        />
      ))}
    </div>
  );
};
