import ActivityKit
import SwiftUI
import WidgetKit

// The run's directions on the lock screen and in the Dynamic Island
// (TASK-401 part B, ADR-0335, the user's «Solo la guida»): the turn's arrow,
// the way to it, the banner's words, and a bar with the drawing done and the
// way left. The app writes every word and colour (LiveActivityModule); this
// only lays them out.
//
// TASK-528 part B (ADR-0424, the user's «Sempre, anche corsa libera» and «I
// primi riquadri di Dati»): the first tiles of «Data», in their colours,
// under the directions; a run without a route has the tiles alone, the first
// two in the closed island.

@main
struct MuWLiveActivityBundle: WidgetBundle {
  var body: some Widget {
    RunLiveActivity()
  }
}

struct RunLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: MuWRunAttributes.self) { context in
      Group {
        if isFree(context.state) {
          TilesRow(tiles: tilesOf(context.state), large: true)
            .padding(14)
        } else {
          LockScreenView(colors: context.attributes, state: context.state)
        }
      }
        .activityBackgroundTint(Color(hex: context.attributes.surface))
        .activitySystemActionForegroundColor(Color(hex: context.attributes.text))
    } dynamicIsland: { context in
      let colors = context.attributes
      let state = context.state
      if isFree(state) {
        return freeIsland(colors: colors, state: state)
      }
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Sign(colors: colors, state: state, size: 44)
        }
        DynamicIslandExpandedRegion(.trailing) {
          Text(compactTrailing(state))
            .font(.title2.weight(.bold))
            .foregroundColor(Color(hex: colors.accent))
        }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(alignment: .leading, spacing: 6) {
            Text(state.instruction)
              .font(.headline)
              .foregroundColor(.white)
              .lineLimit(2)
            Progress(colors: colors, state: state, onDark: true)
            if !tilesOf(state).isEmpty {
              TilesRow(tiles: tilesOf(state), large: false)
            }
          }
          // Off the island's round corners.
          .padding(.horizontal, 8)
        }
      } compactLeading: {
        Text(state.sign)
          .font(.headline.weight(.bold))
          .foregroundColor(signColor(colors, state))
      } compactTrailing: {
        Text(compactTrailing(state))
          .font(.headline.weight(.semibold))
          .foregroundColor(Color(hex: colors.accent))
      } minimal: {
        Text(state.sign)
          .font(.headline.weight(.bold))
          .foregroundColor(signColor(colors, state))
      }
      .keylineTint(Color(hex: colors.accent))
    }
  }
}

/// A run without a route: only the tiles (TASK-528 B).
func isFree(_ state: MuWRunAttributes.ContentState) -> Bool {
  return state.route == false
}

/// The tiles the app sent, at most three.
func tilesOf(_ state: MuWRunAttributes.ContentState) -> [MuWRunAttributes.Tile] {
  return Array((state.tiles ?? []).prefix(3))
}

/// A run without a route in the island: the first tile on the left, the
/// second on the right, all three open.
func freeIsland(colors: MuWRunAttributes, state: MuWRunAttributes.ContentState) -> DynamicIsland {
  let tiles = tilesOf(state)
  let first = tiles.first
  let second = tiles.count > 1 ? tiles[1] : nil
  return DynamicIsland {
    DynamicIslandExpandedRegion(.bottom) {
      TilesRow(tiles: tiles, large: false)
        .padding(.horizontal, 4)
    }
  } compactLeading: {
    TileNumber(tile: first)
  } compactTrailing: {
    TileNumber(tile: second)
  } minimal: {
    TileNumber(tile: first)
  }
  .keylineTint(Color(hex: first?.color ?? colors.accent))
}

/// A tile's number alone, in its colour: the closed island.
struct TileNumber: View {
  let tile: MuWRunAttributes.Tile?

  var body: some View {
    Text(tile?.value ?? "")
      .font(.headline.weight(.bold))
      .monospacedDigit()
      .foregroundColor(tile.map { Color(hex: $0.color) } ?? .white)
      .lineLimit(1)
      .minimumScaleFactor(0.6)
      .accessibilityLabel(tile.map { "\($0.label) \($0.value) \($0.unit)" } ?? "")
  }
}

/// The tiles side by side: dark faces of their colour, the number in white
/// and the name and unit in the colour, as on «Data».
struct TilesRow: View {
  let tiles: [MuWRunAttributes.Tile]
  let large: Bool

