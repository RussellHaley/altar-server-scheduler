import type { NextConfig } from "next";
import { calendarUploadLimits } from "./src/lib/calendar-upload-limits";

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: { serverActions: { bodySizeLimit: calendarUploadLimits.actionBodySize } },
  // Retain compiled primary routes across normal sidebar navigation.
  onDemandEntries: { maxInactiveAge: 120_000, pagesBufferLength: 8 },
};

export default nextConfig;
