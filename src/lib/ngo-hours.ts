export function isOpenNow(
  hours: string | null | undefined,
  currentHour: number = new Date().getHours(),
): boolean | null {
  if (!hours) return null;
  const h = hours.toLowerCase();
  if (h.includes("24") && (h.includes("7") || h.includes("hour"))) return true;
  const m = h.match(/(\d{1,2})\s*(am|pm)?\s*[-–to]+\s*(\d{1,2})\s*(am|pm)?/i);
  if (!m) return null;
  const to24 = (n: string, mer: string | undefined) => {
    let x = parseInt(n, 10);
    if (mer === "pm" && x < 12) x += 12;
    if (mer === "am" && x === 12) x = 0;
    return x;
  };
  const start = to24(m[1], m[2]);
  const end = to24(m[3], m[4] ?? m[2]);
  if (end > start) return currentHour >= start && currentHour < end;
  return currentHour >= start || currentHour < end;
}
