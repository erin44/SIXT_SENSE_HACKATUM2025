import { motion } from "framer-motion";

interface VoiceWaveformProps {
  active: boolean;
}

export const VoiceWaveform = ({ active }: VoiceWaveformProps) => {
  const bars = 5;

  return (
    <div className="flex items-center justify-center gap-1 h-12">
      {Array.from({ length: bars }).map((_, i) => (
        <motion.div
          key={i}
          className="w-1 bg-sixt-orange rounded-full"
          animate={
            active
              ? {
                  height: ["20%", "80%", "20%"],
                }
              : { height: "20%" }
          }
          transition={
            active
              ? {
                  duration: 0.8,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: i * 0.1,
                }
              : { duration: 0.2 }
          }
        />
      ))}
    </div>
  );
};
