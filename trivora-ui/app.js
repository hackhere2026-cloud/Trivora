const TRIVORA_UI_DATA = {
  eventStart: "2026-12-05T09:00:00+05:30",
  themeSteps: [
    ["IDEA", "Everything begins with a question worth asking."],
    ["GENERATIVE AI", "Add reasoning, creation, and intelligent assistance."],
    ["INTELLIGENT SYSTEM", "Connect models, data, and a useful product experience."],
    ["CLOUD", "Deploy reliable infrastructure for your system."],
    ["SCALE", "Adapt to changing demand and real-world constraints."],
    ["IMPACT", "Measure the difference your solution makes."],
  ],
  challenges: [
    {
      id: "echo",
      number: "01",
      name: "PROJECT ECHO",
      subtitle: "AI Organizational Memory",
      description: "Turn scattered knowledge into a living, searchable memory.",
      category: "Generative AI",
      difficulty: "Intermediate",
      details: {
        problem: "Turn scattered knowledge into a living, searchable memory. Build a working prototype that demonstrates a measurable improvement for its intended users.",
        outcome: "A deployed prototype, architecture documentation, and a reproducible demonstration.",
        ai: "Demonstrate meaningful use of generative AI with clear evaluation and responsible handling of data.",
        cloud: "Deploy a functional component to cloud infrastructure and explain reliability, cost, and scaling decisions.",
        technologies: "Choose the languages, models, and cloud services that best support your solution.",
        rules: "Teams of 1–4. Build during the event. Disclose existing components and third-party tools. Respect data privacy.",
        evaluation: "Innovation, technical implementation, AI usage, cloud scalability, impact, UX, business potential, and presentation.",
        resources: "Detailed track resources will be published by the organizers.",
      },
    },
    {
      id: "sentinel",
      number: "02",
      name: "PROJECT SENTINEL",
      subtitle: "Autonomous AI Operations",
      description: "Create intelligent operations that detect and recover from failure.",
      category: "AI × Cloud",
      difficulty: "Advanced",
      details: {
        problem: "Create intelligent operations that detect and recover from failure. Build a working prototype that demonstrates a measurable improvement for its intended users.",
        outcome: "A deployed prototype, architecture documentation, and a reproducible demonstration.",
        ai: "Demonstrate meaningful use of generative AI with clear evaluation and responsible handling of data.",
        cloud: "Deploy a functional component to cloud infrastructure and explain reliability, cost, and scaling decisions.",
        technologies: "Choose the languages, models, and cloud services that best support your solution.",
        rules: "Teams of 1–4. Build during the event. Disclose existing components and third-party tools. Respect data privacy.",
        evaluation: "Innovation, technical implementation, AI usage, cloud scalability, impact, UX, business potential, and presentation.",
        resources: "Detailed track resources will be published by the organizers.",
      },
    },
  ],
  journey: [
    ["00:00", "OPENING", "Meet your fellow builders. Get your bearings."],
    ["01–03 H", "UNDERSTAND", "Find the problem worth solving."],
    ["03–08 H", "ARCHITECT", "Map the intelligence. Design for scale."],
    ["08–16 H", "BUILD", "Bring your idea to life, one commit at a time."],
    ["16–20 H", "INTEGRATE", "Connect your AI and cloud systems."],
    ["20–22 H", "TEST", "Challenge assumptions. Find the edges."],
    ["22–24 H", "POLISH", "Refine the experience and prepare your story."],
    ["FINAL", "SUBMIT + PRESENT", "Show the world what you built."],
  ],
  sponsors: [
    { id: "go", title: "GO.", crop: [54, 1217, 132, 78] },
    { id: "elxon", title: "ELXON", crop: [227, 1217, 93, 78] },
    { id: "blue-symbol", title: "PARTNER", crop: [378, 1217, 75, 78] },
    { id: "balviontech", title: "BALVIONTECH", crop: [499, 1217, 219, 78] },
    { id: "skilltuned", title: "SkillTuned", crop: [748, 1217, 168, 78] },
    { id: "scidaforest", title: "Scidaforest.", crop: [940, 1217, 148, 78] },
  ],
  faqs: [
    ["Who can participate?", "Students, developers, designers, and technology enthusiasts from across the country are welcome. Bring your curiosity and a willingness to build."],
    ["What is the team size?", "Participate solo or form a team of up to four members."],
    ["Is there a registration fee?", "Registration fee details will be announced by HackHere."],
    ["What is the theme?", "Generative AI × Cloud. Build practical intelligent systems designed to scale."],
    ["Can beginners participate?", "Yes. Beginners are welcome. A balanced team with different skills is a great place to start."],
    ["How are projects evaluated?", "Projects are scored out of 100: innovation (20), implementation (20), AI (15), cloud (15), impact (15), UX (5), business potential (5), and presentation (5)."],
    ["When does the hackathon begin?", "TRIVORA 2026 takes place on 5–6 December 2026. The detailed schedule will be confirmed by the organizers."],
    ["What should we submit?", "A working project, source repository, demo, architecture, and documentation."],
    ["Are certificates provided?", "Digital certificates can be issued by the organizers and verified through a unique public verification link."],
    ["What technologies can we use?", "Use tools that fit your solution. Clearly explain your generative AI and cloud components, and disclose all third-party dependencies."],
    ["When is the submission deadline?", "The build window is 24 hours."],
    ["How does judging work?", "Assigned judges evaluate submitted projects using the published rubric. Results are visible only after the organizers release them."],
  ],
  legal: {
    privacy: {
      title: "Privacy Policy",
      sections: [
        ["Information we use", "TRIVORA collects participant details, team membership, project submissions, and evaluations to operate the hackathon."],
        ["Visibility and access", "Assigned judges and authorized organizers can review submissions. Confidential judge comments are not public."],
      ],
    },
    terms: {
      title: "Participation Terms",
      sections: [
        ["Participation", "TRIVORA 2026 is a national-level 24-hour innovation hackathon presented by HackHere. Teams consist of one to four participants."],
        ["Your work", "You retain ownership of your original work. Disclose pre-existing components, datasets, models, and third-party dependencies."],
        ["Event details", "One overall ₹30,000 cash prize is offered across both challenges, with internship opportunities for other participants."],
      ],
    },
    coc: {
      title: "Code of Conduct",
      sections: [
        ["Respect every builder", "Treat participants, mentors, judges, volunteers, and organizers with respect."],
        ["Build responsibly", "Do not attack third-party systems, expose private data, plagiarize, or misrepresent your work."],
      ],
    },
  },
};

