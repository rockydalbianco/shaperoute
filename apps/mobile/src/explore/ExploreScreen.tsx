import type { Activity, LatLon } from "@shaperoute/shared-types";
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { decimal, t } from "../i18n";

import { color, fontSize, space } from "../theme/tokens";
import { BackButton } from "../ui/BackButton";
import { Cascade } from "../ui/Cascade";
import { EmptyState } from "../ui/EmptyState";
import { HEART } from "../ui/outlines";
import { SectionHeader } from "../ui/SectionHeader";
import { distanceLabel, nearDistanceLabel, wholeDistanceLabel } from "../units/format";
import { type Units, appUnits } from "../units/units";
import { useUnits } from "../units/useUnits";
import {
  activityParam,
  cityName,
  fetchRecommended,
  NEAR_RADIUS_M,
  type RecommendedRoute,
  routeTitle,
} from "./recommendedRoutes";
import type { Place } from "../places/photon";
import { AskForRoute } from "./AskForRoute";
import type { ThemedIdea } from "./themedIdeas";
import { IdeasFromEurope } from "./IdeasFromEurope";
import { RideItYourself } from "./RideItYourself";
import {
  addedExamples,
  cityKey,
  firstExamples,
  shapesOf,
  useCityExamples,
  wordsOf,
} from "./exampleRoutes";
import { CityExamples } from "./CityExamples";
import { CityWords } from "./CityWords";
import { listAhead } from "./exploreAhead";
import { CityPicker } from "./ExploreTools";
import { NearbyTowns } from "./NearbyTowns";
import { byPlace, OWN_RADIUS_M } from "./ownRoutes";
import { cityShort } from "./presets";
import { RecommendedRow } from "./RecommendedRow";
import { SeasonRow } from "./SeasonRow";
import { SEASONS_ON } from "./seasons";
import { CardMapsCredit, cardWidth, RouteCard } from "./RouteCard";
import type { ThemedRequest } from "./themedRoutes";
import { stillDrawing, useWaited, WhileDrawing } from "./WhileDrawing";
import { useHeaderScroll } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import { useScrollToTopOnReselect } from "../tabs/tabReselect";
import type { DrawAgainDoor } from "../feed/drawAgainDoor";
import { postRoute } from "../feed/feedRoute";
import type { SamplePost } from "../feed/sampleFeed";
import { ExploreHero } from "./ExploreHero";
import { ExploreSearch } from "./ExploreSearch";
import { AskLine } from "./AskLine";
import { type FarRow, farRows, groupByCity, useCatalog } from "./catalogList";
import { FarFooter, FarHeader, FarRowView } from "./FartherAway";
import { ExploreGroups, GroupSearch } from "../groups/ExploreGroups";

type ListState =
  | { status: "loading" }
  | { status: "done"; routes: RecommendedRoute[] }
  | { status: "failed" };

type Props = {
  apiUrl: string | null;
  /** Where the routes should start near: the start of the first screen. */
  near: LatLon | null;
  /** A way back, when the screen is not a page beside the others
   * (TASK-154): there the names in the header are the way. */
  onBack?: () => void;
  onOpen: (route: RecommendedRoute) => void;
  /** A city searched for (TASK-129): the list and the request start there. */
  city?: Place | null;
  onCity?: (city: Place | null) => void;
  /** The cities chosen last, first among the chips (TASK-134). */
  recent?: Place[];
  /** A shape through the places of a theme (TASK-129). */
  onAsk?: (request: ThemedRequest) => void;
  /** One of our ideas in the cities of Europe, opened as it is. */
  onIdea?: (idea: ThemedIdea) => void;
  /** An example of «Feed» found by the search at the top (TASK-367 part B);
   * left out, its route opens as a route of «Explore». */
  onOpenExample?: (post: SamplePost) => void;
  /** The sport's activity (TASK-441): a ride's drawings for the bike, a
   * run's for every other and when left out. */
  activity?: Activity;
  /** «My position» of the page with no start (TASK-509): the phone's
   * position is asked, as «Draw» asks it; without it, no button. */
  onMyPosition?: () => void;
  /** «Draw it near me» of the shapes of the season (TASK-595): the app's
   * door to «Draw»; without it (a test of this screen), no season row. */
  drawAgainDoor?: DrawAgainDoor;
};

const NO_ROUTES: RecommendedRoute[] = [];
/**
 * The name the city's own routes give it: the catalog says "milano" where
 * the search says "Milan". From the route starting nearest the centre;
 * none when even that one starts in another town.
 */
