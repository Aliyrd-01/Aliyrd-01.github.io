/* ==========================================================================
   URL language router
   --------------------------------------------------------------------------
   Language lives in the URL: ?lang=ru | en | ua
   (also accepted: uk as an alias for ua, and localized file names -en / -ua).

   Rules:
   1. Explicit ?lang= parameter wins and redirects to the matching page.
   2. A localized file name (-en.html / -ua.html) is respected as-is.
   3. A default (Russian) page opened without ?lang= looks at the OS/browser
      locale: uk -> ua page, en/other -> en page, ru -> stays on ru.
   4. The resolved language is written back into the URL, and same-site
      .html links get ?lang=<current> appended so navigation keeps language.
   ========================================================================== */
(function () {
  "use strict";

  var SUFFIX = { ru: "", en: "-en", ua: "-ua" };
  var PARAM = { ru: "ru", en: "en", ua: "ua" };

  function normalize(value) {
    if (!value) return null;
    var v = String(value).toLowerCase().replace(/_/g, "-");
    if (v === "ru" || v.indexOf("ru-") === 0) return "ru";
    if (v === "uk" || v === "ua" || v.indexOf("uk-") === 0 || v.indexOf("ua-") === 0) return "ua";
    if (v === "en" || v.indexOf("en-") === 0) return "en";
    return null;
  }

  function detectLocale() {
    var list = [];
    if (navigator.languages && navigator.languages.length) {
      list = navigator.languages;
    } else if (navigator.language) {
      list = [navigator.language];
    }
    for (var i = 0; i < list.length; i++) {
      var lang = normalize(list[i]);
      if (lang) return lang;
    }
    return "en";
  }

  function splitPage(pathname) {
    var slash = pathname.lastIndexOf("/");
    var dir = pathname.slice(0, slash + 1);
    var file = pathname.slice(slash + 1);
    if (!file) {
      return { dir: dir, base: "index", suffixLang: null };
    }
    var m = /^(.*?)(?:-(en|ua))?\.html?$/i.exec(file);
    if (!m) {
      return { dir: dir, base: "", suffixLang: null };
    }
    var suffix = m[2] ? m[2].toLowerCase() : "";
    var suffixLang = suffix === "en" ? "en" : suffix === "ua" ? "ua" : null;
    return { dir: dir, base: m[1], suffixLang: suffixLang };
  }

  function getParams() {
    try {
      return new URLSearchParams(window.location.search || "");
    } catch (e) {
      return null;
    }
  }

  function replaceQuery(params) {
    if (!window.history || !window.history.replaceState) return;
    var qs = params.toString();
    var url = window.location.pathname + (qs ? "?" + qs : "") + window.location.hash;
    window.history.replaceState(null, "", url);
  }

  function redirectTo(info, lang, params) {
    params.set("lang", PARAM[lang]);
    var file = info.base + (SUFFIX[lang] || "") + ".html";
    var url = info.dir + file + "?" + params.toString() + window.location.hash;
    window.location.replace(url);
  }

  var info = splitPage(window.location.pathname);
  if (!info.base) return;

  var params = getParams();
  if (!params) return;

  var rawLang = params.get("lang");
  var paramLang = rawLang ? normalize(rawLang) : null;
  var fileLang = info.suffixLang || "ru";
  var lang;

  if (paramLang) {
    if (paramLang !== fileLang) {
      redirectTo(info, paramLang, params);
      return;
    }
    lang = paramLang;
    if (rawLang !== PARAM[lang]) {
      params.set("lang", PARAM[lang]);
      replaceQuery(params);
    }
  } else if (info.suffixLang) {
    lang = info.suffixLang;
    params.set("lang", PARAM[lang]);
    replaceQuery(params);
  } else {
    lang = detectLocale();
    if (lang !== "ru") {
      redirectTo(info, lang, params);
      return;
    }
    params.set("lang", "ru");
    replaceQuery(params);
  }

  window.__SITE_LANG__ = lang;

  /* Add ?lang=<current> to same-site .html links that do not carry it yet. */
  function fixLink(anchor) {
    if (!anchor || !anchor.getAttribute) return;
    if (anchor.hasAttribute("download")) return;
    /* Language switch links already point at an explicit language page:
       never overwrite them with the current page language. */
    if (anchor.closest && anchor.closest(".lang-switch")) return;
    if (anchor.classList && anchor.classList.contains("lang-btn")) return;
    var raw = anchor.getAttribute("href");
    if (!raw || raw.charAt(0) === "#") return;
    if (/^(mailto:|tel:|javascript:)/i.test(raw)) return;

    var url;
    try {
      url = new URL(raw, window.location.href);
    } catch (e) {
      return;
    }
    if (url.origin !== window.location.origin) return;
    if (!/\.html?$/i.test(url.pathname)) return;
    if (url.searchParams.has("lang")) return;

    url.searchParams.set("lang", lang);
    anchor.setAttribute("href", url.pathname + url.search + url.hash);
  }

  function patchLinks() {
    var links = document.querySelectorAll("a[href]");
    for (var i = 0; i < links.length; i++) {
      fixLink(links[i]);
    }
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var anchor = target.closest("a[href]");
    if (anchor) fixLink(anchor);
  }, true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", patchLinks);
  } else {
    patchLinks();
  }
  window.addEventListener("load", patchLinks);
})();
