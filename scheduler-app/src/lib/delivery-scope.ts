export function deliveryScope() {
  if (process.env.SCHEDULER_DELIVERY_MODE === "simulate") return "simulate";
  if (process.env.SCHEDULER_DELIVERY_MODE === "live" && process.env.AUTH_URL?.startsWith("https://")) return new URL(process.env.AUTH_URL).origin;
  return "offline";
}
