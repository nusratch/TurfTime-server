const DHAKA = "Asia/Dhaka";

export function todayInDhaka() {
  return new Date().toLocaleDateString("en-CA", { timeZone: DHAKA });
}

function currentHourInDhaka() {
  return Number(
    new Date().toLocaleString("en-GB", { timeZone: DHAKA, hour: "2-digit", hour12: false })
  );
}

export function isDateText(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function addDays(dateText, days) {
  const date = new Date(dateText + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function hasStarted(date, hour) {
  const today = todayInDhaka();
  return date < today || (date === today && hour <= currentHourInDhaka());
}