  var body: some View {
    HStack(spacing: 8) {
      ForEach(Array(tiles.enumerated()), id: \.offset) { _, tile in
        VStack(alignment: .leading, spacing: 2) {
          Text(tile.label.uppercased())
            .font(.caption2.weight(.semibold))
            .foregroundColor(Color(hex: tile.color))
            .lineLimit(1)
          HStack(alignment: .firstTextBaseline, spacing: 3) {
            Text(tile.value)
              .font((large ? Font.title2 : Font.headline).weight(.bold))
              .monospacedDigit()
              .foregroundColor(.white)
              .lineLimit(1)
              .minimumScaleFactor(0.6)
            if !tile.unit.isEmpty {
              Text(tile.unit)
                .font(.caption.weight(.semibold))
                .foregroundColor(Color(hex: tile.color))
                .lineLimit(1)
            }
          }
        }
        .padding(.horizontal, 10)
        .padding(.vertical, large ? 10 : 6)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
          RoundedRectangle(cornerRadius: 14, style: .continuous)
            .fill(Color(hex: tile.fill))
        )
        .overlay(
          RoundedRectangle(cornerRadius: 14, style: .continuous)
            .stroke(Color(hex: tile.color).opacity(0.5), lineWidth: 1)
        )
        .accessibilityElement(children: .combine)
      }
    }
  }
}

/// The way to the turn; with no turn ahead, how much is drawn ("62%").
func compactTrailing(_ state: MuWRunAttributes.ContentState) -> String {
  return state.distance.isEmpty ? "\(Int((state.done * 100).rounded()))%" : state.distance
}

/// Off the route the sign is a warning; on it, the route's yellow.
func signColor(_ colors: MuWRunAttributes, _ state: MuWRunAttributes.ContentState) -> Color {
  return Color(hex: state.off ? colors.warning : colors.accent)
}

struct LockScreenView: View {
  let colors: MuWRunAttributes
  let state: MuWRunAttributes.ContentState

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack(alignment: .center, spacing: 14) {
        Sign(colors: colors, state: state, size: 52)
        VStack(alignment: .leading, spacing: 2) {
          if !state.distance.isEmpty {
            Text(state.distance)
              .font(.title.weight(.bold))
              .foregroundColor(Color(hex: colors.text))
          }
          Text(state.instruction)
            .font(.headline)
            .foregroundColor(Color(hex: colors.text))
            .lineLimit(2)
        }
        Spacer(minLength: 0)
      }
      Progress(colors: colors, state: state, onDark: false)
      if !tilesOf(state).isEmpty {
        TilesRow(tiles: tilesOf(state), large: false)
      }
    }
    .padding(16)
  }
}

/// The arrow in a round badge of the route's yellow.
struct Sign: View {
  let colors: MuWRunAttributes
  let state: MuWRunAttributes.ContentState
  let size: CGFloat

  var body: some View {
    Text(state.sign)
      .font(.system(size: size * 0.55, weight: .bold))
      .foregroundColor(Color(hex: colors.onAccent))
      .frame(width: size, height: size)
      .background(Circle().fill(signColor(colors, state)))
      .accessibilityHidden(true)
  }
}

/// The bar of the drawing done, with "42% drawn" and "350 m left" under it.
struct Progress: View {
  let colors: MuWRunAttributes
  let state: MuWRunAttributes.ContentState
  let onDark: Bool

  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      ProgressView(value: min(max(state.done, 0), 1))
        .tint(Color(hex: colors.accent))
      HStack {
        Text(state.drawn)
        Spacer()
        Text(state.left)
      }
      .font(.caption.weight(.semibold))
      .foregroundColor(onDark ? .white : Color(hex: colors.textMuted))
    }
  }
}

extension Color {
  /// "#RRGGBB", as src/theme/tokens.ts writes them.
  init(hex: String) {
    let digits = hex.trimmingCharacters(in: CharacterSet(charactersIn: "#"))
    var value: UInt64 = 0
    Scanner(string: digits).scanHexInt64(&value)
    self.init(
      red: Double((value >> 16) & 0xFF) / 255,
      green: Double((value >> 8) & 0xFF) / 255,
      blue: Double(value & 0xFF) / 255
    )
  }
}
