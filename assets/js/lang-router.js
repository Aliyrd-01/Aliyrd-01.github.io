/* ==========================================================================
   URL language router
   --------------------------------------------------------------------------
   Language lives in the URL path:
     /ru/...  /en/...  /ua/...
   Pages are clean folders: /en/portfolio/, /ua/resume/ etc.

   Rules:
   1. "/" opens the folder for the OS/browser locale:
      ru -> /ru/, uk -> /ua/, everything else -> /en/.
   2. Inside /ru|en|ua/ the path is canonicalised (index.html removed,
      page.html -> page/).
   3. Legacy URLs (/*.html, *-en.html, *-ua.html and ?lang=xx) redirect
      to the matching /<lang>/<page>/ address.
   ========================================================================== */
(function () {
  "use strict";

  var PAGES = {
    index: 1,
    portfolio: 1,
    resume: 1,
    docs: 1,
    ai: 1,
    "ai-rag": 1,
    "ai-n8n": 1,
    "ai-agents": 1,
    "ai-mcp": 1,
    "ai-bot": 1,
    "ai-benchmarks": 1,
    "ai-unified": 1,
    "ai-integrations": 1,
    "ai-testing": 1,
    "ai-projects": 1
  };

  var FOLDERS = { ru: "/ru/", en: "/en/", ua: "/ua/" };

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

  function pageUrl(lang, base, search, hash) {
    var folder = FOLDERS[lang] || FOLDERS.ru;
    var dir = base === "index" ? folder : folder + base + "/";
    return dir + (search || "") + (hash || "");
  }

  function go(url) {
    window.location.replace(url);
  }

  var rawPath = window.location.pathname || "/";
  var path;
  try {
    path = decodeURIComponent(rawPath);
  } catch (e) {
    path = rawPath;
  }
  var search = window.location.search || "";
  var hash = window.location.hash || "";

  var params = null;
  try {
    params = new URLSearchParams(search);
  } catch (e) {
    params = null;
  }
  var rawLang = params ? params.get("lang") : null;
  var paramLang = rawLang ? normalize(rawLang) : null;

  function cleanQuery() {
    if (!params) return "";
    var out = [];
    params.forEach(function (value, key) {
      if (key.toLowerCase() === "lang") return;
      out.push(encodeURIComponent(key) + "=" + encodeURIComponent(value));
    });
    return out.length ? "?" + out.join("&") : "";
  }

  /* 1) Already inside a language folder: /ru|en|ua/... */
  var folderMatch = /^\/(ru|en|ua)(?:\/(.*))?$/.exec(path);
  if (folderMatch) {
    var folderLang = folderMatch[1];
    var rest = folderMatch[2] || "";

    var base = "index";
    if (rest && rest !== "index.html") {
      var trimmed = rest.replace(/^\/+/, "").replace(/\/+$/, "");
      if (trimmed) {
        var seg = trimmed.split("/")[0]
          .replace(/\.html?$/i, "")
          .replace(/-(en|ua)$/i, "");
        base = PAGES[seg] ? seg : null;
      }
    }

    if (base) {
      var canonical = pageUrl(folderLang, base, cleanQuery(), hash);
      var targetLang = paramLang || folderLang;
      if (targetLang !== folderLang) {
        go(pageUrl(targetLang, base, cleanQuery(), hash));
        return;
      }
      if (canonical !== path + search + hash) {
        go(canonical);
        return;
      }
    }
    return;
  }

  /* 2) Root and legacy flat URLs outside the language folders */
  if (path === "/" || path === "/index.html" || path === "/index.htm") {
    var rootLang = paramLang || detectLocale();
    go(pageUrl(rootLang, "index", cleanQuery(), hash));
    return;
  }

  var flat = /^\/([A-Za-z0-9_-]+)\.html?$/.exec(path);
  if (flat) {
    var rawBase = flat[1].toLowerCase();
    var urlLang = null;
    if (/-en$/.test(rawBase)) {
      urlLang = "en";
      rawBase = rawBase.replace(/-en$/, "");
    } else if (/-ua$/.test(rawBase)) {
      urlLang = "ua";
      rawBase = rawBase.replace(/-ua$/, "");
    }
    if (PAGES[rawBase]) {
      var finalLang = paramLang || urlLang || detectLocale();
      go(pageUrl(finalLang, rawBase, cleanQuery(), hash));
      return;
    }
  }
})();
