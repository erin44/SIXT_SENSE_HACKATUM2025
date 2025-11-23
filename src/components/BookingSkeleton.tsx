import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

export const BookingSkeleton = () => {
  return (
    <div className="min-h-screen bg-background">
      {/* Header Skeleton */}
      <header className="border-b border-border/40 bg-background/95 backdrop-blur sticky top-0 z-50">
        <div className="container mx-auto px-3 sm:px-4 py-2 sm:py-3 md:py-4">
          <div className="flex items-center gap-2 sm:gap-2 md:gap-3">
            <Skeleton className="w-7 h-7 sm:w-8 sm:h-8 md:w-10 md:h-10 rounded-full" />
            <div>
              <Skeleton className="h-4 sm:h-5 w-20 sm:w-24 mb-1" />
              <Skeleton className="h-2.5 sm:h-3 w-24 sm:w-32" />
            </div>
          </div>
        </div>
      </header>

      {/* Content */}
      <div className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 md:py-8 max-w-5xl">
        <div className="grid md:grid-cols-3 gap-4 sm:gap-6 md:gap-8">
          {/* Main Content */}
          <div className="md:col-span-2 space-y-3 sm:space-y-4 md:space-y-6">
            {/* Header Section */}
            <div className="animate-fade-in">
              <div className="flex items-center justify-between mb-3 sm:mb-4">
                <div>
                  <Skeleton className="h-6 sm:h-7 md:h-8 w-48 sm:w-56 md:w-64 mb-2" />
                  <Skeleton className="h-3 sm:h-4 w-40 sm:w-44 md:w-48" />
                </div>
                <Skeleton className="h-8 sm:h-9 w-24 sm:w-28" />
              </div>
            </div>

            {/* Current Booking Card */}
            <Card className="p-3 sm:p-3 md:p-4 bg-muted/30 border-muted animate-fade-in" style={{ animationDelay: '0.1s' }}>
              <div className="flex items-center gap-2 sm:gap-3">
                <Skeleton className="w-14 h-12 sm:w-16 sm:h-14 md:w-20 md:h-16 rounded" />
                <div className="flex-1 space-y-1.5 sm:space-y-2">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-4 sm:h-5 w-14 sm:w-16" />
                    <Skeleton className="h-4 sm:h-5 w-28 sm:w-32" />
                  </div>
                  <div className="flex items-center gap-2 sm:gap-3">
                    <Skeleton className="h-2.5 sm:h-3 w-6 sm:w-8" />
                    <Skeleton className="h-2.5 sm:h-3 w-6 sm:w-8" />
                    <Skeleton className="h-2.5 sm:h-3 w-10 sm:w-12" />
                  </div>
                </div>
              </div>
            </Card>

            {/* AI Recommendation Card */}
            <Card className="p-3 sm:p-4 md:p-6 border-2 border-primary/30 animate-fade-in" style={{ animationDelay: '0.2s' }}>
              <div className="flex items-start gap-2 sm:gap-3 mb-3 sm:mb-4">
                <Skeleton className="w-10 h-10 sm:w-12 sm:h-12 rounded-full" />
                <div className="flex-1 space-y-1.5 sm:space-y-2">
                  <Skeleton className="h-5 sm:h-6 w-40 sm:w-48" />
                  <Skeleton className="h-3 sm:h-4 w-full" />
                  <Skeleton className="h-3 sm:h-4 w-3/4" />
                </div>
              </div>
              
              {/* Vehicle recommendation */}
              <div className="bg-background/90 rounded-xl p-2.5 sm:p-3 md:p-4 mb-3 sm:mb-4">
                <div className="flex gap-2 sm:gap-3">
                  <Skeleton className="w-20 h-16 sm:w-24 sm:h-20 rounded" />
                  <div className="flex-1 space-y-1.5 sm:space-y-2">
                    <Skeleton className="h-4 sm:h-5 w-32 sm:w-40" />
                    <Skeleton className="h-3 sm:h-4 w-full" />
                    <Skeleton className="h-3 sm:h-4 w-2/3" />
                  </div>
                </div>
              </div>

              {/* Action button */}
              <Skeleton className="h-9 sm:h-10 w-full rounded-md" />

              {/* Upgrade summary */}
              <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-primary/30 space-y-2">
                <div className="flex justify-between">
                  <Skeleton className="h-3.5 sm:h-4 w-28 sm:w-32" />
                  <Skeleton className="h-3.5 sm:h-4 w-16 sm:w-20" />
                </div>
                <div className="flex justify-between">
                  <Skeleton className="h-4 sm:h-5 w-20 sm:w-24" />
                  <Skeleton className="h-4 sm:h-5 w-20 sm:w-24" />
                </div>
              </div>
            </Card>

            {/* Tabs Section */}
            <div className="animate-fade-in" style={{ animationDelay: '0.3s' }}>
              <div className="flex gap-1.5 sm:gap-2 mb-4 sm:mb-6">
                <Skeleton className="h-9 sm:h-10 w-20 sm:w-24 rounded-md" />
                <Skeleton className="h-9 sm:h-10 w-20 sm:w-24 rounded-md" />
                <Skeleton className="h-9 sm:h-10 w-20 sm:w-24 rounded-md" />
              </div>

              {/* Vehicle Cards */}
              <div className="space-y-2.5 sm:space-y-3">
                {[1, 2, 3].map((i) => (
                  <Card key={i} className="p-2.5 sm:p-3 md:p-4 animate-scale-in" style={{ animationDelay: `${0.4 + i * 0.1}s` }}>
                    <div className="flex gap-2 sm:gap-3">
                      <Skeleton className="w-16 h-14 sm:w-20 sm:h-16 md:w-32 md:h-24 rounded shrink-0" />
                      <div className="flex-1 space-y-1.5 sm:space-y-2 min-w-0">
                        <div className="flex justify-between gap-2">
                          <div className="space-y-1.5 sm:space-y-2 flex-1 min-w-0">
                            <Skeleton className="h-4 sm:h-5 w-32 sm:w-40" />
                            <div className="flex gap-1.5 sm:gap-2 flex-wrap">
                              <Skeleton className="h-2.5 sm:h-3 w-10 sm:w-12" />
                              <Skeleton className="h-2.5 sm:h-3 w-10 sm:w-12" />
                              <Skeleton className="h-2.5 sm:h-3 w-12 sm:w-16" />
                            </div>
                          </div>
                          <Skeleton className="h-4 sm:h-5 w-20 sm:w-24 shrink-0" />
                        </div>
                        <div className="flex gap-1 flex-wrap">
                          <Skeleton className="h-4 sm:h-5 w-14 sm:w-16 rounded-full" />
                          <Skeleton className="h-4 sm:h-5 w-14 sm:w-16 rounded-full" />
                          <Skeleton className="h-4 sm:h-5 w-14 sm:w-16 rounded-full" />
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="md:sticky md:top-24 h-fit animate-fade-in" style={{ animationDelay: '0.5s' }}>
            <Card className="p-3 sm:p-4 md:p-6">
              <Skeleton className="h-5 sm:h-6 w-28 sm:w-32 mb-3 sm:mb-4" />
              
              {/* Booking details */}
              <div className="space-y-2.5 sm:space-y-3 mb-3 sm:mb-4">
                <div className="flex items-center gap-2">
                  <Skeleton className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded" />
                  <Skeleton className="h-3.5 sm:h-4 w-full" />
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded" />
                  <Skeleton className="h-3.5 sm:h-4 w-full" />
                </div>
                <div className="flex items-center gap-2">
                  <Skeleton className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded" />
                  <Skeleton className="h-3.5 sm:h-4 w-full" />
                </div>
              </div>

              {/* Price breakdown */}
              <div className="space-y-2 pt-3 sm:pt-4 border-t border-border">
                <div className="flex justify-between">
                  <Skeleton className="h-3.5 sm:h-4 w-20 sm:w-24" />
                  <Skeleton className="h-3.5 sm:h-4 w-14 sm:w-16" />
                </div>
                <div className="flex justify-between">
                  <Skeleton className="h-3.5 sm:h-4 w-28 sm:w-32" />
                  <Skeleton className="h-3.5 sm:h-4 w-14 sm:w-16" />
                </div>
                <div className="flex justify-between pt-3 sm:pt-4 border-t border-border">
                  <Skeleton className="h-5 sm:h-6 w-14 sm:w-16" />
                  <Skeleton className="h-6 sm:h-7 w-20 sm:w-24" />
                </div>
              </div>

              {/* Action button */}
              <Skeleton className="h-10 sm:h-11 w-full rounded-md mt-4 sm:mt-6" />
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
};
