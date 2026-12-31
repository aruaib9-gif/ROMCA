# Field ER

A 3D, first-person emergency room for practising care at remote sites, camps and rigs. It runs in a web browser. There is no server.

## Run it

```bash
npm install
npm run dev      # http://localhost:5190
npm test         # plays every scenario through the simulator
npm run build    # finished site in dist/, ready for any static web host
```

## Modes

| Mode | Hints and feedback | Pause | Marked |
| --- | --- | --- | --- |
| Training | Yes | Yes | Shown as practice |
| Assessment | No | No | Yes |
| Practical circuit | No | No | Eight stations (nine with diving), result at the end |

A scenario is passed with 70% or more, every critical action met and no critical safety failure. A late action earns half its points.

## Where things are

- `src/engine/` is the simulator: patient changes, actions, medicines, safety rules and marking. It has no screen code.
- `src/scenarios/` holds the cases: `emergencies.js` (the free walk and S1 to S6) and `field.js` (S7 to S14).
- `src/three/` draws the building and people. `Human.jsx` poses the realistic characters, and `cast.js` says who plays whom. `Person.jsx` is a simple figure shown while a character loads.
- `public/people/` holds the characters, from the [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) library (MIT licence, see `LICENSE.txt` there). `tools/convert-people.mjs` made these files from the originals. Its extra packages are listed at the top of that file.
- `src/ui/` has the menus, panels and results.
- `tests/solutions.js` has one good run for each case.

To add a case, copy an existing one, make its checklist points total 100, add it to `src/scenarios/index.js`, and add a good run to `tests/solutions.js`.

## Before real use

- **Clinical review.** A qualified clinician must check every dose, limit and model answer against your own protocols before this is used to teach or assess staff.
- **Results stay in one browser.** They are kept in that browser's storage, can be cleared or edited by its user, and are not proof of competence. Formal assessment needs sign-in and a server.
