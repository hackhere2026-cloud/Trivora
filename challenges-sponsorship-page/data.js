window.TRIVORA_DATA = {
  registrationUrl: "https://unstop.com/hackathons/trivora-hackhere-1760462",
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
        problem:
          "Turn scattered knowledge into a living, searchable memory. Build a working prototype that demonstrates a measurable improvement for its intended users.",
        outcome:
          "A deployed prototype, architecture documentation, and a reproducible demonstration.",
        ai:
          "Demonstrate meaningful use of generative AI with clear evaluation and responsible handling of data.",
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
        problem:
          "Create intelligent operations that detect and recover from failure. Build a working prototype that demonstrates a measurable improvement for its intended users.",
        outcome:
          "A deployed prototype, architecture documentation, and a reproducible demonstration.",
        ai:
          "Demonstrate meaningful use of generative AI with clear evaluation and responsible handling of data.",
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
    },
  ],
  sponsors: [
    { id: "go", title: "GO.", crop: [54, 1217, 132, 78] },
    { id: "elxon", title: "ELXON", crop: [227, 1217, 93, 78] },
    { id: "blue-symbol", title: "PARTNER", crop: [378, 1217, 75, 78] },
    { id: "balviontech", title: "BALVIONTECH", crop: [499, 1217, 219, 78] },
    { id: "skilltuned", title: "SkillTuned", crop: [748, 1217, 168, 78] },
    { id: "scidaforest", title: "Scidaforest.", crop: [940, 1217, 148, 78] },
  ],
};

function renderChallenges(gridEl, tabsEl, searchEl) {
  if (!gridEl) return;
  const { challenges } = window.TRIVORA_DATA;
  let activeCategory = "All tracks";
  let query = "";

  const categories = ["All tracks", ...new Set(challenges.map((c) => c.category))];
  if (tabsEl) {
    tabsEl.innerHTML = "";
    categories.forEach((cat) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = cat;
      btn.className = cat === activeCategory ? "selected" : "";
      btn.addEventListener("click", () => {
        activeCategory = cat;
        tabsEl.querySelectorAll("button").forEach((b) => {
          b.classList.toggle("selected", b.textContent === cat);
        });
        draw();
      });
      tabsEl.appendChild(btn);
    });
  }

  if (searchEl) {
    searchEl.addEventListener("input", (e) => {
      query = e.target.value.toLowerCase().trim();
      draw();
    });
  }

  function draw() {
    const filtered = challenges.filter(
      (c) =>
        (activeCategory === "All tracks" || c.category === activeCategory) &&
        `${c.name} ${c.subtitle} ${c.description}`.toLowerCase().includes(query),
    );

    if (!filtered.length) {
      gridEl.innerHTML =
        '<div class="challenge-card" style="grid-column:1/-1;text-align:center;"><h3>No matching challenges</h3><p>Try another search or track filter.</p></div>';
      return;
    }

    gridEl.innerHTML = filtered
      .map(
        (c) => `
      <button type="button" class="challenge-card" data-challenge-id="${c.id}">
        <div class="card-top">
          <span>TRV / ${c.number}</span>
          <span>↗</span>
        </div>
        <span class="track-category">${c.category}</span>
        <h3>${c.name}</h3>
        <h4>${c.subtitle}</h4>
        <p>${c.description}</p>
        <div class="card-bottom">
          <span><span class="dot"></span>${c.difficulty}</span>
          <span>View full brief →</span>
        </div>
      </button>`,
      )
      .join("");

    gridEl.querySelectorAll("[data-challenge-id]").forEach((card) => {
      card.addEventListener("click", () => openChallengeModal(card.dataset.challengeId));
    });
  }

  draw();
}

function openChallengeModal(id) {
  const c = window.TRIVORA_DATA.challenges.find((item) => item.id === id);
  const modal = document.getElementById("challenge-modal");
  if (!c || !modal) return;

  document.getElementById("modal-track-meta").textContent = `TRV / ${c.number} · ${c.category} · ${c.difficulty}`;
  document.getElementById("modal-title").textContent = c.name;
  document.getElementById("modal-subtitle").textContent = c.subtitle;

  const labels = [
    ["problem", "The Challenge"],
    ["outcome", "Expected Outcome"],
    ["ai", "AI Requirements"],
    ["cloud", "Cloud Requirements"],
    ["technologies", "Recommended Technologies"],
    ["rules", "Rules of the Arena"],
    ["evaluation", "Evaluation Criteria"],
    ["resources", "Resources"],
  ];

  document.getElementById("modal-details").innerHTML = labels
    .map(
      ([k, label]) => `
      <div class="detail-item">
        <strong>${label}</strong>
        <p>${c.details[k] || "Details coming soon."}</p>
      </div>`,
    )
    .join("");

  modal.classList.add("open");
}

function renderSponsors(gridEl) {
  if (!gridEl) return;
  const { sponsors } = window.TRIVORA_DATA;
  gridEl.innerHTML = sponsors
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
        <span class="sponsor-name">${s.title}</span>
      </div>`;
    })
    .join("");
}

document.addEventListener("DOMContentLoaded", () => {
  renderChallenges(
    document.getElementById("challenge-grid"),
    document.getElementById("challenge-tabs"),
    document.getElementById("challenge-search"),
  );
  renderSponsors(document.getElementById("sponsor-grid"));

  const modal = document.getElementById("challenge-modal");
  const closeBtn = document.getElementById("modal-close");
  if (closeBtn && modal) {
    closeBtn.addEventListener("click", () => modal.classList.remove("open"));
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.classList.remove("open");
    });
  }
});
