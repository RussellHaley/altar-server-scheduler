// Leave transport headroom for multipart fields around the JSON document.
export const calendarUploadLimits = {
  maxBytes: 4 * 1024 * 1024,
  sizeLabel: "4 MB",
  actionBodySize: "5mb",
} as const;
