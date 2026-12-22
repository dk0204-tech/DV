<div align="center">

<p>
  <img src="public/assets/scenes/scene-arrival.jpg" alt="DATAVISTA cinematic arrival scene" width="100%">
</p>

<h1>DATAVISTA</h1>

<p><strong>ENTER THE WORLD. DISCOVER THE DATA.</strong></p>

<p>
  The official event experience of The Data Analytics Club, MIT Manipal.<br>
  A frontend-only cinematic web application that turns event discovery into an open-world journey.
</p>

<p>
  <img alt="React 18.3" src="https://img.shields.io/badge/React-18.3-61DAFB?logo=react&logoColor=white">
  <img alt="Vite 6.0" src="https://img.shields.io/badge/Vite-6.0-646CFF?logo=vite&logoColor=white">
  <img alt="TypeScript 5.6" src="https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white">
  <img alt="Tailwind CSS 3.4" src="https://img.shields.io/badge/Tailwind-3.4-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="Three.js 0.170" src="https://img.shields.io/badge/Three.js-0.170-000000?logo=threedotjs&logoColor=white">
  <img alt="GSAP 3.12" src="https://img.shields.io/badge/GSAP-3.12-88CE02?logo=greensock&logoColor=white">
</p>

<p>
  <a href="https://github.com/dk0204-tech/DV">Repository</a> &nbsp;·&nbsp;
  <a href="#getting-started">Getting Started</a> &nbsp;·&nbsp;
  <a href="#architecture">Architecture</a> &nbsp;·&nbsp;
  <a href="#deployment">Deployment</a>
</p>

</div>

---

## Contents

