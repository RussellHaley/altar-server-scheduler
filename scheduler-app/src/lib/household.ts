import { staffingSelect } from "./staffing-query";
import { prisma } from "@/lib/prisma";

export function getHouseholdAccount(accountId: string) {
  return prisma.userAccount.findUnique({
    where: { id: accountId },
    include: {
      adultProfile: { include: { qualifications: true, serviceUnavailabilities: { select: { serviceId: true }, where: { service: { cancelledAt: null, startsAt: { gte: new Date() } } } }, availabilityRules: true, weekdayPreferences: true, availabilityOverrides: { orderBy: { startsAt: "asc" } } } },
      managedMinors: { include: { serviceUnavailabilities: { select: { serviceId: true }, where: { service: { cancelledAt: null, startsAt: { gte: new Date() } } } }, availabilityRules: true, weekdayPreferences: true, availabilityOverrides: { orderBy: { startsAt: "asc" } } }, orderBy: [{ lastName: "asc" }, { firstName: "asc" }] },
    },
  });
}

export function getUpcomingAssignments(profileIds: string[]) {
  return prisma.assignment.findMany({
    where: { profileId: { in: profileIds }, slot: { state: "ASSIGNED", service: { cancelledAt: null, startsAt: { gte: new Date() }, rota: { state: "PUBLISHED" } } } },
    include: { profile: true, slot: { include: { requirement: { include: { role: true } }, service: { include: { rota: true, template: { select: { key: true } }, slots: { select: staffingSelect } } } } } },
    orderBy: [{ slot: { service: { startsAt: "asc" } } }, { id: "asc" }],
  });
}

export function profileDisplayName(profile: { firstName: string; lastName: string; kind: string }) {
  return profile.kind === "MINOR" ? `${profile.firstName} ${profile.lastName.slice(0, 1)}.` : `${profile.firstName} ${profile.lastName}`;
}
