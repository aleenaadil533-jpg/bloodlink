# BloodLink

**A one-page application to keep all the data of blood donors and match
it with an urgent call.**

**Live prototype:** https://aleenaadil533-jpg.github.io/bloodlink/

**Source code:** https://github.com/aleenaadil533-jpg/bloodlink

![BloodLink dashboard](docs/screenshots/01-dashboard.png)

# Vision

Every blood donor society should have a blood donor who is compatible
with them, and who can donate blood within a few minutes, after
receiving an emergency call, rather than waiting for hours to see if
anyone is available or on WhatsApp groups and spreadsheets.

# Background

In Pakistan most blood required for surgeries, child births, accident
and thalassemia patients comes from replacement and volunteer donors.
This is where the volunteer groups and the University's blood societies
come in. They generally maintain groups on WhatsApp and shared
spreadsheets with donors. When a request is received (“B+ needed in
Lahore tonight”), a coordinator needs to scroll through the messages and
make an educated guess as to who will be compatible, and ring people who may have donated only last
month, but are not allowed to donate again. BloodLink captures that
knowledge in one easy-to-use piece of software. It understands
compatibility guidelines, is aware of those who are still recuperating
from a donation and ensures that each and every request is advanced till
it is fulfilled.

# Project scope

BloodLink is a single page application that will be hosted on a web
browser for the coordinator of a university blood society or blood
volunteer group, in Pakistan. It will take the place of the WhatsApp
groups and spreadsheets that the groups have to use to keep tabs on
donors and have the right donor reach out to them when the need arises.

The coordinator can register donors with their blood group, city, area,
contact number and last donation date and edit, delete and search the
registered donors. The system uses the general rules of red-cell
compatibility and therefore would not only list all groups compatible
with the B+ request (B+, B−, O+, O−), based on the ABO and Rh blood
groups, rather than exact matches only. It marks a donor as not
available for three months after giving and shows when to expect him or
her to be available again. Requests are being monitored from first
opened to donor contacted to fulfilled and a donation can be made
against a request. A dashboard indicates availability of donors based on
blood group and city. All data can be backed up to a JSON file and
restored from that file.

The application is 100% web based and consists of HTML, CSS and
JavaScript. No server, no account system or outside service, only the
local storage of the coordinator's device will be used to store the data
in the browser. It's a static website and is on GitHub Pages, so it
should display in any modern browser.

Donor self-registration, SMS or WhatsApp messaging, link with
hospital/blood bank systems, multi-user synchronization, medical
screening outside the donation period and blood stock management are
excluded. For future versions, these may be used.

# Requirements

| **ID** | **Requirement**                                                                           | **Type**                     | **The way in which it is met / tested**                                                                                                                                  |
|--------|-------------------------------------------------------------------------------------------|------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| R1     | The coordinator is able to add, edit and search donor based on blood group and city.      | Functional                   | Donors page: validators (required fields, phone format, filter for duplicate phone numbers) and filters for text, group, city and status.                                |
| R2     | Blood-group compatibility rules are used to find compatible donors for a request.         | Functional                   | BloodGroup.donorsFor() contains the red-cell rules. Matches are ranked: exact group first, O− last.                                              |
| R3     | The system indicates that a donor can not be used for 3 months after their last donation. | Functional                   | Eligibility.isAvailable() compares today to last donation + 3 calendar months (month-end dates are "clamped")                                                            |
| R4     | Donor data is stored only on the coordinator's device, and no outside service is used.      | Non-functional (privacy)     | LocalStorage is used to store data. This application does not make any network calls except for the call to load the font. It's a local JSON file that serves as backup. |
| R5     | Results of searches come up in 1 second or less for up to 500 donors.                     | Non-functional (performance) | This search time is reported on the Donors page. 549 donors tested: search speed is \< 1ms, search plus render is ~16ms.                                                 |

# User stories

| **ID** | **As a…**     | **I want to…**                                                                | **So that…**                                                                     | **Sprint** |
|--------|---------------|-------------------------------------------------------------------------------|----------------------------------------------------------------------------------|------------|
| US1    | coordinator   | Register a donor blood group, city, phone number and last blood donation date | I have only one list I can be sure of, rather than chat messages                 | 1          |
| US2    | coordinator   | Edit or delete a donor's information.                                         | the list remains up-to-date as people move and/or change numbers                 | 1          |
| US3    | coordinator   | Find donors by giving their name, blood group, city and status.               | I can give you the answer to "who do we have in Lahore?" in just few seconds.    | 1          |
| US4    | coordinator   | See automatically when a donor is able to donate again.     | I won't call an individual who gave a donation of less than three months.        | 1          |
| US5    | coordinator   | Search for a request and view all the compatible/eligible donors in that city | When B+ is requested, I don't miss out on O+ or B− donors        | 2          |
| US6    | coordinator   | To mark a request as ‘donor contacted' and then ‘fulfilled'.            | the team is familiar with the emergencies they still need assistance with        | 2          |
| US7    | coordinator   | Record that a donor gave blood for a request                               | Their 3-month rest begins and number of units increases                          | 2          |
| US8    | society admin | View donors available on a single 'Blood Group & City' page.                  | I have an idea of the groups that we are missing prior to an emergency situation | 3          |
| US9    | coordinator   | Back up and restore all data to / from a file.                                | If I change my phone and/or laptop, nothing is lost.                             | 3          |

