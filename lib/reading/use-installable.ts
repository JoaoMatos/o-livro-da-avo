import { useEffect } from "react";

/** Let the phone install the app, so it opens this personal link from the home screen. */
export function useInstallable(accessKey: string): void {
  useEffect(() => {
    // Added here because browsers only look for the manifest in the head, and
    // the server only knows the key after it has sent the head.
    const link = document.createElement("link");
    link.rel = "manifest";
    link.href = `/api/manifest?chave=${encodeURIComponent(accessKey)}`;
    document.head.append(link);
    return () => link.remove();
  }, [accessKey]);

  useEffect(() => {
    // Only for the "no internet" page. The app works without it.
    void navigator.serviceWorker?.register("/sw.js").catch(() => undefined);
  }, []);
}