function initCoreCanvas() {
  const canvas = document.getElementById("core-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let frame = 0;
  let width = 0;
  let height = 0;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nodes = Array.from({ length: 140 }, (_, i) => {
    const y = 1 - (2 * i) / 139;
    const radius = Math.sqrt(1 - y * y);
    const a = i * 2.399963;
    return { x: Math.cos(a) * radius, y, z: Math.sin(a) * radius };
  });

  function resize() {
    const r = canvas.getBoundingClientRect();
    width = r.width;
    height = r.height;
    const d = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * d;
    canvas.height = height * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
  }

  resize();
  window.addEventListener("resize", resize);

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const t = reduced ? 0 : frame * 0.002;
    const cx = width * 0.52;
    const cy = height * 0.49;
    const r = Math.min(width, height) * 0.255;

    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 1.8);
    glow.addColorStop(0, "rgba(124,58,237,.22)");
    glow.addColorStop(0.5, "rgba(124,58,237,.1)");
    glow.addColorStop(1, "rgba(24,21,43,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    const points = nodes.map((n) => {
      const x = n.x * Math.cos(t) - n.z * Math.sin(t);
      const z = n.x * Math.sin(t) + n.z * Math.cos(t);
      const yy = n.y * Math.cos(0.3) - z * Math.sin(0.3);
      const zz = n.y * Math.sin(0.3) + z * Math.cos(0.3);
      return { x: cx + x * r * (1 + zz * 0.17), y: cy + yy * r * (1 + zz * 0.17), z: zz };
    });

    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      for (let j = i + 1; j < points.length; j++) {
        const b = points[j];
        const dist = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y, nodes[i].z - nodes[j].z);
        if (dist < 0.43) {
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.strokeStyle = `rgba(${a.y > cy ? "232,62,140" : "167,139,250"},${0.12 + (a.z + 1) * 0.16})`;
          ctx.lineWidth = 0.65;
          ctx.stroke();
        }
      }
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.z > 0.3 ? 1.6 : 0.8, 0, Math.PI * 2);
      ctx.fillStyle = a.z > 0.3 ? "#F8F7FF" : "#77718A";
      ctx.fill();
    }

    for (let k = 0; k < 4; k++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-0.4 + k * 0.3);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (1.35 + k * 0.15), r * (0.33 + k * 0.12), 0, 0, Math.PI * 2);
      ctx.strokeStyle = k === 1 ? "rgba(245,158,11,.35)" : "rgba(167,139,250,.23)";
      ctx.lineWidth = 0.7;
      ctx.stroke();

      const angle = t * (k % 2 ? 1 : -1) + k * 1.8;
      ctx.beginPath();
      ctx.arc(Math.cos(angle) * r * (1.35 + k * 0.15), Math.sin(angle) * r * (0.33 + k * 0.12), 2.5, 0, Math.PI * 2);
      ctx.fillStyle = k === 1 ? "#FF6B6B" : "#A78BFA";
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 15;
      ctx.fill();
      ctx.restore();
    }

    frame++;
    requestAnimationFrame(draw);
  }

  draw();
}