# Features

1.  **Donor register:** Add, Edit, Delete and search donors by Blood
    group, City, Contact information and Last donation date.

2.  **Eligibility check:** donor is marked as being rested for 3 months,
    and the date of their next eligibility.

3.  **Compatibility matching:** If you search for B+ in Lahore, BloodLink
    lists B+, B−, O+ and O− donors, in the order that they would match,
    with O− at the bottom.

4.  **Request tracker:** open → donor contacted → fulfilled, and a
    "Donated" action which notes the donation.

5.  **Dashboard:** blood group, city and today's donors and a
    compatibility chart.

6.  **Backup and restore:** download all data as a JSON file and load on
    any device - validated, previewed before replacing.

# Project plan

The project is done in sprints of one week duration and the product
backlog is prioritised following scrum process.

| **Sprint** | **Dates**           | **Goal**                   | **Backlog items**                                                                                                                                                                                                                  | **Status**  |
|------------|---------------------|----------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------|
| 0          | 24–30 Nov 2026      | Initiation                 | A vision and a scope are developed and then a requirements and a first UML models are created.                                                                                                                                     | Done        |
| 1          | 1–7 Dec 2026        | Donor register             | I can add and edit donors and search for donors in F1, check eligibility rule in F2, and local storage.                                                                                                                            | Done        |
| 2          | 8–14 Dec 2026       | Matching and requests      | The compatibility matching for F3 and request tracker for F4.                                                                                                                                                                      | Done        |
| 3          | 15–21 Dec 2026      | Dashboard, backup, hosting | F5 dashboard, F6 backup/restore, GitHub Pages, automated tests and the mid-project review. | In progress |
| 4          | 5–18 Jan 2027       | Testing and refinement     | Action plan: Usability test with society coordinators, accessibility checks and fixes based on feedback                                                                                                                            | Planned     |
| 5          | 19 Jan – 1 Feb 2027 | Final release              | Final polish, the user guide, the final report and a presentation.                                                               | Planned     |

# How it works as a single page application

BloodLink is a single page application (SPA): all the content is read
into a single HTML page the first time the browser is loaded and all
later operations are performed on this page.

- **One page, four views.** The Dashboard, Donors, Requests and Backup
  views are stored in one page, index.html. Only the active one is
  displayed.

- **Hash-based routing.** The menu links only change the portion of the
  address following \# ( \#dashboard, \#donors, \#requests, \#backup). A
  hashchange listener (route()) displays and paints the matching view,
  the page doesn't ever re-load, each view has a unique address which
  can be bookmarked, and the browser's Back button works.

- **One state object.** Donors and requests, as well as donation history
  are stored in one single JavaScript object. All changes pass through
  changed(), which saves the state to localStorage, and re-draws the
  current view.

- **No server round trips.** All logic runs in the browser, which is why
  search takes well under a millisecond and the app works offline once
  loaded.

# Design

| **Model**                                 | **File**              |
|-------------------------------------------|-----------------------|
| Use case diagram                          | docs/uml/use-case.png |
| Class diagram                             | docs/uml/class.png    |
| Data flow diagram, level 0 (context)      | docs/uml/dfd-0.png    |
| Data flow diagram, level 1                | docs/uml/dfd-1.png    |
| Data flow diagram, level 2 (match donors) | docs/uml/dfd-2.png    |

# Run it

No build step and no install. Either:

- open the live prototype at
  https://aleenaadil533-jpg.github.io/bloodlink/, or

- download this repository and open index.html in Chrome, Edge or
  Firefox.

On first run, BloodLink loads 48 made-up sample donors and 4 requests so
there is something to try. Clear them under **Backup → Delete all
data**.

# Project structure

| **Path**          | **Contents**                                                                            |
|-------------------|-----------------------------------------------------------------------------------------|
| index.html        | the single page: four views (Dashboard, Donors, Requests, Backup), switched by URL hash |
| styles.css        | layout and theme (light and dark)                                                       |
| app.js            | BloodGroup, Eligibility, Store, Matching and UI code                                    |
| tests/e2e.test.js | automated browser tests (Playwright)                                                    |
| docs/uml/         | UML and data flow diagrams                                                              |
| docs/screenshots/ | screenshots of the prototype                                                            |

# Tests

`tests/e2e.test.js` drives the app in a real browser and checks the
compatibility rules, the 3-month rule (including month-end dates),
adding and editing donors, duplicate detection, request status changes,
persistence after reload, backup, restore, rejection of bad files,
search speed with 500+ donors, SPA routing (views switch without a
reload and the Back button works), and the mobile layout.

Run:

```
npm install playwright
npx playwright install chromium
node tests/e2e.test.js
```

# Technology

A single page application in HTML5, CSS3 and plain JavaScript (ES2020),
with no framework and hash-based routing. Browser localStorage for data,
the File API for restore, and GitHub Pages for hosting.

*BloodLink is a coordination tool. It does not replace medical
screening: the blood bank always checks each donor's eligibility on the
day.*
