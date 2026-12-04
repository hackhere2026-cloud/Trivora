export type ChallengeData = {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  category: string;
  difficulty: string;
  details: Record<string, unknown>;
  enabled?: boolean;
};
const concepts = [
  [
    "echo",
    "ECHO",
    "AI Organizational Memory",
    "Turn scattered knowledge into a living, searchable memory.",
    "Generative AI",
    "Intermediate",
  ],
  [
    "oracle",
    "ORACLE",
    "Predict the Next Problem",
    "Anticipate emerging problems before they become incidents.",
    "Generative AI",
    "Advanced",
  ],
  [
    "mirror",
    "MIRROR",
    "Digital Twin for Software",
    "Model, simulate, and understand complex software systems.",
    "AI × Cloud",
    "Advanced",
  ],
  [
    "skybridge",
    "SKYBRIDGE",
    "AI-Assisted Cloud Migration",
    "Build a smarter path from legacy infrastructure to the cloud.",
    "Cloud",
    "Intermediate",
  ],
  [
    "elastic",
    "ELASTIC",
    "Predictive Cloud Scaling",
    "Predict demand. Allocate resources. Keep the world running.",
    "Cloud",
    "Advanced",
  ],
  [
    "swarm",
    "SWARM",
    "Multi-Agent AI Systems",
    "Orchestrate intelligent agents that solve problems together.",
    "Generative AI",
    "Advanced",
  ],
  [
    "sentinel",
    "SENTINEL",
    "Autonomous AI Operations",
    "Create intelligent operations that detect and recover from failure.",
    "AI × Cloud",
    "Advanced",
  ],
  [
    "pulse",
    "PULSE",
    "City Intelligence",
    "Make urban data useful for people and the places they call home.",
    "AI × Cloud",
    "Intermediate",
  ],
  [
    "carbonmind",
    "CARBONMIND",
    "Cloud Sustainability",
    "Make cloud infrastructure more efficient and environmentally aware.",
    "Cloud",
    "Intermediate",
  ],
  [
    "provenance",
    "PROVENANCE",
    "Trust & Verification for AI Outputs",
    "Trace, verify, and explain the information AI generates.",
    "Generative AI",
    "Advanced",
  ],
  [
    "codex",
    "CODEX",
    "Codebase Intelligence",
    "Help developers navigate and understand unfamiliar codebases.",
    "Generative AI",
    "Intermediate",
  ],
  [
    "legacy",
    "LEGACY",
    "AI-Powered Legacy Modernization",
    "Give established systems a new life with intelligent modernization.",
    "AI × Cloud",
    "Intermediate",
  ],
  [
    "trivora",
    "TRIVORA",
    "The 24-Hour Adaptive System",
    "Design an intelligent system that adapts as its environment changes.",
    "AI × Cloud",
    "Advanced",
  ],
];
export const challenges: ChallengeData[] = concepts.map(
  ([id, name, subtitle, description, category, difficulty], i) => ({
    id,
    name: "PROJECT " + name,
    subtitle,
    description,
    category,
    difficulty,
    enabled: true,
    details: {
      number: String(i + 1).padStart(2, "0"),
      problem:
        description +
        " Build a working prototype that demonstrates a measurable improvement for its intended users.",
      outcome:
        "A deployed prototype, architecture documentation, and a reproducible demonstration.",
      ai: "Demonstrate meaningful use of generative AI with clear evaluation and responsible handling of data.",
      cloud:
        "Deploy a functional component to cloud infrastructure and explain reliability, cost, and scaling decisions.",
      technologies:
        "Choose the languages, models, and cloud services that best support your solution.",
      rules:
        "Teams of 1–4. Build during the event. Disclose existing components and third-party tools. Respect data privacy.",
      evaluation:
        "Innovation, technical implementation, AI usage, cloud scalability, impact, UX, business potential, and presentation.",
      resources:
        "Detailed track resources will be published by the organizers.",
    },
  }),
);
export const eventDefaults = {
  title: "TRIVORA 2026",
  tagline: "BUILD INTELLIGENT. SCALE LIMITLESS.",
  heroDescription:
    "A national-level, 24-hour innovation hackathon. For the minds that question. And the hands that build.",
  start: "2026-12-05T09:00:00+05:30",
  end: "2026-12-06T09:00:00+05:30",
  registrationOpen: "",
  registrationClose: "",
  submissionOpen: "2026-12-05T09:00:00+05:30",
  submissionDeadline: "2026-12-06T09:00:00+05:30",
  judgingStart: "",
  resultsDate: "",
  completedDate: "",
  leaderboardEnabled: false,
  resultsReleased: false,
  venue: "Coming soon",
  fee: "To be announced",
  socials: [],
  certificatePrefix: "TRV26-CERT",
  about:
    "TRIVORA brings curious minds together to build meaningful solutions with Generative AI and Cloud. One focused sprint. Real problems. Extraordinary possibilities.",
};
export const faqs = [
  [
    "Who can participate?",
    "Students, developers, designers, and technology enthusiasts from across the country are welcome. Bring your curiosity and a willingness to build.",
  ],
  [
    "What is the team size?",
    "Participate solo or form a team of up to four members. Create your team or accept an invitation from your participant dashboard.",
  ],
  [
    "Is there a registration fee?",
    "Registration fee details will be announced by HackHere.",
  ],
  [
    "What is the theme?",
    "Generative AI × Cloud. Build practical intelligent systems designed to scale.",
  ],
  [
    "Can beginners participate?",
    "Yes. Beginners are welcome. A balanced team with different skills is a great place to start.",
  ],
  [
    "How are projects evaluated?",
    "Projects are scored out of 100: innovation (20), implementation (20), AI (15), cloud (15), impact (15), UX (5), business potential (5), and presentation (5).",
  ],
  [
    "When does the hackathon begin?",
    "TRIVORA 2026 takes place on 5–6 December 2026. The detailed schedule will be confirmed by the organizers.",
  ],
  [
    "What should we submit?",
    "A working project, source repository, demo, architecture, and documentation. Your dashboard contains the complete submission form.",
  ],
  [
    "Are certificates provided?",
    "Digital certificates can be issued by the organizers and verified through a unique public verification link.",
  ],
  [
    "What technologies can we use?",
    "Use tools that fit your solution. Clearly explain your generative AI and cloud components, and disclose all third-party dependencies.",
  ],
  [
    "When is the submission deadline?",
    "The build window is 24 hours. Your dashboard displays the organizer-configured submission deadline.",
  ],
  [
    "How does judging work?",
    "Assigned judges evaluate submitted projects using the published rubric. Results are visible only after the organizers release them.",
  ],
];
export const journey = [
  ["00:00", "OPENING", "Meet your fellow builders. Get your bearings."],
  ["01–03 H", "UNDERSTAND", "Find the problem worth solving."],
  ["03–08 H", "ARCHITECT", "Map the intelligence. Design for scale."],
  ["08–16 H", "BUILD", "Bring your idea to life, one commit at a time."],
  ["16–20 H", "INTEGRATE", "Connect your AI and cloud systems."],
  ["20–22 H", "TEST", "Challenge assumptions. Find the edges."],
  ["22–24 H", "POLISH", "Refine the experience and prepare your story."],
  ["FINAL", "SUBMIT + PRESENT", "Show the world what you built."],
];
export const criteria = [
  ["Innovation & Originality", 20],
  ["Technical Implementation", 20],
  ["AI Usage", 15],
  ["Cloud & Scalability", 15],
  ["Real-World Impact", 15],
  ["UX / Product Design", 5],
  ["Business Potential", 5],
  ["Presentation & Demo", 5],
] as const;
export const submissionFields = [
  "Project Name",
  "Problem Statement",
  "Solution",
  "Detailed Description",
  "Key Features",
  "Innovation",
  "Tech Stack",
  "AI Technologies",
  "Cloud Technologies",
  "Architecture",
  "GitHub Repository",
  "Live Demo",
  "Demo Video",
  "Presentation PDF",
  "Project Thumbnail",
  "Documentation",
];
export const profileFields = [
  "College / Organization",
  "Course",
  "Year",
  "City",
  "State",
  "Country",
  "GitHub",
  "LinkedIn",
  "Portfolio",
  "Technical Skills",
];
export function fieldKey(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/_$/, "");
}
