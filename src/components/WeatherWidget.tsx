import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";
import { Cloud, CloudRain, Sun, Wind, Droplets, Calendar } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface CurrentWeather {
  temperature: number;
  weatherCode: number;
  windSpeed: number;
  humidity: number;
  description: string;
}

interface DailyForecast {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  precipitationProbability: number;
  description: string;
}

interface WeatherWidgetProps {
  location: string;
  startDate?: string;
  endDate?: string;
}

const getWeatherIcon = (code: number) => {
  if (code === 0) return <Sun className="w-12 h-12 text-yellow-400" />;
  if (code <= 3) return <Cloud className="w-12 h-12 text-muted-foreground" />;
  if (code <= 67) return <CloudRain className="w-12 h-12 text-blue-400" />;
  return <Wind className="w-12 h-12 text-muted-foreground" />;
};

const getWeatherDescription = (code: number): string => {
  const descriptions: Record<number, string> = {
    0: "Clear sky",
    1: "Mainly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Foggy",
    48: "Depositing rime fog",
    51: "Light drizzle",
    53: "Moderate drizzle",
    55: "Dense drizzle",
    61: "Slight rain",
    63: "Moderate rain",
    65: "Heavy rain",
    71: "Slight snow",
    73: "Moderate snow",
    75: "Heavy snow",
    80: "Slight rain showers",
    81: "Moderate rain showers",
    82: "Violent rain showers",
    95: "Thunderstorm",
  };
  return descriptions[code] || "Unknown";
};

export const WeatherWidget = ({ location, startDate, endDate }: WeatherWidgetProps) => {
  const [current, setCurrent] = useState<CurrentWeather | null>(null);
  const [forecast, setForecast] = useState<DailyForecast[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchWeather = async () => {
      try {
        const { data, error } = await supabase.functions.invoke("get-weather", {
          body: { location, startDate, endDate },
        });

        if (error) throw error;

        setCurrent({
          temperature: data.current.temperature,
          weatherCode: data.current.weatherCode,
          windSpeed: data.current.windSpeed,
          humidity: data.current.humidity,
          description: getWeatherDescription(data.current.weatherCode),
        });

        // Filter forecast for rental period
        const rentalForecast = data.daily
          .filter((day: any) => {
            if (!startDate || !endDate) return false;
            const dayDate = new Date(day.date);
            const start = new Date(startDate);
            const end = new Date(endDate);
            return dayDate >= start && dayDate <= end;
          })
          .slice(0, 7) // Max 7 days
          .map((day: any) => ({
            ...day,
            description: getWeatherDescription(day.weatherCode),
          }));

        setForecast(rentalForecast);
      } catch (error) {
        console.error("Error fetching weather:", error);
      } finally {
        setLoading(false);
      }
    };

    if (location) {
      fetchWeather();
    }
  }, [location, startDate, endDate]);

  if (loading) {
    return (
      <Card className="p-6 bg-card/50 backdrop-blur-sm border-border/50">
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-muted rounded w-24"></div>
          <div className="h-12 bg-muted rounded w-32"></div>
        </div>
      </Card>
    );
  }

  if (!current) {
    return (
      <Card className="p-6 bg-card/50 backdrop-blur-sm border-border/50">
        <h3 className="text-lg font-semibold mb-4">Weather</h3>
        <p className="text-sm text-muted-foreground">
          Weather information unavailable for this location
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Current Weather */}
      <Card className="p-6 bg-card/50 backdrop-blur-sm border-border/50">
        <h3 className="text-lg font-semibold mb-4">Current Weather</h3>
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0">
            {getWeatherIcon(current.weatherCode)}
          </div>
          <div className="flex-1 space-y-2">
            <div className="text-3xl font-bold">{Math.round(current.temperature)}°C</div>
            <div className="text-sm text-muted-foreground">{current.description}</div>
            <div className="flex gap-4 text-sm mt-3">
              <div className="flex items-center gap-1">
                <Wind className="w-4 h-4 text-muted-foreground" />
                <span>{Math.round(current.windSpeed)} km/h</span>
              </div>
              <div className="flex items-center gap-1">
                <Droplets className="w-4 h-4 text-muted-foreground" />
                <span>{current.humidity}%</span>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Forecast for Rental Period */}
      {forecast.length > 0 && (
        <Card className="p-6 bg-card/50 backdrop-blur-sm border-border/50">
          <div className="flex items-center gap-2 mb-4">
            <Calendar className="w-5 h-5 text-primary" />
            <h3 className="text-lg font-semibold">Weather During Your Rental</h3>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {forecast.map((day) => (
              <div key={day.date} className="text-center space-y-2">
                <p className="text-xs text-muted-foreground font-medium">
                  {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                </p>
                <div className="flex justify-center">
                  {getWeatherIcon(day.weatherCode)}
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-semibold">
                    {Math.round(day.tempMax)}° / {Math.round(day.tempMin)}°
                  </p>
                  <p className="text-xs text-muted-foreground">{day.description}</p>
                  {day.precipitationProbability > 30 && (
                    <div className="flex items-center justify-center gap-1 text-xs text-blue-400">
                      <Droplets className="w-3 h-3" />
                      <span>{day.precipitationProbability}%</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
