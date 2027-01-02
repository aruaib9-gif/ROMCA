# ROMCA Training

Remote Offshore Medical Competence Assessment Training. It has two sections: **ROMCA Field ER**, the emergency cases and practical circuit, and **ROMCA ACLS**, the cardiac life support course.

A 3D, first-person emergency room for practising care at remote sites, camps and rigs. It runs in a web browser. It is a Next.js app: the game, its API and the certificate pages are one project, with MongoDB for accounts and results.

## Run it

```bash
npm install
npm run dev      # http://localhost:5190
npm test         # plays every scenario through the simulator
npm run build    # production build
```

Copy `.env.example` to `.env.local` and add your MongoDB address. Without it, the site runs a demo: any email and password signs in, work stays in that browser, and certificates are marked as samples. The demo stops as soon as `MONGODB_URI` is set, and nothing from it is copied to the database. To test the API too, run `TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test` with a database made for testing.

## Modes

| Mode | Hints and feedback | Pause | Marked |
| --- | --- | --- | --- |
| Training | Yes | Yes | Shown as practice |
| Assessment | No | No | Yes |
| Practical circuit | No | No | Eight stations (nine with diving), result at the end |

A scenario is passed with 70% or more, every critical action met and no critical safety failure. A late action earns half its points.

## Where things are

- `src/engine/` is the simulator: patient changes, actions, medicines, safety rules and marking. It has no screen code.
- `src/scenarios/` holds the cases: `emergencies.js` (the free walk and S1 to S6), `field.js` (S7 to S14) and `manual.js` (S15 to S20, from worked cases in the ROMCA Training Manual).
- `src/three/` draws the building and people. `Human.jsx` poses the realistic characters, and `cast.js` says who plays whom. `Person.jsx` is a simple figure shown while a character loads.
- `public/people/` holds the characters, from the [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) library (MIT licence, see `LICENSE.txt` there). `tools/convert-people.mjs` made these files from the originals. Its extra packages are listed at the top of that file.
- `src/ui/` has the menus, panels and results.
- `tests/solutions.js` has one good run for each case.

To add a case, copy an existing one, make its checklist points total 100, add it to `src/scenarios/index.js`, and add a good run to `tests/solutions.js`.

## Before real use

- **Clinical review.** A qualified clinician must check every dose, limit and model answer against your own protocols before this is used to teach or assess staff.
- **Scores depend on honest play.** The server marks each circuit again from what was done and when, but the cases run in the browser. ACLS attempts are marked in the browser, and the server checks that every stage is passed. Someone with programming skills could send false actions. Supervise formal assessments.
- **Email addresses are not checked at sign-up.** A mistyped address cannot receive a reset link.

## ROMCA ACLS course

Open it from the main menu. It is a separate section with its own records, in `src/acls`.

- Eight stages, each opening when the one before is passed: pre-course, ten modules, practice megacodes, two skills stations, written test, megacode assessment, remediation, and result with certificate.
- `cases.js` holds the 19 module cases and megacodes A1 to A8. `engine.js` runs a code, `course.js` holds the gates, retakes, levels and certificate, and `content.js` holds the teaching, questions and reference cards.
- Instructor mode needs an instructor account. The server refuses sign-offs, extra attempts and opened stages from anyone else.
- The written test answers are in the built files. Treat it as a course check, not a high-stakes exam.
- Certificates carry a draft line until an ACLS instructor or clinical director signs the course off. Then set `SIGNED_OFF` to `true` in `content.js`.
- `tests/acls-autoplay.js` plays every case correctly from start to finish, so a broken case fails the tests.

Simulation-based ROMCA training and assessment. This is not an American Heart Association ACLS provider card.

## Landing page

`src/landing/` holds the home screen: `Landing.jsx` (words and sections), `motion.js` (scroll movement) and `landing.css`. It uses no animation library and stays still when the device asks for reduced motion. Pictures are in `public/landing/`. Six are free photos under the Unsplash License, by David Akinwale, Arvind Vallabh, Gabriel Xavier, Phil W, César Badilla Miranda and Martin Splitt, in this order: `doctor`, `rig`, `rigclose`, `heli`, `paddles` and `cpr`. The rest were taken inside the game.

## Accounts and certificates

Practice needs no account. Assessments, the practical circuit and the ACLS course do. Passing every circuit station, or every ACLS stage, gives a certificate with the scores. Each one has a QR code that opens `/certificate/<number>`, where anyone can check it.

- `src/app/` has the Next.js pages and the one API route. `src/server/` has the API: `api.js` (every call), `auth.js` (passwords and sessions), `marking.js` (marks the work again) and `db.js`.
- `src/account.js` and `src/ui/Account.jsx` are the browser side.
- Passwords are stored as scrypt hashes. Sessions last 7 days.

"Forgot your password?" emails a link that works once, for one hour. Fill in the `SMTP_` values and `MAIL_FROM` from `.env.example` to turn it on. Any mailbox that can send works. Until then, make links by hand.

Two jobs for the person who runs the site, with `MONGODB_URI` set in `.env.local`:

```bash
npm run reset-link -- person@company.com https://field-er.vercel.app
npm run make-instructor -- person@company.com
```

An instructor signs in on the learner's device, for two hours, to open stages, allow another attempt or sign off hands-on skills.
