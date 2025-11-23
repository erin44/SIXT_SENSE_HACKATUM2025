import { motion } from "framer-motion";
import { Mic, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

type MicState = "idle" | "recording" | "thinking";

interface MicButtonProps {
  state: MicState;
  onPress: () => void;
  disabled?: boolean;
}

export const MicButton = ({ state, onPress, disabled }: MicButtonProps) => {
  return (
    <div className="relative inline-flex items-center justify-center">
      {/* Pulsing ring */}
      {state === "idle" && (
        <motion.div
          className="absolute inset-0 rounded-full border-2 border-sixt-orange"
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.5, 0.2, 0.5],
          }}
          transition={{
            duration: 2,
            repeat: Infinity,
            ease: "easeInOut",
          }}
        />
      )}

      {/* Active recording ring */}
      {state === "recording" && (
        <>
          <motion.div
            className="absolute inset-0 rounded-full bg-sixt-orange/20"
            animate={{
              scale: [1, 1.3, 1],
              opacity: [0.6, 0, 0.6],
            }}
            transition={{
              duration: 1.5,
              repeat: Infinity,
              ease: "easeOut",
            }}
          />
          <motion.div
            className="absolute inset-0 rounded-full border-2 border-sixt-orange"
            animate={{
              scale: [1, 1.15, 1],
            }}
            transition={{
              duration: 0.8,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        </>
      )}

      {/* Button */}
      <Button
        onClick={onPress}
        disabled={disabled}
        size="lg"
        className="relative z-10 h-20 w-20 rounded-full bg-sixt-orange hover:bg-sixt-orange/90 disabled:bg-muted disabled:text-muted-foreground"
      >
        {state === "thinking" ? (
          <Loader2 className="h-8 w-8 animate-spin" />
        ) : (
          <Mic className="h-8 w-8" />
        )}
      </Button>
    </div>
  );
};
