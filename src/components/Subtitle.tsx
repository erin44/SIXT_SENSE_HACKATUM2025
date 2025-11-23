import { motion, AnimatePresence } from "framer-motion";

interface SubtitleProps {
    text: string;
    isVisible: boolean;
}

export const Subtitle = ({ text, isVisible }: SubtitleProps) => {
    // Highlight key words in SIXT orange
    const highlightWords = ["upgrade", "insurance", "protection", "premium", "standard", "basic", "mustang", "bmw", "mercedes"];

    const renderHighlightedText = (text: string) => {
        const words = text.split(" ");
        return words.map((word, index) => {
            const isHighlight = highlightWords.some(hw => word.toLowerCase().includes(hw.toLowerCase()));
            return (
                <span
                    key={index}
                    className={isHighlight ? "text-sixt-orange font-medium" : ""}
                >
                    {word}{" "}
                </span>
            );
        });
    };

    return (
        <AnimatePresence mode="wait">
            {isVisible && text && (
                <motion.div
                    key={text}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.2 }}
                    className="max-w-2xl mx-auto px-6"
                >
                    <div className="bg-sixt-surface/30 backdrop-blur border border-sixt-orange/20 rounded-lg px-4 py-3">
                        <p className="text-center text-sm text-foreground leading-relaxed">
                            {renderHighlightedText(text)}
                        </p>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};