- [Project Overview](#project-overview)
- [The Experience](#the-experience)
- [Feature Showcase](#feature-showcase)
- [Technology Stack](#technology-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Deployment](#deployment)
- [Performance and Engineering](#performance-and-engineering)
- [Project Status](#project-status)
- [Roadmap](#roadmap)
- [FAQ](#faq)
- [Credits](#credits)

---

## Project Overview

DATAVISTA is the official event experience of The Data Analytics Club, MIT Manipal. It is a frontend-only cinematic web application that presents event discovery as a journey through a coastal city.

The platform is built around four event categories. Each category is presented as a destination in the city, with its own district, artwork, tagline, and briefing panel.

<table width="100%">
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="public/assets/events/workshops.jpg" alt="Workshops artwork" width="100%">
      <br><br>
      <strong>WORKSHOPS</strong><br>
      <em>Marina Garage</em><br>
      Hands-on build sessions with mentors, real datasets, and small rooms.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="public/assets/events/speakers.jpg" alt="Speaker Sessions artwork" width="100%">
      <br><br>
      <strong>SPEAKER SESSIONS</strong><br>
      <em>Skyline Amphitheatre</em><br>
      Talks from practitioners in analytics, AI, and product.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top" align="center">
      <img src="public/assets/events/hackathons.jpg" alt="Hackathons artwork" width="100%">
      <br><br>
      <strong>HACKATHONS</strong><br>
      <em>Coral Isle Hall</em><br>
      A timed build sprint with judging and live demos.
    </td>
    <td width="50%" valign="top" align="center">
      <img src="public/assets/events/internships.jpg" alt="Internship Talks artwork" width="100%">
      <br><br>
      <strong>INTERNSHIP TALKS</strong><br>
      <em>Palm Terrace</em><br>
      Career guidance, hiring insight, and recruiter contact.
    </td>
  </tr>
</table>

DATAVISTA is intended for:

- Students who want a clear, engaging way to discover club events.
- Organizers who need a polished frontend presentation for an event series.
- Developers who want to study a React, Three.js, and GSAP cinematic interface.

The application is a static single-page application. There is no backend, database, or server-side authentication in this build. Event dates, venues, eligibility, team rules, and intake numbers are sample briefing data. The interface labels them as sample data.

---

## The Experience

The user journey is designed as a sequence of scenes. Each scene has a distinct visual role.

<table width="100%">
  <tr>
    <td width="18%" valign="top"><strong>Stage 01</strong></td>
    <td width="26%" valign="top"><strong>Discovery</strong></td>
    <td width="56%" valign="top">The visitor arrives at the landing page and enters the cinematic coastal city.</td>
  </tr>
  <tr>
    <td width="18%" valign="top"><strong>Stage 02</strong></td>
    <td width="26%" valign="top"><strong>Identity</strong></td>
    <td width="56%" valign="top">The visitor reaches the access terminal and uses the clearly labelled browser-only demo authentication.</td>
  </tr>
  <tr>
    <td width="18%" valign="top"><strong>Stage 03</strong></td>
    <td width="26%" valign="top"><strong>Enter the World</strong></td>
    <td width="56%" valign="top">The visitor moves to the interactive aerial map of Vista Bay.</td>
  </tr>
  <tr>
    <td width="18%" valign="top"><strong>Stage 04</strong></td>
    <td width="26%" valign="top"><strong>Explore</strong></td>
    <td width="56%" valign="top">The visitor explores the four event categories and reads mission briefings.</td>
  </tr>
  <tr>
    <td width="18%" valign="top"><strong>Stage 05</strong></td>
    <td width="26%" valign="top"><strong>Engage</strong></td>
    <td width="56%" valign="top">The visitor saves events to a demo profile, opens destination previews, or returns home.</td>
  </tr>
</table>

### Stage 01 — Discovery

The visitor arrives at the landing page. The page opens with a large stacked DATAVISTA wordmark, a separate DV monogram, and a call to enter. Behind the text, a real-time Three.js coastal city renders. On devices without WebGL, or when reduced motion is requested, the application uses a cinematic image sequence instead.

The visitor can begin the journey, open the world map, or scroll through the cinematic scenes.

### Stage 02 — Identity

The visitor reaches the access terminal at `/access`. The terminal provides sign-in, registration, and password-reset request views. Authentication is a clearly labelled browser-only demo. It does not prove identity, and it does not store passwords.

A demo account is available for quick exploration:

- Email: `demo@datavista.dev`
- Password: `datavista26`

### Stage 03 — Enter the World

After sign-in or guest entry, the visitor moves to `/world`. The world page is an interactive aerial map of Vista Bay. It includes drag panning, wheel zoom, pinch-to-zoom on touch screens, arrow-key panning, destination markers with always-visible labels, a route line, and a smooth focus camera.

### Stage 04 — Explore

The visitor explores the four event categories. Each category has a district, a tagline, a description, and a mission briefing panel. The panel shows venue, date, eligibility, team size, and intake. The data is sample data until organizers replace it.

### Stage 05 — Engage

The visitor can save an event to a demo profile, withdraw it, open a full destination preview, or return to the landing page. Saved events are stored in the browser only. Nothing is sent to a server.

---

## Feature Showcase

<table width="100%">
  <tr>
    <td width="50%" valign="top">
      <img src="public/assets/scenes/scene-night.jpg" alt="Night scene from the cinematic backdrop" width="100%">
    </td>
    <td width="50%" valign="top">
      <h3>Cinematic Environment</h3>
      <p>
        A real-time Three.js coastal city with water, sky, palms, buildings, an elevated highway, moving traffic, street lamps, and skyline lighting.
      </p>
      <ul>
        <li>Scroll-driven camera path with six keyframes.</li>
        <li>GSAP ScrollTrigger transitions and pinned sections.</li>
        <li>Horizontal mission grid on large screens.</li>
        <li>Lenis smooth scrolling when motion is allowed.</li>
        <li>Cinematic image fallback without WebGL.</li>
        <li>Lightweight CSS image reveal and hover push-in (no extra WebGL contexts).</li>
        <li>Custom cursor on fine-pointer devices.</li>
      </ul>
    </td>
  </tr>
</table>

<table width="100%">
  <tr>
    <td width="50%" valign="top">
      <h3>Interactive World Map</h3>
      <p>
        The world page turns the event grid into a navigable map. Visitors can pan, zoom, focus, and inspect each destination.
      </p>
      <ul>
        <li>Drag panning, wheel zoom, double-click zoom, pinch zoom, and keyboard pan and zoom.</li>
        <li>Animated destination markers with always-visible labels.</li>
        <li>Route line and selection brackets.</li>
        <li>Responsive camera framing.</li>
        <li>Reduced-motion and touch-aware behavior.</li>
        <li>Focus handling for the briefing, destination preview, and account panels.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <img src="public/assets/world/aerial-map.jpg" alt="Vista Bay aerial map" width="100%">
    </td>
  </tr>
</table>

<table width="100%">
  <tr>
    <td width="50%" valign="top">
      <img src="public/assets/scenes/scene-city.jpg" alt="Coastal city scene" width="100%">
    </td>
    <td width="50%" valign="top">
      <h3>Interaction Systems</h3>
      <p>
        The interface connects landing, access, and world routes into one coherent event journey.
      </p>
      <ul>
        <li>Three routes: <code>/</code>, <code>/access</code>, and <code>/world</code>.</li>
        <li>Destination markers anchored to 3D points.</li>
        <li>Destination panel with event details.</li>
        <li>Mission briefing panels with sample data notices.</li>
        <li>Full-screen destination preview modal.</li>
        <li>Profile panel with demo state and saved events.</li>
        <li>Sound controls with generated interface tones.</li>
      </ul>
    </td>
  </tr>
</table>

<table width="100%">
  <tr>
    <td width="50%" valign="top">
      <h3>Visual Engineering</h3>
      <p>
        The rendering layer is separated from the UI layer. This keeps the 3D scene, animation, and interface maintainable.
      </p>
      <ul>
        <li>React component architecture.</li>
        <li>Three.js scene construction in a dedicated engine module.</li>
        <li>Quality tiers based on device hints.</li>
        <li>Adaptive pixel ratio reduction.</li>
        <li>Animation and geometry disposal.</li>
        <li>Responsive layouts with <code>svh</code> units.</li>
        <li>Manual code splitting for major libraries.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <img src="public/assets/scenes/scene-data.jpg" alt="Data district scene" width="100%">
    </td>
  </tr>
</table>

---

## Technology Stack

The technology choices are verified against `package.json`.

<table width="100%">
  <tr>
    <td width="22%" valign="top"><strong>Technology</strong></td>
    <td width="14%" valign="top"><strong>Version</strong></td>
    <td width="64%" valign="top"><strong>Responsibility in DATAVISTA</strong></td>
  </tr>
  <tr>
    <td valign="top">React</td>
    <td valign="top">18.3.1</td>
    <td valign="top">Component-driven user interface</td>
  </tr>
  <tr>
    <td valign="top">React Router DOM</td>
    <td valign="top">6.28.0</td>
    <td valign="top">Client-side routing</td>
  </tr>
  <tr>
    <td valign="top">Vite</td>
    <td valign="top">6.0.3</td>
    <td valign="top">Development server and production build</td>
  </tr>
  <tr>
    <td valign="top">TypeScript</td>
    <td valign="top">~5.6.3</td>
    <td valign="top">Type-safe application code</td>
  </tr>
  <tr>
    <td valign="top">Tailwind CSS</td>
    <td valign="top">3.4.15</td>
    <td valign="top">Styling and design tokens</td>
  </tr>
  <tr>
    <td valign="top">Three.js</td>
    <td valign="top">0.170.0</td>
    <td valign="top">3D city, water, sky, and rendering</td>
  </tr>
  <tr>
    <td valign="top">GSAP</td>
    <td valign="top">3.12.5</td>
    <td valign="top">Scroll animation and transitions</td>
  </tr>
  <tr>
    <td valign="top">Lenis</td>
    <td valign="top">1.1.18</td>
    <td valign="top">Smooth scrolling</td>
  </tr>
  <tr>
    <td valign="top">Fontsource</td>
    <td valign="top">Various</td>
    <td valign="top">Self-hosted Passion One, Oswald, Inter, and IBM Plex Mono</td>
  </tr>
</table>

Supporting implementation details:

- `@gsap/react` integrates GSAP with React.
- PostCSS and Autoprefixer process Tailwind output.
- Vite targets ES2020.
- The build runs TypeScript with `--noEmit` before Vite builds.

---

## Architecture

DATAVISTA is a static frontend application. The architecture is intentionally simple: routes, UI components, data modules, an engine module, and a demo authentication adapter.

```mermaid
flowchart LR
  A[index.html] --> B[main.tsx]
  B --> C[App.tsx]
  C --> D[LandingPage /]
  C --> E[AccessPage /access]
  C --> F[WorldPage /world]
  D --> G[CityWorld or CinematicBackdrop]
  D --> H[HeroOverlay, ActsOverlay, MissionsSection, EnterSection]
  F --> I[MapViewport]
  F --> J[MissionPanel, ProfilePanel, ExploreModal]
  E --> K[authService demo adapter]
  D --> K
  F --> K
```

### Source tree

```text
datavista/
├── index.html
├── package.json
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.js
├── postcss.config.js
├── vercel.json
├── public/
│   ├── favicon.svg
│   ├── robots.txt
│   └── assets/
│       ├── events/
│       ├── scenes/
│       └── world/
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── index.css
    ├── components/
    │   ├── landing/
    │   ├── ui/
    │   └── world/
    ├── context/
    ├── data/
    ├── engine/
    ├── hooks/
    ├── lib/
    ├── pages/
    └── services/
```

### Important modules

<table width="100%">
  <tr>
    <td width="42%" valign="top"><strong>Path</strong></td>
    <td width="58%" valign="top"><strong>Responsibility</strong></td>
  </tr>
  <tr><td valign="top"><code>src/main.tsx</code></td><td valign="top">React root, browser router, font imports, scroll restoration</td></tr>
  <tr><td valign="top"><code>src/App.tsx</code></td><td valign="top">Route definitions and global providers</td></tr>
  <tr><td valign="top"><code>src/components/landing/LandingPage.tsx</code></td><td valign="top">Landing orchestration, 3D world mount, scroll triggers</td></tr>
  <tr><td valign="top"><code>src/components/landing/CinematicBackdrop.tsx</code></td><td valign="top">Image-sequence fallback backdrop</td></tr>
  <tr><td valign="top"><code>src/components/landing/HeroOverlay.tsx</code></td><td valign="top">Hero wordmark and primary actions</td></tr>
  <tr><td valign="top"><code>src/components/landing/ActsOverlay.tsx</code></td><td valign="top">Scroll-controlled scene typography</td></tr>
  <tr><td valign="top"><code>src/components/landing/MissionsSection.tsx</code></td><td valign="top">Horizontal mission grid</td></tr>
  <tr><td valign="top"><code>src/components/landing/EnterSection.tsx</code></td><td valign="top">Final call to action</td></tr>
  <tr><td valign="top"><code>src/pages/AccessPage.tsx</code></td><td valign="top">Sign-in, registration, and password reset views</td></tr>
  <tr><td valign="top"><code>src/pages/WorldPage.tsx</code></td><td valign="top">Interactive event map and profile controls</td></tr>
  <tr><td valign="top"><code>src/components/world/MapViewport.tsx</code></td><td valign="top">Aerial map camera and markers</td></tr>
  <tr><td valign="top"><code>src/components/world/MissionPanel.tsx</code></td><td valign="top">Event briefing panel</td></tr>
  <tr><td valign="top"><code>src/components/world/ProfilePanel.tsx</code></td><td valign="top">Demo profile and saved events</td></tr>
  <tr><td valign="top"><code>src/components/world/ExploreModal.tsx</code></td><td valign="top">Full-screen destination preview</td></tr>
  <tr><td valign="top"><code>src/engine/cityWorld.ts</code></td><td valign="top">Three.js city, camera, lighting, traffic, and cleanup</td></tr>
  <tr><td valign="top"><code>src/hooks/useEnvironment.ts</code></td><td valign="top">Reduced motion, touch, WebGL, and quality tier detection</td></tr>
  <tr><td valign="top"><code>src/data/site.ts</code></td><td valign="top">Shared site copy and route configuration</td></tr>
  <tr><td valign="top"><code>src/data/events.ts</code></td><td valign="top">Central event configuration and sample data</td></tr>
  <tr><td valign="top"><code>src/services/authService.ts</code></td><td valign="top">Demo authentication adapter</td></tr>
  <tr><td valign="top"><code>src/context/AuthContext.tsx</code></td><td valign="top">Authentication state</td></tr>
  <tr><td valign="top"><code>src/context/SoundContext.tsx</code></td><td valign="top">Web Audio interface tones</td></tr>
  <tr><td valign="top"><code>src/index.css</code></td><td valign="top">Global styles and reduced-motion rules</td></tr>
</table>

### Assets

Repository images are stored under `public/assets/`:

- `public/assets/scenes/` contains cinematic scene plates.
- `public/assets/world/aerial-map.jpg` contains the Vista Bay map artwork.
- `public/assets/events/` contains artwork for the four event categories.

---

## Getting Started

### Requirements

- Node.js 18 or newer.
- npm, included with Node.js.
- A modern browser with WebGL support for the full 3D experience.

### Clone the repository

```bash
git clone https://github.com/dk0204-tech/DV.git
cd datavista
```

### Install dependencies

```bash
npm install
```

The project uses `package-lock.json`. Use npm rather than another package manager.

### Development

```bash
npm run dev
```

This starts the Vite development server. Open the local URL printed by Vite.

### Type check

```bash
npm run typecheck
```

This runs TypeScript without emitting files.

### Production build

```bash
npm run build
```

This runs `tsc --noEmit -p tsconfig.json && vite build`. Output is written to `dist/`.

### Preview

```bash
npm run preview
```

This serves the production build locally for verification.

### Useful URL parameters

The application supports a few query parameters for testing:

| Parameter | Effect |
|---|---|
| `?skipintro` | Skips the landing intro animation |
| `?quality=low` | Forces the cinematic image fallback |
| `?quality=mid` | Uses the mid quality tier |
| `?quality=high` | Uses the high quality tier |

---

## Deployment

DATAVISTA is configured for Vercel as a static Vite application. The configuration is in `vercel.json`.

Verified settings:

<table width="100%">
  <tr>
    <td width="34%" valign="top"><strong>Setting</strong></td>
    <td width="66%" valign="top"><strong>Value</strong></td>
  </tr>
  <tr><td valign="top">Framework preset</td><td valign="top">Vite</td></tr>
  <tr><td valign="top">Root directory</td><td valign="top">Repository root</td></tr>
  <tr><td valign="top">Build command</td><td valign="top"><code>npm run build</code></td></tr>
  <tr><td valign="top">Output directory</td><td valign="top"><code>dist</code></td></tr>
  <tr><td valign="top">Install command</td><td valign="top"><code>npm install</code></td></tr>
</table>

Deployment steps:

1. Import the GitHub repository into Vercel.
2. Confirm the framework preset is Vite.
3. Confirm the root directory is the repository root.
4. Confirm the build command is `npm run build`.
5. Confirm the output directory is `dist`.
6. Deploy the project.
7. Open the production URL and test `/`, `/access`, and `/world`.
8. Test a deep link such as `/world?mission=hackathons` to confirm SPA routing.

The Vercel rewrite sends non-asset routes to `index.html`, so client-side routing works in production. Static assets under `/assets/` receive long-term cache headers.

No public deployment URL is recorded in this repository. If a deployment exists, use the URL provided by the hosting platform.

---

## Performance and Engineering

The project includes several genuine engineering controls:

- WebGL capability detection creates a test context and releases it.
- The 3D world is disabled when WebGL is unavailable, when reduced motion is requested, or when `?quality=low` is used.
- Quality tiers are selected from hardware concurrency, device memory, touch input, and small viewport size.
- The render loop pauses while the document is hidden and resets warmup and frame statistics.
- Adaptive quality reduces the pixel ratio in up to two steps when average frame time exceeds 36 milliseconds over a 2.4 second window.
- Only one WebGL renderer is created for the 3D city. Event artwork uses plain images with a CSS reveal, so the page does not open extra WebGL contexts for photographs.
- Rendering pauses while the pinned desktop events section covers the 3D city.
- Palette, light, and material uniforms update only when the time of day changes.
- Animation and geometry resources are disposed when the landing page unmounts.
- The WebGL context is explicitly lost during disposal.
- Lenis smooth scrolling is only enabled without reduced motion.
- CSS reduced-motion rules disable animations and transitions.
- The custom cursor only appears on fine-pointer devices.
- Reduced-motion preferences disable the intro, scroll reveals, the 3D world, the pin on the events section, and map camera animation; content stays visible and usable.
- Closed panels are made inert so off-screen controls cannot take keyboard focus.
- The map uses ResizeObserver to track viewport changes.
- Vite splits Three.js, GSAP, and React into separate chunks.

Known limitations:

- Event data is sample data.
- Authentication is a browser-only demo.
- Saved events are stored in `localStorage`.
- There is no backend persistence, API, or production authentication.
- The 3D city is a large client-side module and may be heavy on low-end devices.

---

## Project Status

<table width="100%">
  <tr>
    <td width="52%" valign="top"><strong>Area</strong></td>
    <td width="48%" valign="top"><strong>Status</strong></td>
  </tr>
  <tr><td valign="top">Cinematic landing page</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Three.js coastal city</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Scroll-driven camera</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Image fallback backdrop</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Event category data model</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Access terminal</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Interactive world map</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Mission briefing panels</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Destination preview modal</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Demo profile and saved events</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Sound controls</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Responsive layouts</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Vercel deployment configuration</td><td valign="top">Implemented</td></tr>
  <tr><td valign="top">Real authentication</td><td valign="top">Not available</td></tr>
  <tr><td valign="top">Backend persistence</td><td valign="top">Not available</td></tr>
  <tr><td valign="top">Verified event details</td><td valign="top">Not available</td></tr>
  <tr><td valign="top">Automated tests</td><td valign="top">Not available</td></tr>
</table>

---

## Roadmap

<table width="100%">
  <tr>
    <td width="50%" valign="top">
      <h3>Near-term</h3>
      <ul>
        <li>Replace sample event data with verified dates, venues, eligibility, and intake.</li>
        <li>Add automated checks for the map, forms, and route navigation.</li>
        <li>Document component APIs for contributors.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Later</h3>
      <ul>
        <li>Replace the demo authentication adapter with a real provider while keeping the same interface.</li>
        <li>Add backend persistence for event registrations.</li>
        <li>Add event search, filtering, and saved-event history.</li>
        <li>Expand destination detail views.</li>
        <li>Add performance budgets and automated checks.</li>
        <li>Improve accessibility for screen readers and reduced-motion users.</li>
      </ul>
    </td>
  </tr>
</table>

---

## FAQ

<details>
<summary>What is DATAVISTA?</summary>

DATAVISTA is the official event experience of The Data Analytics Club, MIT Manipal. It presents event discovery as a cinematic journey through a coastal city.
</details>

<details>
<summary>Which event categories are available?</summary>

The four categories are Workshops, Speaker Sessions, Hackathons, and Internship Talks.
</details>

<details>
<summary>Does the project use Three.js?</summary>

Yes. The landing page uses a real-time Three.js city. It falls back to an image sequence when WebGL is unavailable or reduced motion is requested.
</details>

<details>
<summary>Does the project require a backend?</summary>

No. This build is a static frontend application. There is no server, database, or API.
</details>

<details>
<summary>Is authentication real?</summary>

No. Authentication is a clearly labelled browser-only demo. Passwords are validated but never stored or sent anywhere. Sessions and saved events exist only in the browser.
</details>

<details>
<summary>How can I run the project locally?</summary>

Run `npm install`, then `npm run dev`. Open the local URL printed by Vite.
</details>

<details>
<summary>How can I deploy the project?</summary>

Import the repository into Vercel and use the verified settings in the Deployment section.
</details>

<details>
<summary>Can developers contribute?</summary>

Yes. Fork the repository, create a focused branch, and submit a pull request. Keep changes scoped and update documentation when behavior changes.
</details>

<details>
<summary>What are the demo credentials?</summary>

Email: `demo@datavista.dev`<br>
Password: `datavista26`
</details>

---

## Credits

**DATAVISTA**  
The Data Analytics Club, MIT Manipal

Repository: https://github.com/dk0204-tech/DV

Maintainer of record: DK (`puneethram0204@gmail.com`)

Technology acknowledgements:

- React and React Router
- Vite
- TypeScript
- Tailwind CSS
- Three.js
- GSAP
- Lenis
- Fontsource for Passion One, Oswald, Inter, and IBM Plex Mono

Visual direction follows the official Grand Theft Auto VI key-art language: a deep navy ground, the six-stop sunset ramp (Dusk, Orchid, Flamingo, Coral, Tangerine, Amber), cream poster lettering with violet outlines, a sunset-gradient monogram, and cinematic coastal lighting. DATAVISTA is an independent project and is not affiliated with Rockstar Games.

> YOUR CITY. YOUR MISSION. YOUR DATAVISTA
