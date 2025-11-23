import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

interface BundleCardProps {
  title: string;
  price: string;
  features: string[];
  recommended?: boolean;
  selected: boolean;
  onSelect: () => void;
  index: number;
}

export const BundleCard = ({
  title,
  price,
  features,
  recommended,
  selected,
  onSelect,
  index,
}: BundleCardProps) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 50 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.4,
        delay: index * 0.08,
        ease: "easeOut",
      }}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
    >
      <Card
        onClick={onSelect}
        className={`relative p-6 cursor-pointer transition-all duration-200 ${
          selected
            ? "border-2 border-sixt-orange shadow-[0_0_20px_rgba(255,95,0,0.3)]"
            : "border border-border hover:border-muted"
        }`}
      >
        {recommended && (
          <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-sixt-orange text-white">
            Recommended
          </Badge>
        )}

        {selected && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className="absolute -top-3 -right-3 bg-sixt-orange rounded-full p-1"
          >
            <Check className="w-5 h-5 text-white" />
          </motion.div>
        )}

        <div className="space-y-4">
          <div>
            <h3 className="text-xl font-bold text-foreground">{title}</h3>
            <p className="text-3xl font-bold text-sixt-orange mt-2">{price}</p>
          </div>

          <ul className="space-y-2">
            {features.map((feature, i) => (
              <li key={i} className="flex items-start gap-2 text-sm text-muted-foreground">
                <Check className="w-4 h-4 text-sixt-orange shrink-0 mt-0.5" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
        </div>
      </Card>
    </motion.div>
  );
};
