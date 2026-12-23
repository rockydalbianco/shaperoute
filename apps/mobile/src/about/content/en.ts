import type { AboutContent, AboutDocument } from "../documents";

/**
 * «Help», «Terms» and «Privacy» in English (TASK-184, ADR-0205).
 *
 * Every line says something the app does today (`docs/UI.md`,
 * `docs/DATABASE.md`): change it here when the app changes. «Terms» and
 * «Privacy» are drafts until the user approves them: `[name]`,
 * `[contact email]` and the other texts in square brackets are theirs to
 * fill, and nothing here may be made up to fill them.
 */

/** «Terms» redated for the recipes users publish: your own, nothing copied, not checked by MuW (TASK-564 B0). */
const UPDATED = "5 December 2026";
/** «Privacy» is final since the user approved it (TASK-237 D; without ads, TASK-267 B); dated the day the contacts (TASK-262 C), the figure drawn by hand (TASK-320), the activities added from a file (TASK-312 B), Apple Health and Health Connect (TASK-321 B) and the drawing inside a published photo (TASK-348) entered; redated for the whole drawing (TASK-390), for the items tagged on photos (TASK-394 B), for the gym (TASK-385 F) for the gym plans (TASK-411 D) for sharing live (TASK-424) and for the heart rate of a swim in a pool (TASK-409 B). Redated for the MuW app on Apple Watch (TASK-370). Redated for the prizes of the game shown on the profile (TASK-423 E2b). Redated for the replies and the reactions to a comment (TASK-454 C). Redated for the group runs among the reports (TASK-309 B). Redated for the posts of photos only (TASK-312 C2). «From a file» for the «+» of the Feed, which also records now (TASK-481 A). A gym plan shared in the Feed (TASK-485 B). Gear (TASK-486). The heart rate of a workout at the gym (TASK-385 G3). The estimate of a daily target in «Nutrition» and the reason given for using it (TASK-489 J). The paragliding landings nearby and the wind aloft for a flight (TASK-479 D6, H). The weather of a post, from MET Norway (TASK-410 E). The group runs and the groups nearby (TASK-309 B2, TASK-495 D). Following at once with «Approve followers» off (TASK-459 C). The meeting point and the «Destination» of a group's outing (TASK-495 C2). The photo with the drawing that others may share, and «Photos of my activities» (TASK-525). A paragliding flight's numbers in its post (TASK-479 F4a). The chat of a group, its messages and photos (TASK-495 E). A picture made with «Share» as a photo of the run's post, with «Post to Feed» (TASK-546 B). The photo of a meal read on our server for «Add from a photo» (TASK-489 M4). Live yoga classes held by teachers (TASK-548 D). A stretching routine posted in the Feed (TASK-466 E). A recipe you publish: what goes to our server, who sees it, the day of the accepted rules (TASK-564 B0). The wind on the water and the map of spots (TASK-533 D0, E0). The distance of a match indoors from Apple Health (TASK-552 B6b). The workouts read with «From Apple Health» (TASK-598 A). The «New from your watch» card of the Feed, read on the phone (TASK-598 F). The code of a workout picked «From Apple Health», asked before «Save» (TASK-598 N1). A group shape drawn together, a piece each (TASK-602). Redated for «Ready today?», which reads workouts, sleep, the food diary and how one feels on the phone only (TASK-603). A shape stays with the group when who started it deletes the account (TASK-602). Redated for the golf courses, holes and greens asked of OpenStreetMap at the start of a round (TASK-552 C2). «Who was there»: one's activity on a group outing, seen by its members (TASK-612); the water in «Nutrition» stays on the phone (TASK-611); the heart rate of a match indoors, read at its end (TASK-552 B6b); the basketball, tennis and padel courts asked of OpenStreetMap at the end of a match outdoors (TASK-552 J). The body measurements in «Nutrition», kept on the phone (TASK-624). A «Prevention» routine done, posted to the Feed unless «Post to Feed» is turned off (TASK-634). */
const PRIVACY_UPDATED = "23 December 2026";

