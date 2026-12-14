#set document(title: "SJHN Rota Trial User Guide", author: "Saint John Henry Newman Catholic Church")
#set page(
  paper: "us-letter",
  margin: (x: 0.72in, top: 0.64in, bottom: 0.66in),
  numbering: "1",
  footer: context [
    #line(length: 100%, stroke: 0.6pt + rgb("#B69A65"))
    #v(4pt)
    #set text(size: 8.5pt, fill: rgb("#40566A"))
    SJHN Rota Trial User Guide #h(1fr) #counter(page).display()
  ],
)

#let burgundy = rgb("#800C20")
#let navy = rgb("#082C4D")
#let ink = rgb("#172B42")
#let muted = rgb("#40566A")
#let gold = rgb("#B69A65")
#let ivory = rgb("#FDF6EF")
#let border = rgb("#D0D9E1")

#set text(font: "Liberation Sans", size: 11.5pt, fill: ink, lang: "en")
#set par(leading: 0.62em)
#set heading(numbering: none)
#show heading.where(level: 1): set text(size: 24pt, fill: burgundy, weight: "bold")
#show heading.where(level: 2): set text(size: 14pt, fill: navy, weight: "bold")
#set enum(indent: 1.15em, body-indent: 0.55em, spacing: 0.6em)
#set list(indent: 1em, body-indent: 0.55em, spacing: 0.55em)

#let note(body) = block(width: 100%, fill: ivory, stroke: (left: 2pt + gold), inset: 10pt, body)
#let route(body) = block(
  width: 100%, inset: (x: 10pt, y: 7pt), fill: rgb("#F1F5F8"),
  stroke: 0.5pt + border, text(weight: "bold", fill: navy, body),
)
#let step-box(title, detail) = block(width: 100%, height: 58pt, fill: ivory, stroke: 0.5pt + gold,
  inset: (x: 8pt, y: 7pt), [
    #text(fill: navy, weight: "bold")[#title]
    #linebreak()
    #text(size: 9.5pt, fill: muted)[#detail]
  ])
#let arrow = align(center + horizon, text(size: 16pt, fill: burgundy)[→])
#let shot(file, alt, caption, height) = block(breakable: false, width: 100%, [
  #align(center, image("assets/trial-user-guide/" + file, width: 100%, height: height, fit: "contain", alt: alt))
  #v(1pt)
  #text(size: 9pt, fill: muted)[#caption]
])

#block(width: 100%, fill: burgundy, inset: (x: 16pt, y: 15pt), [
  #text(fill: white, size: 11pt)[Saint John Henry Newman Catholic Church]
  #linebreak()
  #text(fill: white, size: 26pt, weight: "bold")[SJHN Rota Trial User Guide]
])
#v(5pt)
Use the trial to practise preparing a month of Masses, setting up altar servers and assigning them to serve. The screenshots use January 2027 and a fictional server, Alex Morgan. On the shared trial, use the practice month and accounts agreed with your trial coordinator.

== Sign in to the trial

+ Open #link("https://rota.sjhn.ca/signin")[*rota.sjhn.ca/signin*].
+ Enter your *Email Address* and *Trial Passcode*, then select *Sign In*. Use the details provided for your own trial account.
+ Look for *Admin* in the left sidebar. On a phone, open *Menu*. If your account has administrator access, you’ll see *Rotas & Masses*, *Servers* and *Accounts* there.

== How the pieces fit together

#grid(
  columns: (1fr, 17pt, 1fr, 17pt, 1fr, 17pt, 1fr),
  step-box([Mass schedule], [Dates, times and positions]),
  arrow,
  step-box([Server profiles], [People and approved roles]),
  arrow,
  step-box([Assignments], [One person in a position]),
  arrow,
  step-box([Publication], [Makes the rota visible]),
)

A *rota* is a schedule for a date range, usually one month. Each Mass has a *form*, such as Low Mass or Solemn Mass. The form supplies the serving positions for that Mass. A *qualification* records that a server has been approved to fill a particular role.

== Where to go

#table(
  columns: (1.2fr, 3.8fr),
  inset: (x: 9pt, y: 7pt),
  stroke: 0.5pt + border,
  fill: (column, row) => if row == 0 { rgb("#EDF2F6") } else { white },
  table.header([*Menu item*], [*Use it to*]),
  [*Rotas & Masses*], [Create a rota, open a Mass, assign servers or publish the rota.],
  [*Servers*], [Create serving profiles and record approved roles.],
  [*Accounts*], [Manage adult access and, where applicable, create an invitation.],
  [*My schedule*], [See your household’s upcoming published assignments and mark unavailable dates.],
  [*Parish rota*], [See published Masses on the calendar.],
)

