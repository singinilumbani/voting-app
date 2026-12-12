export const STATION_LIMITS = {
  categories: {
    minimum: 1,
  },
  candidatesPerCategory: {
    minimum: 2,
  },
  voting: {
    minimumDurationMinutes: 15,
    defaultDurationMinutes: 720,
    maximumDurationMinutes: 1_440,
    maximumScheduledDays: 7,
  },
  image: {
    maximumSideLength: 800,
    maximumFileBytes: 10 * 1024 * 1024,
  },
} as const;