const help: AboutDocument = {
  title: "How MuW works",
  draft: false,
  updated: null,
  sections: [
    {
      heading: "What MuW is",
      blocks: [
        "MuW draws real routes that trace a shape on the map. You choose the shape, the distance and where to start; you get a route on real streets, with its GPX file.",
        "At the bottom there are five tabs: «Feed», «Draw», «Messages», «Explore» and your profile, the circle with your picture. Tap a tab to go there, tap it again to go back to the top. «Settings» is under the gear at the top right of your profile.",
      ],
    },
    {
      heading: "Draw a route",
      blocks: [
        {
          bullets: [
            "Pick a shape: a heart, a star, a cat and more, a word from A to Z, or the outline of your own photo.",
            "Set the distance: up to 21 km on foot, starting from where you are or from any place you search.",
            "Tap «Draw route». MuW draws up to three routes on real streets, A, B and C: keep the one you like.",
            "«Export GPX» gives you the file for your watch or for another app.",
          ],
        },
        "A route usually takes a few seconds; the longest ones can take up to a minute.",
      ],
    },
    {
      heading: "Explore",
      blocks: [
        "Routes already drawn in your city, ready to start: no waiting, just pick one.",
        "Choose «Near me», a town nearby or search for a city, then tap a route to see it on the map.",
      ],
    },
    {
      heading: "Run a route",
      blocks: [
        {
          bullets: [
            "«Start» begins the run after a short countdown.",
            "A voice tells you each turn ahead of time. The map shows the part you have run and the part still ahead.",
            "«Pause» stops the clock and «Resume» starts it again.",
            "To end the run, hold the stop button: a short tap does not end it.",
          ],
        },
        "«Run without a route» records your run all the same, with no shape to follow.",
        "On «Data», a swipe left from the map, every number of the run is a colored tile:",
        {
          bullets: [
            "Hold a tile, or tap «Edit tiles», to change the page.",
            "Drag a tile to move it. Tap it to make it small, medium or large and to change its color; «−» removes it.",
            "«Add» brings back a tile you removed; «Reset» puts the page back as it was.",
            "A theme colors every tile at once: Aurora, Sunset, Ocean, Lime or Mono. Each sport keeps its own page, on your phone.",
          ],
        },
        "A route is a suggestion made from map data: keep your eyes on the road and follow the traffic rules.",
      ],
    },
    {
      heading: "Keep your runs and routes",
      blocks: [
        "With an account, «Save» at the end of a run keeps it in «My activities», in «Profile»; «Discard» throws it away. Without a connection the run waits on the phone and is sent later.",
        "The heart on a route on the map keeps it in «Favorites».",
      ],
    },
    {
      heading: "Publish and share",
      blocks: [
        "A saved run is private: only you see it. Other members see on your profile the totals of all your saved runs, distance and elevation gain, and your personal bests (the 5K, the 10K and your other fastest distances, on foot and by bike) with their time and date. A private run stays closed even when it holds a best. Choose «Everyone» or «Followers» under «Who can see it», at the end of the run or on a run in «My activities», and they see it as a drawing on your profile, whole. The next run you finish starts from the last choice you saved: you see it before «Save» and can change it. An activity added from a file in «My activities» starts on «Only me»; one added from a file, or a gym workout written by hand, with the «+» of the Feed starts on «Everyone», and you can change it before «Save».",
        "A run you publish can have up to 9 photos and the drawing. Hold one and drag it to change the order: the first is what people see in the Feed. Choose a layout to put the drawing on a photo.",
        "On a photo you publish you can tag what you're wearing: what it is, the brand and, if you like, the model and a link to the shop. Others tap the photo to see the items and open the shop. Under your post only you see how many times they were opened.",
        "«Share» makes a picture of your run to send wherever you like.",
      ],
    },
    {
      heading: "Feed and friends",
      blocks: [
        "«Feed» shows drawings to take ideas from: tap one to open its route and start it.",
        "The search at the top of «Explore» finds other members by name. On a profile you can tap «Follow»; your requests, your followers and who you follow are in «Profile».",
        "On a member's public drawing you can react with an emoji, send a super like and write a comment. Negative comments are not accepted.",
      ],
    },
    {
      heading: "Messages",
      blocks: [
        "«Message» on a member's profile writes to them. If they follow you, your message arrives in their «Messages»; if not, it arrives as a request, and you can send one message until they accept it.",
        "Your conversations are in «Messages», the tab with the paper plane, with «Message requests» at the top. Accept a request and you both write freely; delete it (who wrote is not told), or block who wrote.",
        "Hold a message to delete yours, for both of you, or to report one you received. Nobody sees whether you read a message. With push on, MuW tells you of each message and of each request.",
        "In a conversation, tap + to send a photo, a video of up to 60 seconds or a drawing, or tap Send to a friend on a route or a drawing. You can send them once the other person has accepted your message. Videos are kept for 30 days, or less when our space for videos is full: the oldest go first. Tap a drawing to open it on the map, start it, export its GPX or keep it in your favorites.",
      ],
    },
    {
      heading: "Run, Bike, Paddle",
      blocks: [
        "Choose your sport with the button at the top right, or in «Settings».",
        {
          bullets: [
            "Run: up to 21 km on real streets, with the voice turn by turn.",
            "Bike: from 10 to 30 km, on cycle paths and on streets open to bikes. Turns are called ahead of time and the screen shows your speed.",
            "Paddle: from 1 to 5 km on lakes and sea, close to the shore, for your canoe, kayak or board. You follow the line on the map.",
          ],
        },
        "On the water, read the safety notice before you start: wear a life jacket, check the weather and the wind, follow the local rules. The route stays within 1 km of the shore: that does not make it safe or allowed.",
      ],
    },
    {
      heading: "Settings",
      blocks: [
        {
          bullets: [
            "Profile picture, email and phone number. The phone number is optional and only you see it.",
            "Language: English, Deutsch, Italiano, Español or Français. The voice follows it.",
            "Offline maps: the phone keeps the maps around you and draws routes by itself; «Delete» frees the space.",
            "Units: your phone's own, kilometres or miles. With miles the distances, the pace and the voice follow: a call at every mile, the turns in feet.",
            "Notifications: three switches. «Email notifications» and «Push notifications» are off until you turn them on; «Email when I'm away» is on until you turn it off. With push on, and once your phone allows it, MuW tells you at once of follow requests, accepted requests, new followers, reactions, comments and tags; touching one opens the post or the profile. With email on, the same news comes in one email a day at most. «Email when I'm away»: if you do not open MuW for 2 weeks, one email with what is new.",
          ],
        },
      ],
    },
    {
      heading: "Your account",
      blocks: [
        "You sign up with an email, a username and a password. You must be at least 16.",
        "There is no way to reset a forgotten password yet: keep yours safe.",
        "«Log out» and «Delete account» are at the bottom of «Settings». Deleting the account deletes everything that is yours, at once, and cannot be undone.",
      ],
    },
    {
      heading: "Questions",
      blocks: ["Write to [contact email]."],
    },
  ],
};

