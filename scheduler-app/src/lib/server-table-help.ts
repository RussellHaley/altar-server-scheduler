export type ServerTableHelp = {
  heading: string;
  context?: string;
  details?: string[];
  status?: string;
  action?: string;
  note?: string;
};

export function serverHelpAttributes(help: ServerTableHelp) {
  return {
    "data-server-tooltip": JSON.stringify(help),
    "data-tooltip": [help.heading, help.context, ...(help.details ?? []), help.status, help.action, help.note].filter(Boolean).join(" "),
  };
}
