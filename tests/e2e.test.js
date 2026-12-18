/* BloodLink end-to-end tests: node tests/e2e.test.js (needs: npm install playwright) */
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), os = require('os');
const APP = 'file://' + path.resolve(__dirname, '..', 'index.html');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'bloodlink-'));
let failed = 0;
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const ctx = await b.newContext({ acceptDownloads: true, viewport:{width:1280,height:800} });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
  await p.goto(APP);
  const ok = (c, m) => { if (!c) failed++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
  // compat unit checks
  const r = await p.evaluate(() => {
    const B = window.BloodLink;
    return { bp: B.BloodGroup.donorsFor('B+'), on: B.BloodGroup.donorsFor('O-'), ab: B.BloodGroup.donorsFor('AB+').length,
      next: B.addMonths('2026-11-30', 3), next2: B.addMonths('2026-09-18', 3),
      a1: B.Eligibility.isAvailable({lastDonation:'2026-09-18'}, '2026-12-18'), a2: B.Eligibility.isAvailable({lastDonation:'2026-09-19'}, '2026-12-18'), a3: B.Eligibility.isAvailable({lastDonation:''}) , n: B.state.donors.length, rq: B.state.requests.length};
  });
  ok(JSON.stringify(r.bp)==='["B+","B-","O+","O-"]','B+ compat'); ok(JSON.stringify(r.on)==='["O-"]','O- compat'); ok(r.ab===8,'AB+ universal');
  ok(r.next==='2027-02-28','month-end clamp '+r.next); ok(r.next2==='2026-12-18','3 months');
  ok(r.a1===true && r.a2===false && r.a3===true, 'eligibility boundaries'); ok(r.n===48 && r.rq===4,'sample loaded '+r.n);
  // quick find
  await p.selectOption('#q-group','B+'); await p.fill('#q-city','Lahore'); await p.click('#quick button[type=submit]');
  const qh = await p.textContent('#quick-out h3'); ok(/can give B\+ in Lahore/.test(qh), 'quick: '+qh);
    // add donor
  await p.goto(APP + '#donors');
  await p.fill('#d-name','Test Donor'); await p.selectOption('#d-group','O-'); await p.fill('#d-city','Lahore'); await p.fill('#d-phone','0300-9999999');
  await p.click('#d-save');
  let cnt = await p.evaluate(()=>window.BloodLink.state.donors.length); ok(cnt===49,'donor added');
  await p.fill('#d-name','Dup'); await p.selectOption('#d-group','A+'); await p.fill('#d-city','Lahore'); await p.fill('#d-phone','03009999999'); await p.click('#d-save');
  ok(/already registered/.test(await p.textContent('#d-err')),'duplicate phone blocked');
  await p.evaluate(()=>document.getElementById('donor-form').reset());
  await p.fill('#f-text','Test Donor'); const rows = await p.locator('#donor-rows tr').count(); ok(rows===1,'search finds donor');
  // record donation
  await p.click('#donor-rows button[data-act=donate]'); await p.click('#dlg-ok'); await p.waitForTimeout(150);
  const st = await p.textContent('#donor-rows tr td:nth-child(5)'); ok(/Resting until/.test(st),'donation -> resting: '+st);
  // edit
  await p.click('#donor-rows button[data-act=edit]'); await p.fill('#d-area','Gulberg'); await p.click('#d-save');
  ok(await p.evaluate(()=>window.BloodLink.state.donors.find(d=>d.name==='Test Donor').area)==='Gulberg','edit saved');
  // requests
  await p.goto(APP + '#requests');
  await p.fill('#r-patient','Surgery test'); await p.selectOption('#r-group','B+'); await p.fill('#r-units','1'); await p.fill('#r-city','Lahore'); await p.fill('#r-contact','0300-1112223');
  await p.click('#req-form button[type=submit]');
  const card = p.locator('article.req', {hasText:'Surgery test'});
  const groups = await card.locator('.match .g').allTextContents(); ok(groups.length>0 && groups.every(g=>['B+','B−','O+','O−'].includes(g)),'match groups '+[...new Set(groups)]);
  await card.locator('button[data-act=contact]').first().click();
  ok((await p.evaluate(()=>window.BloodLink.state.requests.find(r=>r.patient==='Surgery test').status))==='contacted','status contacted');
  await p.locator('article.req',{hasText:'Surgery test'}).locator('button[data-act=gave]').first().click(); await p.click('#dlg-ok'); await p.waitForTimeout(150);
  ok((await p.evaluate(()=>window.BloodLink.state.requests.find(r=>r.patient==='Surgery test').status))==='fulfilled','fulfilled after units met');
  // persistence
  await p.reload(); ok(await p.evaluate(()=>window.BloodLink.state.donors.length)===49,'persisted after reload');
  // backup export
  await p.goto(APP + '#backup');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#b-export')]);
  await dl.saveAs(path.join(TMP,'backup.json')); const j = fs.readFileSync(path.join(TMP,'backup.json'),'utf8'); ok(JSON.parse(j).donors.length===49,'export json');
  // clear and restore
  await p.click('#b-clear'); await p.click('#dlg-ok'); await p.waitForTimeout(150); ok(await p.evaluate(()=>window.BloodLink.state.donors.length)===0,'cleared');
  await p.setInputFiles('#b-file',path.join(TMP,'backup.json')); await p.click('#dlg-ok'); await p.waitForTimeout(150); await p.waitForTimeout(200);
  ok(await p.evaluate(()=>window.BloodLink.state.donors.length)===49,'restored');
  // bad file
  fs.writeFileSync(path.join(TMP,'bad.json'),'{"x":1}'); await p.setInputFiles('#b-file',path.join(TMP,'bad.json')); await p.waitForTimeout(200);
  ok(/not a BloodLink backup/.test(await p.textContent('#b-err')),'bad file rejected');
  // 500 perf
  await p.click('#b-500'); await p.goto(APP + '#donors');
  const t = await p.evaluate(()=>{ const el=document.getElementById('f-group'); el.value='B+'; const t0=performance.now(); el.dispatchEvent(new Event('input')); return performance.now()-t0; });
  ok(t<1000,'search+render 549 donors in '+t.toFixed(1)+' ms'); console.log(await p.textContent('#donor-count'));
  // SPA routing: views switch by hash without a page reload
  await p.goto(APP + '#dashboard');
  await p.evaluate(() => { window.__noReload = true; });
  await p.click('#nav a[href="#requests"]'); await p.waitForTimeout(100);
  ok(await p.evaluate(() => window.__noReload === true && !document.getElementById('view-requests').hidden && document.getElementById('view-dashboard').hidden), 'SPA: nav switches view without reload');
  await p.goBack(); await p.waitForTimeout(100);
  ok(await p.evaluate(() => window.__noReload === true && !document.getElementById('view-dashboard').hidden), 'SPA: back button returns to previous view');
  // mobile
  await p.setViewportSize({width:375,height:800}); await p.goto(APP + '#dashboard');
  const sw = await p.evaluate(()=>document.documentElement.scrollWidth); ok(sw<=375,'no horizontal overflow mobile '+sw);
  console.log('errors:', errs);
  await b.close();
  console.log(failed ? `${failed} check(s) failed` : 'All checks passed');
  process.exit(failed ? 1 : 0);
})();