const terms: AboutDocument = {
  title: "Terms of use",
  draft: true,
  updated: UPDATED,
  sections: [
    {
      heading: "Who provides MuW",
      blocks: [
        "MuW is provided by [name] («we»). You can write to us at [contact email].",
        "These terms are the agreement between you and us for the use of the MuW app. By creating an account or using the app you accept them.",
      ],
    },
    {
      heading: "What MuW is",
      blocks: [
        "MuW draws routes that trace a shape on the map, to run, ride or paddle; it records your activity while you follow them; and it lets members publish their drawings, follow each other, react and comment.",
      ],
    },
    {
      heading: "Who can use it",
      blocks: [
        "You must be at least 16 years old to create an account. Drawing a route does not need an account.",
      ],
    },
    {
      heading: "Your account",
      blocks: [
        {
          bullets: [
            "You sign up with an email address, a username and a password. The account is yours alone: do not use another person's account and do not pass yourself off as someone else.",
            "Keep your password secret. You are responsible for what is done with your account. There is no way to reset a forgotten password yet.",
            "If you add a phone number, add only a number that is yours.",
            "You can log out or delete your account at any time from «Settings».",
          ],
        },
      ],
    },
    {
      heading: "How to use MuW",
      blocks: [
        "Use the app within the law and with respect for the other members. In particular, do not:",
        {
          bullets: [
            "publish offensive, hateful, threatening or harassing content, in your username, bio, picture, titles or comments;",
            "publish content that is not yours to publish, or other people's personal data without their permission;",
            "use the items you tag for spam, for links to anything other than what you are wearing, for affiliate links of your own, or for advertising you do not declare;",
            "try to break, overload or get around the service, or collect data about its members by automated means.",
          ],
        },
      ],
    },
    {
      heading: "What you publish",
      blocks: [
        "Your runs, your drawings, their titles, your profile and your comments stay yours. The items you tag on your photos, with their links, are part of what you publish.",
        "By publishing them you allow us to keep them and to show them in the app to the other members, only to run the service: a free, non-exclusive permission that ends when you delete the content or your account.",
        "The app does not accept comments with offensive words: an automatic word filter refuses them. We may remove content that goes against these terms. To tell us about content that should not be there, write to [contact email].",
        "A recipe you publish, with its photos, must be your own: nothing copied from websites or books. No offensive content and no promises about health or diets. You accept these rules in the app the first time you publish a recipe. The word filter also reads a recipe's name, the ingredients you type by hand and its steps. MuW does not check users' recipes before they appear, nor their ingredients, quantities or times; the calories the app shows are an estimate, worked out only from the ingredients picked from the food list. We may hide a recipe that is reported. If you have an allergy or an intolerance, check the ingredients yourself.",
      ],
    },
    {
      heading: "Safety",
      blocks: [
        "A route is a suggestion computed from map data. Nobody has walked it for you, and the map may be incomplete or out of date: a road may be closed, private, without a pavement or dangerous.",
        {
          bullets: [
            "You are responsible for where you go. Follow the traffic rules and the signs, even when the route or the voice says otherwise.",
            "Check the conditions before and during your activity: traffic, light, weather, the ground, your own health and fitness.",
            "Do not look at the phone while you move in traffic.",
            "On the water take extra care: wear a life jacket, check the weather and the wind, follow the local rules (swimming areas, boat lanes, harbours). MuW does not know them. A route close to the shore is not, for that, safe or allowed.",
          ],
        },
        "Distances, times and speed come from the phone's GPS and are estimates.",
      ],
    },
    {
      heading: "Nutrition",
      blocks: [
        "«Nutrition» is a diary and a calculator, not a health service. MuW is not made by doctors, dietitians or other health professionals.",
        "The calories of the foods, the energy you use and, if you ask for it, the estimate of a daily target come from public tables and formulas. They are estimates, for information only: they are not medical or dietary advice and do not replace a professional who knows you. MuW does not let you set a goal weight below a body mass index of 18.5, or before you are 18: this limit comes from public thresholds and does not tell whether a goal is right for you.",
        "If you are under 18, pregnant or breastfeeding, have a medical condition, or have or had an eating disorder, talk to your doctor before counting calories, setting a weight goal or changing what you eat.",
        "Foods and grams suggested from a photo are estimates made by an AI model and can be wrong: check them, and never rely on them for allergies or intolerances.",
      ],
    },
    {
      heading: "No warranty, and the limits of our liability",
      blocks: [
        "We work to keep MuW running and its routes good, but the app is provided as it is: we do not promise that it is always available or free of errors, that a route can be completed, or that its measures are exact.",
        "As far as the law allows, we are not liable for damage that comes from the use of the app or of its routes. Nothing in these terms limits a liability that the law does not allow to limit, or the rights you have as a consumer.",
      ],
    },
    {
      heading: "Advertising",
      blocks: [
        "MuW shows posts of its own, marked «Ad · Affiliate links», with links to shops (MuW Style). If you buy through one of these links, the shop pays MuW a commission; the price for you does not change. The sale is between you and the shop: MuW does not sell these products and does not answer for their price, availability, delivery or returns. The photos of these posts are made with AI and say so: the people in them do not exist, and the items shown are similar to the products, not the products themselves. You can hide these posts from the Feed in «Settings». MuW shows no other advertising.",
        "The links members add to the items on their posts are theirs: MuW earns nothing from them and does not answer for the products or the shops. If a brand pays you or gives you what you tag, say so in the post's description.",
      ],
    },
    {
      heading: "Services of others",
      blocks: [
        {
          bullets: [
            "The maps come from OpenFreeMap and from the data of OpenStreetMap (© OpenStreetMap contributors).",
            'The 3D animals in the video come from Quaternius (CC0); the elephant is "Elephant Anim" by Shivoahm and SahuAvdhesh on Sketchfab (CC BY 4.0), animated and adapted by MuW.',
            "Places are searched with Geoapify.",
            "The weather of posts and ski resorts comes from MET Norway (CC BY 4.0).",
            "If you connect Strava, the runs you send there follow Strava's own terms and privacy settings.",
            "A picture you share leaves through the phone's share sheet: the app that receives it has its own terms.",
            "The link of a tagged item opens the shop's site in your browser: the shop has its own terms.",
          ],
        },
      ],
    },
    {
      heading: "Changes",
      blocks: [
        "We may change the app, and add or remove what it does. When we change these terms we change the date at the top; if a change is important we will make it known before it applies.",
      ],
    },
    {
      heading: "Closing the account",
      blocks: [
        "You can stop using MuW and delete your account at any time: «Privacy» says what is deleted and when. We may suspend or close an account that goes against these terms.",
      ],
    },
    {
      heading: "Governing law",
      blocks: [
        "These terms are governed by [governing law]. If you are a consumer, you keep the protections that the law of the country where you live does not allow to set aside.",
      ],
    },
    {
      heading: "Contact",
      blocks: ["[name] · [contact email]"],
    },
  ],
};

