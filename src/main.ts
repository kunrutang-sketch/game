import "./style.css";
import { showDocumentLoadingOverlay } from "./game/DocumentLoadingOverlay";
import {
  installErrorFallbackTextRenderer,
  installGlobalErrorFallback,
  showGameErrorFallback,
} from "./game/ErrorFallback";
import { getSimulatedErrorFallbackMode, isExplicitDebugMode } from "./game/RuntimeFlags";

showDocumentLoadingOverlay("\u6574\u7406\u89d2\u8272\u5377\u8f74", null);
installGlobalErrorFallback();
if (import.meta.env.DEV) {
  installErrorFallbackTextRenderer();
}

if (import.meta.env.DEV && getSimulatedErrorFallbackMode() === "startup") {
  showGameErrorFallback("startup", new Error("Simulated startup failure for commercial shell smoke."));
} else {
  void import("./game/bootstrap")
    .then(async () => {
      if (!import.meta.env.DEV) return;

      const { registerRogueliteSystemPreviewDevTools } = await import("./game/RogueliteSystemPreviewDevTools");
      registerRogueliteSystemPreviewDevTools();
    })
    .catch((error) => {
      if (isExplicitDebugMode()) {
        console.error("Failed to start game", error);
      }
      showGameErrorFallback("startup", error);
    });
}
