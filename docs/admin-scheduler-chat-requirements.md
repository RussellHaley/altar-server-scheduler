# Admin scheduler chat requirements

**Status:** Draft for review

Give signed-in administrators a way to ask scheduling questions inside the scheduler website using their existing account. Start with Gab AI and read-only answers. The scheduler supplies the facts about Masses, staffing and eligibility. The model interprets the question and helps present the answer.

Set `SCHEDULER_CHAT_ENABLED=true` and provide `GAB_API_KEY` in the local or trial server environment to try the assistant with fictional data. `SCHEDULER_CHAT_MODEL` defaults to `arya`. Gab receives the question and returns a proposed lookup. The scheduler checks the lookup and displays saved results locally. The assistant allows 30 searches per hour and one concurrent search per app process. Those counters reset on restart.

The assistant can list and count Masses, show upcoming staffing gaps, list assignments at one Mass, find eligible cover for a position, report serving coverage, look up rota status, and list active roles. Mass filters include day of week, time, title, form, colour, cotta and cancellation. Searches cover up to 93 days and show up to 25 rows. If more than one Mass or position fits, the reply lists choices so the administrator can refine the question.

Staffing questions can combine Mass form and weekday. A question about one role can return both the count and the matching Masses, using recorded assignments at Masses with active positions for that role. Whole Mass cover checks use current qualifications, availability and conflicting bookings. When the same person is eligible for several openings, the results identify that overlap. For publication questions, the assistant resolves one rota and compares it with the saved snapshot from its latest publication. These lookups share scheduler functions with MCP and use the website administrator's session.

## Administrator experience

- Add **Scheduling Assistant** under **Admin** in the desktop sidebar and mobile Menu. Use the existing page, form and button styles. Make the input, send and cancel controls keyboard accessible, with pending and error messages available to screen readers. [Brand style guide](branding/style-guide.md)
- Accept one question at a time. Keep one private chat per administrator and restore its latest 50 answered questions on return. Clear Chat deletes the transcript and lookup context. The Include Unpublished Rotas preference is stored separately from the transcript and remains set after clearing.
- Support follow-ups from the last completed lookup. A Mass reference is resolved from the saved results and checked against the current rota scope. A date-range follow-up can reuse the previous lookup with new dates or narrower filters. Gab receives the new question plus the previous lookup type, date range and number of Mass references. Stored questions, answers and record IDs are excluded from that hint.
- Send with Shift+Enter and open Mass and rota links in a new tab.
- Show what the scheduler found in structured results with links to the relevant Mass or rota. The app constructs these links and renders names from local data when the result calls for them. If results are partial, say which dates or records were covered and offer a way to narrow the question.
- Ask for a date, Mass or position when the question is ambiguous. Display dates and times in parish local time (`America/Vancouver`) and show the date range used for relative requests such as “this weekend.” Default to published rotas. Include and label unpublished rotas when the administrator explicitly requests them or selects an unpublished rota as the context.
- Provide clear feedback for no matches, cancellation, timeouts, quota limits and provider unavailability. The regular calendar and rota editor remain usable throughout.

## First release workflows

| Question | Expected result |
| --- | --- |
| “Which Masses are Lace this month?” | List Masses with the saved Lace cotta style by date and time. |
| “Which Masses still need servers this weekend?” | Show open positions and occupied positions that need cover. Use the same staffing rules as the Mass pages, including Masses that meet minimum staffing and still have preferred positions open. Keep clergy counts separate. |
| “Who can cover Acolyte 1 at this Mass?” | Resolve one exact Mass and position. If needed, offer choices from the scheduler. Use the existing qualification, availability and booking checks, and display candidates with a link to the Mass. A candidate is someone eligible to serve. The administrator still arranges cover separately. |

