/*  Site settings — edit here, not in the .js files.
    Anything left empty stays hidden on the page (no broken links).  */
window.SITE = {
  nome: "Josh Alahira",

  whatsapp: {
    numero: "", // digits only, with country + area code, e.g. 14195550123
    mensagem: "Hi! I saw your portfolio and would like to discuss a design or development project.",
  },

  contato: {
    email: "joshuaalahira@gmail.com", // address that receives contact-form messages (also shown as a contact link)
    // Optional: Web3Forms key (https://web3forms.com). If empty, uses FormSubmit.
    web3formsChave: "",
    assunto: "New message from your portfolio site",
  },

  resume: "", // e.g. "assets/Josh-Alahira-Resume.pdf"

  social: [
    // { label: "LinkedIn", url: "https://www.linkedin.com/in/..." },
    { label: "GitHub", url: "https://github.com/jalahir" },
    // { label: "Dribbble", url: "https://dribbble.com/..." },
  ],

  /*  Project gallery strip. While this list is empty, placeholder tiles are shown.
      image: thumbnail (about 1200×900 works well); video: optional short muted clip
      that plays in the large preview; url: optional link to the live site or case study.  */
  projects: [
    { title: "Lee Storage & Distribution", type: "Website concept · 2026",
      summary: "Unofficial website concept for a Toledo warehousing company, with a scroll-driven film, plan builder and quote form.",
      image: "assets/img/projects/lee-storage.webp", video: "", url: "https://jalahir.github.io/lee-storage/" },
    { title: "Symposium Archive Website", type: "Digital archive · 2020",
      summary: "Back-end web pages, images and submission data for the SIGGRAPH/ISEA Symposium Archives.",
      image: "", video: "", url: "" },
    { title: "Data Analysis Projects", type: "M.S. coursework · 2024",
      summary: "Python and SQL scripts to clean, query and visualize datasets with Pandas, NumPy and Matplotlib.",
      image: "", video: "", url: "" },
    // { title: "Project name", type: "Website design", summary: "One sentence on what it is and who it was for.",
    //   image: "assets/img/projects/project-1.webp", video: "", url: "" },
  ],

  /*  Particle portrait. Lower "particles" if older phones feel slow.  */
  portrait: {
    particles: 32000,      // desktop
    particlesMobile: 9000, // touch screens
  },
};
