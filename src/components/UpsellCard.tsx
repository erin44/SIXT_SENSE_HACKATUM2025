import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { Card } from "@/components/ui/card";

interface UpsellCardProps {
  id: string;
  title: string;
  description: string;
  price: string;
  currency?: string;
  index: number;
}

export const UpsellCard = ({
  title,
  description,
  price,
  currency = "EUR",
  index,
}: UpsellCardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        duration: 0.4,
        delay: index * 0.3,
        ease: "easeOut",
      }}
    >
      <Card className="p-4 bg-sixt-surface/50 border-sixt-orange/20 hover:border-sixt-orange/40 transition-all duration-300 backdrop-blur">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-sixt-orange/10 flex items-center justify-center flex-shrink-0">
            <Check className="w-5 h-5 text-sixt-orange" />
          </div>
          <div className="flex-1 space-y-1">
            <h3 className="font-semibold text-foreground">{title}</h3>
            <p className="text-sm text-muted-foreground">{description}</p>
            <div className="pt-2">
              <span className="text-lg font-bold text-sixt-orange">
                {price} {currency}
              </span>
            </div>
          </div>
        </div>
      </Card>
    </motion.div>
  );
};
