import { invitationValidityDays } from "./enrollment-policy";

function clean(value: string | null | undefined) { return (value ?? "").replace(/\s+/g, " ").trim(); }
function labelOf(element: HTMLElement) {
  const labelled = element as HTMLInputElement;
  return clean(element.getAttribute("aria-label") || (labelled.labels?.length ? [...labelled.labels].map((label) => { const copy = label.cloneNode(true) as HTMLElement; copy.querySelectorAll("input, select, textarea, button, .field-help").forEach((child) => child.remove()); return copy.textContent; }).join(" ") : "") || element.getAttribute("placeholder") || element.textContent);
}

// Explicit descriptions take priority; shared patterns cover controls added on other pages.
export function interactionHelp(element: HTMLElement): string {
  if (element.closest(".account-sidebar")) return "";
  const explicit = element.dataset.tooltip || element.getAttribute("title");
  if (explicit) return explicit;
  const label = labelOf(element), lower = label.toLowerCase();
  if (element.matches(".rota-state-control")) return "";
  if (element.matches(".add-mass-trigger")) return "Choose a rota and add a single Mass.";
  if (element.matches(".information-button")) return "Read a short explanation of what this page is for.";
  if (element.matches(".mobile-menu-toggle")) return "Open or close the website navigation menu.";
  if (element.matches(".large-date-calendar button[aria-label]")) return `Set the date to ${label}.`;
  if (element.matches(".date-calendar-button")) return "Open the calendar to choose a date.";
  if (element.matches(".month-save-bar button[type=submit]")) return element.closest("form")?.querySelector("input[name=configuration]") ? "Save this month’s Masses as a draft for administrator review." : "Save changes to the Masses in this rota.";
  if (element.matches("input, select, textarea")) {
    const input = element as HTMLInputElement;
    if (input.readOnly) return lower.includes("link") ? "Select and copy this invitation link to share with the invited person." : "This value is shown for reference and cannot be edited here.";
    if (element.matches(".service-date-entry input")) return "Type a date such as 15 Nov 2026, or use the calendar icon.";
    if (element.matches(".time-field-entry > input")) return "Enter a time such as 9:30 am or 14:30, or use the clock button.";
    if (input.type === "search") return "Filter this list as you type. Use the X inside the field or Escape to clear the search.";
    if (input.type === "file") return "Load a saved Mass settings file to fill the month’s preview.";
    if (input.type === "month") return "Choose the month of Masses to prepare. Review the dates and times before saving.";
    if (input.type === "email") return "Enter the email address this person uses to sign in.";
    if (input.type === "tel") return "Enter a contact phone number.";
    if (input.type === "time") return element.closest(".service-editor-form, .month-service-row, .pattern-setting") ? "Set the Mass start time independently of its date." : "Choose the time for this availability period.";
    if (input.type === "date") return lower.includes("birth") ? "Choose this person’s date of birth." : "Choose the calendar date for this entry.";
    if (input.type === "checkbox") return lower.includes("range") ? "Choose an end date to mark several days unavailable." : lower.includes("exception") ? "Allow this date even though it differs from the usual weekly pattern." : `Select or clear this option: ${label}.`;
    if (element.tagName === "SELECT") {
      if (lower.includes("rota")) return element.closest(".add-mass-dialog") ? "Choose which rota receives the new Mass." : "Load the selected rota’s calendar immediately.";
      if (lower.includes("mass form")) return input.disabled ? "Clear assigned servers before changing this Mass form." : "Choose the Mass form, which determines its serving positions.";
      if (lower.includes("pattern")) return "Use a usual parish Mass pattern, or choose a one-off Mass.";
      if (lower.includes("server") || input.name === "profileId") return "Choose an active, qualified server. A server already assigned elsewhere at this Mass is unavailable.";
      if (lower.includes("qualification")) return "Choose a role this server has been trained and approved to fill.";
      if (lower.includes("administrator")) return "Choose whether this account can manage the scheduler.";
      return label ? `Choose ${label.toLowerCase()}.` : "Choose an option from the list.";
    }
    return label ? `Enter ${label.replace(/\s*[✱*]$/, "").toLowerCase()}.` : "Enter the requested information.";
  }
  if (element.tagName === "SUMMARY") {
    if (lower.includes("daily masses")) return "Show or hide this week’s daily Masses.";
    if (lower.includes("configuration")) return "Load or download the month’s Mass settings.";
    return `Show or hide ${label.toLowerCase()}.`;
  }
  if (element.tagName === "A") {
    const href = element.getAttribute("href") ?? "";
    if (href.startsWith("#position-")) return "Go to this server’s current position so its assignment can be cleared.";
    if (href === "/admin/rota/new-month") return "Prepare a new month of Masses using the usual parish schedule.";
    if (href.includes("/configuration")) return "Download this month’s Mass settings file.";
    if (href.startsWith("/admin/services/")) return "Review this Mass, edit its details and assign servers to positions.";
    if (href.startsWith("/admin/servers/")) return "Open this server’s profile and review their qualifications.";
    if (href.startsWith("/admin/accounts/")) return "Open this person’s account, contact details and linked server profile.";
    if (href.startsWith("/admin/servers?")) return "Choose a server and review approval for this serving role.";
    if (href.startsWith("/admin/rota/")) return "Review and edit the Masses in this rota.";
    if (href.startsWith("/admin/calendar")) return lower.includes("previous") ? "Show the previous calendar month." : lower.includes("next") ? "Show the next calendar month." : "Open the administration calendar to review Masses and serving positions.";
    if (href === "/admin/rota") return "Manage rotas, add a month or add a single Mass.";
    if (href === "/admin/servers") return "Manage server profiles and approved serving roles.";
    if (href === "/admin/accounts") return "Find accounts, update contact details and manage invitations.";
    if (href === "/account/settings") return "Manage household members, contact details and weekly availability.";
    if (href === "/account") return "See upcoming serving assignments and mark unavailable dates.";
    if (href.startsWith("/?")) return href.includes("service=") ? "View the serving assignments for this Mass." : "View the published parish Mass calendar.";
    return label ? `Open ${label.toLowerCase()}.` : "Open the linked page.";
  }
  if (lower.includes("publishing")) return "Publishing the rota. Please wait.";
  if (lower.includes("saving")) return "Saving the changes. Please wait.";
  if (lower.startsWith("publish")) return "Make this rota visible to the parish with its current assignments.";
  if (lower === "add mass") return "Save this Mass to the selected rota and create its serving positions.";
  if (lower.includes("extra mass")) return "Choose the date, time, form and name for an extra Mass before adding it to the month’s preview.";
  if (lower.includes("delete") && lower.includes("invitation")) return element.closest("dialog") ? "Permanently delete this invitation and disable its link." : "Review and confirm permanent removal of this invitation.";
  if (lower === "cancel" && element.closest("dialog")) return "Close this dialog without saving.";
  if (lower === "cancel") return "Cancel this invitation so its link can no longer be used.";
  if (lower.startsWith("close")) return "Close this dialog and return to the page.";
  if (lower === "clear" && element.closest(".clear-assignment-control")) return "Remove this server from this Mass position.";
  if (lower.includes("clear") && lower.includes("search")) return "Clear the search and show every account.";
  if (lower === "assign" || lower === "change") return "Save the selected server in this serving position.";
  if (lower === "grant") return "Approve this server for the selected role.";
  if (lower === "revoke") return "Remove this server’s approval for this role.";
  if (lower.includes("save name")) return "Save your name so invitations identify their sender.";
  if (lower.includes("save") || lower.includes("update")) return "Save the changes made in this form.";
  if (lower.includes("sign out")) return "Sign out of the scheduler.";
  if (lower.includes("sign in locally")) return "Sign in using the local test account’s email address.";
  if (lower.includes("sign in")) return "Sign in with the Google account registered for the scheduler.";
  if (lower.includes("invitation") || lower.includes("enrollment link")) return `Create an invitation valid for ${invitationValidityDays} days and restricted to the specified email address.`;
  if (lower.includes("remove")) return "Remove this entry from the schedule or unavailable dates shown here.";
  if (lower === "undo") return "Restore the entry that was just removed.";
  if (lower.includes("download")) return "Download the Mass settings, including this month’s edits.";
  if (lower.includes("usual time")) return "Restore the default time for this Mass pattern.";
  if (lower.includes("previous month")) return "Show the previous month in the date picker.";
  if (lower.includes("next month")) return "Show the next month in the date picker.";
  return label ? `Use this control to ${label.toLowerCase()}.` : "Activate this control to continue.";
}
