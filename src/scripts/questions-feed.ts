export function initQuestionsFeed(batchSize = 8) {
  const cards = [...document.querySelectorAll<HTMLElement>("[data-question-card]")];
  const loadMore = document.querySelector<HTMLButtonElement>("[data-load-more]");
  const sentinel = document.querySelector<HTMLElement>("[data-load-sentinel]");
  let visibleCount = 0;

  const observer = "IntersectionObserver" in window
    ? new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) revealMore();
        },
        { rootMargin: "500px 0px" }
      )
    : null;

  function revealMore() {
    const nextCount = Math.min(visibleCount + batchSize, cards.length);
    cards.slice(visibleCount, nextCount).forEach((card) => {
      card.hidden = false;
    });
    visibleCount = nextCount;

    const remaining = cards.length - visibleCount;
    if (loadMore) {
      loadMore.hidden = remaining === 0;
      loadMore.textContent = `Load more (${remaining})`;
    }
    if (sentinel && observer) {
      observer.unobserve(sentinel);
      sentinel.hidden = remaining === 0;
      if (remaining > 0) observer.observe(sentinel);
    }
  }

  cards.slice(batchSize).forEach((card) => {
    card.hidden = true;
  });
  loadMore?.addEventListener("click", revealMore);
  revealMore();
}
