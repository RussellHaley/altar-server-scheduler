import { parishTimeKey } from "./parish-time";
export function reminderLeadMs() {
  const hours = Number(process.env.SCHEDULER_REMINDER_HOURS ?? 24);
  return (Number.isFinite(hours) && hours >= 1 && hours <= 168 ? hours : 24) * 3600000;
}
export function quietForReminder(now = new Date()) {
  const start = process.env.SCHEDULER_QUIET_START;
  const end = process.env.SCHEDULER_QUIET_END;
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!start || !end || !time.test(start) || !time.test(end) || start === end) return false;
  const local = parishTimeKey(now);
  return start < end ? start <= local && local < end : local >= start || local < end;
}
