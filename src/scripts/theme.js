// The site's only script, and the one deliberate exception to its
// zero-JavaScript rule. See "The theme script" in agent-docs/ARCHITECTURE.md.
//
// It is inlined into <head> by BaseLayout.astro, so it runs before first paint
// and a stored choice never flashes the wrong theme. nginx allows it by its
// SHA-256 hash and refuses every other script; changing a single byte here
// means updating that hash in nginx.conf. `npm test` fails with the new value
// when they disagree (src/utils/__tests__/csp.test.ts).
//
// It only remembers a choice. Following the system setting is plain CSS in
// main.scss, so with this blocked the site still themes itself correctly and
// the toggle, which would do nothing, stays hidden.
(() => {
  const KEY = "zab-theme";
  const root = document.documentElement;

  // The theme in effect on this page. Storage throws in some privacy modes;
  // a choice then is not remembered across pages, but falling back to this
  // keeps it when the same page is restored by the back button.
  let current = "auto";

  // "light", "dark", or anything else for "auto".
  const read = () => {
    try {
      const stored = localStorage.getItem(KEY);
      return stored === "light" || stored === "dark" ? stored : "auto";
    } catch {
      return current;
    }
  };

  const write = (theme) => {
    try {
      if (theme === "auto") {
        localStorage.removeItem(KEY);
      } else {
        localStorage.setItem(KEY, theme);
      }
    } catch {
      // Not remembered, but still applied to this page.
    }
  };

  const apply = (theme) => {
    current = theme;
    if (theme === "auto") {
      root.removeAttribute("data-theme");
    } else {
      root.setAttribute("data-theme", theme);
    }
  };

  const sync = () => {
    const theme = read();
    apply(theme);
    const radio = document.querySelector(`#theme-toggle input[value="${theme}"]`);
    if (radio) {
      radio.checked = true;
    }
  };

  apply(read());

  document.addEventListener("DOMContentLoaded", () => {
    const toggle = document.getElementById("theme-toggle");
    if (!toggle) {
      return;
    }

    sync();
    toggle.hidden = false;

    toggle.addEventListener("change", (event) => {
      const theme = event.target.value;
      write(theme);
      apply(theme);
    });
  });

  // A page restored by the back button keeps the theme it was left with, and
  // another tab may have changed the choice since.
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      sync();
    }
  });
  window.addEventListener("storage", (event) => {
    if (event.key === KEY) {
      sync();
    }
  });
})();
