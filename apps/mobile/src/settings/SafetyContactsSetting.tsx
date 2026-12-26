import { useState } from "react";
import { Text, View } from "react-native";

import { t } from "../i18n";
import {
  SAFETY_CONTACTS_TITLE,
  SafetyContactsPage,
} from "../safetyCheckin/SafetyContactsPage";
import { SAFETY_CHECKIN_ON } from "../safetyCheckin/safetyCheckinOn";
import {
  closeSafetyContacts,
  useSafetyContactsAsked,
} from "../safetyCheckin/safetyDoor";
import { useFollowsDoor } from "../social/followsDoor";
import { RowIcon } from "../sportSigns/RowIcon";
import { Tap } from "../ui/Tap";
import { contactStyles } from "./ContactField";
import { useSettingsGroup } from "./settingsGroup";

type Props = {
  /** SAFETY_CHECKIN_ON; the tests turn it on. */
  enabled?: boolean;
  /** The fake fetch of the tests. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * «Safety contacts» in «Settings» (TASK-597 part C1, ADR-0463): a row that
 * opens the page of who MuW warns and of who asks the account. The page opens
 * by itself when a request touched asks for it (`safetyDoor`). With
 * SAFETY_CHECKIN_ON off there is no row, and nothing is asked of the API.
 */
export function SafetyContactsSetting({ enabled = SAFETY_CHECKIN_ON, ...page }: Props) {
  const { apiUrl, account } = useFollowsDoor();
  return enabled && apiUrl !== null && account.state.status === "signedIn" ? (
    <Row {...page} />
  ) : null;
}

function Row({ fetchFn, apiKey }: Omit<Props, "enabled">) {
  const group = useSettingsGroup();
  const [open, setOpen] = useState(false);
  const asked = useSafetyContactsAsked();
  return (
    <View style={[contactStyles.menu, group]}>
      <Tap
        style={contactStyles.row}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        // One name for the row: the sign is not read on its own.
        accessibilityLabel={t(SAFETY_CONTACTS_TITLE)}
        testID="safety-contacts-setting"
      >
        <RowIcon name="privacy" />
        <Text style={contactStyles.rowText}>{t(SAFETY_CONTACTS_TITLE)}</Text>
      </Tap>
      <SafetyContactsPage
        visible={open || asked}
        asked={asked}
        onClose={() => {
          setOpen(false);
          closeSafetyContacts();
        }}
        fetchFn={fetchFn}
        apiKey={apiKey}
      />
    </View>
  );
}
