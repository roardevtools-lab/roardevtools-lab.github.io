/* ROAR DEV TOOLS: small progressive enhancements.
   Every page is fully readable without this file. */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.remove("no-js");
  root.classList.add("js");

  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var each = function (selector, fn, scope) {
    Array.prototype.forEach.call((scope || document).querySelectorAll(selector), fn);
  };

  /* Header: show a border once the page has scrolled */
  var header = document.querySelector("[data-header]");
  if (header) {
    var onScroll = function () { header.classList.toggle("is-scrolled", window.scrollY > 8); };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* Mobile navigation */
  var toggle = document.querySelector("[data-nav-toggle]");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    var setOpen = function (open) {
      toggle.setAttribute("aria-expanded", String(open));
      nav.classList.toggle("is-open", open);
    };
    toggle.addEventListener("click", function () {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.closest("a")) setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        setOpen(false);
        toggle.focus();
      }
    });
    if (window.matchMedia) {
      var wide = window.matchMedia("(min-width: 921px)");
      var onWide = function (e) { if (e.matches) setOpen(false); };
      if (wide.addEventListener) wide.addEventListener("change", onWide);
    }
  }

  /* Scale fixed-size illustrations down to fit their column */
  each("[data-fit]", function (wrap) {
    var natural = parseFloat(wrap.getAttribute("data-fit")) || 1;
    var fit = function () {
      wrap.style.setProperty("--fit", String(Math.min(1, wrap.clientWidth / natural)));
    };
    fit();
    if ("ResizeObserver" in window) new ResizeObserver(fit).observe(wrap);
    else window.addEventListener("resize", fit);
  });

  /* Tabs (the workflow showcase) */
  each("[data-tabs]", function (group) {
    var tabs = Array.prototype.slice.call(group.querySelectorAll('[role="tab"]'));
    if (!tabs.length) return;

    var select = function (tab, opts) {
      opts = opts || {};
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
        var panel = document.getElementById(t.getAttribute("aria-controls"));
        if (!panel) return;
        panel.hidden = !on;
        if (on && opts.animate && !reduceMotion) {
          panel.classList.remove("is-entering");
          void panel.offsetWidth; // restart the entrance animation
          panel.classList.add("is-entering");
        }
      });
      if (opts.focus) tab.focus();
    };

    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { select(tab, { animate: true }); });
      tab.addEventListener("keydown", function (e) {
        var next = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") next = tabs[(i + 1) % tabs.length];
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === "Home") next = tabs[0];
        else if (e.key === "End") next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          select(next, { animate: true, focus: true });
        }
      });
    });

    var initial = tabs.filter(function (t) { return t.getAttribute("aria-selected") === "true"; })[0] || tabs[0];
    select(initial);
    group.classList.add("tabs-ready");
  });

  /* Copy buttons */
  var copyText = function (text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return legacyCopy(text);
  };
  var legacyCopy = function (text) {
    return new Promise(function (resolve, reject) {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try { document.execCommand("copy") ? resolve() : reject(); } catch (err) { reject(err); }
      document.body.removeChild(area);
    });
  };
  each("[data-copy]", function (btn) {
    var label = btn.querySelector("span");
    var original = label ? label.textContent : "";
    btn.addEventListener("click", function () {
      var target = document.getElementById(btn.getAttribute("data-copy"));
      var text = btn.getAttribute("data-copy-text") || (target ? target.innerText.trim() : "");
      if (!text) return;
      var restore = function () {
        btn.classList.remove("is-copied");
        if (label) label.textContent = original;
      };
      copyText(text).then(function () {
        btn.classList.add("is-copied");
        if (label) label.textContent = "Copied";
        window.setTimeout(restore, 1800);
      }, function () {
        // Clipboard blocked: select the command so the visitor can copy it by hand.
        if (target) {
          var range = document.createRange();
          range.selectNodeContents(target);
          var selection = window.getSelection();
          selection.removeAllRanges();
          selection.addRange(range);
        }
        if (label) label.textContent = "Press Ctrl+C";
        window.setTimeout(restore, 2500);
      });
    });
  });

  /* Docs: highlight the section in view, and collapse the contents on small screens */
  var toc = document.querySelector("[data-toc]");
  if (toc) {
    var links = Array.prototype.slice.call(toc.querySelectorAll('a[href^="#"]'));
    var sections = links
      .map(function (a) { return document.getElementById(decodeURIComponent(a.hash.slice(1))); })
      .filter(Boolean);
    var ticking = false;
    var update = function () {
      ticking = false;
      var offset = Math.max((header ? header.offsetHeight : 0) + 48, window.innerHeight * 0.3);
      var current = sections[0];
      sections.forEach(function (s) {
        if (s.getBoundingClientRect().top - offset <= 0) current = s;
      });
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) {
        current = sections[sections.length - 1];
      }
      links.forEach(function (a) {
        var on = current && a.hash === "#" + current.id;
        a.classList.toggle("is-active", on);
        if (on) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    };
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(update); }
    }, { passive: true });
    update();

    var details = toc.querySelector("details");
    if (details && window.matchMedia) {
      var narrow = window.matchMedia("(max-width: 920px)");
      var sync = function () { details.open = !narrow.matches; };
      sync();
      if (narrow.addEventListener) narrow.addEventListener("change", sync);
      toc.addEventListener("click", function (e) {
        if (narrow.matches && e.target.closest("a")) details.open = false;
      });
    }
  }

  /* Reveal sections as they scroll into view */
  /* Anything already on screen stays visible; only content further down fades in. */
  var revealables = Array.prototype.slice.call(document.querySelectorAll("[data-reveal]"));
  if (!reduceMotion && "IntersectionObserver" in window && revealables.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.06 });
    revealables.forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight) {
        el.classList.add("is-visible");
        return;
      }
      var delay = el.getAttribute("data-reveal");
      if (delay) el.style.transitionDelay = delay + "ms";
      io.observe(el);
    });
    root.classList.add("reveal-ready");
  }
})();
