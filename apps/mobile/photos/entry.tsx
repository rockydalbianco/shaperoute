import { registerRootComponent } from "expo";
import { Component, type ReactNode, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";

import "../src/startupModules";
import { color } from "../src/theme/tokens";
import * as photos from "./scenes";

/**
 * Stands in for index.ts on the GitHub Mac only (TASK-698). It asks
 * tools/simulator_photos.mjs which scene to draw, draws it, and says when it
 * is on the screen. The strip at the very bottom carries the number of the
 * request, so the photo itself proves which scene it shows; the tool takes
 * the strip away.
 */
const SERVER = "http://127.0.0.1:8081";
const ASK_MS = 400;
/** After the scene is laid out: pictures and fonts come in. A scene that
 * needs longer (a map) says so in `settleMs` of its file. */
const SETTLE_MS = 700;
const { scenes } = photos;
const settleMs: Readonly<Record<string, number>> =
  "settleMs" in photos ? (photos.settleMs as Record<string, number>) : {};

type Wanted = { n: number; scene: string };

function tell(path: string, body: object): void {
  fetch(`${SERVER}${path}`, { method: "POST", body: JSON.stringify(body) }).catch(
    () => undefined,
  );
}

class Guard extends Component<{ n: number; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  componentDidCatch(error: Error) {
    tell("/broken", { n: this.props.n, error: String(error) });
  }
  render() {
    return this.state.broken ? null : this.props.children;
  }
}

function Shown({ wanted }: { wanted: Wanted }) {
  useEffect(() => {
    const timer = setTimeout(() => tell("/shown", { n: wanted.n }), settleMs[wanted.scene] ?? SETTLE_MS);
    return () => clearTimeout(timer);
  }, [wanted]);
  const Scene = scenes[wanted.scene];
  return Scene ? <Scene /> : null;
}

function Photos() {
  const [wanted, setWanted] = useState<Wanted | null>(null);
  useEffect(() => {
    tell("/hello", { scenes: Object.keys(scenes) });
    const timer = setInterval(() => {
      fetch(`${SERVER}/wanted`)
        .then((answer) => answer.json())
        .then((next: Wanted | null) =>
          setWanted((now) => (next === null || now?.n === next.n ? now : next)),
        )
        .catch(() => undefined);
    }, ASK_MS);
    return () => clearInterval(timer);
  }, []);
  if (wanted === null) {
    return <View style={styles.root} />;
  }
  const bits = Array.from({ length: 8 }, (_, i) => (wanted.n >> (7 - i)) & 1);
  return (
    <View style={styles.root}>
      <Guard key={wanted.n} n={wanted.n}>
        <Shown wanted={wanted} />
      </Guard>
      <View style={styles.strip} pointerEvents="none">
        <View style={[styles.cell, { backgroundColor: "#FF00FF" }]} />
        {bits.map((bit, i) => (
          <View
            key={i}
            style={[styles.cell, { backgroundColor: bit ? "#FFFFFF" : "#000000" }]}
          />
        ))}
        <View style={[styles.cell, { backgroundColor: "#00FF00" }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: color.background },
  strip: {
    position: "absolute",
    bottom: 0,
    left: "20%",
    width: "60%",
    height: 4,
    flexDirection: "row",
    zIndex: 9999,
  },
  cell: { flex: 1 },
});

registerRootComponent(Photos);
