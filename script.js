"use strict";

(() => {
  const header = document.querySelector(".header");
  const menuToggle = document.querySelector(".menu-toggle");
  const navigation = document.querySelector(".nav");

  const reducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  );

  const mobileLayout = window.matchMedia(
    "(max-width: 800px)"
  );

  const pointerIsPrecise = window.matchMedia(
    "(hover: hover) and (pointer: fine)"
  );

  /* ========================================
     Menu no celular
  ======================================== */

  function closeMenu(returnFocus = false) {
    if (!menuToggle || !navigation) {
      return;
    }

    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.setAttribute("aria-label", "Abrir menu");
    navigation.classList.remove("open");

    if (returnFocus) {
      menuToggle.focus();
    }
  }

  if (menuToggle && navigation) {
    menuToggle.addEventListener("click", () => {
      const isOpen =
        menuToggle.getAttribute("aria-expanded") === "true";

      const shouldOpen = !isOpen;

      menuToggle.setAttribute(
        "aria-expanded",
        String(shouldOpen)
      );

      menuToggle.setAttribute(
        "aria-label",
        shouldOpen ? "Fechar menu" : "Abrir menu"
      );

      navigation.classList.toggle("open", shouldOpen);
    });

    navigation.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => closeMenu());
    });

    document.addEventListener("keydown", (event) => {
      if (
        event.key === "Escape" &&
        navigation.classList.contains("open")
      ) {
        closeMenu(true);
      }
    });

    document.addEventListener("click", (event) => {
      if (
        event.target instanceof Element &&
        !event.target.closest(".header")
      ) {
        closeMenu();
      }
    });
  }

  /* ========================================
     Animações curtas de conteúdo
  ======================================== */

  const runningAnimations = new Set();
  const elementAnimations = new WeakMap();

  function animateContent(element) {
    if (
      !element ||
      reducedMotion.matches ||
      typeof element.animate !== "function"
    ) {
      return;
    }

    const previousAnimation = elementAnimations.get(element);

    if (previousAnimation) {
      previousAnimation.cancel();
    }

    const animation = element.animate(
      [
        {
          opacity: 0.35,
          transform: "translateY(8px)"
        },
        {
          opacity: 1,
          transform: "translateY(0)"
        }
      ],
      {
        duration: 320,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)"
      }
    );

    elementAnimations.set(element, animation);
    runningAnimations.add(animation);

    function cleanUp() {
      runningAnimations.delete(animation);

      if (elementAnimations.get(element) === animation) {
        elementAnimations.delete(element);
      }
    }

    animation.addEventListener("finish", cleanUp, {
      once: true
    });

    animation.addEventListener("cancel", cleanUp, {
      once: true
    });
  }

  /* ========================================
     Etapas do método
  ======================================== */

  const tabs = Array.from(
    document.querySelectorAll('.method-tab[role="tab"]')
  );

  const tabList = document.querySelector(
    '.method-tabs[role="tablist"]'
  );

  function activateTab(selectedTab, moveFocus = false) {
    if (!selectedTab) {
      return;
    }

    const wasSelected =
      selectedTab.getAttribute("aria-selected") === "true";

    let selectedPanel = null;

    tabs.forEach((tab) => {
      const isSelected = tab === selectedTab;

      tab.setAttribute(
        "aria-selected",
        String(isSelected)
      );

      tab.tabIndex = isSelected ? 0 : -1;

      const panelId = tab.getAttribute("aria-controls");
      const panel = document.getElementById(panelId);

      if (!panel) {
        return;
      }

      panel.hidden = !isSelected;

      if (isSelected) {
        selectedPanel = panel;
      }
    });

    if (moveFocus) {
      selectedTab.focus();
    }

    if (!wasSelected) {
      animateContent(selectedPanel);
    }
  }

  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => {
      activateTab(tab);
    });

    tab.addEventListener("keydown", (event) => {
      const horizontal =
        tabList?.getAttribute("aria-orientation") ===
        "horizontal";

      let nextIndex = index;

      if (event.key === "Home") {
        nextIndex = 0;
      } else if (event.key === "End") {
        nextIndex = tabs.length - 1;
      } else if (
        event.key ===
        (horizontal ? "ArrowRight" : "ArrowDown")
      ) {
        nextIndex = (index + 1) % tabs.length;
      } else if (
        event.key ===
        (horizontal ? "ArrowLeft" : "ArrowUp")
      ) {
        nextIndex =
          (index - 1 + tabs.length) % tabs.length;
      } else {
        return;
      }

      event.preventDefault();
      activateTab(tabs[nextIndex], true);
    });
  });

  function updateResponsiveLayout() {
    if (tabList) {
      tabList.setAttribute(
        "aria-orientation",
        mobileLayout.matches ? "horizontal" : "vertical"
      );
    }

    if (!mobileLayout.matches) {
      closeMenu();
    }
  }

  mobileLayout.addEventListener(
    "change",
    updateResponsiveLayout
  );

  updateResponsiveLayout();

  /* ========================================
     Seletor de desafios
  ======================================== */

  const recommendations = {
    direcao: {
      title: "Entender antes de acelerar.",
      copy:
        "Comece pelo diagnóstico: oferta, público, processos " +
        "e prioridades. A consultoria estratégica ajuda a " +
        "organizar esse olhar."
    },

    oportunidades: {
      title: "Atrair com mais intenção.",
      copy:
        "Revise o posicionamento, a mensagem e os canais de " +
        "aquisição. Marketing e comercial precisam concordar " +
        "sobre quais oportunidades fazem sentido para o negócio."
    },

    vendas: {
      title: "Dar continuidade a cada oportunidade.",
      copy:
        "Olhe para as etapas do funil, o uso do CRM e a rotina " +
        "de acompanhamento. A execução comercial conecta os " +
        "contatos recebidos aos próximos passos da venda."
    }
  };

  const objectiveButtons = Array.from(
    document.querySelectorAll(".objective")
  );

  const recommendationTitle = document.getElementById(
    "recommendation-title"
  );

  const recommendationCopy = document.getElementById(
    "recommendation-copy"
  );

  const recommendationBox = document.querySelector(
    ".recommendation"
  );

  objectiveButtons.forEach((button) => {
    button.addEventListener("click", () => {
      const key = button.dataset.objective;
      const content = recommendations[key];

      if (
        !content ||
        !recommendationTitle ||
        !recommendationCopy
      ) {
        return;
      }

      if (button.getAttribute("aria-pressed") === "true") {
        return;
      }

      objectiveButtons.forEach((item) => {
        item.setAttribute(
          "aria-pressed",
          String(item === button)
        );
      });

      recommendationTitle.textContent = content.title;
      recommendationCopy.textContent = content.copy;

      animateContent(recommendationBox);
    });
  });

  /* ========================================
     Ano automático
  ======================================== */

  const year = document.getElementById("year");

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  /* ========================================
     Progresso de leitura e navegação ativa
  ======================================== */

  const progressBar = document.createElement("div");

  progressBar.className = "reading-progress";
  progressBar.setAttribute("aria-hidden", "true");

  document.body.appendChild(progressBar);

  const navigationLinks = navigation
    ? Array.from(navigation.querySelectorAll('a[href^="#"]'))
    : [];

  const trackedSections = navigationLinks
    .map((link) => {
      const id = link.getAttribute("href").slice(1);
      const section = document.getElementById(id);

      return section ? { link, section } : null;
    })
    .filter(Boolean);

  let scrollFrame = null;
  let currentActiveLink = null;

  function updateScrollState() {
    scrollFrame = null;

    const scrollTop = Math.max(0, window.scrollY);
    const pageHeight = document.documentElement.scrollHeight;
    const availableScroll = pageHeight - window.innerHeight;

    const progress =
      availableScroll > 0
        ? Math.min(1, scrollTop / availableScroll)
        : 0;

    progressBar.style.transform = `scaleX(${progress})`;

    if (header) {
      header.classList.toggle("is-scrolled", scrollTop > 24);
    }

    const headerHeight = header
      ? header.getBoundingClientRect().height
      : 0;

    const referenceLine = headerHeight + 100;
    let activeLink = null;

    trackedSections.forEach(({ link, section }) => {
      const bounds = section.getBoundingClientRect();

      if (
        bounds.top <= referenceLine &&
        bounds.bottom > referenceLine
      ) {
        activeLink = link;
      }
    });

    if (activeLink !== currentActiveLink) {
      navigationLinks.forEach((link) => {
        const isActive = link === activeLink;

        link.classList.toggle("active", isActive);

        if (isActive) {
          link.setAttribute("aria-current", "location");
        } else {
          link.removeAttribute("aria-current");
        }
      });

      currentActiveLink = activeLink;
    }
  }

  function scheduleScrollUpdate() {
    if (scrollFrame !== null) {
      return;
    }

    scrollFrame = window.requestAnimationFrame(
      updateScrollState
    );
  }

  window.addEventListener("scroll", scheduleScrollUpdate, {
    passive: true
  });

  window.addEventListener("resize", scheduleScrollUpdate, {
    passive: true
  });

  window.addEventListener("load", scheduleScrollUpdate);

  document.querySelectorAll("details").forEach((details) => {
    details.addEventListener("toggle", scheduleScrollUpdate);
  });

  if ("ResizeObserver" in window) {
    const pageObserver = new ResizeObserver(
      scheduleScrollUpdate
    );

    pageObserver.observe(document.body);
  }

  updateScrollState();

  /* ========================================
     Entrada suave durante a rolagem
  ======================================== */

  const revealSelectors = [
    ".manifesto-layout",
    ".section-heading",
    ".service",
    ".method-heading",
    ".method-layout",
    ".for-you > div",
    ".about-layout > div",
    ".faq-layout > div",
    ".next-grid > div"
  ];

  const revealElements = Array.from(
    document.querySelectorAll(revealSelectors.join(","))
  );

  let revealObserver = null;

  function showElement(element) {
    element.classList.add("is-visible");

    if (revealObserver) {
      revealObserver.unobserve(element);
    }
  }

  if (
    "IntersectionObserver" in window &&
    !reducedMotion.matches
  ) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            showElement(entry.target);
          }
        });
      },
      {
        threshold: 0,
        rootMargin: "0px 0px -24px 0px"
      }
    );

    revealElements.forEach((element) => {
      const bounds = element.getBoundingClientRect();

      /*
       * O conteúdo já visível permanece visível.
       * Apenas elementos abaixo da tela recebem a entrada.
       */
      if (bounds.top < window.innerHeight) {
        return;
      }

      element.classList.add("reveal-ready");

      if (
        element.classList.contains("service") &&
        !mobileLayout.matches
      ) {
        const cards = Array.from(
          element.parentElement.children
        );

        const index = cards.indexOf(element);

        element.style.setProperty(
          "--reveal-delay",
          `${index * 70}ms`
        );
      }

      revealObserver.observe(element);
    });

    /*
     * Se alguém navegar pelo teclado, o elemento focado
     * é revelado imediatamente.
     */
    document.addEventListener("focusin", (event) => {
      if (!(event.target instanceof Element)) {
        return;
      }

      const container = event.target.closest(
        ".reveal-ready"
      );

      if (container) {
        container.style.setProperty(
          "--reveal-delay",
          "0ms"
        );

        showElement(container);
      }
    });
  }

  /* ========================================
     Iluminação discreta nos cartões
  ======================================== */

  document.querySelectorAll(".service").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      if (
        !pointerIsPrecise.matches ||
        reducedMotion.matches
      ) {
        return;
      }

      const bounds = card.getBoundingClientRect();

      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;

      card.style.setProperty("--spot-x", `${x}px`);
      card.style.setProperty("--spot-y", `${y}px`);
    });

    card.addEventListener("pointerleave", () => {
      card.style.removeProperty("--spot-x");
      card.style.removeProperty("--spot-y");
    });
  });

  /* ========================================
     Preferência por movimento reduzido
  ======================================== */

  reducedMotion.addEventListener("change", (event) => {
    if (!event.matches) {
      return;
    }

    runningAnimations.forEach((animation) => {
      animation.cancel();
    });

    if (revealObserver) {
      revealObserver.disconnect();
    }

    revealElements.forEach((element) => {
      element.classList.add("is-visible");
    });
  });
})();