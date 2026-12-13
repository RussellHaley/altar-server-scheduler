import type { MetadataRoute } from "next";
import { schedulerAppBackground, schedulerAppIcon, schedulerAppName, schedulerAppShortName, schedulerAppTheme, schedulerManifestIconSizes } from "@/lib/scheduler-app-metadata";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: schedulerAppName,
    short_name: schedulerAppShortName,
    description: "View your altar serving schedule and household availability.",
    lang: "en-CA",
    start_url: "/signin",
    scope: "/",
    display: "standalone",
    theme_color: schedulerAppTheme,
    background_color: schedulerAppBackground,
    icons: schedulerManifestIconSizes.map((size) => ({
      src: schedulerAppIcon(size),
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
  };
}
