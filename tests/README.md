# BloodLink tests

`e2e.test.js` opens the app in a real Chrome browser with Playwright and checks:

- blood-group compatibility rules (B+, O-, AB+)
- the 3-month rest rule, including month-end dates
- adding, editing and searching donors, and blocking duplicate phone numbers
- recording a donation and the donor becoming unavailable
- matching a request, marking a donor contacted, and the request becoming fulfilled
- data surviving a page reload
- backup download, delete all, restore, and rejecting a wrong file
- search speed with more than 500 donors (requirement R5)
- no sideways scrolling on a 375px phone screen

Run: `npm install` then `npm test`.