Reuse the existing Mass list, staffing gaps and eligible-server operations, with a narrowly scoped position lookup when needed. Use the same scheduling logic as the external MCP tools. Read-only chat can link to the normal editor when the administrator asks to change an assignment. [MCP tool catalogue](scheduler-mcp-interface.md#tools) · [Altar-server staffing rules](altar-server-staffing-rules.md)

## Access and data handling

- Use the existing Auth.js session and current administrator permission on every chat request. Protect the server entry point with a same-origin check, enforce limits before calling inference, and derive the active schedule scope on the server. Signed-out users, servers and household accounts must be denied even if they submit a request directly.
- Run only explicitly allowed read operations with validated arguments, bounded date ranges and result sizes. Validate record references in the request's authorized context. Keep permissions and tool execution in the Next.js app. The external `/mcp` endpoint keeps its own authentication and remains available to its existing clients. [MCP access and deployment](scheduler-mcp-interface.md#access-and-deployment)
- Treat provider responses and tool text as untrusted. Use app-controlled links and structured results, and escape model text in the browser. The chat tool list excludes mutations, publication, imports, SQL, external URLs and vendor-hosted tools.
- Start the provider trial with fictional data in an isolated database. Before enabling real parish data, confirm the approved data categories, model and routing path, and the provider's terms, retention and processing arrangements. Apply outbound filtering to prompts as well as tool results. Use local selections and short-lived references for identifying details. Exclude contact details, dates of birth, guardian details and private absence notes from provider payloads. Keep both raw prompts and raw tool results out of operational logs.

## Inference providers

- Use **Gab AI** as the initial provider and **Arya** as the first model to test. Keep endpoint, model, and credential configuration server-side. Use an explicit model ID. Verify that the chosen account and model can return a tool call, consume the matching tool result, and report usage. A plain chat response alone is insufficient. [Gab API reference](https://gab.ai/docs/api-endpoints)
- Define a TypeScript adapter that accepts bounded messages and tool definitions and returns normalized text, tool calls, usage and errors. Keep SDK-specific request shapes, response formats and retry behavior behind the adapter. The `openai` Node SDK is the initial client candidate for compatible endpoints.
- Allow a deployment operator to select an approved provider and model by configuration. The same UI, orchestration and scheduling tools must work with a different adapter. DigitalOcean serverless inference and other LLM routers can be added after verifying the selected model's tool-call support, data handling and usage reporting. Require approved endpoints and model routes. Record the actual routed model when the provider reports it. Keep automatic fallback disabled for the initial trial. [DigitalOcean inference features](https://docs.digitalocean.com/products/inference/details/features/)

## Limits and operations

- Provide a server-side switch that disables chat. Set explicit bounds on input length, date ranges, result size, output, calls per request, elapsed time and concurrent runs. Stop future calls when a request is cancelled. Account for provider calls that may still have been billed.
- Enforce per-account rate limits and a deployment-wide usage cap. Reserve usage before billable calls and reconcile actual usage afterwards, including timeouts with unknown charges. Track Gab credits and any future provider currency separately. Make retries explicit and count them against the same limits.
- Record the request ID, account, provider and model, latency, call counts, reported usage and outcome. Keep secrets and schedule content out of telemetry. The scheduler must handle absent provider configuration or an outage without disrupting manual work.

The assistant writes one `scheduler_chat_request` entry to the server log per authorized request. The category identifies the lookup, or is `unclassified` when no lookup can be validated. `inferenceCalls` and `schedulerCalls` count attempts separately, including work attempted before a timeout or failure. `inputTokens` and `outputTokens` contain the provider-reported counts, with `0` when no inference call was made and `null` when usage was unavailable. Match the log to the HTTP response using `X-Request-ID`.

The log records the request phase, time spent in inference and scheduler lookups, and the selected tool when its name matches a supported lookup. Failures use stable codes for provider HTTP and connection errors, truncated or invalid model replies, invalid tool JSON, and scheduler lookup failures. Provider HTTP errors also record the status number. Timeouts and cancellations include the phase where they occurred. Some clarification replies include a separate reason, such as no tool selected or invalid arguments. The log excludes prompts, tool arguments, provider error bodies, and credentials.

`requestSummary` describes the validated lookup using only the search type, optional cotta style, a broad date-range length and the requested publication scope. For example, `Lace cotta lookup · one-day range · published rotas`. When there is no validated lookup, it records `No validated scheduler lookup`. Set `SCHEDULER_CHAT_LOG_SUMMARY=false` in the app environment and restart the app to omit the field from new entries. Earlier entries follow the retention policy of the server logs.

Administrators can rate an assistant reply or clarification and add an optional comment of up to 1,000 characters. PostgreSQL stores the latest feedback for each request in `"SchedulerChatFeedback"`. Join it to the corresponding log entry by `requestId`. Feedback stays in the database and is excluded from provider requests and operational logs.

```sql
SELECT "requestId", "accountId", "rating", "comment", "createdAt", "updatedAt"
FROM "SchedulerChatFeedback"
ORDER BY "updatedAt" DESC;
```

## Acceptance checks

- In an isolated trial, complete all three workflows and compare answers and links with the same records in the normal scheduler UI. Include ambiguous dates, multiple Masses at similar times, no eligible candidate and partial results.
- Verify that a signed-out or non-admin user, including one whose administrator permission was withdrawn, cannot use the chat endpoint. Verify that crafted tool arguments and instructions embedded in a prompt or result cannot invoke writes or disclose records outside the permitted scope.
- Inspect outgoing test payloads and logs for excluded fields. Confirm that the UI displays the intended local names without sending them to inference.
- Test provider errors, timeouts, duplicate submissions, cancellation and concurrent requests at the usage cap. Verify the assistant can be disabled and that a second test adapter can complete a workflow through the same app code.

## Later work

### MCP usage and retention

- Record one structured event per authorized MCP tool call with the request ID, account, tool name, duration, outcome and a batch ID when available. Keep tool arguments, results and credentials out of usage logs. Keep the approval and apply audit trail for schedule changes.
- Record provider, model and token totals when the scheduler itself calls an inference provider. External MCP clients own their model sessions. Report those token totals only if an approved client integration supplies them, and mark unavailable usage as unknown.
- Keep usage records across app replacements and define a retention period. Support reporting by date, account and tool, with separate totals for MCP calls, scheduler operations and inference.

When a later release prepares changes, reuse the existing scheduling solver and batch review. The administrator reviews the exact proposal on the scheduler page. Applying it requires explicit approval and the existing stale-preview and eligibility checks. Treat publishing as its own reviewed action. [Batch review and apply](scheduler-mcp-interface.md#preview-approval-and-commit)

Before a live-data pilot, agree who can participate, what usage cap to apply, which data may leave the scheduler and how the provider account is operated. Use the fictional trial to decide whether conversation follow-ups or draft-rota proposals are the more useful next step.
