const SHORT_ANIMATION_MAX_DURATION = 2;

export function configureShortVideoPlayback(video: HTMLVideoElement, autoPlayShort = true) {
  const applyPlaybackMode = () => {
    const isShortAnimation = Number.isFinite(video.duration) && video.duration <= SHORT_ANIMATION_MAX_DURATION;
    video.loop = isShortAnimation;
    if (autoPlayShort) video.autoplay = isShortAnimation;
    if (isShortAnimation) void video.play().catch(() => {});
  };

  video.addEventListener("loadedmetadata", applyPlaybackMode, { once: true });
  if (video.readyState >= HTMLMediaElement.HAVE_METADATA) applyPlaybackMode();
}

function randomizeEasterEggMedia(media: HTMLImageElement) {
  if (media.dataset.randomMediaReady === "true") return;
  media.dataset.randomMediaReady = "true";

  try {
    const choices = JSON.parse(media.dataset.randomMedia ?? "[]");
    if (!Array.isArray(choices) || choices.length === 0) return;

    const [originalChoice, ...easterEggChoices] = choices;
    if (!originalChoice || typeof originalChoice.src !== "string" || typeof originalChoice.thumb !== "string") return;

    const shouldUseEasterEgg = easterEggChoices.length > 0 && Math.random() < 0.35;
    if (!shouldUseEasterEgg) {
      media.dataset.mediaSrc = originalChoice.thumb;
      media.dataset.fullSrc = originalChoice.src;
      return;
    }

    const historyKey = "bigthyblues:fizz-meowing:recent-images";
    const easterEggSources = new Set(
      easterEggChoices.map((choice) => choice?.src).filter((src): src is string => typeof src === "string")
    );
    let recentSources: string[] = [];

    try {
      const storedHistory = JSON.parse(window.sessionStorage.getItem(historyKey) ?? "[]");
      if (Array.isArray(storedHistory)) {
        recentSources = storedHistory
          .filter((src): src is string => typeof src === "string" && easterEggSources.has(src))
          .slice(0, 3);
      }
    } catch {
      // Ignore unavailable or invalid sessionStorage.
    }

    const eligibleChoices = easterEggChoices.filter((choice) => !recentSources.includes(choice?.src));
    const pool = eligibleChoices.length > 0 ? eligibleChoices : easterEggChoices;
    const choice = pool[Math.floor(Math.random() * pool.length)];
    if (!choice || typeof choice.src !== "string" || typeof choice.thumb !== "string") return;

    media.dataset.mediaSrc = choice.thumb;
    media.dataset.fullSrc = choice.src;

    try {
      const nextHistory = [choice.src, ...recentSources.filter((src) => src !== choice.src)].slice(0, 3);
      window.sessionStorage.setItem(historyKey, JSON.stringify(nextHistory));
    } catch {
      // Ignore unavailable sessionStorage.
    }
  } catch {
    // Keep original image if JSON payload is unreadable.
  }
}

export function loadMediaForPostCard(card: HTMLElement) {
  card.querySelectorAll("[data-media-src]").forEach((media) => {
    if (!(media instanceof HTMLImageElement || media instanceof HTMLVideoElement || media instanceof HTMLIFrameElement)) {
      return;
    }

    if (media instanceof HTMLImageElement && media.dataset.randomMedia) {
      randomizeEasterEggMedia(media);
    }

    const src = media.dataset.mediaSrc;
    const shouldSetSrc = Boolean(src && media.getAttribute("src") !== src);
    if (shouldSetSrc && src) media.setAttribute("src", src);

    if (media instanceof HTMLVideoElement) {
      if (media.dataset.mediaPoster) media.setAttribute("poster", media.dataset.mediaPoster);
      if (media.dataset.shortAnimationReady !== "true") {
        media.dataset.shortAnimationReady = "true";
        configureShortVideoPlayback(media, true);
      }
      if (shouldSetSrc) media.load();
    }
  });
}

export function loadMediaForGalleryCard(card: HTMLElement) {
  card.querySelectorAll("[data-media-src]").forEach((media) => {
    if (!(media instanceof HTMLImageElement || media instanceof HTMLVideoElement || media instanceof HTMLIFrameElement)) {
      return;
    }

    const src = media.dataset.mediaSrc;
    if (!src || media.getAttribute("src") === src) return;

    if (media instanceof HTMLImageElement) {
      media.addEventListener(
        "load",
        () => {
          if (media.naturalHeight > 0) {
            media.style.setProperty("--thumbnail-ratio", String(media.naturalWidth / media.naturalHeight));
          }
        },
        { once: true }
      );
    }

    media.setAttribute("src", src);
  });
}

export function createImageLightbox() {
  const lightbox = document.querySelector("[data-lightbox]");
  const preview = document.querySelector("[data-lightbox-preview]");

  const open = (image: HTMLImageElement) => {
    if (!(lightbox instanceof HTMLElement) || !(preview instanceof HTMLImageElement)) return;
    if (!image.src && image.dataset.mediaSrc) image.src = image.dataset.mediaSrc;
    preview.src = image.dataset.fullSrc ?? image.src;
    preview.alt = image.alt;
    lightbox.hidden = false;
    document.body.classList.add("has-lightbox");
  };

  const close = () => {
    if (lightbox instanceof HTMLElement) lightbox.hidden = true;
    document.body.classList.remove("has-lightbox");
  };

  lightbox?.addEventListener("click", close);

  return { open, close };
}

export function createMediaLightbox() {
  const lightbox = document.querySelector("[data-media-lightbox]");
  const stage = document.querySelector("[data-media-stage]");

  const close = () => {
    if (lightbox instanceof HTMLElement) {
      lightbox.hidden = true;
      delete lightbox.dataset.mediaKind;
    }
    if (stage instanceof HTMLElement) stage.replaceChildren();
    document.body.classList.remove("has-lightbox");
  };

  const open = (button: HTMLElement) => {
    if (!(lightbox instanceof HTMLElement) || !(stage instanceof HTMLElement)) return;
    const src = button.dataset.mediaSrc;
    if (!src) return;

    const kind = button.dataset.mediaKind;
    const poster = button.dataset.mediaPoster;
    const isEmbed = button.dataset.mediaEmbed === "true";
    let media: HTMLImageElement | HTMLVideoElement | HTMLIFrameElement;

    if (kind === "video") {
      if (isEmbed) {
        const iframe = document.createElement("iframe");
        iframe.src = src;
        iframe.title = button.getAttribute("aria-label") ?? "Video";
        iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
        iframe.allowFullscreen = true;
        media = iframe;
      } else {
        const video = document.createElement("video");
        video.src = src;
        if (poster) video.poster = poster;
        video.controls = true;
        video.muted = true;
        video.playsInline = true;
        video.autoplay = true;
        configureShortVideoPlayback(video, false);
        media = video;
      }
    } else {
      const image = document.createElement("img");
      image.src = src;
      image.alt = button.getAttribute("aria-label") ?? "";
      image.dataset.imageComponent = "manual";
      media = image;
    }

    stage.replaceChildren(media);
    lightbox.dataset.mediaKind = kind === "video" ? "video" : "image";
    lightbox.hidden = false;
    document.body.classList.add("has-lightbox");
  };

  lightbox?.addEventListener("click", (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest("[data-lightbox-close]")) {
      close();
      return;
    }
    if (target === lightbox) close();
  });

  stage?.addEventListener("click", (event) => {
    if (!(lightbox instanceof HTMLElement)) return;
    if (event.target === stage || lightbox.dataset.mediaKind === "image") {
      close();
    }
    event.stopPropagation();
  });

  return { open, close };
}
