# QA scripts (Playwright)

Run after `npm run build` with the site served locally: `npx serve dist -l 4321`.
They need `playwright` installed and Chrome at `/usr/bin/google-chrome`.

| Script | What it checks |
|---|---|
| `t10.cjs` | 21 pages load without JavaScript errors |
| `t3.cjs` | "Booked here" on every hotel card, saved and shown in the Bookings tab |
| `hcard.cjs` | Hotel cards identical in all 7 cities (phone and desktop), no area-search links |
| `allmaps.cjs` | Every day-map pin matches its stop number |
| `wint.cjs` | "In winter" notes only on winter dates |
| `wx.cjs` | Weather by dates (mocked Open-Meteo) |
| `grid.cjs` | Place cards of equal height |
| `intro.cjs` | Day openings, light and dark |
| `card.cjs "<name>" <city>` | Screenshot of one place card (needs both arguments; without them it crashes — not a site error) |
| `all.sh` | **Run this.** Builds, starts the local server if it stopped, runs every check below; prints ALL PASSED or which failed |
| `nav.cjs` | Day navigation, all 7 cities (and switching language keeps the open day): Google Maps day links (no repeats, no origin = destination), day kept in the address, stop list when the map can't load, booked hotel as start |
| `bkgroups.cjs` | Bookings tab by deadline: in progress first, late / next 60 days open, later months folded, booked last |
| `prep.cjs` | Preparations page order (checks, forms, apps), 390/1280, he/en, overflow |
| `bkprotect.cjs` | Marked bookings when the plan changes: moved dates → "Needs checking" with old and new dates, calendar asks to download again, "I updated" clears it; a new route lists marks from the previous route |
| `bktap.cjs` | Bookings status button is 44×44 on a phone, and "Undo" restores the previous status |
| `w360.cjs` | Every page at 360 px, he/en, with and without a saved trip: no horizontal overflow, header fits |
| `clickall.cjs` | Audit: every page he/en, phone/desktop, with and without a trip — opens every details, presses every button, follows every internal link; JS errors, broken links, overflow (slow, ~5 min; not in all.sh) |
| `journey-new.cjs` / `journey-back.cjs` | Audit: first-time phone visitor and returning desktop visitor, screenshot at every step into /tmp/audit |
| `expert.cjs` | Audit: per page text size, contrast, tap targets, unnamed links, alt, headings, page weight |
| `hometrip.cjs` | Home "your trip" card: none / route without date / upcoming (countdown, next, changed booking, official update) / during (today's plan) / after; he/en |
| `bkdetails.cjs` | Booking details: confirmation number and free-cancellation date on a booked item, shown on the row, in the calendar file, and (within 3 weeks) on the home card |
| `raft.cjs` | Yangshuo raft: the day line links to Trip.com, and the Bookings row says "best booked by" 3 days before |
| `home.cjs [tag]` | Home page hero and experience cards, 390/1280, light/dark, he/en, overflow |
| `rcards.cjs` | Routes page: cards, the "can't skip" city buttons (Beijing dims route A), compare table; 390/1280, light/dark, he/en, overflow |

Any shared component change is checked in all 7 cities, at 390 and 1280 px, light and dark, Hebrew and English.
