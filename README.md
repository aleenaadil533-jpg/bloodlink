# BloodLink

**A single-page application for managing blood donors and matching them to urgent requests**

**Live prototype:** https://aleenaadil533-jpg.github.io/bloodlink/

![BloodLink dashboard](docs/screenshots/01-dashboard.png)

## Vision

Every blood donor society should be able to find a compatible donor who is actually able to give within minutes of an emergency call, instead of losing hours to WhatsApp groups and spreadsheets.

## Background

In Pakistan, much of the blood needed for surgery, childbirth, accidents and thalassemia transfusions comes from replacement and volunteer donors. University blood societies and volunteer groups fill this gap. They usually keep donors in WhatsApp groups and shared spreadsheets. When a request comes in ("B+ needed in Lahore, tonight"), a coordinator has to scroll through messages, guess who is compatible, and ring people who may have donated only last month and are not allowed to give again. BloodLink puts that knowledge into one simple tool. It knows the compatibility rules, knows who is still resting after a donation, and keeps every request moving until it is fulfilled.

## Project scope

BloodLink is a browser-based single-page application for the coordinator of a university blood society or volunteer group in Pakistan. It replaces the WhatsApp groups and spreadsheets these groups use to track donors, so that a suitable donor can be found quickly when an urgent request arrives.

In scope, the coordinator can register donors with their blood group, city, area, contact number and last donation date, and then edit, delete and search them. The system applies the standard red-cell compatibility rules, so a request for B+ in Lahore lists every compatible group (B+, B−, O+, O−) rather than exact matches only. It marks a donor unavailable for three months after each donation and shows when they can give again. Requests are tracked from open, to donor contacted, to fulfilled, and a donation can be recorded against a request. A dashboard shows available donors by blood group and city. All data can be backed up to a JSON file and restored from it.

The application runs entirely in the browser with HTML, CSS and JavaScript. Data is stored only in the browser's local storage on the coordinator's device, with no server, account system or outside service. It is hosted as a static site on GitHub Pages, so it opens in any modern browser.

Out of scope are donor self-registration, SMS or WhatsApp messaging, links to hospital or blood bank systems, multi-user syncing, medical screening beyond the donation interval, and blood bank stock management. These may be considered for later versions.

## Requirements

| ID | Requirement | Type | How it is met / tested |
|----|-------------|------|------------------------|
| R1 | The coordinator can add, edit and search donors by blood group and city. | Functional | Donors page: form with validation (required fields, phone format, no duplicate phone numbers) and filters for text, group, city and status. |
| R2 | The system finds compatible donors for a request, using blood-group compatibility rules. | Functional | `BloodGroup.donorsFor()` holds the red-cell rules. Matches are ranked: exact group first, O− last. |
| R3 | The system marks a donor unavailable for 3 months after their last donation. | Functional | `Eligibility.isAvailable()` compares today with last donation + 3 calendar months (month-end dates are clamped). |
| R4 | Donor data stays only on the coordinator's device, with no outside service. | Non-functional (privacy) | Data is kept in `localStorage`. The app makes no network calls apart from loading its font. Backup is a local JSON file. |
| R5 | Search results appear within 1 second for up to 500 donors. | Non-functional (performance) | The Donors page shows the measured search time. Tested with 549 donors: search under 1 ms, search plus render about 16 ms. |

## User stories

| ID | As a… | I want to… | So that… | Sprint |
|----|-------|------------|----------|--------|
| US1 | coordinator | register a donor with blood group, city, phone and last donation date | I have one reliable list instead of chat messages | 1 |
| US2 | coordinator | edit or delete a donor's details | the list stays accurate when people move or change numbers | 1 |
| US3 | coordinator | search donors by name, blood group, city and status | I can answer "who do we have in Lahore?" in seconds | 1 |
| US4 | coordinator | see automatically when a donor can give again | I never call someone who donated less than 3 months ago | 1 |
| US5 | coordinator | enter a request and see every compatible, eligible donor in that city | I don't miss O+ or B− donors when B+ is asked for | 2 |
| US6 | coordinator | mark a request as donor contacted and then fulfilled | the team knows which emergencies still need help | 2 |
| US7 | coordinator | record that a donor gave blood for a request | their 3-month rest starts and the units count goes up | 2 |
| US8 | society admin | see available donors by blood group and city at a glance | I know which groups we are short of before an emergency | 3 |
| US9 | coordinator | back up all data to a file and restore it | nothing is lost if I change phone or laptop | 3 |

