# Rugved Dhable portfolio

React, Vite and Three.js (through React Three Fiber).

## Run it

Needs Node.js 22 or newer.

    npm install
    npm run dev

`npm run build` makes the finished site in `dist`. `npm run build:preview` makes a one-file version in `dist-preview`.

## Where things are

| File | What it does |
| --- | --- |
| `src/character/expressions.js` | Every expression, as a few numbers. Start here to change a mood. |
| `src/character/portrait.json` | Outlines measured from the portrait: head, beard, hairline, lenses |
| `src/character/shape.js` | The shape of the head, from those measurements |
| `src/character/headGeometry.js` | Skin, ears and nose |
| `src/character/eyes.js` | The eyes and eyelids |
| `src/character/glasses.js` | The sunglasses and the three pairs for the footer links |
| `src/character/gradCap.js` | The graduation cap he wears on Education, and how his hair tucks under it |
| `src/character/strands.js` | Draws the hair and beard, strand by strand |
| `src/character/head.bin`, `head.json` | Hair, beard and skin colour baked from the portrait |
| `src/character/Character.jsx` | Puts the face together and animates it |
| `src/character/Lights.jsx` | Studio lights |
| `src/content.js` | **All the words:** skills, projects, jobs, links |
| `src/Pages.jsx` | Skills, Projects, Experience and Contact |
| `src/Desktop.jsx`, `src/wallpaper.svg` | The macOS menu bar, Dock, windows and wallpaper |
| `src/App.jsx`, `src/style.css` | The page around the 3D, and its look |
| `src/scene/Scene.jsx` | Moves the head down the page and picks its mood |
| `src/scene/attention.js` | When he looks at the visitor and when he follows the mouse (10 seconds, set by `FOLLOW`), and when he asks his question (words in `ASK` in `src/content.js`) |
| `src/scene/Words.jsx`, `strokes.js`, `ink.js` | The script "hello" and "thank you" |
| `src/scene/motion.js` | How the head springs up, when each text appears, and the face during the move to Skills and for each footer link |

## Adding your details

In `src/content.js`: put your GitHub address in `GITHUB` and the link appears.
To change the resume, put the new PDF in `public` and its file name in `RESUME`; Full-time downloads it.
Freelance opens the address in `FIVERR`.
Projects can have `code`, `demo` and `image`.

After changing `portrait.json` or the portrait, rebuild the head data with
`python scripts/make-head.py` (needs `pip install numpy scipy opencv-python`).

Open `/dev/compare.html` while the site is running to see the portrait next to the
3D head. Add `?bare` to take the glasses off, `?mood=thrilled` or `?turn=0.6` to check other faces and angles.

Handy endings for the address: `?at=2.4` freezes the opening at that second, `?calm` shows
the reduced-motion version and `?flat` shows the page without 3D.

## Hosting on Vercel

Import the GitHub repository on vercel.com. Vercel reads `vercel.json`, builds the site and publishes it,
and does so again after every push to `main`. The address is rugved.tech.