#pagebreak()

= Create the Mass schedule

#route[Admin → Rotas & Masses → Add a New Month]

+ Choose the month under *Month Setup*. The scheduler builds a preview from the parish’s usual Mass times. When a previous monthly setup is available, its recurring pattern is used as the starting point.
+ Open *Usual times and Mass forms* for recurring changes. The initial pattern has weekday and Saturday morning Masses, plus Sunday morning Low Mass and Sunday afternoon Mass. In that pattern, the afternoon Mass starts at 3:30 p.m. on the first Sunday and 2:30 p.m. on the other Sundays.
+ For a one-off change, edit that Mass in the preview. For example, move the Saturday 2 January Low Mass from 9:30 a.m. to 10:00 a.m. Use *Add an Extra Mass* for an additional Mass. These date-specific changes stay with that month.
+ Check the dates, times and forms, then select *Add January 2027* or the button for your selected month. This saves a draft. Open it from *Rotas & Masses* to review or start assigning servers.

#shot("month-setup.png", "Month Setup for January 2027 with the usual times and Mass forms section.",
  [Choose the month with the outlined picker. Open *Usual times and Mass forms* to change the recurring pattern.], 1.72in)

#note[*If the month already exists*, open its rota under *Rotas & Masses* and make the change there. Open an individual Mass to edit its date or time and retain its assignments. Check whether the existing assignees can still serve at the revised time.]

== If you already have an Ordo calendar export

In *Rotas & Masses*, choose *Import Calendar* and select the prepared JSON calendar export. Select *Review Calendar*, check the list of months and any issues, then select *Import Rota* or *Import Rotas*. The imported months start unpublished. For the same month, choose either the month builder or the Ordo import as your starting point.

#pagebreak()

= Set up servers

#route[Admin → Servers → + Server]

+ In *Add Server*, enter the server’s first name, last name and date of birth. Select *Adult* or *Child* under *Profile Type*.
+ For an adult, select their existing account if available or choose *Link Later*. For a child, select the existing *Parent or Guardian Account*. The adult manages the child’s schedule and availability through that account.
+ Select *Add Server*, then open the new profile. Under *Qualifications*, choose an approved role and select *Grant*. Repeat for each role the server is trained and approved to fill. For example, grant Alex Morgan *Acolyte* before assigning Alex to that role.

#shot("add-server.png", "Add Server dialog with name, date of birth, profile type and account fields.",
  [The outlined *Profile Type* choice determines which account field the form shows.], 3.8in)

== When someone needs sign-in access

A server profile is the record you assign to a Mass. An adult’s sign-in account lets them view assignments and manage availability. In this passcode trial, ask your trial coordinator to arrange access for anyone who needs a new trial login. In the regular enrollment workflow, administrators use *Accounts → Invite Adult* and share the generated link with the invited adult.

#pagebreak()

= Assign servers and review the rota

#route[Admin → Rotas & Masses → Open a rota → Open a Mass]

+ Confirm the Mass date and time. Under *Altar Servers*, choose an available server from the dropdown for the position you want to fill. Try choosing Alex Morgan for an *Acolyte* position at the 3 January Sunday Low Mass.
+ Select *Save* at the bottom of the Mass page. The team count and staffing badge show the saved assignments. Check that the server’s name appears in the intended position.

#shot("assign-servers.png", "Altar Servers section showing the saved Acolyte assignment for Alex Morgan.",
  [Alex is assigned to *Acolyte 1*. The team count at the top shows the saved assignment.], 2.62in)

If a name is missing, check that the profile is active and has the exact role qualification. If a name is marked unavailable, check the server’s weekly availability and any date or Mass-specific blocks. A *Move from* choice moves someone from another role at the same Mass and leaves the earlier position open.

== Before publishing

- Open the rota and check that the Mass dates and times are correct.
- Review staffing badges and check any unavailable assignees. Clergy positions have their own count.
- Confirm that the rota is the one intended for publication. For practice, leave the shared trial rota unpublished unless the trial coordinator has arranged a publication test.

On the rota page, select *Unpublished*, read the confirmation and select *Publish Rota* when ready. Everyone can then see the Mass dates and times on the parish calendar. Signed-in parish users can see serving assignments, and assigned servers see their Masses under *My schedule*. Future saved edits are visible immediately. The scheduler sends no automatic publication notice.