export function ownCityName(routes: RecommendedRoute[]): string | undefined {
  const nearest = routes.reduce<RecommendedRoute | undefined>(
    (best, route) => (best === undefined || route.away_m < best.away_m ? route : best),
    undefined,
  );
  return nearest !== undefined && nearest.away_m <= OWN_RADIUS_M
    ? nearest.city
    : undefined;
}

/** "21 km", in the app's units (TASK-182: "13 mi"). */
export function kmLabel(distanceM: number): string {
  return wholeDistanceLabel(distanceM);
}

/** "640 m away", "1.4 km away"; with miles, "650 ft away", "0.9 mi away";
 * in the app's language, with its comma: «a 1,4 km» (TASK-210, part H). */
export function awayText(awayM: number): string {
  return t("{distance} away", { distance: nearDistanceLabel(awayM, appUnits()) });
}

/**
 * "Explore" (TASK-092 variant C, TASK-126): the best routes already planned
 * near the start, all of them, the best first: nothing to filter (TASK-176).
 * A route opens on the map.
 */
export function ExploreScreen({
  apiUrl,
  near: start,
  onBack,
  onOpen,
  city = null,
  onCity,
  recent = [],
  onAsk,
  onIdea,
  onOpenExample,
  activity = "running",
  onMyPosition,
  drawAgainDoor,
}: Props) {
  // A city searched for takes the place of the start (TASK-129).
  const near = city?.point ?? start;
  const insets = useSafeAreaInsets();
  // Its tab touched again: back to the top (TASK-367).
  const scroll = useScrollToTopOnReselect<FlatList<FarRow>>();
  // The header turns to glass once the list scrolls (TASK-469 A5b).
  const headerScroll = useHeaderScroll();
  // The page goes on under the tab bar: its room at the end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  // The cards are written again when «Settings» changes the units (TASK-182).
  const units = useUnits();
  // What the page has between its side margins: two cards side by side.
  const { width } = useWindowDimensions();
  const contentWidth = width - 2 * space.lg;
  const card = cardWidth(contentWidth);
  // «Ask for a route» opens under its line (TASK-420).
  const [asking, setAsking] = useState(false);
  // «See all» of the groups opens their search over the page (TASK-495 D).
  const [groupSearch, setGroupSearch] = useState(false);
  // The answer for one start: another start shows "loading" until its own.
  const [answer, setAnswer] = useState<{ key: string; list: ListState } | null>(null);
  const lat = near?.[0];
  const lon = near?.[1];
  const key =
    apiUrl === null || lat === undefined || lon === undefined
      ? null
      : `${apiUrl} ${lat},${lon}${activityParam(activity)}`;
  // The list fetched as the app opened (TASK-306), read once a start: it is
  // not asked again. It is a run's: a ride's has another key, and is asked.
  const ahead = useMemo(() => (key === null ? undefined : listAhead(key)), [key]);

  useEffect(() => {
    if (
      key === null ||
      apiUrl === null ||
      lat === undefined ||
      lon === undefined ||
      ahead !== undefined
    ) {
      return;
    }
    const controller = new AbortController();
    void fetchRecommended(apiUrl, [lat, lon], {
      signal: controller.signal,
      activity,
    }).then((outcome) => {
      if (!controller.signal.aborted) {
        setAnswer({
          key,
          list:
            outcome.kind === "routes"
              ? { status: "done", routes: outcome.routes }
              : { status: "failed" },
        });
      }
    });
    return () => controller.abort();
  }, [key, apiUrl, lat, lon, ahead, activity]);

  const list: ListState =
    key === null
      ? { status: "failed" }
      : answer?.key === key
        ? answer.list
        : ahead !== undefined
          ? { status: "done", routes: ahead }
          : { status: "loading" };
  const routes = list.status === "done" ? list.routes : NO_ROUTES;
  // Every drawing of the catalog, city by city from the nearest (TASK-420,
  // the user's choice of 2026-11-10), under the ones near the start.
  const catalog = useCatalog(apiUrl, near, { activity });
  const farRowsOfPage = useMemo(() => {
    const shownNear = new Set(routes.map((route) => route.id));
    return farRows(groupByCity(catalog.routes, shownNear));
  }, [catalog.routes, routes]);
  const farCount =
    catalog.total === null ? 0 : Math.max(0, catalog.total - routes.length);
  // The foot of the list speaks only once the list has something: before,
  // the page's own notes say what is going on.
  const farStatus = farRowsOfPage.length > 0 ? catalog.status : "none";
  // Near a chosen city, its own routes and its neighbours' (TASK-192):
  // Caldonazzo has Levico's within "near you", and none starting in it.
  // Near the start they are all one list.
  const chosen = city !== null;
  const { own, nearby } = useMemo(
    () => (chosen ? byPlace(routes) : { own: routes, nearby: NO_ROUTES }),
    [chosen, routes],
  );
  // A chosen city has shapes drawn at once, and they go on while a route is
  // open on the map. Without routes of its own they are its examples
  // (TASK-143); with them, the shapes it has none of, added to its cards
  // while those are looked at (TASK-176).
  const drawnCity = city !== null && list.status === "done" ? city : null;
  // Its words are not written again either (TASK-279).
  const has = useMemo(
    () => (own.length === 0 ? undefined : [...shapesOf(own), ...wordsOf(own)]),
    [own],
  );
  const { examples, words, retry } = useCityExamples(apiUrl, drawnCity, { has });
  const examplesCity = has === undefined ? drawnCity : null;
  const added =
    has === undefined || examples === null ? [] : addedExamples(examples, has);
  // The city's routes, then the shapes drawn for it now: the same cards,
  // and the same name for the city, on the card and then on the map.
  const ownName = useMemo(() => ownCityName(own), [own]);
  const cards = [
    ...own,
    ...added.flatMap((example) =>
      example.status === "ready"
        ? [ownName === undefined ? example.route : { ...example.route, city: ownName }]
        : [],
    ),
  ];
  // While the first are drawn, drawings of «Feed» to look at (TASK-163): the
  // other shapes arrive when there is already something to choose.
  const examplesKey = examplesCity === null ? null : cityKey(examplesCity.point);
  const drawing = stillDrawing(examples === null ? null : firstExamples(examples));
  // With the neighbours' routes under the examples there is already
  // something to look at: the feed stays out.
  const waited = useWaited(nearby.length > 0 ? null : examplesKey, drawing);
  // The examples' section has the maps' credit once one of them is ready.
  const credited =
    examplesCity !== null &&
    examples !== null &&
    examples.some((example) => example.status === "ready");
  // After the city's shapes, its words (TASK-279), named as its cards; the
  // row has the maps' credit when nothing above it has.
  const wordsRow = words !== null && (
    <CityWords
      words={words.map((word) =>
        word.status === "ready" && ownName !== undefined
          ? { ...word, route: { ...word.route, city: ownName } }
          : word,
      )}
      width={contentWidth}
      onOpen={onOpen}
      credit={routes.length === 0 && !credited}
    />
  );
  // The same card maker while the width and the units stay: the rows of
  // «Farther away» are not drawn again for nothing (TASK-557 part C).
  const opens = useRef(onOpen);
  useEffect(() => {
    opens.current = onOpen;
  });
  const routeCard = useCallback(
    (route: RecommendedRoute, width: number = card) => (
      <RouteCard
        key={route.id}
        width={width}
        line={route.preview}
        // A word of the catalogue written letter by letter (TASK-441): the
        // walks between the letters are not drawn.
        gaps={route.gaps}
        rotationDeg={route.rotation_deg}
        title={`${capitalised(routeTitle(route))} · ${distanceLabel(route.route_m, units)}`}
        detail={`${cityName(route.city)} · ${awayText(route.away_m)}`}
        match={route.similarity}
        map
        onPress={() => opens.current(route)}
        accessibilityLabel={`${routeTitle(route)}, ${kmLabel(route.route_m)}, ${awayText(route.away_m)}`}
      />
    ),
    [card, units],
  );
  const farCard = useCallback(
    (route: RecommendedRoute) => routeCard(route),
    [routeCard],
  );
  const farRow = useCallback(
    ({ item }: { item: FarRow }) => (
      <FarRowShown row={item} units={units} card={farCard} />
    ),
    [farCard, units],
  );

  return (
    <View style={[StyleSheet.absoluteFill, styles.screen]}>
      {/* The search of drawings, people and places (TASK-367 part B): the
          lens of «Feed» before. Not on a screen with its own way back. */}
      {!onBack && (
        <View style={[styles.search, { paddingTop: insets.top + space.sm }]}>
          <ExploreSearch
            onOpenExample={onOpenExample ?? ((post) => onOpen(postRoute(post)))}
          />
        </View>
      )}
      {/* Opened as a page of its own (TASK-154): the way back over the
          card. As a tab, the card is the top of the list. */}
      {onBack && (
        <View style={[styles.header, { paddingTop: insets.top + space.sm }]}>
          <BackButton onPress={onBack} />
        </View>
      )}
      <FlatList
        ref={scroll}
        {...headerScroll}
        data={farRowsOfPage}
        keyExtractor={(row) => row.key}
        renderItem={farRow}
        onEndReached={
          catalog.more || catalog.status === "failed" ? catalog.loadMore : undefined
        }
        onEndReachedThreshold={1}
        initialNumToRender={6}
        windowSize={5}
        contentContainerStyle={[
          styles.list,
          { paddingBottom: insets.bottom + space.lg + barRoom },
        ]}
        keyboardShouldPersistTaps="handled"
        testID="explore-list"
        ListFooterComponent={
          <>
            <FarFooter
              status={farStatus}
              more={farRowsOfPage.length > 0 && catalog.more}
              onRetry={catalog.loadMore}
            />
            {/* The groups near the start, at the very end of the page
            (TASK-495 part D, the user's choice of 2026-11-27). */}
            <ExploreGroups
              apiUrl={apiUrl}
              near={start}
              width={contentWidth}
              onSeeAll={() => setGroupSearch(true)}
            />
          </>
        }
        ListHeaderComponent={
          <View style={styles.header_}>
            {/* The page's card (TASK-523 part F1, the user's choice of
            2026-12-02): its name and the catalog's numbers counting up.
            With no start there is nothing to be near (TASK-509). */}
            <Cascade index={0}>
              <ExploreHero
                count={catalog.total}
                cities={catalog.total !== null ? catalog.cities : null}
                fallback={
                  near !== null
                    ? t("Starting within {distance} of {place}", {
                        distance: kmOrMiles(NEAR_RADIUS_M, units),
                        place: city?.label ?? t("your start"),
                      })
                    : null
                }
              />
            </Cascade>
            {onCity && (
              <Cascade index={1}>
                <CityPicker
                  apiUrl={apiUrl}
                  city={city}
                  onCity={onCity}
                  recent={recent}
                />
              </Cascade>
            )}
            {/* The shapes of the season (TASK-595, ADR-0461): under the city,
            for the runs, with the app's door to «Draw» (none in a test of
            this screen alone, as in «Feed»); behind SEASONS_ON. */}
            {SEASONS_ON &&
              drawAgainDoor !== undefined &&
              activityParam(activity) === "" && (
                <SeasonRow
                  apiUrl={apiUrl}
                  near={near}
                  width={contentWidth}
                  card={routeCard}
                  activity={activity}
                  drawAgainDoor={drawAgainDoor}
                />
              )}
            {/* Under «Near me», the towns around the start (TASK-236); the page
            has the maps' credit when it has routes. */}
            {onCity && city === null && (
              <NearbyTowns
                apiUrl={apiUrl}
                near={start}
                width={contentWidth}
                onCity={onCity}
                credit={routes.length === 0}
              />
            )}
            {examplesCity !== null && examples !== null && (
              <CityExamples
                city={examplesCity}
                examples={examples}
                onOpen={onOpen}
                onRetry={retry}
                width={contentWidth}
              />
            )}
            {examplesCity !== null && wordsRow}
            {examplesKey !== null && waited && (
              <WhileDrawing cityKey={examplesKey} drawing={drawing} />
            )}
            {list.status === "loading" && (
              <Text style={styles.note}>{t("Loading routes…")}</Text>
            )}
            {/* No start yet (TASK-509): an empty page says so and offers
            the phone's position; the cities above are the other way. */}
            {list.status === "failed" && near === null && (
              <EmptyState
                outline={HEART}
                message={t("Choose a start first: the routes are the ones near it.")}
                action={
                  onMyPosition && { label: t("My position"), onPress: onMyPosition }
                }
                testID="explore-no-start"
              />
            )}
            {list.status === "failed" && near !== null && (
              <Text style={styles.note}>
                {t("The routes could not load. Check the connection and try again.")}
              </Text>
            )}
            {list.status === "done" && routes.length === 0 && examplesCity === null && (
              <Text style={styles.note}>
                {t(
                  "No recommended routes near this start yet. Draw one: the best ones will show up here.",
                )}
              </Text>
            )}
            {/* Above the cards: there it is read without scrolling to their end. */}
            {routes.length > 0 && !credited && <CardMapsCredit />}
            {/* The ones the API recommends, in a row above all of them
            (TASK-092, ADR-0229); only with an account, else nothing. */}
            {list.status === "done" && routes.length > 0 && (
              <RecommendedRow
                apiUrl={apiUrl}
                near={near}
                width={contentWidth}
                card={routeCard}
              />
            )}
            {/* The drawing first: two cards side by side (TASK-167); near the
            start, under their label, since the page goes on (TASK-420). */}
            {own.length > 0 && city === null && (
              <View style={styles.section}>
                <SectionHeader
                  title={t("NEAR YOU")}
                  colour={color.section.explore}
                  trailing={
                    <Text style={styles.sectionDetail}>
                      {t("within {distance} · {count}", {
                        distance: kmOrMiles(NEAR_RADIUS_M, units),
                        count: own.length,
                      })}
                    </Text>
                  }
                />
              </View>
            )}
            {own.length > 0 && (
              <View style={styles.grid}>
                {cards.map((route) => routeCard(route))}
                {/* The shape being drawn for the city: the next card, on its way. */}
                {added.map(
                  (example) =>
                    example.status === "drawing" && (
                      <RouteCard
                        key={example.shape}
                        width={card}
                        line={null}
                        // What is coming, in grey (TASK-509).
                        outline={example.shape}
                        title={capitalised(
                          routeTitle({ shape: example.shape, word: null }),
                        )}
                        detail={t("Drawing…")}
                      />
                    ),
                )}
              </View>
            )}
            {own.length > 0 && wordsRow}
            {/* The neighbours' routes, under the city's own: alternatives a short
            run away (TASK-192). */}
            {city !== null && nearby.length > 0 && (
              <View style={styles.section}>
                <SectionHeader
                  title={t("NEAR {city}", {
                    city: cityShort(city.label).toUpperCase(),
                  })}
                  colour={color.section.explore}
                />
              </View>
            )}
            {nearby.length > 0 && (
              <View style={styles.grid}>{nearby.map((route) => routeCard(route))}</View>
            )}
            {/* Under the routes already there, as one line that opens it, with
            our ideas in it (the user's choices of 2026-10-29 and 2026-11-10). */}
            {onAsk && (
              <AskLine open={asking} onToggle={() => setAsking((was) => !was)}>
                <AskForRoute
                  city={city}
                  where={city?.label ?? t("your start")}
                  onAsk={(text) =>
                    onAsk({ text, centre: near, city: city?.label ?? null })
                  }
                  ideas={
                    onIdea && (
                      // Their maps after those of the routes above them.
                      <>
                        <IdeasFromEurope
                          width={contentWidth - 2 * space.md}
                          onIdea={onIdea}
                          maps={list.status !== "loading"}
                          apiUrl={apiUrl}
                        />
                        <RideItYourself
                          width={contentWidth - 2 * space.md}
                          onOpen={onOpen}
                          maps={list.status !== "loading"}
                        />
                      </>
                    )
                  }
                />
              </AskLine>
            )}
            {farRowsOfPage.length > 0 && <FarHeader count={farCount} />}
          </View>
        }
      />
      {groupSearch && (
        <GroupSearch
          apiUrl={apiUrl}
          near={start}
          onBack={() => setGroupSearch(false)}
        />
      )}
    </View>
  );
}

/** A row of «Farther away», drawn again only when its own row changes. */
const FarRowShown = memo(FarRowView);

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: color.background,
  },
  search: {
    paddingHorizontal: space.lg,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
  },
  list: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    gap: space.sm,
  },
  // What is above the catalog's rows: the page as it was, with its gaps.
  header_: {
    gap: space.sm,
  },
  // A group's name over its cards, with room above as the label had.
  section: {
    marginTop: space.sm,
  },
  sectionDetail: {
    color: color.textFaint,
    fontSize: fontSize.detail,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.body,
    paddingVertical: space.lg,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.md,
  },
});

/** "5 km", "2.5 km" (with the language's comma); with miles, "3.1 mi". */
export function kmOrMiles(metres: number, units: Units): string {
  if (units === "mi") {
    return distanceLabel(metres, "mi");
  }
  const km = metres / 1000;
  return `${decimal(km, Number.isInteger(km) ? 0 : 1)} km`;
}
