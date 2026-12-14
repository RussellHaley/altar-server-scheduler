export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_PHASE !== "phase-production-build" &&
    ["simulate", "live"].includes(process.env.SCHEDULER_DELIVERY_MODE ?? "")) {
    const { startNotificationWorker } = await import("./lib/start-notification-worker");
    startNotificationWorker();
  }
}
