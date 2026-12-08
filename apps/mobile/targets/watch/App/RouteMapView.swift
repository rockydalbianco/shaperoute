import MapKit
import SwiftUI
import WatchCore

/// The small map of a run with a route (TASK-370 part B3b): the line, and
/// where the runner is, one swipe after the arrow. The runner's mark moves
/// at most every three seconds, and stands still with the screen dimmed
/// (TASK-587, `MapPace`).
struct RouteMapView: View {
    @EnvironmentObject private var guide: GuideSession
    @EnvironmentObject private var live: LiveRun
    @Environment(\.isLuminanceReduced) private var isLuminanceReduced
    @State private var pace = MapPace()
    /// Where the runner was and went as the map last followed.
    @State private var shownHere: LatLon?
    @State private var shownCourseDeg: Double?

    var body: some View {
        if let route = guide.route {
            Map(initialPosition: .region(Self.region(of: route.points))) {
                MapPolyline(coordinates: route.points.map(\.coordinate))
                    .stroke(.yellow, lineWidth: 4)
                // Where the runner is, and towards where (part B5).
                if let shownHere {
                    Annotation("", coordinate: shownHere.coordinate) {
                        HereMarker(courseDeg: shownCourseDeg)
                    }
                }
            }
            .mapStyle(.standard(pointsOfInterest: .excludingAll))
            .onAppear {
                pace.reset()
                follow()
            }
            .onChange(of: guide.position) {
                follow()
            }
            .onChange(of: isLuminanceReduced) {
                if !isLuminanceReduced {
                    pace.reset()
                    follow()
                }
            }
        }
    }

    private func follow() {
        guard let here = guide.position,
            pace.follows(at: WorkoutManager.now(), dimmed: isLuminanceReduced)
        else {
            return
        }
        shownHere = here
        shownCourseDeg = live.courseDeg
    }

    /// The whole drawing, with a margin of a fifth around it.
    static func region(of points: [LatLon]) -> MKCoordinateRegion {
        let lats = points.map(\.lat)
        let lons = points.map(\.lon)
        let (south, north) = (lats.min() ?? 0, lats.max() ?? 0)
        let (west, east) = (lons.min() ?? 0, lons.max() ?? 0)
        return MKCoordinateRegion(
            center: CLLocationCoordinate2D(
                latitude: (south + north) / 2, longitude: (west + east) / 2),
            span: MKCoordinateSpan(
                latitudeDelta: max(0.002, (north - south) * 1.4),
                longitudeDelta: max(0.002, (east - west) * 1.4)))
    }
}