## Features

1. **Donor register**: add, edit, delete and search donors with blood group, city, contact details and last donation date.
2. **Eligibility check**: a donor is marked as resting for 3 months after donating, with the date they can give again.
3. **Compatibility matching**: for "B+ needed in Lahore", BloodLink shows B+, B−, O+ and O− donors, with exact matches first and O− kept for last.
4. **Request tracker**: open → donor contacted → fulfilled, with units donated and a "Donated" action that records the donation.
5. **Dashboard**: donors who can give today, by blood group and city, plus a compatibility chart.
6. **Backup and restore**: download all data as a JSON file and restore it on any device, with validation and a preview before replacing.

## Project plan

The project follows Scrum-style one-week sprints with a prioritised product backlog.

| Sprint | Dates | Goal | Backlog items | Status |
|--------|-------|------|---------------|--------|
| 0 | 24–30 Nov 2026 | Initiation | Vision, scope, requirements, backlog, first UML models | Done |
| 1 | 1–7 Dec 2026 | Donor register | F1 add/edit/search donors, F2 eligibility rule, local storage | Done |
| 2 | 8–14 Dec 2026 | Matching and requests | F3 compatibility matching, F4 request tracker | Done |
| 3 | 15–21 Dec 2026 | Dashboard, backup, hosting | F5 dashboard, F6 backup/restore, GitHub Pages, automated tests, mid-project review | In progress |
| 4 | 5–18 Jan 2027 | Testing and refinement | Usability test with society coordinators, accessibility checks, fixes from feedback | Planned |
| 5 | 19 Jan – 1 Feb 2027 | Final release | Final polish, user guide, final report and presentation | Planned |

## Design

| Model | File |
|-------|------|
| Use case diagram | [docs/uml/use-case.png](docs/uml/use-case.png) |
| Class diagram | [docs/uml/class.png](docs/uml/class.png) |
| Data flow diagram, level 0 (context) | [docs/uml/dfd-0.png](docs/uml/dfd-0.png) |
| Data flow diagram, level 1 | [docs/uml/dfd-1.png](docs/uml/dfd-1.png) |
| Data flow diagram, level 2 (match donors) | [docs/uml/dfd-2.png](docs/uml/dfd-2.png) |

## Run it

No build step and no install. Either:

- open the live prototype at https://aleenaadil533-jpg.github.io/bloodlink/, or
- download this repository and open `index.html` in Chrome, Edge or Firefox.

On first run, BloodLink loads 48 made-up sample donors and 4 requests so there is something to try. Clear them under **Backup → Delete all data**.

## Project structure

```
index.html        the single page: four views (Dashboard, Donors, Requests, Backup)
styles.css        layout and theme (light and dark)
app.js            BloodGroup, Eligibility, Store, Matching and UI code
tests/e2e.test.js automated browser tests (Playwright)
docs/uml/         UML and data flow diagrams
docs/screenshots/ screenshots of the prototype
```

## Tests

`tests/e2e.test.js` drives the app in a real browser and checks the compatibility rules, the 3-month rule (including month-end dates), adding and editing donors, duplicate detection, request status changes, persistence after reload, backup, restore, rejection of bad files, search speed with 500+ donors, and the mobile layout.

```
npm install playwright
npx playwright install chromium
node tests/e2e.test.js
```

## Technology

HTML5, CSS3 and plain JavaScript (ES2020), with no framework. Browser `localStorage` for data, the File API for restore, and GitHub Pages for hosting.

> BloodLink is a coordination tool. It does not replace medical screening: the blood bank always checks each donor's eligibility on the day.
