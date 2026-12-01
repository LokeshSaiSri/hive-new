(function () {
  "use strict";

  if (window.HiveTrack) return;

  var script = document.currentScript || document.getElementById("hive-track-script");
  var configuredBase =
    (window.HIVE_TRACK && window.HIVE_TRACK.crmBase) ||
    (script && script.getAttribute("data-crm-base")) ||
    "";
  var crmBase = String(configuredBase).replace(/\/+$/, "");
  var endpoint = crmBase ? crmBase + "/api/track/event" : "";
  var cookieName = "hs_session_id";
  var cookieMaxAge = 365 * 24 * 60 * 60;
  var flushIntervalMs = 2500;
  var queue = [];
  var lastUrl = window.location.href;
  var scrollDepths = {};

  function noop() {}

  if (!crmBase) {
    console.warn("[HiveTrack] Missing crmBase; tracking is disabled.");
    window.HiveTrack = {
      getSessionId: function () { return ""; },
      bindForm: noop,
      trackPageview: noop,
      flush: noop,
    };
    return;
  }

  function readCookie(name) {
    var prefix = name + "=";
    var cookies = document.cookie ? document.cookie.split(";") : [];
    for (var i = 0; i < cookies.length; i += 1) {
      var cookie = cookies[i].trim();
      if (cookie.indexOf(prefix) === 0) {
        try {
          return decodeURIComponent(cookie.slice(prefix.length));
        } catch (_error) {
          return cookie.slice(prefix.length);
        }
      }
    }
    return "";
  }

  var UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  function readStored() {
    try {
      var v = window.localStorage.getItem(cookieName);
      return v && UUID_RE.test(v) ? v : "";
    } catch (_error) {
      return "";
    }
  }

  function writeCookie(sessionId) {
    var secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie =
      cookieName +
      "=" +
      encodeURIComponent(sessionId) +
      "; Max-Age=" +
      cookieMaxAge +
      "; Path=/; SameSite=Lax" +
      secure;
  }

  // Browser id: the server-set cookie (src/proxy.ts) first, then a
  // localStorage copy (Safari can drop JS cookies), else a new one. The CRM
  // uses it to recognise a lead who comes back to the site.
  function getSessionId() {
    var existing = readCookie(cookieName);
    var stored = readStored();
    var sessionId = existing || stored || window.crypto.randomUUID();
    if (!existing) writeCookie(sessionId);
    if (stored !== sessionId) {
      try {
        window.localStorage.setItem(cookieName, sessionId);
      } catch (_error) {
        /* private mode */
      }
    }
    return sessionId;
  }

  var sessionId = getSessionId();
  var firstQuery = new URLSearchParams(window.location.search);
  var referrerUrl = document.referrer || null;

  function queryValue(name) {
    return firstQuery.get(name) || null;
  }

  function deviceType() {
    if (/Mobi|Android|iPhone|iPod/i.test(navigator.userAgent)) return "mobile";
    if (/iPad|Tablet/i.test(navigator.userAgent) || window.innerWidth < 1024) return "tablet";
    return "desktop";
  }

  function browserName() {
    var userAgent = navigator.userAgent;
    if (/Edg\//.test(userAgent)) return "Edge";
    if (/OPR\//.test(userAgent)) return "Opera";
    if (/Chrome\//.test(userAgent)) return "Chrome";
    if (/Firefox\//.test(userAgent)) return "Firefox";
    if (/Safari\//.test(userAgent)) return "Safari";
    return "Other";
  }

  function osName() {
    var userAgent = navigator.userAgent;
    if (/iPhone|iPad|iPod/.test(userAgent)) return "iOS";
    if (/Android/.test(userAgent)) return "Android";
    if (/Windows/.test(userAgent)) return "Windows";
    if (/Mac OS X/.test(userAgent)) return "macOS";
    if (/Linux/.test(userAgent)) return "Linux";
    return "Other";
  }

  // Links in HiveSchool emails carry ?hs_lid=<lead id> — tells the CRM who
  // this browser is, even on a phone they never filled a form on
  var leadRef = queryValue("hs_lid");

  var attribution = {
    referrer_url: referrerUrl,
    utm_source: queryValue("utm_source"),
    utm_medium: queryValue("utm_medium"),
    utm_campaign: queryValue("utm_campaign"),
    utm_content: queryValue("utm_content"),
    utm_term: queryValue("utm_term"),
    fbclid: queryValue("fbclid"),
    gclid: queryValue("gclid"),
    li_fat_id: queryValue("li_fat_id"),
    ttclid: queryValue("ttclid"),
    device_type: deviceType(),
    browser: browserName(),
    os: osName(),
  };

  // Meta match keys. The Pixel (loaded late through GTM, or blocked) normally sets _fbp and
  // _fbc; set them here when missing so the CRM can still send PageView / Lead to Meta.
  function metaCookieDomain() {
    var host = window.location.hostname;
    if (/(^|\.)hiveschool\.co$/.test(host)) return ".hiveschool.co";
    return "";
  }

  function writeMetaCookie(name, value) {
    var domain = metaCookieDomain();
    var secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie =
      name +
      "=" +
      encodeURIComponent(value) +
      "; Max-Age=" +
      90 * 24 * 60 * 60 +
      "; Path=/; SameSite=Lax" +
      (domain ? "; Domain=" + domain : "") +
      secure;
  }

  function metaIds() {
    var fbp = readCookie("_fbp");
    if (!fbp) {
      fbp = "fb.1." + Date.now() + "." + Math.floor(Math.random() * 1e10);
      writeMetaCookie("_fbp", fbp);
    }
    var fbc = readCookie("_fbc");
    var fbclid = queryValue("fbclid");
    if (!fbc && fbclid) {
      fbc = "fb.1." + Date.now() + "." + fbclid;
      writeMetaCookie("_fbc", fbc);
    }
    return { fbp: fbp, fbc: fbc || null };
  }

  function eventPayload(eventType, details) {
    details = details || {};
    var meta = metaIds();
    return {
      session_id: sessionId,
      visitor_id: sessionId,
      lead_ref: leadRef,
      fbp: meta.fbp,
      fbc: meta.fbc,
      event_id: details.event_id || null,
      event_type: eventType,
      page_url: details.page_url || window.location.href,
      page_title: document.title || null,
      element_selector: details.element_selector || null,
      x: typeof details.x === "number" ? Math.round(details.x) : null,
      y: typeof details.y === "number" ? Math.round(details.y) : null,
      viewport_width: Math.round(window.innerWidth),
      viewport_height: Math.round(window.innerHeight),
      referrer_url: attribution.referrer_url,
      utm_source: attribution.utm_source,
      utm_medium: attribution.utm_medium,
      utm_campaign: attribution.utm_campaign,
      utm_content: attribution.utm_content,
      utm_term: attribution.utm_term,
      fbclid: attribution.fbclid,
      gclid: attribution.gclid,
      li_fat_id: attribution.li_fat_id,
      ttclid: attribution.ttclid,
      device_type: attribution.device_type,
      browser: attribution.browser,
      os: attribution.os,
    };
  }

  function send(event, preferBeacon) {
    var body = JSON.stringify(event);

    if (preferBeacon && navigator.sendBeacon) {
      var sent = navigator.sendBeacon(
        endpoint,
        new Blob([body], { type: "application/json" }),
      );
      if (sent) return;
    }

    fetch(endpoint, {
      method: "POST",
      mode: "cors",
      credentials: "omit",
      headers: { "Content-Type": "application/json" },
      body: body,
      keepalive: Boolean(preferBeacon),
    }).catch(function (error) {
      console.warn("[HiveTrack] Event request failed.", error);
    });
  }

  function flush(preferBeacon) {
    if (!queue.length) return;
    var pending = queue.splice(0, queue.length);
    for (var i = 0; i < pending.length; i += 1) {
      send(pending[i], Boolean(preferBeacon));
    }
  }

  function trackPageview() {
    // One id per page view, shared with the CRM's server-side PageView and (via the
    // dataLayer, for a GTM variable) the Meta Pixel's, so Meta counts it once.
    var eventId = "pv_" + window.crypto.randomUUID();
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: "hive_pageview", event_id: eventId });
    send(eventPayload("pageview", { event_id: eventId }), false);
  }

  function cssEscape(value) {
    if (window.CSS && typeof window.CSS.escape === "function") {
      return window.CSS.escape(value);
    }
    return String(value).replace(/[^a-zA-Z0-9_-]/g, "\\$&");
  }

  function stableSelector(target) {
    var element =
      target.closest &&
      target.closest("a,button,input,select,textarea,label,[role='button'],[data-track]");
    if (!element) element = target;

    var parts = [];
    while (element && element !== document.body && parts.length < 4) {
      if (element.id) {
        parts.unshift("#" + cssEscape(element.id));
        break;
      }

      var trackedName =
        element.getAttribute("data-track") ||
        element.getAttribute("data-testid") ||
        element.getAttribute("name");
      if (trackedName) {
        var attribute = element.hasAttribute("data-track")
          ? "data-track"
          : element.hasAttribute("data-testid")
            ? "data-testid"
            : "name";
        parts.unshift(
          element.tagName.toLowerCase() +
            "[" +
            attribute +
            '="' +
            cssEscape(trackedName) +
            '"]',
        );
        break;
      }

      var part = element.tagName.toLowerCase();
      var classNames = Array.prototype.slice
        .call(element.classList || [])
        .filter(function (name) {
          return name.length < 48 && name.indexOf(":") === -1 && name.indexOf("[") === -1;
        })
        .slice(0, 2);
      if (classNames.length) {
        part +=
          "." +
          classNames
            .map(function (name) {
              return cssEscape(name);
            })
            .join(".");
      }

      var parent = element.parentElement;
      if (parent) {
        var sameTag = Array.prototype.filter.call(parent.children, function (child) {
          return child.tagName === element.tagName;
        });
        if (sameTag.length > 1) {
          part += ":nth-of-type(" + (sameTag.indexOf(element) + 1) + ")";
        }
      }

      parts.unshift(part);
      element = parent;
    }
    return parts.join(" > ").slice(0, 500) || null;
  }

  function bindForm(form) {
    if (!form || form.nodeName !== "FORM") return;
    var input = form.querySelector('input[name="session_id"]');
    if (!input) {
      input = document.createElement("input");
      input.type = "hidden";
      input.name = "session_id";
      form.appendChild(input);
    }
    input.value = sessionId;
  }

  function bindForms(root) {
    var scope = root && root.querySelectorAll ? root : document;
    var forms = scope.querySelectorAll(
      'form[data-hive-track], form#admissions-form, form[action*="leads/website"]',
    );
    for (var i = 0; i < forms.length; i += 1) bindForm(forms[i]);
    if (
      root &&
      root.matches &&
      root.matches(
        'form[data-hive-track], form#admissions-form, form[action*="leads/website"]',
      )
    ) {
      bindForm(root);
    }
  }

  function handleUrlChange() {
    if (window.location.href === lastUrl) return;
    lastUrl = window.location.href;
    scrollDepths = {};
    window.setTimeout(trackPageview, 0);
  }

  function patchHistory(method) {
    var original = window.history[method];
    if (typeof original !== "function") return;
    window.history[method] = function () {
      var result = original.apply(this, arguments);
      handleUrlChange();
      return result;
    };
  }

  patchHistory("pushState");
  patchHistory("replaceState");
  window.addEventListener("popstate", handleUrlChange);

  document.addEventListener(
    "click",
    function (event) {
      if (!(event.target instanceof Element)) return;
      queue.push(
        eventPayload("click", {
          element_selector: stableSelector(event.target),
          x: event.clientX,
          y: event.clientY,
        }),
      );
    },
    true,
  );

  window.addEventListener(
    "scroll",
    function () {
      var root = document.documentElement;
      var maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
      if (!maxScroll) return;
      var percent = Math.min(100, (window.scrollY / maxScroll) * 100);
      var thresholds = [25, 50, 75, 100];

      for (var i = 0; i < thresholds.length; i += 1) {
        var threshold = thresholds[i];
        if (percent >= threshold && !scrollDepths[threshold]) {
          scrollDepths[threshold] = true;
          queue.push(
            eventPayload("scroll_depth", {
              element_selector: "scroll:" + threshold + "%",
            }),
          );
        }
      }
    },
    { passive: true },
  );

  window.setInterval(function () {
    flush(false);
  }, flushIntervalMs);

  window.addEventListener("pagehide", function () {
    flush(true);
  });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") flush(true);
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      bindForms(document);
    });
  } else {
    bindForms(document);
  }

  if (window.MutationObserver) {
    new MutationObserver(function (mutations) {
      for (var i = 0; i < mutations.length; i += 1) {
        for (var j = 0; j < mutations[i].addedNodes.length; j += 1) {
          var node = mutations[i].addedNodes[j];
          if (node.nodeType === 1) bindForms(node);
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }

  // ---- Session replay ------------------------------------------------------
  // Records each visit with rrweb (page changes, not video) so the CRM can play
  // it back on the lead page. Everything typed into inputs is masked here, in the
  // browser; elements with class "hive-no-replay" are left out. Chunks are gzipped
  // and sent every few seconds, keyed by this browser's id (sessionId) and a
  // per-visit id that rolls over after 30 idle minutes.
  var replaySrc =
    (script && script.getAttribute("data-replay-src")) || "/vendor/rrweb-record-2.2.2.min.js";
  var replayEndpoint = crmBase + "/api/track/replay";
  var replayVisitKey = "hs_replay_visit";
  var replayIdleMs = 30 * 60 * 1000;
  var replayFlushMs = 5000;
  var replayBuffer = [];
  var replayVisit = null;

  function replayAllowed() {
    if (window.HIVE_TRACK && window.HIVE_TRACK.replay === false) return false;
    if (navigator.webdriver) return false;
    if (!window.CompressionStream || !window.fetch || !window.sessionStorage) return false;
    var path = window.location.pathname;
    return !/^\/(hive-control-hub|admin)(\/|$)/.test(path);
  }

  function loadReplayVisit() {
    var now = Date.now();
    var visit = null;
    try {
      visit = JSON.parse(window.sessionStorage.getItem(replayVisitKey) || "null");
    } catch (_error) {
      visit = null;
    }
    if (!visit || !UUID_RE.test(visit.id || "") || now - (visit.last || 0) > replayIdleMs) {
      visit = { id: window.crypto.randomUUID(), seq: 0, last: now };
    }
    return visit;
  }

  function saveReplayVisit() {
    try {
      window.sessionStorage.setItem(replayVisitKey, JSON.stringify(replayVisit));
    } catch (_error) {
      // Private mode: the visit still records, it just restarts on reload.
    }
  }

  function gzipText(text) {
    var stream = new Blob([text]).stream().pipeThrough(new window.CompressionStream("gzip"));
    return new Response(stream).arrayBuffer();
  }

  function flushReplay(leaving) {
    if (!replayVisit || !replayBuffer.length) return;
    var events = replayBuffer;
    replayBuffer = [];
    var seq = replayVisit.seq;
    replayVisit.seq += 1;
    replayVisit.last = Date.now();
    saveReplayVisit();

    var params = [
      "r=" + encodeURIComponent(replayVisit.id),
      "v=" + encodeURIComponent(sessionId),
      "s=" + seq,
      "t0=" + events[0].timestamp,
      "t1=" + events[events.length - 1].timestamp,
      "u=" + encodeURIComponent(window.location.href.slice(0, 2000)),
      "d=" + deviceType(),
      "w=" + window.innerWidth,
      "h=" + window.innerHeight,
    ].join("&");
    var url = replayEndpoint + "?" + params;

    gzipText(JSON.stringify(events))
      .then(function (body) {
        // Small last chunks go out as beacons so they survive the tab closing.
        if (leaving && navigator.sendBeacon && body.byteLength < 60000) {
          if (navigator.sendBeacon(url, new Blob([body]))) return;
        }
        return fetch(url, {
          method: "POST",
          mode: "cors",
          headers: { "Content-Type": "application/octet-stream" },
          body: body,
          keepalive: Boolean(leaving) && body.byteLength < 60000,
        });
      })
      .catch(function () {
        // Replay is best-effort; never get in the visitor's way.
      });
  }

  function startReplay() {
    var recorder = window.rrwebRecord;
    if (!recorder || typeof recorder.record !== "function") return;
    replayVisit = loadReplayVisit();
    saveReplayVisit();
    recorder.record({
      emit: function (event) {
        replayBuffer.push(event);
        if (replayBuffer.length >= 400) flushReplay(false);
      },
      maskAllInputs: true,
      // Text that echoes what the visitor typed (previews, "Registered as …").
      maskTextSelector: "[data-replay-mask]",
      blockClass: "hive-no-replay",
      recordCanvas: false,
      collectFonts: false,
      inlineImages: false,
      slimDOMOptions: "all",
      sampling: { mousemove: 50, scroll: 150, input: "last" },
    });
    window.setInterval(function () {
      flushReplay(false);
    }, replayFlushMs);
    window.addEventListener("pagehide", function () {
      flushReplay(true);
    });
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") flushReplay(true);
    });
  }

  function loadReplay() {
    if (!replayAllowed()) return;
    var tag = document.createElement("script");
    tag.src = replaySrc;
    tag.async = true;
    tag.onload = startReplay;
    document.head.appendChild(tag);
  }

  if (window.requestIdleCallback) {
    window.requestIdleCallback(loadReplay, { timeout: 3000 });
  } else {
    window.setTimeout(loadReplay, 1500);
  }

  window.HiveTrack = {
    getSessionId: getSessionId,
    bindForm: bindForm,
    trackPageview: trackPageview,
    flush: function () {
      flush(false);
    },
  };

  trackPageview();
})();
