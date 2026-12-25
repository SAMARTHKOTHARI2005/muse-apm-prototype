// Muse on any website: <script async src="https://<muse host>/muse.js" data-merchant="<id>"></script>
// Adds a button, and opens Muse in a frame so its styles and the page's can't affect each other.
(function () {
  "use strict";
  var script = document.currentScript;
  var merchant = script && script.dataset.merchant;
  if (!merchant || window.__muse) return;
  window.__muse = true;
  var home = new URL(script.src).origin;

  var frame = document.createElement("iframe");
  frame.src = home + "/embed/" + encodeURIComponent(merchant) + "?site=" + encodeURIComponent(location.host + location.pathname);
  frame.title = "Muse, your personal stylist";
  frame.allow = "clipboard-write";
  frame.style.cssText = "position:fixed;top:0;right:0;width:min(480px,100vw);height:100%;border:0;z-index:2147483001;box-shadow:0 0 60px rgba(0,0,0,.25);visibility:hidden;transform:translateX(100%);transition:transform .3s ease,visibility 0s .3s;color-scheme:light";

  var button = document.createElement("button");
  button.type = "button";
  var orb = "radial-gradient(circle at 34% 24%,rgba(255,255,255,.85) 0,transparent 26%),radial-gradient(circle at 74% 24%,#ffdcae 0,transparent 34%),radial-gradient(circle at 26% 76%,#4a6bff 0,transparent 52%),radial-gradient(circle at 78% 76%,#39cdf5 0,transparent 48%),#12308f";
  var mark = document.createElement("span");
  mark.setAttribute("aria-hidden", "true");
  var label = document.createElement("span");
  label.textContent = "Style with Muse";
  var side = "right";
  mark.style.cssText = "width:28px;height:28px;border-radius:50%;flex:none;background:" + orb + ";box-shadow:inset 0 0 0 1px rgba(255,255,255,.3)";
  button.append(mark, label);
  button.setAttribute("aria-expanded", "false");
  button.style.cssText = "position:fixed;right:20px;bottom:20px;z-index:2147483000;min-height:48px;padding:0 20px 0 10px;align-items:center;gap:10px;border:0;border-radius:24px;color:#fff;font:500 15px system-ui,sans-serif;cursor:pointer;box-shadow:0 10px 30px -10px rgba(0,0,0,.5);display:none";

  function show(open) {
    frame.style.visibility = open ? "visible" : "hidden";
    frame.style.transform = open ? "none" : "translateX(" + (side === "left" ? "-100%" : "100%") + ")";
    frame.style.transition = matchMedia("(prefers-reduced-motion: reduce)").matches ? "none" : "transform .3s ease,visibility 0s " + (open ? "0s" : ".3s");
    button.setAttribute("aria-expanded", String(open));
    if (open) frame.focus();
    else button.focus();
  }

  button.addEventListener("click", function () {
    frame.contentWindow.postMessage({ muse: "open" }, home);
    show(true);
  });

  window.addEventListener("message", function (event) {
    if (event.origin !== home || event.source !== frame.contentWindow || !event.data) return;
    var data = event.data;
    if (data.muse === "ready") {
      // The merchant can pause Muse or change its colour in Studio, and pages that are already open follow.
      button.style.display = data.paused ? "none" : "flex";
      button.style.background = data.accent;
      label.textContent = data.label;
      var other = data.side === "left" ? "right" : "left";
      side = data.side === "left" ? "left" : "right";
      [[button, "20px"], [frame, "0"]].forEach(function (x) { x[0].style[side] = x[1]; x[0].style[other] = "auto"; });
      if (button.getAttribute("aria-expanded") !== "true") frame.style.transform = "translateX(" + (side === "left" ? "-100%" : "100%") + ")";
      frame.style.width = "min(" + Number(data.width) + "px,100vw)";
      mark.style.background = data.logo ? "#fff center/contain no-repeat url(" + JSON.stringify(data.logo) + ")" : orb;
    } else if (data.muse === "close") show(false);
    else if (data.muse === "bag") window.dispatchEvent(new CustomEvent("muse:bag", { detail: { items: data.items } }));
  });

  function start() {
    document.body.append(button, frame);
  }
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
})();
