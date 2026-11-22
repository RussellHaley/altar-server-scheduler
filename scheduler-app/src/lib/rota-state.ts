export const publishableRotaStates = ["DRAFT", "GENERATED", "UNDER_REVIEW"] as const;
export function canPublishRota(state: string) { return publishableRotaStates.some((value) => value === state); }
export function canEditRota(state: string) { return canPublishRota(state) || state === "PUBLISHED"; }
export function rotaStateInfo(state: string) {
  switch (state) {
    case "DRAFT": return { label: "Draft", description: "Only administrators can see this rota. Publish it to make Mass dates and times public and serving assignments visible to signed-in parish users." };
    case "GENERATED": return { label: "Generated", description: "This rota has been prepared automatically. Only administrators can see it until it is published." };
    case "UNDER_REVIEW": return { label: "Under review", description: "This rota is being reviewed. Only administrators can see it until it is published." };
    case "PUBLISHED": return { label: "Published", description: "Mass dates and times are visible to everyone on the parish calendar. Signed-in parish users can view serving assignments; assigned servers see their Masses on My serving schedule." };
    case "ARCHIVED": return { label: "Archived", description: "This rota is kept for reference. Only administrators can see it; it is hidden from the parish calendar and server schedules." };
    case "CANCELLED": return { label: "Cancelled", description: "This rota has been cancelled. Only administrators can see it; it is hidden from the parish calendar and server schedules." };
    case "REPLACED": return { label: "Replaced", description: "This rota has been replaced. Only administrators can see it; it is hidden from the parish calendar and server schedules." };
    default: return { label: state, description: "Contact an administrator for this rota’s visibility settings." };
  }
}

export function canDeleteRota(state: string) { return canEditRota(state) || ["ARCHIVED", "CANCELLED", "REPLACED"].includes(state); }


// Concise tooltip copy complements the full visibility description used by confirmations and assistive technology.
export function rotaStateTooltip(state: string) {
  const info = rotaStateInfo(state);
  switch (state) {
    case "PUBLISHED": return { label: info.label, visibility: "Visible to the parish", details: ["Mass dates and times are public.", "Serving assignments require parish sign-in."] };
    case "DRAFT": return { label: info.label, visibility: "Administrators only", details: ["Publish when the rota is ready to share."] };
    case "GENERATED": return { label: info.label, visibility: "Administrators only", details: ["Prepared automatically. Review before publishing."] };
    case "UNDER_REVIEW": return { label: info.label, visibility: "Administrators only", details: ["Under review. Publish when ready to share."] };
    case "ARCHIVED": return { label: info.label, visibility: "Administrators only", details: ["Kept for reference. Hidden from parish calendars and server schedules."] };
    case "CANCELLED": return { label: info.label, visibility: "Administrators only", details: ["Cancelled. Hidden from parish calendars and server schedules."] };
    case "REPLACED": return { label: info.label, visibility: "Administrators only", details: ["Replaced by another rota. Hidden from parish calendars and server schedules."] };
    default: return { label: info.label, visibility: "Visibility unavailable", details: [info.description] };
  }
}


export function rotaPublicationTooltip(state: string) {
  const published = state === "PUBLISHED";
  const guidance = published ? "Unpublishing keeps all Masses and assignments."
    : state === "GENERATED" ? "Prepared automatically. Review before publishing."
    : state === "UNDER_REVIEW" ? "Review in progress."
    : "Draft rota.";
  return {
    label: published ? "Published" : "Unpublished",
    visibility: published ? "Visible to the parish" : "Administrators only",
    details: [guidance],
    action: published ? "Select to unpublish" : "Select to publish",
  };
}
