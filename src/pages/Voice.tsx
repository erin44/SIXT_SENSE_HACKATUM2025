import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { MicButton } from "@/components/MicButton";
import { VoiceWaveform } from "@/components/VoiceWaveform";
import { StepIndicator } from "@/components/StepIndicator";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import type { TripContext } from "@/types/trip";

type MicState = "idle" | "recording" | "thinking";

const Voice = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [micState, setMicState] = useState<MicState>("idle");
  const [textInput, setTextInput] = useState("");
  const [questionCount, setQuestionCount] = useState(0);
  const [tripContext, setTripContext] = useState<Partial<TripContext>>({});
  const [conversation, setConversation] = useState<
    Array<{ role: "ai" | "user"; text: string }>
  >([
    { role: "ai", text: "Hi! I'm SIXT Sense, your intelligent rental assistant. I'll help you find the perfect car and protection for your trip. Let's start with a few quick questions – is this trip for business, holiday, visiting family, or something else?" },
  ]);

  const sendMessage = async (userMessage: string) => {
    if (!userMessage.trim()) return;

    // Add user message
    const newConversation = [...conversation, { role: "user" as const, text: userMessage }];
    setConversation(newConversation);
    setTextInput("");
    setMicState("thinking");

    try {
      // Call AI backend with trip context extraction
      const { data, error } = await supabase.functions.invoke("voice-chat", {
        body: {
          messages: newConversation.map((msg) => ({
            role: msg.role === "ai" ? "assistant" : "user",
            content: msg.text,
          })),
          extractContext: true,
          currentContext: tripContext,
        },
      });

      if (error) throw error;

      // Update trip context if AI extracted data
      if (data.context) {
        setTripContext(prev => ({ ...prev, ...data.context }));
      }

      // Add AI response
      setConversation((prev) => [
        ...prev,
        { role: "ai", text: data.message },
      ]);

      // Increment question count after successful response
      setQuestionCount(prev => prev + 1);

      setMicState("idle");
    } catch (error) {
      console.error("Error sending message:", error);
      toast({
        title: "Error",
        description: "Failed to get response. Please try again.",
        variant: "destructive",
      });
      setMicState("idle");
    }
  };

  const handleMicPress = () => {
    // Placeholder for future voice recognition
    toast({
      title: "Voice Input",
      description: "Voice recognition coming soon! Use text input for now.",
    });
  };

  return (
    <div className="min-h-screen bg-sixt-dark flex flex-col">
      {/* Header */}
      <div className="border-b border-border/10 bg-sixt-surface/50 backdrop-blur">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-xl font-bold">
            SIXT <span className="text-sixt-orange">Sense</span>
          </h1>
          <StepIndicator currentStep={1} totalSteps={3} />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 flex flex-col container mx-auto px-4 py-8 max-w-2xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center space-y-2 mb-8"
        >
          <h2 className="text-3xl font-bold text-foreground">Intelligent Assistant</h2>
          <p className="text-muted-foreground">Tell me about your trip, I'll find your perfect match</p>
        </motion.div>

        {/* Conversation */}
        <div className="flex-1 overflow-y-auto space-y-4 mb-6">
          <AnimatePresence>
            {conversation.map((msg, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <Card
                  className={`max-w-[80%] p-4 ${
                    msg.role === "ai"
                      ? "bg-sixt-surface border-border/20"
                      : "bg-sixt-orange border-sixt-orange text-white"
                  }`}
                >
                  <p className="text-base">{msg.text}</p>
                </Card>
              </motion.div>
            ))}
          </AnimatePresence>

          {micState === "recording" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-center"
            >
              <VoiceWaveform active={true} />
            </motion.div>
          )}
        </div>

        {/* Controls */}
        <div className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              onKeyPress={(e) => e.key === "Enter" && sendMessage(textInput)}
              placeholder="Type your message or use voice..."
              className="flex-1 bg-sixt-surface border-border/20"
              disabled={micState === "thinking"}
            />
            <Button
              onClick={() => sendMessage(textInput)}
              disabled={micState === "thinking" || !textInput.trim()}
              className="bg-sixt-orange hover:bg-sixt-orange/90"
            >
              Send
            </Button>
          </div>

          <div className="flex justify-center">
            <MicButton state={micState} onPress={handleMicPress} disabled={micState === "thinking"} />
          </div>

          {questionCount >= 3 && (
            <Button
              onClick={() => navigate("/bundles", { state: { tripContext } })}
              size="lg"
              className="w-full h-14 text-lg bg-sixt-orange hover:bg-sixt-orange/90 text-white"
            >
              Continue to Bundle Selection →
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default Voice;