const privacy: AboutDocument = {
  title: "Privacy policy",
  draft: false,
  updated: PRIVACY_UPDATED,
  sections: [
    {
      heading: "Who is responsible for your data",
      blocks: [
        "The controller of your personal data is Luca Pallaoro. For anything about your data, write to muw2610@gmail.com.",
        "This text says which data MuW handles, why, where it is kept and for how long, and what you can do about it.",
      ],
    },
    {
      heading: "Without an account",
      blocks: [
        "You can draw routes, explore and run without an account. The run itself does not leave the phone then. What still leaves the phone is under «Routes you ask for», «Your position» and «Others who receive data».",
      ],
    },
    {
      heading: "Your account",
      blocks: [
        {
          bullets: [
            "Your email address and your username, to let you in and to tell the accounts apart.",
            "Your password, kept only as a hash (Argon2id): we never keep or see the password itself.",
            "The day you signed up and when you confirmed that you are at least 16.",
            "The session of each phone you logged in from: the phone keeps a token in its secure storage, the server keeps only a hash of it. A session ends 90 days after its last use, or when you log out.",
            "Your three notification choices in «Settings»: «Email notifications» and «Push notifications», off until you turn them on, and «Email when I'm away», on until you turn it off. With push on, your phone's push token, whether it is an iPhone or Android and the app's language, to send you notifications through Expo's push service, which hands them to Apple or Google. A notification says who did what, with the beginning of a comment. The token goes when you turn push off, log out or delete your account.",
            "The bell's list: who did what, on which post, challenge or group run, and whether you have read it, as the push notifications tell you, even with push off. Only you see it. Each line is kept 90 days; what is no longer true, such as a reaction taken back or a post you no longer see, does not show.",
            "The app's language when you signed up, to write our emails in it.",
          ],
        },
        "Your email address is never shown to the other members.",
      ],
    },
    {
      heading: "Emails from MuW",
      blocks: [
        {
          bullets: [
            "With «Email notifications» on, one email a day at most, only on days with news: the follow requests, accepted requests, new followers, reactions, comments and tags of the day, as the push notifications say them. Until it is sent our server keeps who did what and on which post, for at most 7 days; what is no longer true when it is written is left out.",
            "«Email when I'm away»: if you do not open MuW for 2 weeks, one email with how many new drawings there are from the people you follow, with up to three of their usernames, or else in the Feed. One per absence: the next only after you are back and away again. It is on for every member, those who signed up before this text too; you can say no at sign-up, in «Settings» or with the link in the email.",
            "Each email has the link «Don't send me these emails», which turns that email off. We send them through Resend, from an address of getmuw.app.",
            "Emails your account needs, which no switch turns off: one to confirm your address when you sign up or change it, a notice to your old address when you change it, and a link to set a new password when you ask for one.",
          ],
        },
      ],
    },
    {
      heading: "Your phone number (optional)",
      blocks: [
        "You can add a phone number in «Settings». It is optional: the app works the same without it.",
        "It is private: only you see it. It is never on your profile, in the search or in any list. It is there so that friends who have your number in their phone's contacts can find your account (see «Friends from your contacts»).",
        "We do not check the number and we send no messages to it. You can remove it at any time from «Settings»; it is deleted with the account.",
      ],
    },
    {
      heading: "Friends from your contacts",
      blocks: [
        "In «Feed», «Find people to follow» leads to «Find friends in your contacts», which looks for the members whose number is in your phone's contacts. The app asks the phone for the contacts only when you tap it, and reads only their phone numbers: never names, emails or pictures.",
        "Each number leaves the phone coded: written with its country code and turned into a hash (SHA-256). Our server compares the codes with those of the numbers members added, answers with the members it found, and keeps nothing it received: not in the database, not in a log.",
        "A hash of a phone number is not a secret: whoever had the codes could find the numbers again by trying every possible number. That is why the real protection is that our server keeps none of them; they travel only over the encrypted connection.",
        "Your contacts' numbers are other people's data: they are compared once, to find accounts, and forgotten. To stop anyone from trying numbers one by one, the server counts the searches of each account in an hour, in memory only. Only members who added their number can be found, and never someone you blocked or who blocked you.",
      ],
    },
    {
      heading: "Your profile",
      blocks: [
        "Your username, your bio and your profile picture are what the other members see of you. The picture is kept as a small square image, without the data the camera adds to it. Anyone with an account can search the members by username.",
      ],
    },
    {
      heading: "Your runs and their GPS tracks",
      blocks: [
        "With an account, when you tap «Save» at the end of a run the whole run goes to our server: every position with its time and height, the pauses, the route you followed, distance, duration, a score of how closely the track follows the route (worked out by our server and not shown in the app) and the name of the place. With «Discard», nothing is sent.",
        "A saved run is private unless you choose otherwise: only your account sees it. An activity you add from a file, or a gym workout you write by hand, with the «+» of the Feed is the exception: it starts on «Everyone», which you see before «Save» and can change. Other members see on your profile the totals of all your saved runs, distance and elevation gain, and your personal bests, on foot and by bike, with the time and the date you set them: those of a private run too, which still does not open. It stays until you delete it from «My activities» or delete your account.",
        "If you choose «Show it», other members also see your VO₂ max on your profile. Until Apple Health comes in a later update, it is our estimate from your running bests of the last 12 months, worked out by our server. Turn it off in Settings and it disappears from your profile.",
        "A workout at the gym is saved with its exercises, sets and weights. Other members see on your profile your milestones at the gym (the figure, the exercise and your best set), counted from the workouts you record with MuW, private ones too, but never the workout. If the post of a workout is for everyone and shows its exercises, your best set of the month in each exercise may appear, with your username, on that exercise's monthly leaderboard, which other members see. Hide the post's exercises, or make it private, and it leaves the leaderboard.",
        "Your gym plans (their names, days, exercises and target values) are kept on your phone and on your account, and they are deleted with your account. Only you see them, unless you share one in the Feed: the post is a copy of the plan as it was when you posted it, with its name, goal, days, weeks, exercises and weights. Whoever sees the post can copy the plan into their own plans. Changing or deleting your plan does not change the post; deleting the post takes it off the Feed, while copies already made stay with whoever made them. The calendar of your workouts is seen only by you.",
        "Your stretching routines (their names, exercises and seconds) are kept on your phone and on your account, and they are deleted with your account. Only you see them, unless you post one in the Feed: the post is a copy of the routine as it was when you posted it. Whoever sees the post can do it or save a copy in their own routines. Changing or deleting your routine does not change the post; deleting the post takes it off the Feed, while copies already made stay with whoever made them.",
        "A Prevention routine is posted to the Feed when you finish it, unless you turn «Post to Feed» off. The post shows the body area, the exercises and how long it took to the people who can see your posts. With the switch off, the routine stays on your phone only.",
        "If you add a past activity from a file, we keep its track and times like a run recorded with MuW. We do not keep the file.",
        "If you add a gym workout written by hand, we keep its day, time, duration, exercises, sets and weights like a workout recorded with MuW.",
        "A stretching session is saved with its routine, its length and how many exercises you did, on its own or inside the workout at the gym it followed.",
        "A post with «Photos only» has no track, no place and no times. Its photos go to our server resized, without the data your phone adds, such as where and when they were taken. They are seen, with the title, the description and the people you tag, by «Everyone» or by your «Followers»: there is no «Only me». The choice starts from your last post, or on «Everyone», and you see it before «Post». The post stays until you delete it or your account.",
        "A run often starts and ends at your door. This is why a run becomes visible to the other members only when «Everyone» or «Followers» is chosen under «Who can see it» when you save it, and then they see the whole track, start and end included, with the title you gave it, and without times, pauses or the planned route, except in a «Together» video (below). Your choice is kept on this phone for your next run: it starts from the last one you saved, you see it before «Save», and you can change it. An activity added from a file in «My activities» starts on «Only me»; one added from a file, or a gym workout written by hand, with the «+» of the Feed starts on «Everyone», and you can change it before «Save».",
        "If someone tags you in the post of a run and you recorded that same run at the same time, and your run is visible to them, they can put your track in a «Together» video. Your line moves at your real pace, with your pauses, from the first start to the last finish: whoever sees the video sees how fast you went, but not the time of day or the date. Make your run «Only me» and it can no longer be used; a video already made stays as it is.",
        "Whoever can see one of your runs can also follow it with «Start» and save that same track as a GPX file, without times.",
        "A post for «Everyone» can also be opened with a link. You, or any member who sees the post, can share its link, and whoever has the link sees the drawing on the map, your username, the title, the sport and the distance on a web page, even without MuW: never your photos, the comments or your times. Search engines are asked not to list these pages. Turn off «Links to my posts» in Settings and no link to your posts works any more. A post for «Followers» or «Only me» never has a link.",
        "If you turn on «Public gallery» in Settings and confirm that you are 18 or older, your posts for «Everyone» that draw a shape, a word or a picture can appear in the MuW gallery at getmuw.app/gallery, a public web page that search engines can list. The gallery shows only the drawn line, without a map, without its first and last 300 metres and without any coordinates, with your username, what it draws, the sport and the distance: never your title, photos, description, comments, place, date or times. The line keeps its real shape, so someone who knows the area may recognise the streets, and someone who watches the gallery may see when a drawing first appears. Words, photos and hand drawings appear only after the person who runs MuW has looked at them. We do this with your consent: remove a post with «Remove from gallery» in its «…» menu, or turn the setting off, and it leaves the gallery within 10 minutes. A post for «Followers» or «Only me», a hidden or a deleted post never appears there. Search engines are asked not to keep copies, but may still show an old result for a while.",
        "Any member who can see one of your posts, «Everyone» or «Followers», can make a photo of their own with your drawing on top, your username, the distance and the time, and share it outside MuW. The photo is made on their phone and never reaches us; once shared, it follows the rules of the app that receives it. Turn off «Photos of my activities» in Settings and no one else can make one from your posts any more; photos already shared stay where they were sent.",
        "A photo you publish can have the drawing of your run inside the picture. It is the same drawing the Feed shows.",
        "For a day of skiing, our server compares the saved track with the lifts and pistes of OpenStreetMap, which it keeps itself, to write which ones you took and how many times. The names show on the post, for whoever can see it. Nothing goes to another service.",
        "On the photos you publish you can tag the items you are wearing: what each one is, its brand and, if you like, its model and a link to a shop. Whoever sees the photo sees them. If the run goes back to «Only me», they leave our server with its photos and stay on this phone.",
        "You can add your gear: shoes, a bike, skis, a helmet, anything you use. For each item we keep its kind, brand, model, the name you give it, the month you bought it, your note and its photo. The photo is kept resized, without the data your phone adds to it, such as where and when it was taken. The activities you choose for an item add their distance and time to its totals, which our server counts from your saved activities. Other members see your gear on your profile, with its totals, notes and photos, unless you turn on «Hide from profile» for an item. The sports you choose for an item and its limit are seen only by you. Your gear is deleted with your account.",
        "A paragliding flight you save counts, without your name, in the history of the takeoff you left from, on the map of takeoffs: how many flights and how many different pilots, month by month and today. Our server works this out from the takeoff point of the saved flight, even when the flight is private, and shows these numbers only when there are at least three different pilots. Your name and your flight appear in the takeoff's records (the longest flight, the highest, the farthest) only if the flight's post is visible to everyone. While you share a flight live, the takeoff shows that someone is in the air, without your name; your link appears there only if you already share with everyone in the Feed. The takeoffs and landings come from OpenStreetMap.",
        "The map of spots for sailing, windsurfing, kitesurfing and surfing shows places from OpenStreetMap. When you open a spot, our server counts how many of your own outings started near it; only you see that number, and it is not kept.",
        "When you share a paragliding flight in the Feed, the post also carries numbers worked out on your phone: the XC score, the highest altitude, the best climb, and the climb and sink along the flight, which colour its line. Anyone who can see the post sees them, as they see its distance and time.",
        "For a day of skiing, the app sends our server your position rounded to about 1 km to find the nearest resort; the server asks MET Norway for the weather with the resort's position, never yours. The resort, snow and gear you add show on the post, for whoever can see it, and the snow also counts, without your name, in the resort's snow of the day.",
        "The rating and the après-ski you give a day of skiing stay on this phone. Turn on «Share rating and après-ski» on that day and they go to our server, to count in the evenings' leaderboard: you see yourself and the people you follow, only on the days whose post you can see. Whoever follows you and can see that day's post sees, with your username, your evenings of après-ski and your average rating, as totals, never day by day. Turn it off, delete the day or your account, and the server forgets them.",
        "When you save an activity outdoors within 3 hours of its end, our server sends MET Norway its starting point, rounded to about 1 km, to ask for the weather of that hour; MET Norway does not get your name. The weather (temperature, sky and wind) shows on the post, for whoever can see it.",
        "When you start a round of golf, our server asks OpenStreetMap (Overpass) for the golf courses within about a kilometre of where you are, with their holes, pars and greens, to show you the par and the distance to the green. OpenStreetMap only receives the box of the area, never who you are or your exact spot; the answer stays on our server for 30 days and is the same for anyone playing there. Your phone works out the distance to the green, not our server. The round (holes, strokes, putts, the course's name) is saved with the activity in your account and goes when you delete it.",
        "When you record a game of basketball or tennis outdoors, at the end our server asks OpenStreetMap (Overpass) for the basketball, tennis and padel courts within about a kilometre of where you played, to draw where you were on the court. OpenStreetMap only receives the box of the area, never who you are or your exact spot; the answer stays on our server for 30 days and is the same for anyone playing there. If OpenStreetMap does not have your court, you can tap two of its corners on the map. The court (its four corners) and the time spent in each zone are saved with the match in your account, seen by anyone who can see the post, like the track, and go when you delete it.",
      ],
    },
    {
      heading: "Favorites, comments, reactions and follows",
      blocks: [
        {
          bullets: [
            "A route you keep in «Favorites» is stored whole, with its line, which often starts near your home. Only your account sees it, until you remove it or delete the account.",
            "Your comments, replies and reactions under a drawing are seen by the members who see that drawing. A reaction to a comment is shown to them only as a number; the member who wrote that comment reads, in the bell, that it was you. You can delete your own comments and replies, and take back a reaction.",
            "Who you follow, who follows you and the requests to follow are kept with your account.",
            "With «Approve followers» off, any member can follow you at once, without a request, and from then on sees your «Followers» posts. Turn it on in «Settings» and every new request waits for your yes.",
          ],
        },
      ],
    },
    {
      heading: "Private messages",
      blocks: [
        "Your private messages are kept on our server: who wrote, to whom, the text and when, and for each of the two whether they accepted the conversation, when they last read it and up to when they deleted it from their view. They are not end-to-end encrypted. In the app only the two members of a conversation see it, and nobody is told whether a message was read. We keep them to give you the service you ask for (contract).",
        "A message can carry a photo, a video or a drawing. A photo is kept resized, without the data your phone adds to it, such as where and when it was taken. A video is kept as your phone sends it, without the place it was shot, and is deleted 30 days after it was sent, or earlier, oldest first, when our space for videos is full. A drawing is a copy of the route and arrives whole, with its start: a run you send, as in the Feed, as well as a route you plan. Photos and videos are not end-to-end encrypted, are not in our backup copies, and are deleted with their message, the conversation or your account. When you report a message, the person who runs MuW sees its photo, video or drawing too.",
        "A message to someone who does not follow you arrives as a request; the first message of a request goes through the same word filter as comments.",
        "You can delete your own messages, for both of you. Deleting a conversation takes it out of your view; a message that neither of you sees any more is deleted. A block deletes the conversation; deleting your account deletes all your conversations, with the messages of both.",
        "When you report a message, the email to the person who runs MuW holds that message only, never the rest of the conversation. With push on, the notification of a message carries its beginning, through Expo's push service and Apple or Google, as for comments.",
      ],
    },
    {
      heading: "Reports",
      blocks: [
        "When you report a drawing, a tagged item, an item of gear, a comment, a profile, a group run or a group, we keep who reported what, the reason and when. The person who runs MuW receives it by email and may hide what was reported from the other members. Nothing is deleted, and its author still sees it. Your report is never shown to the author.",
      ],
    },
    {
      heading: "Group runs",
      blocks: [
        "If you create a group run or say you're going, members who can see it see your name, your photo and that you're going. We delete your group runs and your answers when you delete your account.",
      ],
    },
    {
      heading: "Groups",
      blocks: [
        "If you create or join a group, its members see your name, your photo, your role in the group and your posts in its sports that they can already see. Who is not a member sees only how many members it has. The group's admins see who asked to join and who was invited. Your groups appear on your profile only to you. We delete your groups, memberships, requests and invites when you delete your account; a group you run passes to another member first.",
        "If you plan an outing of a group without a route, its members see the meeting point exactly where you place it on the map and the «Destination» you write; in a public group, if you choose «Everyone», anyone on MuW sees them.",
        "A group's chat is kept on our server: who wrote, in which group, the text, the photo if there is one, and when, and for each member up to when they read it. It is not end-to-end encrypted. Only the group's members see it, and only the messages written since they joined; nobody is told whether a message was read. Two members kept apart by a block do not see each other's messages. Every text goes through the same word filter as comments. A photo is kept as in private messages: resized, without the data your phone adds to it, and not in our backup copies. Who leaves the group, or is taken out, no longer reads the chat; their messages stay with their name.",
        "You can delete your own messages, and the group's admins and co-admins can delete anyone's, for everyone. When you report a message, the email to the person who runs MuW holds that message only, with its photo. With push on, the notification of a message carries who wrote it, the group and the beginning of the text, through Expo's push service and Apple or Google, as for comments. We delete your messages and their photos when you delete your account, and the whole chat when the group is deleted.",
        "If you take part in a group shape, the group's members see its route and which piece you hold or finished, with your name and photo. They never see your recorded track, your times or your pace. If a member shares the finished shape in the Feed, people outside the group see the shape and how many members drew it, not your name. When you delete your account, we remove your name and photo from your pieces: a shape you started and a piece you drew stay with the group, without your name. We delete the whole shape when the group is deleted.",
        "If you add one of your activities to a group outing («Who was there»), the members of that group see your name, your photo and the activity's sport, distance and line on the outing's map, even if the activity is private; never your times, pace or heart rate. You can remove it at any time. We remove it when you leave the group, when you delete the activity and when you delete your account.",
      ],
    },
    {
      heading: "Live yoga classes",
      blocks: [
        "Live yoga classes are for adults (18+). A teacher who wants to hold them sends the person who runs MuW, by email, an identity document, a teacher certificate and proof of insurance. We check them and do not keep them: our server keeps only the day they were checked and the two lines the teacher writes about themselves. Everyone signed in to MuW sees a teacher's classes with their name, their photo and those two lines.",
        "If you book a class, the teacher sees your name and your photo, never your email or your phone number. The link to the teacher's video call goes only to those who booked, from 15 minutes before the start. The class takes place on the teacher's own video call, not in MuW: neither MuW nor the teacher records it, and the privacy policy of that video call service applies. When you delete your account, we delete your classes and your bookings.",
      ],
    },
    {
      heading: "Feedback",
      blocks: [
        "When you write to us from «Send feedback» in «Settings», we keep your message, the app's version, your phone's system (iOS or Android) and when you sent it. The person who runs MuW receives it by email with your username and email address, to read it and, if needed, to answer you by email. It is never shown to the other members. When you delete your account, your messages are deleted from our server with it.",
      ],
    },
    {
      heading: "The shape game",
      blocks: [
        "With an account, our server works out from your saved runs on foot how many kilometres count for the game, your best times over distances from 400 m to 50 km, and the shapes you collected. Only you see your collection and your best times. The game's prizes (editions, frames, titles and badges) are seen only by you, until you choose to show a frame, a title or up to 3 badges on your profile: from then on, whoever can see your profile sees them. Nothing is shown unless you choose it, and you can take them off whenever you like. For the personal challenges the app also sends, with each run, the difference between the phone's clock and UTC (the time zone, for example +1 hour), never the place: it is used to count the runs made before 8, in the evening or at the weekend, and the weeks by your own time. Only you see your personal challenges and your streak. If you join a team, its members see your username, your picture, the pieces of a challenge you took and the kilometres you gave to each, never your tracks, the times of your runs or where you ran. A team is found only with its code: it is never in a search. Deleting a run takes its kilometres out of the count, and the shapes you already collected stay. When you delete your account, your game data is deleted with it; in a team's challenges the pieces you ran stay for the others, without your name.",
      ],
    },
    {
      heading: "Routes you ask for",
      blocks: [
        "To draw a route the app sends our server the start, the shape or the word and the distance. When the phone has the offline map of the area it draws the route by itself.",
        "The routes our engine draws stay on our server without who asked for them, to answer at once whoever asks for the same drawing nearby and to suggest them; we count how many runs and favorites follow each. A route starts where it was asked from, often near someone's home, but never says who asked for it or ran it.",
        "The offline maps come from our server: the one around you and, ahead of time, those of towns nearby. To cap these downloads the server counts them, per day, by an anonymous number the app makes for the phone; the count is kept in memory only.",
        "Words that describe a shape are read on our server and are not sent to an outside AI service.",
        "A photo you choose for a drawing goes to our server once, to find its outline: the server does not save it and does not log it.",
        "A figure you draw with your finger, or the outline of your photo, goes to our server once, as the route you ask for: the server does not keep it.",
        "To make the search better we keep an event for each search and for a few uses of the app (a route chosen, a GPX file exported, a run scored): the text in lower case, at most 200 characters, with emails and long numbers hidden; positions only as squares of about 1 km; nothing that says who you are or which phone it was. These events are kept without a time limit.",
      ],
    },
    {
      heading: "Your position",
      blocks: [
        "The phone's position is used on the phone, to start a route where you are and to follow your run. It goes to our server exactly as it is as the start of a route you ask for, as the start of the shapes the app prepares for you nearby when the phone cannot draw them itself, and inside a run you save. Off the route of a run, when the phone cannot find the way back to it by itself, it goes there exactly as it is with the stretch of the route ahead, to find that way on the streets: the server does not keep them. It goes rounded to about 1 km to find the offline map around you, paragliding landings nearby, the wind aloft for a flight and the wind on the water, recommended routes, towns, drawings, group runs and groups nearby, and to put the places near you first in a search; rounded like this it is not kept with your account. Our server downloads the wind from DWD and ECMWF for whole areas, never with your location. When you share an activity live, your exact position goes to our server and to whoever has the link, as described under «Sharing live».",
        "On iPhone, during a run you started, the app keeps following your position also with the phone locked or another app open, until you stop the run; the iPhone shows it with a blue mark at the top of the screen. MuW asks for the position only while you use the app, never «Always».",
        "Like any internet service, our server sees the internet (IP) address a request comes from while it answers it. The server's log does not write positions, and the database holds no IP addresses.",
        "A register of the route requests, with their start, exists to reproduce a defect. It is off on our server; switched on, it holds at most 10 MB, then the oldest lines are lost.",
      ],
    },
    {
      heading: "Sharing live",
      blocks: [
        "During an activity you can tap «Share live» to create a link. While you share, our server receives every 15 seconds your exact position with its time, the activity's numbers (distance, time, pace or speed, elevation gain, calories) and your heart rate when a watch sends it. Anyone who has the link can see them on a page of getmuw.app, without an account: you choose whom you send it to, and whoever has it can pass it on. The link is random and cannot be guessed; our server keeps only a hash of it. It stops working one hour after the activity ends, at most 24 hours after it started, or as soon as you stop sharing; then the positions and the heart rate are deleted. Your heart rate is health data: it is shared only after you have read it on the screen that comes before the link. The map on that page comes from OpenFreeMap, which sees the internet (IP) address of whoever opens it, but not the link or your position. Sharing needs an account; deleting the account deletes its shares.",
      ],
    },
    {
      heading: "This website",
      blocks: [
        "getmuw.app sets no cookies and has no statistics and no ads. Like any website, our server sees the internet (IP) address of whoever opens a page, to send it, and keeps no log of visits: only technical error lines may hold an address, kept in the server's system log until it is cleared. The pages of a live share and of a post load their map from OpenFreeMap, which sees that address too, but not who you are.",
      ],
    },
    {
      heading: "Advertising",
      blocks: [
        "MuW shows its own Style posts with links to shops, marked «Ad · Affiliate links». MuW uses no advertising network, and the app never asks to track you across other apps. When you open a product or tap «Shop», our server only adds one to that day's count for that product: it does not know who you are or which phone it was. «Shop» opens the shop's site in your browser through the link of our affiliate network, Awin: from there Awin and the shop record the click and any purchase, with their cookies and under their own privacy policies, so that MuW can be paid its commission. From them MuW receives only totals of clicks, sales and commissions, never who you are.",
        "The same count, by day and without knowing who you are, applies to the items members tag on their posts: whoever tagged an item sees how many times it was opened and how many times someone went to the shop, never who. A member's link goes straight to the shop, without Awin: from there the shop records the visit with its cookies, under its own privacy policy.",
      ],
    },
    {
      heading: "Strava",
      blocks: [
        "A run goes to Strava only when you ask for it, and only after you connected your Strava profile. While it is connected, our server keeps your Strava name and the keys Strava gave us for your profile. We then send Strava the track with its times, the name and one line of description. We ask Strava only for the permission to add activities, never to read yours. On Strava the activity follows your Strava privacy settings, not MuW's.",
      ],
    },
    {
      heading: "The MuW app on Apple Watch",
      blocks: [
        "With the MuW app on Apple Watch, during a workout you start the watch records your position, your heart rate and your active calories, and saves the workout in Apple Health on the watch.",
        "The phone sends the watch the routes you choose («Send to watch» and your favorites). At the end of a workout the watch sends the phone its track, which stays there until you save it or discard it: a run you save goes to our server as described under «Your runs and their GPS tracks».",
        "During a run the watch sends the phone your heart rate, to show it on the run's screen: it does not reach our server. The watch asks for your position only during a workout.",
      ],
    },
    {
      heading: "Nutrition",
      blocks: [
        "«Nutrition» is a diary you keep for yourself. The foods you add, your weekly plan, what you write that you ate each day, the water you log, your daily target, the reason you gave for using it, the calories you correct by hand, your weigh-ins, your body measurements, your goal weight and your milestones are kept on your phone only: they do not reach our server, and nobody else sees them unless you send them yourself with «Send to my dietitian». The «Calorie balance» on your profile is worked out on your phone and shown only to you.",
        "To estimate the energy you use, MuW counts on your phone the activities of your account and the body data you entered in «Settings». If you ask for it, MuW also works out on your phone, from the same data and a public formula, an estimate of a daily calorie target: only a demonstration, never shown to people under 18. Every number is an estimate: MuW is not made by health professionals and does not provide diets or medical advice. Your latest weigh-in also becomes your weight in «Settings». Your weigh-ins, body measurements, goal weight and milestones belong to the account signed in on the phone: another account on the same phone does not see them, and they are deleted from this phone when you delete the account in the app. Weight goals are never offered to people under 18.",
        "This data was never on our server, so logging out or deleting your account does not delete it, except your weigh-ins, body measurements, goal weight and milestones, which are deleted when you delete the account: the rest stays on your phone until you remove it there or uninstall the app.",
        "If you add food from a photo, the photo is sent to our server with your account, so that an AI model running there can suggest the foods and grams in it. The server keeps the photo only while it reads it: it is not saved, not copied to backups and not used to train models, and no other company receives it. The list of foods found waits in the server's memory until your phone collects it, for 30 minutes at most, and is then deleted. To apply the daily limit we count the photos you send each day, a count that starts again every day; our log keeps how long each reading took and how many foods it found, without your account: never the photo or the foods. With push on, a notification tells you the list is ready, through Expo's push service and Apple or Google: it never names the foods. The photo and the foods you confirm stay on your phone, in your diary, until you remove them.",
        "A recipe you write in «Nutrition» stays on your phone, with its photos, until you publish it. When you publish it, it goes to our server: its name, category, servings, times, the language it is written in, ingredients, steps and photos. The photos are kept resized, without the data your phone adds to them, such as where and when they were taken. Every member sees it, with your username and your profile picture: in the Feed, in «Community recipes», on your profile and in the chats where someone sends it. There is no «Followers» or «Only me». The first time you publish a recipe you accept the recipe rules: we keep the day you did on your account. Deleting the recipe or your account deletes it and its photos from our server. Whoever sees your recipe can save a copy among their own: the copy stays on their phone, with your username, even after you delete the recipe.",
      ],
    },
    {
      heading: "Apple Health and Health Connect",
      blocks: [
        "Once you turn on «Save to Apple Health» (iPhone) or «Save to Health Connect» (Android), every activity you save is also written there, on your phone: the sport, when it started and ended, the distance, the route and, for a run, the estimated active calories. If at the end of a swim in a pool or a workout at the gym you tap «Add heart rate from Apple Health», MuW reads the heart rate your watch recorded during that activity, and nothing else; after that first tap it reads it at the end of each swim and workout. Its average and maximum stay with the activity on our server and show in its post, unless you turn off «Show heart rate»; the time in each zone stays on your phone. During a match indoors (football, five-a-side, basketball, tennis or padel with «Indoors» on), at the end MuW reads from Apple Health the walking and running distance your phone or watch recorded in that time, only its total, and the heart rate your watch recorded in that time, whose average and maximum are kept as above. It stays with the match on our server as its estimated distance and shows in its post. Without the permission, the match has only its time. None of your health data reaches any advertising. You can stop it in the Health app or in Health Connect. What is already there stays until you delete it there, also when you delete the run or your account.",
        "Once you tap «Show my sleep from Apple Health», MuW reads your sleep from Apple Health (the time asleep and the sleep stages) on your phone and works out a sleep score there. Nothing of it reaches our server until you publish it: with «Share» on your profile, with «Publish» as a post of its own, or with «Sleep last night» in the post of an activity. Then the score, the hours slept, the stages and the day are kept on our server and seen by whoever can see your profile or that post, until you stop sharing, remove the post or delete your account. Never the hour you went to bed or woke up.",
        "If you add a past activity «From Apple Health», MuW reads on your phone the workouts other apps saved there, with their routes. Only the workout you choose reaches our server: when you pick it, a code made from its start time and place, to tell whether it is already among your activities; when you save it, its route and times, which we keep like a run recorded with MuW. None of it reaches any advertising.",
        "When you open Feed, MuW also looks on your phone for new workouts with a route that other apps saved in Apple Health, to propose them. Nothing of them leaves your phone until you add one.",
      ],
    },
    {
      heading: "Your phone's calendar",
      blocks: [
        "Once you turn on «Add to calendar», MuW creates a calendar called «MuW» on your phone and writes there the days of your plans and the activities you saved: the sport, the name of the workout, when it started and ended, and the distance. Nothing new goes to our server. MuW uses only that calendar: it does not read or change your other events. If your phone keeps its calendars in iCloud, Google or another account, the «MuW» calendar goes there too and follows that account's rules. «Remove everything from the calendar» deletes the calendar and all its events.",
      ],
    },
    {
      heading: "Ready today?",
      blocks: [
        "«Ready today?» reads on your phone your workouts, your sleep, what you write in the «Nutrition» diary, how you feel in the morning and the FTP you write for the bike, to give you a suggestion each day. All of it stays on your phone: MuW does not send it to its server.",
      ],
    },
    {
      heading: "Others who receive data",
      blocks: [
        {
          bullets: [
            "Hetzner hosts our server and its backups, in Germany.",
            "Geoapify receives the searches for places, for the towns near you and for the places of a themed route, with the position rounded to about 1 km, and, to name the place of a saved run, its start rounded the same way: never your door, the run or who you are. If our server does not answer, a place search goes to Photon (komoot) instead.",
            "OpenFreeMap serves the map: like any map service, it sees which area you look at.",
            "The hills of the 3D map, and of a video in the «3D» style, come from the Terrain Tiles kept on Amazon Web Services: like any map service, it sees which area you look at.",
            "Apple on an iPhone, or Google on Android, through the phone's own address service, receives the position «Draw» starts from, to write the name of its street. MuW sends it nothing else and does not keep the name.",
            "Wikimedia serves our server the photos of towns: it sees which town, not who asked.",
            "With the «Satellite» map Esri serves the images, and with the «3D» map Amazon Web Services serves the heights: like any map service, they see which area you look at.",
            "The Overpass services of OpenStreetMap data (overpass-api.de and, when it does not answer, overpass.private.coffee) are asked by our server for the map of an area it does not have yet: they see which area, not who asked.",
            "For a snowshoe route our server asks Amazon Web Services for the heights of an area it does not have yet: it sees which area, not who asked.",
            "unpkg serves the library for the 3D animals in the video, when you make one.",
            "Expo serves the app's updates.",
            "Google Ireland Limited (Firebase Cloud Messaging), to deliver push notifications to Android phones. When you turn push on, the app asks Firebase for a registration token for your phone; Expo's push service hands each notification (who did what, and the beginning of a comment) to Google, which delivers it to your phone. Google sees the token and the content of each notification, not your account or your position. The token is dropped from our server when you turn push off, log out or delete your account; the one on the phone goes when you uninstall the app.",
            "Resend, in the United States, sends MuW's emails: your email address with the email itself. For a report it carries to the person who runs MuW what was reported, its text, the reason, and the usernames of who reported it and who wrote it. For «Send feedback» it carries your message, your username and your email address.",
            "Google, with its Web Risk service, receives from our server parts of the fingerprint (hash) of some links that members add to their items, to check that they do not lead to dangerous sites: never the whole link, nor who added it or who opens it.",
            "Open Food Facts receives the barcode you scan or type in «Nutrition», to find the product: it sees the barcode and, like any site, your IP address, never your account or your diary. The product it sends back is kept on your phone.",
            "Strava, as said above.",
          ],
        },
        "A picture or a video of your run made with «Share» is made on the phone and leaves it only through the share sheet, where you send it. The one exception is «Post to Feed» on a picture: it becomes a photo of your post, goes to our server like the other photos of the post, and is seen by whoever can see the post. The video shows the map around your run, start and end included.",
      ],
    },
    {
      heading: "Where your data is and for how long",
      blocks: [
        {
          bullets: [
            "On our server in Germany, for as long as you have the account.",
            "When you delete your account, everything that is yours is deleted at once: profile, picture, phone number, runs, drawings, favorites, comments, reactions, follows, game data and the news waiting for your email. The routes our engine drew stay: they say nothing about who asked for them.",
            "A backup of the database is made every night and kept for 13 days: a deleted account is out of every backup within 14 days.",
            "On your phone: the session, your choices (language, sport, lakes or sea), the offline maps, the runs still waiting to be sent and, with an account, the area your activities usually start from, to suggest lakes and the sea near it; it is deleted when you log out.",
            "On your phone only, also after you log out: what you write in «Nutrition» (except a recipe you publish) and the photos of your meals.",
          ],
        },
        "The connection between the app and our server is encrypted (HTTPS).",
      ],
    },
    {
      heading: "Why we may use your data",
      blocks: [
        {
          bullets: [
            "To give you the service you ask for (contract): your account, your profile, the routes you ask for, the runs, favorites, comments, reactions and follows you save, the emails of the notifications you turned on, and the shape game.",
            "Our legitimate interest in keeping MuW working, safe and better: the server's short logs, the counts that cap the map downloads, and the search events, which say nothing about who you are; the comparison of your contacts' numbers, which keeps none of them; the email when you are away, which you can refuse at sign-up, in «Settings» or in each email; the reports' emails, to keep MuW safe; the archive of drawn routes, which says nothing about who you are; the messages of «Send feedback», to read them and answer you.",
            "Your consent: the phone number you choose to add, the connection to Strava, saving your activities to Apple Health or Health Connect and reading your heart rate, your distance and, with «From Apple Health», your workouts and their routes from Apple Health. You can take a consent back at any time; what was done before stays lawful.",
            "A legal obligation, when a law asks us to keep or hand over data.",
          ],
        },
      ],
    },
    {
      heading: "Your rights",
      blocks: [
        "You can, at any time:",
        {
          bullets: [
            "see and correct your data: username, bio and picture in «Profile», email and phone number in «Settings»;",
            "delete a run from «My activities», a favorite, a comment, or the whole account from «Settings», «Delete account»;",
            "download a copy of your data from «Settings», «Download my data», or ask us to stop or limit a use of it;",
            "take back a consent you gave;",
            "turn off any email in «Settings» or with the link in it;",
            "complain to the data protection authority of your country (in Italy, the Garante per la protezione dei dati personali).",
          ],
        },
        "For anything you cannot do from the app, write to muw2610@gmail.com.",
      ],
    },
    {
      heading: "Children",
      blocks: [
        "MuW accounts are for people who are at least 16. If you believe someone younger has an account, write to us and we will delete it.",
      ],
    },
    {
      heading: "Changes to this text",
      blocks: [
        "When this text changes we change the date at the top; if a change is important we will make it known before it applies.",
      ],
    },
    {
      heading: "Contact",
      blocks: ["Luca Pallaoro · muw2610@gmail.com"],
    },
  ],
};

export const EN: AboutContent = { help, terms, privacy };
