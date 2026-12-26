import type { ReactElement } from "react";

import { Root } from "../src/intro/Root";

/**
 * What to photograph (TASK-698): a name for each scene, drawn whole on the
 * screen. Made-up data only, no server: anyone can download the photos.
 * This one is the example, the app's first page.
 */
export const scenes: Readonly<Record<string, () => ReactElement>> = {
  app: () => <Root />,
};
