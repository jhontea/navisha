import type { TripWeatherDay } from "../weather"
import { weatherInfo } from "../lib/weather"

/** Small forecast on a day header: icon + "24° / 31°". */
export function WeatherChip({ weather }: { weather: TripWeatherDay }) {
  const { Icon, label } = weatherInfo(weather.weather_code)
  const min = Math.round(weather.temp_min)
  const max = Math.round(weather.temp_max)
  const description = `${label}, ${min}° to ${max}°C`

  return (
    <span
      role="img"
      aria-label={description}
      title={description}
      className="inline-flex shrink-0 items-center gap-1 tabular-nums"
    >
      <Icon className="size-4" aria-hidden="true" />
      {min}° / {max}°
    </span>
  )
}