function initCountdown() {
  const el = document.getElementById("countdown-values");
  if (!el) return;
  const target = new Date(TRIVORA_UI_DATA.eventStart).getTime();

  function tick() {
    const secs = Math.max(0, Math.floor((target - Date.now()) / 1000));
    const vals = [
      Math.floor(secs / 86400),
      Math.floor(secs / 3600) % 24,
      Math.floor(secs / 60) % 60,
      secs % 60,
    ].map((x) => String(x).padStart(2, "0"));
    const labels = ["DAYS", "HOURS", "MINUTES", "SECONDS"];
    el.innerHTML = vals
      .map((v, i) => `<div><strong>${v}</strong><small>${labels[i]}</small></div>`)
      .join("");
  }

  tick();
  setInterval(tick, 1000);
}

function initThemeFlow() {
  const wrap = document.getElementById("system-flow");
  if (!wrap) return;
  let active = 0;

  function render() {
    wrap.innerHTML = `
      <span class="mini-label">FROM POSSIBILITY TO REALITY</span>
      ${TRIVORA_UI_DATA.themeSteps
        .map(
          ([title], i) => `
          <button type="button" class="${i === active ? "active" : ""}" data-step="${i}">
            <span><strong>0${i + 1}</strong> &nbsp; ${title}</span>
            <span>↗</span>
          </button>`,
        )
        .join("")}
      <p>${TRIVORA_UI_DATA.themeSteps[active][1]}</p>`;

    wrap.querySelectorAll("[data-step]").forEach((btn) => {
      btn.addEventListener("click", () => {
        active = Number(btn.dataset.step);
        render();
      });
    });
  }

  render();
}

function initChallenges() {
  const grid = document.getElementById("challenge-grid");
  const tabs = document.getElementById("challenge-tabs");
  const search = document.getElementById("challenge-search");
  if (!grid || !tabs || !search) return;

  let activeCat = "All tracks";
  let query = "";
  const categories = ["All tracks", ...new Set(TRIVORA_UI_DATA.challenges.map((c) => c.category))];

  tabs.innerHTML = categories
    .map((c) => `<button type="button" class="${c === activeCat ? "selected" : ""}" data-cat="${c}">${c}</button>`)
    .join("");

  tabs.querySelectorAll("[data-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCat = btn.dataset.cat;
      tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("selected", b === btn));
      draw();
    });
  });

  search.addEventListener("input", (e) => {
    query = e.target.value.toLowerCase().trim();
    draw();
  });

  function draw() {
    const items = TRIVORA_UI_DATA.challenges.filter(
      (c) =>
        (activeCat === "All tracks" || c.category === activeCat) &&
        `${c.name} ${c.subtitle} ${c.description}`.toLowerCase().includes(query),
    );
    grid.innerHTML = items.length
      ? items
          .map(
            (c) => `
          <button type="button" class="challenge-card" data-cid="${c.id}">
            <div class="card-top"><span>TRV / ${c.number}</span><span>↗</span></div>
            <span class="track-category">${c.category}</span>
            <h3>${c.name}</h3>
            <h4>${c.subtitle}</h4>
            <p>${c.description}</p>
            <div class="card-bottom">
              <span><span class="dot"></span>${c.difficulty}</span>
              <span>Explore challenge →</span>
            </div>
          </button>`,
          )
          .join("")
      : '<div class="empty-state" style="grid-column:1/-1"><h3>No matching challenges</h3><p>Try another search or track.</p></div>';

    grid.querySelectorAll("[data-cid]").forEach((btn) => {
      btn.addEventListener("click", () => openChallenge(btn.dataset.cid));
    });
  }

  draw();
}

