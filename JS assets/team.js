/* ABOUT MY TEAM page. Put photos in /img and set photo below (initials show if a photo is missing). */
(() => {
  const team = [
    {
      name: "Jhon Mark Lebite",
      role: "Back-End Developer",
      place: "Lavezares, Northern Samar",
      skills: ["Python", "Java", "Javascipt", "Figma", "CSS3", "HTML5"],
      photo: "Other Source/Jm.webp",
      quote:
        "In mathematics, you don't understand things. You just get used to them",
    },
    {
      name: "Keisha Nicole Palacio",
      role: "UI/UX Designer",
      place: "Mondragon, Northern Samar",
      skills: ["Figma", "CSS3", "HTML5", "Python"],
      photo: "Other Source/Keisha.webp",
      quote: "A good design is a hard one",
    },
    {
      name: "Jenua Tabio",
      role: "Front-End Developer",
      place: "Lope de Vega, Northern Samar",
      skills: ["Figma", "Python", "HTML5"],
      photo: "Other Source/jenua.webp",
      quote:
        "Ang buhay ay parang kape, minsan matapang, minsan mapait, minsan... wala, wala lang akong pambili",
    },
    {
      name: "Rionel Mejos",
      role: "Front-End Developer",
      place: "Palapag, Northern Samar",
      skills: ["Figma", "Python", "HTML5", "CSS3"],
      photo: "Other Source/Rionel.webp",
      quote: "If being delicious was a crime, I'm serving the jail for life",
    },
    {
      name: "Allen Dave M. Valencianno",
      role: "Mathematician",
      place: "Lope de Vega, Northern Samar",
      skills: ["Figma", "Python", "HTM5", "CSS3", "Java"],
      photo: "Other Source/Allen Pic.webp",
      quote:
        "Do not worry about your difficulties in Mathematics. I can assure you mine are still greater.",
    },
    {
      name: "Noberto Xynder Banez",
      role: "UI/UX Designer",
      place: "Catubig, Northern Samar",
      skills: ["Figma", "Python", "HTML5"],
      photo: "Other Source/Der.webp",
      quote: "Walang init-init sa taong inheat",
    },
  ];
  const ini = (n) =>
    n
      .split(" ")
      .map((w) => w[0])
      .slice(0, 2)
      .join("");
  $("team").innerHTML =
    `<div class="card"><h3>Meet the team behind our Simplex Solver project</h3></div>
    <div class="grid">${team
      .map(
        (
          m,
        ) => `<div class="tile tm"><div class="av">${ini(m.name)}<img src="${m.photo}" alt="${m.name}" onerror="this.remove()"></div>
      <h4>${m.name}</h4><div class="rl">${m.role}</div><div class="lc">${m.place}</div>
      <div class="chips">${m.skills.map((s) => `<span>${s}</span>`).join("")}</div>${m.quote ? `<q>${m.quote}</q>` : ""}</div>`,
      )
      .join("")}</div>`;
})();
