/**
 * What the page says about using the app, sport by sport (`docs/SITO.md`).
 *
 * Each line describes something the app does today: change it here when the
 * app changes, not in the page.
 */

export const sports = [
  {
    id: "run",
    label: "Run",
    facts: ["Up to 21 km", "Real streets", "Voice turn by turn"],
    steps: [
      {
        title: "Pick a shape",
        text: "A heart, a star, a cat, a word from A to Z, the outline of your own photo, or a line you draw by hand on the map.",
      },
      {
        title: "Set the distance",
        text: "Up to 21 km, starting from where you are or from any place you search.",
      },
      {
        title: "Choose your route",
        text: "MuW draws up to three routes on real streets. Keep the one you like.",
      },
      {
        title: "Run it",
        text: "Follow the voice turn by turn, on your iPhone or on MuW for Apple Watch, or take the GPX file to any watch. At the end, save the run and share the drawing.",
      },
    ],
  },
  {
    id: "bike",
    label: "Bike",
    facts: ["10 to 30 km", "Cycle paths and open streets", "Speed in km/h or mph"],
    steps: [
      {
        title: "Pick a shape",
        text: "The same shapes, drawn larger: a bike covers more map.",
      },
      {
        title: "Set the distance",
        text: "From 10 to 30 km, on cycle paths and on streets open to bikes.",
      },
      {
        title: "Choose your route",
        text: "MuW keeps to one-way streets and stays off stairs and roads closed to bikes.",
      },
      {
        title: "Ride it",
        text: "Turns are called ahead of time, and the screen shows your speed in km/h or mph.",
      },
    ],
  },
  {
    id: "paddle",
    label: "Paddle",
    facts: ["1 to 5 km", "Lakes and sea", "Close to the shore"],
    steps: [
      {
        title: "Pick the water",
        text: "A lake or a stretch of sea: Explore lists the lakes, the nearest first.",
      },
      {
        title: "Pick a shape",
        text: "A heart, a star, a moon and more: shapes that read well on open water.",
      },
      {
        title: "Set the distance",
        text: "From 1 to 5 km. The shape stays within reach of the shore, clear of the bank.",
      },
      {
        title: "Paddle it",
        text: "Read the safety notice, then follow the line on the map from your canoe, kayak or board.",
      },
    ],
  },
];

/** The app's pages, as the cards under the steps. */
export const pages = [
  {
    name: "Feed",
    text: "Activities and drawings from you, from the people you follow and from athletes nearby.",
  },
  {
    name: "Draw",
    text: "Your shape, your distance, your start. The route is yours to keep or change.",
  },
  {
    name: "Messages",
    text: "Private conversations with photos, videos and the routes you want to share.",
  },
  {
    name: "Explore",
    text: "Routes already drawn in your city, ready to start: no waiting, just pick one.",
  },
  {
    name: "Profile",
    text: "Your picture in the bar: your activities, favourite routes, gear and the posts you chose to publish.",
  },
];

/**
 * Every sport of the app, in three groups (TASK-589): the names the app
 * shows, keyed by its activity. A test checks them against
 * `apps/mobile/src/sports/`, so a new sport of the app is named here too.
 */
export const allSports = {
  title: "29 sports, one app",
  groups: [
    {
      name: "Draw a shape",
      sports: {
        running: "Run",
        walking: "Walk",
        hiking: "Hike",
        cycling: "Bike",
        mountain_biking: "MTB",
        gravel_biking: "Gravel",
        e_biking: "E-bike",
        inline_skating: "Roller",
        wheelchair: "Wheelchair & stroller",
        snowshoeing: "Snowshoes",
        swimming: "Swim",
        paddling: "Paddle",
      },
    },
    {
      name: "Record your track",
      sports: {
        skiing: "Ski",
        xc_skiing: "Cross-country ski",
        ski_touring: "Ski touring",
        alpinism: "Mountaineering",
        paragliding: "Paragliding",
        sailing: "Sailing",
        windsurfing: "Windsurf",
        kitesurfing: "Kitesurf",
        surfing: "Surf",
        football: "Football",
        futsal: "Five-a-side",
        basketball: "Basketball",
        golf: "Golf",
        tennis: "Tennis",
        padel: "Padel",
      },
    },
    {
      name: "Train",
      sports: { gym: "Gym", stretching: "Stretching", yoga: "Yoga" },
      more: "with your plans, routines and live yoga classes",
    },
  ],
};

/** The filters over «Best drawings». */
export const postFilters = [
  { id: "all", label: "All" },
  { id: "run", label: "Run" },
  { id: "paddle", label: "Paddle" },
];
