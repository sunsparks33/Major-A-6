# Club content

Edit [`club-config.json`](./club-config.json) to update the public club schedule and content. The site reads this JSON through `runs.ts`; no admin password or database is required.

- **Weekly runs:** `weekday` uses JavaScript numbering (`0` Sunday through `6` Saturday). Keep `time` as the display label and set `hour` / `minute` to the local 24-hour start time used by the countdown. Update `meetingPoint` and its Google Maps `mapsUrl` together.
- **Pace groups:** Give each option a unique `id` within the run, a short `label`, and a `pace` description. These options appear in the RSVP form.
- **Featured routes:** Update the name, area, distance, elevation, surface, difficulty, pace, and map link.
- **Announcements:** Update the category, date label, title, and message. They appear in the clubhouse section.
- **Club details:** `clubRules` and `communityLinks` supply the rules and social links shown on the landing page.

Keep the JSON valid and preserve the field names and shapes represented by the TypeScript interfaces in `src/types/club.ts`. Restart the development server after edits; production deployments need a new build to publish content changes.
