(function () {
  "use strict";

  const scripts = Array.from(
    document.querySelectorAll(
      'script[src][data-tenant][data-product]:not([data-edgeforge-ready])'
    )
  ).filter((script) => {
    try {
      return new URL(script.src, document.baseURI).pathname.endsWith("/widget.js");
    } catch (_error) {
      return false;
    }
  });

  for (const script of scripts) {
    script.dataset.edgeforgeReady = "true";
    const source = new URL(script.src, document.baseURI);
    const tenant = String(script.dataset.tenant || "");
    const product = String(script.dataset.product || "");
    if (!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(tenant) ||
        !/^[a-z0-9][a-z0-9_-]{0,79}$/.test(product)) {
      continue;
    }

    const frame = document.createElement("iframe");
    frame.title = script.dataset.title || "Buy this product";
    frame.src = `${source.origin}/embed.html?t=${encodeURIComponent(tenant)}&id=${encodeURIComponent(product)}`;
    frame.loading = "lazy";
    frame.allow = "payment";
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.sandbox = "allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation";
    frame.style.cssText = [
      "display:block",
      "width:100%",
      `max-width:${/^\d{2,4}$/.test(script.dataset.width || "") ? script.dataset.width : "420"}px`,
      "height:560px",
      "border:0",
      "background:transparent",
      "overflow:hidden",
    ].join(";");
    frame.dataset.edgeforgeOrigin = source.origin;
    script.insertAdjacentElement("afterend", frame);
  }

  if (window.__edgeforgeWidgetMessages) return;
  window.__edgeforgeWidgetMessages = true;
  window.addEventListener("message", (event) => {
    const frames = Array.from(document.querySelectorAll("iframe[data-edgeforge-origin]"));
    const frame = frames.find(
      (candidate) =>
        candidate.contentWindow === event.source &&
        candidate.dataset.edgeforgeOrigin === event.origin
    );
    if (!frame || !event.data || typeof event.data.type !== "string") return;

    if (event.data.type === "edgeforge:resize") {
      const height = Math.max(260, Math.min(1100, Number(event.data.height) || 560));
      frame.style.height = `${Math.ceil(height)}px`;
      return;
    }

    if (event.data.type === "edgeforge:checkout") {
      try {
        const checkout = new URL(event.data.url);
        if (checkout.protocol !== "https:" || checkout.hostname !== "checkout.stripe.com") {
          throw new Error("Unexpected checkout destination.");
        }
        window.location.assign(checkout.toString());
      } catch (_error) {
        window.alert("The secure checkout link could not be opened.");
      }
    }
  });
})();
