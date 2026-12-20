export const siteConfig = {
  name: "Ege Ercin",
  title: "Ege Ercin",
  description: "ECE student at the University of Toronto, designing tools for the future.",
  email: "ege.ercin@mail.utoronto.ca",
  github: "https://github.com/egeercin",
  linkedin: "https://linkedin.com/in/ege-ercin",
  location: "Toronto, ON",
};

// Most recently finished first. Source: "2024-2026 Books" in Craft.
export const recentlyRead = [
  { title: "The Fall", author: "Albert Camus" },
  { title: "Blink", author: "Malcolm Gladwell" },
  { title: "Madonna in a Fur Coat", author: "Sabahattin Ali" },
  { title: "How to Stop Time", author: "Matt Haig" },
  { title: "Hamlet", author: "William Shakespeare" },
];

// ─── PROJECTS ─────────────────────────────────────────────────────────────────
// Every project gets a tile on /work and its own page at /work/<id>/.
//
//   status:   "ongoing" → "Now building" with a live badge; "complete" → "Completed".
//   stages / currentStage: build plan for an ongoing project (0-based index).
//   art:      generated ASCII artwork for the tile: "wave" | "cup" | "sun" | "grid".
//   image:    "/images/..." replaces the ASCII art on the tile ("" keeps the art).
//   github:   repo link shown on the project page. A bare profile URL
//             (https://github.com/<you>) is shown as "repo coming soon".
//   links:    any extra links: [{ label: "Demo", href: "https://..." }].
//   cover:    the big picture at the top of the project page ("" → ASCII art).
//   facts:    the short key/value list beside the intro.
//   sections: the write-up. Each has a heading, paragraphs and optional figures.
//   schematics: diagrams shown together under "Schematics & diagrams".
//
// Figures live in public/images/projects/<id>/. Give width/height in pixels
// (any file viewer shows them) so the page doesn't jump while images load.
// tone: "paper" puts the figure on a light card (for white-background
// diagrams); "dark" (default) shows it as is.
// ──────────────────────────────────────────────────────────────────────────────
export interface ProjectLink {
  label: string;
  href: string;
}

export interface ProjectFigure {
  src: string;
  alt: string;
  caption?: string;
  width: number;
  height: number;
  tone?: "paper" | "dark";
}

export interface ProjectSection {
  heading: string;
  body: string[];
  figures?: ProjectFigure[];
}

export type ProjectStatus = "ongoing" | "complete";
export type ProjectArt = "wave" | "cup" | "sun" | "grid";

export interface Project {
  id: string;
  title: string;
  description: string;
  category: string;
  tags: string[];
  year: string;
  image: string;
  context: string;
  links: ProjectLink[];
  github: string;
  featured: boolean;
  status: ProjectStatus;
  stages?: string[];
  currentStage?: number;
  art?: ProjectArt;
  cover?: ProjectFigure;
  facts: { label: string; value: string }[];
  sections: ProjectSection[];
  schematics: ProjectFigure[];
}

const img = (id: string, file: string) => `/images/projects/${id}/${file}`;

