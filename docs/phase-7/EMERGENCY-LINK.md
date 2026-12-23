# Emergency link (build 11, item 9): design

Owner messages 2026-12-23-02 (Q4, Q11) and 2026-12-23-03 (L-3, L-4). Written 23 December 2026, before building.
Nothing here needs a new decision. No new permission, no new service, no cost.

**What it is.** A web link the runner starts and sends themselves. Whoever has it sees the street, the time and a map link in any browser, without RunLime or an account. It works without a run and does not end with one.

| Rule | How it is built |
|---|---|
| Starts and sends | One tap on "Start an emergency link" (Emergency screen) makes the link and opens the phone's share window. While it is on, the SMS and WhatsApp buttons for saved contacts carry the link too. RunLime sends nothing itself |
| Address | `https://<website>/where#<64 random characters>` (244 random bits). The part after `#` is never sent to the website, so it is in no server log and no referrer. The page sends it to the database in the body of a request |
| Stored | The database keeps only a SHA-256 hash. The phone keeps the link itself, to send it again |
| Lasts | 6 hours from the start, or until Stop. The server decides the end |
| 3 hours | A phone notification and a notice in the app ask if it is still needed. No answer: it stays on. "Yes, still needed" only closes the question; the end does not move |
| Before the end | 15 minutes before: "ends at …; you can start a new link" |
| Nobody stopped it | At 6 hours the exact position is removed. The last known street and its time stay readable for 24 hours, then the row is deleted. "Remove it now" ends that early |
| Stopped | The row is deleted at once and the link is dead. A page that is already open clears within 15 seconds |
| Stopped with no connection | The phone stops sending at once. The request to close the link is kept on the phone and tried again every 15 seconds while RunLime is open, and at each opening, until it works. The app says so |
| Account deleted | The row goes with the account, at once. Sign-out closes the link first |
| One link | A new link replaces the one that is on; the old one is dead |
| What the page shows | Street first, large, with its time. Accuracy, a map link, how old the position is, and 811 / 999 / 990. No coordinates in the text, no name. Not indexed |
| "You are sharing" | A notice with **Stop sharing** on every screen. On Android also an ongoing notification, on the lock screen too, with the app closed |

**Position.** Android allows RunLime one location service, and the run recorder has it. The link uses the same one: during a run it reads the run's positions; without a run the service runs for the link alone, with its own words ("You are sharing where you are"). Starting a run takes it over; ending the run gives it back while the link is on. The link's positions are never stored as a run. A position goes out every 15 seconds at most. A gap (no signal, dead spot) never ends the link: the page shows the last one and its age.

**Street.** The phone looks the street up at OpenStreetMap, as the Emergency screen does, only after moving 100 m and at most once a minute. A street is shown as "near" only when it belongs to the position shown (FA-04). Otherwise it is "last known street", with its own time.

**Who can do what.** Start, update and stop: only the signed-in owner of the link, through database functions. Read: anyone with the link, through one function. Nobody reads the table directly.

**Known limits.** No connection: no link can be made; the screen says so and offers SMS. If the battery dies, or the phone's maker stops the app, the page shows the last position and its age. Stopped offline with RunLime then closed: the link closes when RunLime is next opened with a connection, or ends by itself. iPhone: not tested.
