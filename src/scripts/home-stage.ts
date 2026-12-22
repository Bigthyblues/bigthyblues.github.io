export function initHomeStage() {
  document.querySelector("[data-home-blues]")?.addEventListener("click", () => {
    alert("Woof!🐶");
  });

  document.querySelector("[data-home-fizz]")?.addEventListener("click", () => {
    alert("Meow!🐱");
  });

  document.querySelectorAll<HTMLImageElement>("[data-hover-apng]").forEach((image) => {
    const staticSource = image.getAttribute("src");
    const animatedSource = image.dataset.hoverApng;
    const button = image.closest(".home-nav-button");
    if (!staticSource || !animatedSource || !button) return;

    const preloadImage = new Image();
    preloadImage.src = animatedSource;
    preloadImage.decode?.().catch(() => {});

    button.addEventListener("pointerenter", (event) => {
      if (!(event instanceof PointerEvent) || event.pointerType !== "mouse") return;
      image.src = animatedSource;
    });

    button.addEventListener("pointerleave", () => {
      image.src = staticSource;
    });

    button.addEventListener("pointerdown", (event) => {
      if (event instanceof PointerEvent && event.pointerType !== "mouse") {
        image.src = staticSource;
      }
    });

    button.addEventListener("contextmenu", (event) => {
      if (window.matchMedia("(hover: none), (pointer: coarse)").matches) {
        event.preventDefault();
      }
      image.src = staticSource;
    });

    button.addEventListener("dragstart", (event) => event.preventDefault());
  });
}