export const projects: Project[] = [
  {
    id: "hey-vital",
    title: "Hey Vital",
    description:
      "A smart coffee dispenser that recommends how much caffeine to have, based on your sleep, your heart data and your day, then mixes the cup.",
    category: "Hardware",
    tags: ["Raspberry Pi", "Arduino", "Python", "Wake-word ML"],
    year: "2026",
    image: "",
    context: "UTEK 2026 · Innovative Design",
    links: [],
    github: "https://github.com/TristanCD116/Hey_Vital_Coffee_Machine",
    featured: true,
    status: "complete",
    art: "cup",
    cover: {
      src: img("hey-vital", "cover.webp"),
      alt: "Render of the Hey Vital coffee maker: a white printed body with a navy reservoir, three outlet tubes and a black mug.",
      width: 1188,
      height: 1223,
    },
    facts: [
      { label: "event", value: "UTEK 2026, Innovative Design" },
      { label: "award", value: "1st place, Innovation category. Advanced to the Ontario Engineering Competition 2027." },
      { label: "my part", value: "Software and dose model, voice and wake word, research on caffeine dosing" },
      { label: "team", value: "Four people, ten days, four versions" },
      { label: "hardware", value: "Raspberry Pi 3, Arduino Uno, 3 peristaltic pumps, ultrasonic cup sensor" },
      { label: "software", value: "Python, Gemini, ElevenLabs, openWakeWord" },
      { label: "cost", value: "About CA$156 prototype, CA$65 estimated in production" },
    ],
    sections: [
      {
        heading: "The idea",
        body: [
          "Most of us choose our morning coffee by habit, not by how we slept or what the day holds. About 91% of university students use caffeine, and Health Canada lists roughly 135 mg in 8 oz of brewed coffee, yet only 2% of young Canadians in one study could name the daily limit.",
          "Vital reads last night's sleep, resting heart rate and HRV from a Fitbit and today's events from Google Calendar, briefs you on your day out loud, asks a few quick questions, and recommends a dose before it brews.",
        ],
      },
      {
        heading: "How it decides the dose",
        body: [
          "The dose starts from one average cup (100 mg) and moves with evidence: missed sleep and poor sleep quality add caffeine, an exam within a few hours or a long day add a little more, and a high alertness answer takes some away. A short night before a 10 a.m. midterm comes out at 146 mg.",
          "Fixed limits are applied last and are never learned: at most 200 mg a cup and 400 mg a day, and no more than about 30 mg left in the body at bedtime, using caffeine's roughly 5-hour half-life. The language model words the briefing, but it never sets a number: speech can only pick an allowed answer, which the code checks again.",
        ],
        figures: [
          {
            src: img("hey-vital", "dose.webp"),
            alt: "Waterfall chart: a 100 mg base rises with missed sleep, sleep quality, an exam and a long day to a 162 mg briefing, then drops 16 mg after the alertness answer to a 146 mg brew.",
            caption: "Example: a midterm at 10 a.m. after a short night.",
            width: 1588,
            height: 913,
            tone: "paper",
          },
          {
            src: img("hey-vital", "bedtime.webp"),
            alt: "Line chart of modelled caffeine in the body over a day, showing a 3 p.m. cup trimmed from 146 mg to 91 mg so that no more than 30 mg remains at bedtime.",
            caption: "The bedtime limit: the same 146 mg cup at 3 p.m. would leave 48 mg at 11 p.m., so Vital trims it to 91 mg.",
            width: 1706,
            height: 900,
            tone: "paper",
          },
        ],
      },
      {
        heading: "Same caffeine, different roast",
        body: [
          "Two concentrates and water make every cup. The pumps meter the caffeine dose and the strength of the taste separately: a darker roast adds more decaf concentrate, which makes the coffee stronger without adding caffeine.",
        ],
        figures: [
          {
            src: img("hey-vital", "flavour.webp"),
            alt: "Bar diagram: light, medium and dark roasts share the same caffeinated concentrate, with increasing amounts of decaf concentrate added.",
            caption: "Flavour control with two concentrates.",
            width: 1588,
            height: 701,
            tone: "paper",
          },
        ],
      },
      {
        heading: "Four versions in ten days",
        body: [
          "Version 1 was a stand holding three inverted squeeze bottles over the cup, with servo pinch clamps closed by a rubber band so they failed closed, and a finger cradle for a pulse sensor. Version 2 weighed each dose in a clear tube on a load cell. Versions 3 and 4 switched to peristaltic pumps, which removed every other moving part, and moved from an ESP32 to a Raspberry Pi because speech recognition on a microcontroller wasn't realistic in the time left.",
          "The final enclosure was redrawn with generous tolerances and split across printers so it could print overnight in under 12 hours.",
        ],
        figures: [
          {
            src: img("hey-vital", "evolution.webp"),
            alt: "Planning board showing four design versions from November 11 to 20, from an adaptive morning drink to the merged final design, with the main change at each step.",
            caption: "Design evolution, November 11–20.",
            width: 1230,
            height: 733,
            tone: "paper",
          },
          {
            src: img("hey-vital", "printing.webp"),
            alt: "A 3D printer printing part of the white enclosure.",
            caption: "Printing the enclosure for the final prototype.",
            width: 359,
            height: 478,
          },
        ],
      },
      {
        heading: "From prototype to product",
        body: [
          "Bought new, the prototype's parts would cost about CA$156, mostly the Pi, the Uno and retail pumps. For a run of 10,000 units, an ESP32-C3 handles Wi-Fi and audio while speech and the language model stay in the cloud, a sub-dollar CH32V003 keeps checking every pump command on its own, and only the two concentrates use peristaltic pumps. That brings the estimate to about CA$65 a unit, even with a water heater, speaker and cup sensor added.",
        ],
      },
    ],
    schematics: [
      {
        src: img("hey-vital", "architecture.webp"),
        alt: "System architecture: cloud services (Google Health, Google Calendar, Gemini, ElevenLabs) connect over Wi-Fi to a Raspberry Pi 3, which talks over USB serial to an Arduino Uno driving a motor driver and three peristaltic pumps into a 250 mL cup, with an ultrasonic cup sensor and 16×4 LCD.",
        caption: "System architecture. The Pi sends water, caffeinated and decaf volumes over a checksummed serial protocol, and the Uno times each pump and checks for the cup.",
        width: 1800,
        height: 1041,
        tone: "paper",
      },
    ],
  },
  {
    id: "robert-street-park",
    title: "Robert Street Park",
    description:
      "A 12 × 13.5 m solar-powered louvred pergola for a Toronto playground. It keeps 88–101 m² shaded from 11 a.m. to 4 p.m., May through August, with ground-cooled benches underneath.",
    category: "Design",
    tags: ["Engineering Design", "Thermal Comfort", "Client Project"],
    year: "2026",
    image: "",
    context: "APS111 · Team of six, client Cooler Parks",
    links: [],
    github: "https://github.com/egeercin",
    featured: true,
    status: "complete",
    art: "sun",
    cover: {
      src: img("robert-street-park", "front-view.webp"),
      alt: "Front view render of the louvred pergola: a six-bay roof of angled louvres on twelve slim posts, with four benches underneath.",
      width: 1680,
      height: 520,
    },
    facts: [
      { label: "course", value: "APS111 Engineering Strategies & Practice" },
      { label: "client", value: "Cooler Parks (volunteer advocacy group)" },
      { label: "my part", value: "Pergola concept, 3D model and renders, solar power and wiring, shade modelling" },
      { label: "team", value: "Six people" },
      { label: "deliverable", value: "Conceptual Design Specification" },
      { label: "proposal", value: "Solar louvre canopy with ground-cooled seats" },
    ],
    sections: [
      {
        heading: "The problem",
        body: [
          "Robert Street Park's playground and benches have little stable shade, and Toronto expects 36–44 days above 30 °C a year by the 2050s, up from about 10. Cooler Parks needed a design that reduces heat stress for children aged 18 months to 12 years and the caregivers watching them, from 11 a.m. to 4 p.m. through the May–September season, without losing play space, sightlines or accessible seating.",
          "Contact burns matter too: playground surfacing elsewhere in Ontario has reached 72 °C, so every touchable surface had to stay under a 43 °C contact-burn limit.",
        ],
      },
      {
        heading: "The design",
        body: [
          "A 12.0 × 13.5 m motorized louvre roof (162 m²) in six bays, 2.8 m high, replaces the seating canopies and covers the edge of the play area. Projected hourly, it keeps an 88–101 m² core shaded from 11 a.m. to 4 p.m. on the 15th of May through August, and 70 m² in mid-September. Open blades vent warm air, a ground loop cools four benches, and shade sails cover the play surfaces outside the roof to meet the burn limit.",
          "It gives shade from its first summer. The main trade-off is cost, and about 70% of the play area stays in sun. The design stays provisional until comfort, wind loads, the ground-loop route and ten-year cost are verified.",
        ],
        figures: [
          {
            src: img("robert-street-park", "top-view.svg"),
            alt: "Top view drawing of the 13.5 by 12 m pergola: six louvred bays on twelve posts, four solar panels along one edge and four benches visible through the blades.",
            caption: "Top view.",
            width: 1120,
            height: 960,
          },
          {
            src: img("robert-street-park", "canopy-sketch.webp"),
            alt: "Annotated sketch of the canopy: pivoting louvres, four solar panels, wind and temperature sensors, four geoexchange-cooled benches and a ground heat exchanger.",
            caption: "The louvre roof over four ground-cooled benches.",
            width: 1800,
            height: 1213,
            tone: "paper",
          },
        ],
      },
    ],
    schematics: [
      {
        src: img("robert-street-park", "shade-plan.webp"),
        alt: "Plan view of the 12 by 13.5 m pergola with twelve posts, four benches and four PV panels, shaded area modelled for July 15.",
        caption: "Plan with the area shaded from 11 a.m. to 4 p.m. on July 15.",
        width: 1800,
        height: 1350,
        tone: "paper",
      },
      {
        src: img("robert-street-park", "wiring.webp"),
        alt: "Power and control wiring: four 100 W PV modules feed a charge controller and battery, which power the controller, louvre actuators, pump and sensors.",
        caption: "Power and control wiring. A stand-alone 24 V solar supply (four 100 W modules, 1,024 Wh battery) avoids trenching across unmapped utilities and runs about three days at the estimated hot-day load.",
        width: 1600,
        height: 803,
      },
    ],
  },
  {
    id: "keychain-music-player",
    title: "Keychain Music Controller",
    description:
      "A phone-free, offline music player small enough for a keychain. It plays local MP3s with button and voice control, shows per-album artwork on an e-paper display, and runs an on-device contextual bandit that learns from skips, full listens and a chosen mood.",
    category: "Hardware",
    tags: ["ESP32-S3", "E-paper", "Embedded C", "Bandits"],
    year: "2026",
    image: "",
    context: "Personal project · design phase",
    links: [],
    github: "https://github.com/egeercin",
    featured: true,
    status: "ongoing",
    stages: [
      "Audio path",
      "Display",
      "Track index",
      "Browser app",
      "Music analysis",
      "Bandit",
      "Voice",
      "PCB + enclosure",
    ],
    currentStage: 0,
    art: "wave",
    facts: [
      { label: "status", value: "Design spec done, first prototype stage next" },
      { label: "board", value: "Waveshare ESP32-S3-ePaper-1.54 (8 MB flash, 8 MB PSRAM)" },
      { label: "audio", value: "PCM5102A I2S DAC → four-pole 3.5 mm jack" },
      { label: "power", value: "400 mAh LiPo, about 5 h playback (estimate)" },
      { label: "learning", value: "Per-mood hard rules + UCB contextual bandit" },
    ],
    sections: [],
    schematics: [
      {
        src: img("keychain-music-player", "system-architecture.svg"),
        alt: "Block diagram: USB-C and battery feed the power stage into the ESP32-S3, with buttons, volume pot, optional mic and IMU as inputs, and display, microSD, audio output chain and jack detect as outputs.",
        caption: "System architecture: power in, MCU, inputs and outputs.",
        width: 680,
        height: 470,
        tone: "paper",
      },
    ],
  },
];

