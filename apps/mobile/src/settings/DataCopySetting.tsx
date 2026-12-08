import * as Sharing from "expo-sharing";
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { accountProblem, NO_API, sessionEnded } from "../account/messages";
import type { Account } from "../account/useAccount";
import type { AccountOutcome } from "../api/accounts";
import { apiUrl } from "../api/apiUrl";
import {
  askDataCopy,
  type DataCopy,
  dataCopyState,
  downloadDataCopy,
} from "../api/dataCopy";
import { sizeText } from "../engine/sizeText";
import { t } from "../i18n";
import { appLanguage } from "../i18n/language";
import { RowIcon } from "../sportSigns/RowIcon";
import { buttonGlass } from "../ui/buttonGlass";
import { useGlassMode } from "../ui/useGlassMode";
import { contactStyles } from "./ContactField";
import { useSettingsGroup } from "./settingsGroup";

/** The type iOS gives a ZIP: it decides which apps the sheet offers. */
export const ZIP_UTI = "public.zip-archive";

type Calls = {
  state: typeof dataCopyState;
  ask: typeof askDataCopy;
  download: typeof downloadDataCopy;
  /** Opens the share sheet on the downloaded file. */
  share: (fileUri: string) => Promise<void>;
};

type Props = {
  account: Pick<Account, "state" | "sessionEnded">;
  /** The tests' fakes. */
  calls?: Partial<Calls>;
  baseUrl?: string | null;
  options?: { fetchFn?: typeof fetch; key?: string | null };
};

async function shareZip(fileUri: string): Promise<void> {
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: "application/zip",
      UTI: ZIP_UTI,
      dialogTitle: t("Download my data"),
    });
  }
}

/** «available until …»: the day, in the app's language. */
export function untilText(expiresAt: string, language: string = appLanguage()): string {
  const at = new Date(expiresAt);
  return Number.isNaN(at.getTime())
    ? ""
    : at.toLocaleDateString(language, { day: "numeric", month: "long" });
}

/**
 * «Download my data» in «Settings» (TASK-574 part C, ADR-0447). A tap opens
 * it under the row, as «Send feedback» does, and asks the server where the
 * copy stands: none yet, «Prepare the copy»; being prepared, it says the
 * push will tell; ready, its size, until when, and «Download», which takes
 * the ZIP with the account and opens the share sheet. A copy the server
 * could not make is forgotten there: the row shows the button again, with
 * no word of it (the user's texts, 2026-12-05).
 */
export function DataCopySetting({
  account,
  calls = {},
  baseUrl = apiUrl(),
  options = {},
}: Props) {
  const {
    state: readState = dataCopyState,
    ask = askDataCopy,
    download = downloadDataCopy,
    share = shareZip,
  } = calls;
  const group = useSettingsGroup();
  const plain = buttonGlass(useGlassMode(), "plain");
  const [open, setOpen] = useState(false);
  const [copy, setCopy] = useState<DataCopy | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // A second tap while the first is on its way does nothing.
  const busyNow = useRef(false);

  function failed(
    outcome: Exclude<AccountOutcome<unknown>, { kind: "ok" }>,
    token: string,
  ) {
    if (sessionEnded(outcome)) {
      account.sessionEnded(token);
    } else if (outcome.kind === "api_error" && outcome.code === "too_many_requests") {
      setProblem(t("You can ask for one copy a day. Try again tomorrow."));
    } else {
      setProblem(accountProblem(outcome));
    }
  }

  async function run(work: (token: string, url: string) => Promise<void>) {
    if (busyNow.current || account.state.status !== "signedIn") {
      return;
    }
    if (baseUrl === null) {
      setProblem(t(NO_API));
      return;
    }
    const { token } = account.state.session;
    busyNow.current = true;
    setBusy(true);
    setProblem(null);
    try {
      await work(token, baseUrl);
    } finally {
      busyNow.current = false;
      setBusy(false);
    }
  }

  function toggle() {
    const opening = !open;
    setOpen(opening);
    setProblem(null);
    if (opening) {
      void run(async (token, url) => {
        const outcome = await readState(url, token, options);
        if (outcome.kind === "ok") {
          setCopy(outcome.value);
        } else {
          failed(outcome, token);
        }
      });
    }
  }

  function prepare() {
    void run(async (token, url) => {
      const outcome = await ask(url, token, options);
      if (outcome.kind === "ok") {
        setCopy(outcome.value);
      } else {
        failed(outcome, token);
      }
    });
  }

  function take() {
    void run(async (token, url) => {
      const fileUri = await download(url, token, { key: options.key });
      if (fileUri === null) {
        setProblem(t("We couldn't download the copy. Try again."));
        return;
      }
      await share(fileUri);
    });
  }

  return (
    <View style={[contactStyles.menu, group]}>
      <Pressable
        style={({ pressed }) => [contactStyles.row, pressed && contactStyles.pressed]}
        onPress={toggle}
        accessibilityRole="button"
        accessibilityLabel={t("Download my data")}
        accessibilityState={{ expanded: open }}
        testID="data-copy-row"
      >
        <RowIcon name="privacy" />
        <Text style={contactStyles.rowText}>{t("Download my data")}</Text>
      </Pressable>
      {open && (
        <View>
          <View style={contactStyles.divider} />
          <View style={contactStyles.form}>
            <Text style={contactStyles.note}>
              {t(
                "A copy of everything you have on MuW: activities, photos, messages. We prepare it and let you know when it's ready.",
              )}
            </Text>
            {copy?.state === "preparing" && (
              <Text style={contactStyles.note} testID="data-copy-preparing">
                {t(
                  "We're preparing your copy. We'll send you a notification when it's ready.",
                )}
              </Text>
            )}
            {copy?.state === "ready" &&
              copy.bytes !== null &&
              copy.expires_at !== null && (
                <Text style={contactStyles.note} testID="data-copy-ready">
                  {t("Your copy is ready · {size} · available until {date}", {
                    size: sizeText(copy.bytes),
                    date: untilText(copy.expires_at),
                  })}
                </Text>
              )}
            {copy?.state === "none" && (
              <Pressable
                style={[contactStyles.button, plain, busy && contactStyles.busy]}
                onPress={prepare}
                disabled={busy}
                accessibilityRole="button"
                accessibilityState={{ disabled: busy, busy }}
              >
                <Text style={contactStyles.buttonText}>{t("Prepare the copy")}</Text>
              </Pressable>
            )}
            {copy?.state === "ready" && (
              <Pressable
                style={[contactStyles.button, plain, busy && contactStyles.busy]}
                onPress={take}
                disabled={busy}
                accessibilityRole="button"
                accessibilityState={{ disabled: busy, busy }}
              >
                <Text style={contactStyles.buttonText}>{t("Download")}</Text>
              </Pressable>
            )}
            {problem !== null && <Text style={contactStyles.problem}>{problem}</Text>}
          </View>
        </View>
      )}
    </View>
  );
}
