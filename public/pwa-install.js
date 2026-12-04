(() => {
  if (!("serviceWorker" in navigator)) return;

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.warn("PWA service worker registration failed:", error);
    });
  });

  let installPrompt;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    if (document.getElementById("rwanda-ai-install")) return;

    const button = document.createElement("button");
    button.id = "rwanda-ai-install";
    button.type = "button";
    button.textContent = "Install app";
    button.setAttribute("aria-label", "Install Rwanda AI Sales Agency app");
    Object.assign(button.style, {
      position: "fixed",
      right: "16px",
      bottom: "18px",
      zIndex: "2147483000",
      border: "0",
      borderRadius: "999px",
      padding: "12px 18px",
      background: "#0b1020",
      color: "#ffffff",
      font: "600 14px system-ui",
      boxShadow: "0 4px 18px rgba(0,0,0,.25)",
      cursor: "pointer"
    });
    button.addEventListener("click", async () => {
      if (!installPrompt) return;
      installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      button.remove();
    });
    document.body.appendChild(button);
  });

  window.addEventListener("appinstalled", () => {
    document.getElementById("rwanda-ai-install")?.remove();
  });
})();