function initJourney() {
  const track = document.getElementById("journey-track");
  const desc = document.getElementById("journey-description");
  if (!track || !desc) return;
  let active = 2;

  function render() {
    track.innerHTML = TRIVORA_UI_DATA.journey
      .map(
        ([time, title], i) => `
        <button type="button" class="${i === active ? "active" : ""}" data-j="${i}">
          <span class="journey-time">${time}</span>
          <strong>${title}</strong>
        </button>`,
      )
      .join("");

    desc.innerHTML = `
      <div>
        <span class="mini-label">PHASE ${String(active + 1).padStart(2, "0")}</span>
        <p style="margin:6px 0 0;color:#f8f7ff">${TRIVORA_UI_DATA.journey[active][2]}</p>
      </div>
      <span class="mini-label">MAKE EVERY HOUR COUNT ↗</span>`;

    track.querySelectorAll("[data-j]").forEach((btn) => {
      btn.addEventListener("click", () => {
        active = Number(btn.dataset.j);
        render();
      });
    });
  }

  render();
}

function initSponsors() {
  const grid = document.getElementById("sponsor-grid");
  if (!grid) return;
  grid.innerHTML = TRIVORA_UI_DATA.sponsors
    .map((s) => {
      const [x, y, w, h] = s.crop;
      const bgSize = `${(1122 / w) * 100}% ${(1402 / h) * 100}%`;
      const bgPos = `${(x / (1122 - w)) * 100}% ${(y / (1402 - h)) * 100}%`;
      return `
      <div class="sponsor-cell">
        <div
          class="poster-sponsor-logo"
          role="img"
          aria-label="${s.title}"
          style="aspect-ratio:${w}/${h};width:min(100%, ${w}px);background-image:url('./assets/trivora-poster.png');background-size:${bgSize};background-position:${bgPos};"
        ></div>
        <span class="mini-label">${s.title}</span>
      </div>`;
    })
    .join("");
}

function initFaq() {
  const list = document.getElementById("faq-list");
  if (!list) return;
  let active = 0;

  function render() {
    list.innerHTML = TRIVORA_UI_DATA.faqs
      .map(
        ([q, a], i) => `
        <div class="faq-item">
          <button type="button" data-fq="${i}" aria-expanded="${i === active}">
            <span><span class="faq-number">${String(i + 1).padStart(2, "0")}</span>${q}</span>
            <span>${i === active ? "−" : "+"}</span>
          </button>
          <div class="faq-answer" ${i === active ? "" : "hidden"}>
            <p>${a}</p>
          </div>
        </div>`,
      )
      .join("");

    list.querySelectorAll("[data-fq]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.fq);
        active = active === idx ? -1 : idx;
        render();
      });
    });
  }

  render();
}

function openModal(meta, title, subtitle, blocks) {
  const modal = document.getElementById("ui-modal");
  if (!modal) return;
  document.getElementById("modal-meta").textContent = meta;
  document.getElementById("modal-title").textContent = title;
  document.getElementById("modal-subtitle").textContent = subtitle;
  document.getElementById("modal-body").innerHTML = blocks
    .map(([label, text]) => `<div class="detail-item"><strong>${label}</strong><p>${text}</p></div>`)
    .join("");
  modal.classList.add("open");
}

function openChallenge(id) {
  const c = TRIVORA_UI_DATA.challenges.find((item) => item.id === id);
  if (!c) return;
  openModal(`TRV / ${c.number} · ${c.category} · ${c.difficulty}`, c.name, c.subtitle, [
    ["The Challenge", c.details.problem],
    ["Expected Outcome", c.details.outcome],
    ["AI Requirements", c.details.ai],
    ["Cloud Requirements", c.details.cloud],
    ["Recommended Technologies", c.details.technologies],
    ["Rules of the Arena", c.details.rules],
    ["Evaluation Criteria", c.details.evaluation],
    ["Resources", c.details.resources],
  ]);
}

document.addEventListener("DOMContentLoaded", () => {
  initCoreCanvas();
  initCountdown();
  initThemeFlow();
  initChallenges();
  initJourney();
  initSponsors();
  initFaq();

  const menuBtn = document.getElementById("menu-button");
  const nav = document.getElementById("main-nav");
  if (menuBtn && nav) {
    menuBtn.addEventListener("click", () => nav.classList.toggle("open"));
    nav.querySelectorAll("a").forEach((a) =>
      a.addEventListener("click", () => nav.classList.remove("open")),
    );
  }

  const modal = document.getElementById("ui-modal");
  const closeBtn = document.getElementById("modal-close");
  if (modal && closeBtn) {
    closeBtn.addEventListener("click", () => modal.classList.remove("open"));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });
  }

  document.querySelectorAll("[data-legal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const doc = TRIVORA_UI_DATA.legal[btn.dataset.legal];
      if (doc) openModal("TRIVORA 2026 POLICY", doc.title, "Event policy draft · Presented by HackHere", doc.sections);
    });
  });
});