export const experience = [
  {
    company: "University of Toronto",
    role: "B.ASc. Electrical & Computer Engineering",
    period: "2025 — Present",
    description:
      "Studying ECE with a focus on AI, hardware systems, and applied mathematics. Coursework includes circuits, linear algebra, calculus, and introductory ML.",
    type: "education",
  },
  {
    company: "Self-directed Research",
    role: "Quantitative Finance & ML",
    period: "2025 — Present",
    description:
      "Independent research into options pricing theory, algorithmic trading strategies, and deep learning. Maintained notebooks on Black-Scholes, implied vol surfaces, and trading edge.",
    type: "research",
  },
  {
    company: "Electronics Lab",
    role: "PCB Designer",
    period: "2026",
    description:
      "Designed analog circuits and PCB layouts using KiCad. Built a voltage regulator board from schematic to layout.",
    type: "project",
  },
];

export const skills = [
  "Python",
  "PyTorch",
  "C",
  "Machine Learning",
  "Deep Learning",
  "KiCad / PCB Design",
  "Quantitative Finance",
  "Linux",
  "Git",
  "LaTeX",
  "Data Analysis",
  "Analog Electronics",
];

// ─── SITE SECTIONS ────────────────────────────────────────────────────────────
// Drives the numbered sidebar nav and the "01 / 04 · NOW" page headers.
export const sections = [
  { href: "/", label: "home", hint: "start here" },
  { href: "/work", label: "work", hint: "projects & experience" },
  { href: "/about", label: "about", hint: "background, books, tools" },
  { href: "/contact", label: "contact", hint: "say hello" },
];
