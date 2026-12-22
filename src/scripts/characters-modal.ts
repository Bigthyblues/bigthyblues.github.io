interface CharacterModalData {
  name: string;
  group: string;
  color: string;
  quote: string;
  ref: string;
  profileHtml: string;
}

export function initCharactersModal() {
  const dataNode = document.getElementById("characters-data");
  const characters = JSON.parse(dataNode?.textContent || "[]") as CharacterModalData[];
  const modal = document.querySelector("[data-character-modal]");
  const close = document.querySelector("[data-character-close]");
  const refImage = document.querySelector("[data-character-ref]");
  const title = document.querySelector("[data-character-title]");
  const quote = document.querySelector("[data-character-quote]");
  const profile = document.querySelector("[data-character-profile]");
  const modalPanel = document.querySelector(".character-modal-panel");
  let refLoadToken = 0;

  function loadCharacterRef(character: CharacterModalData) {
    if (!(refImage instanceof HTMLImageElement)) return;

    const token = ++refLoadToken;
    refImage.classList.add("is-loading");
    refImage.alt = "";
    refImage.fetchPriority = "high";
    const done = () => {
      if (token !== refLoadToken) return;
      refImage.alt = `${character.name} reference sheet`;
      refImage.classList.remove("is-loading");
    };
    refImage.onload = done;
    refImage.onerror = done;
    refImage.src = character.ref;
  }

  function openCharacter(name: string | undefined) {
    const character = characters.find((item) => item.name === name);
    if (!character || !(modal instanceof HTMLElement)) return;

    modal.style.setProperty("--character-color", character.color);
    modal.setAttribute("data-character-group", character.group);
    if (title instanceof HTMLElement) title.textContent = character.name;
    if (quote instanceof HTMLElement) quote.textContent = character.quote;
    if (profile instanceof HTMLElement) profile.innerHTML = character.profileHtml;
    loadCharacterRef(character);

    modal.hidden = false;
    if (modalPanel instanceof HTMLElement) modalPanel.scrollTop = 0;
    document.body.classList.add("has-character-modal");
  }

  function closeCharacter() {
    if (modal instanceof HTMLElement) modal.hidden = true;
    document.body.classList.remove("has-character-modal");
  }

  document.querySelectorAll("[data-character-open]").forEach((button) => {
    button.addEventListener("click", () => {
      if (button instanceof HTMLElement) openCharacter(button.dataset.characterName);
    });
  });

  close?.addEventListener("click", closeCharacter);
  modal?.addEventListener("click", (event) => {
    if (event.target === modal) closeCharacter();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeCharacter();
  });
}
