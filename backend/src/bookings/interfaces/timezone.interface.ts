export interface TimeZoneInfo {
  timeZone: string;
  abbreviation: string;
  offset: number;
  isDST: boolean;
}

export interface DateTimeWithTimeZone {
  utc: string;
  local: string;
  timeZone: string;
  abbreviation: string;
  formatted: string;
}
