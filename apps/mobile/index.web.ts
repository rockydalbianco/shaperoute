import { registerRootComponent } from "expo";

import { apiUrl, keyHeaders } from "./src/api/apiUrl";
import { openedWithNothing, openPage } from "./src/web/openPage";

// What a browser opens (TASK-594, ADR-0460): `index.ts` is the phone's.
//
// Before any file of the app runs, the page is opened (src/web/openPage.ts):
// the browser's fetch is replaced by the one that goes to the API with the
// session's cookie, who is signed in is watched across the tabs, and the
// files the browser kept are read into memory. The app reads its files at
// once, as it loads: so it is loaded only when they are there, with a
// `require` after the opening and not an `import` above.
//
// The opening never rejects: a browser that keeps nothing, or whose store
// does not answer, still gets the app, for this visit. Should it reject all
// the same, the app is loaded with nothing of the browser's rather than
// leave the page blank.
//
// The phone's startup modules (src/startupModules.ts) are not loaded here:
// the background task of a run's positions is the phone's, and the browser
// records nothing (src/web/hiddenOnWeb.ts).
void openPage({ apiUrl: apiUrl(), headers: keyHeaders() })
  .catch(() => openedWithNothing())
  .then(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Root } = require("./src/intro/Root") as typeof import("./src/intro/Root");
    registerRootComponent(Root);
  });
