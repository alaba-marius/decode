import { get } from '../core/storage.js';

const REF = get('referenceDate', Date.now());

// Story data — neutral placeholders (replaces original character-driven narrative)
export const STORY = {
  // Day 1: Initial setup
  day1: {
    // Lock screen - display notifications after language selection
    lockNotifs: [
      {
        id: 'unknown-number',
        app: 'messages',
        title: '+63 999 999 9999',
        body: 'Faster.',
        ago: '5 min ago',
        open: ['messages', 'unknown-number'],
      },
      {
        id: 'managernim',
        app: 'messages',
        title: 'managernim',
        body: 'REPLY ASAP XINYU',
        ago: '5 hrs ago',
        open: ['messages', 'managernim'],
      },
      {
        id: 'bff-4ever',
        app: 'messages',
        title: 'bff 4ever!!',
        body: 'baks????? kinakabahan ako sayo ha',
        ago: '10 hrs ago',
        open: ['messages', 'bff-4ever'],
      },
      {
        id: 'do-not-reply',
        app: 'messages',
        title: 'DO NOT REPLY',
        body: 'hey i\'m worried about you',
        ago: '8 hrs ago',
        open: ['messages', 'do-not-reply'],
      },
      {
        id: 'lover',
        app: 'messages',
        title: 'lover',
        body: 'text me back okay?',
        ago: '1d ago',
        open: ['messages', 'lover'],
      },
      {
        id: 'chaechae',
        app: 'messages',
        title: 'chaechae',
        body: 'I\'m sorry ate T_T',
        ago: '2d ago',
        open: ['messages', 'chaechae'],
      },
    ],
  },

  // App data for each simulated app
  apps: {
    messages: {
      threads: [
        { id: 1, name: 'lover', lastMsg: 'How\'s the new phone working out?', time: '09:00', unread: 0, avatar: 'avatar1' },
        { id: 2, name: 'bff 4ever!!', lastMsg: 'Photo shared: "Sunset at the park"', time: '14:20', unread: 0, avatar: 'avatar2' },
        { id: 3, name: 'managernim', lastMsg: 'Did you see the update?', time: '10:00', unread: 1, avatar: 'avatar3' },
        { id: 4, name: 'DO NOT REPLY', lastMsg: 'Thanks for the recommendation!', time: '16:00', unread: 0, avatar: 'avatar4' },
        { id: 5, name: 'Service Provider', lastMsg: 'Welcome to your new account', time: '07:30', unread: 0, avatar: 'avatar5', isSMS: true },
      ],
    },
    // Ref-compatible SMS conversations (nested messages + flow model)
    sms: [
      // +63 999 999 9999 — SMS, interactive flow (owner's Day 1 story)
      {
        id: 'unknown-number',
        with: '+63 999 999 9999',
        sms: true,
        hint: { text: '0525', afterFails: 1, delayMs: 2000 },
        messages: [
          { from: '+63 999 999 9999', text: 'Unlock it.', t: new Date(REF - 360000) }, // same day as "Faster.", 1 min earlier
          { from: '+63 999 999 9999', text: 'Faster.', t: new Date(REF - 300000) },
        ],
        unread: 0,
        node: 'start',
        flowRepliesDelivered: 0,
        queue: [],
        busy: false,
        field: '',
        avatar: null,
        avatarIcon: true,
        flow: {
          start: {
            replies: ["Help me, please."],
            options: [
              {
                label: "This isn't my phone",
                next: 'a2',
                followUps: [
                  { text: 'Hindi ako \'to.', delayMs: 1500 },
                  { text: 'This is not mine.', delayMs: 2000 },
                ],
              },
            ],
          },
          a2: {
            replies: ["She's murdered.", "Ikaw lang makakatulong sa'kin.", "And you know why."],
            options: [
              {
                label: "Who's this?",
                next: 'a3',
                followUps: [{ text: "Prank ba 'to?", delayMs: 600 }],
              },
            ],
          },
          a3: {
            replies: ['Xinyu is dead.', 'Please, tulungan mo ako.', "From now on, you're alive and you're her."],
            options: [
              { label: 'Okay.', next: 'a4' },
            ],
          },
          a4: {
            replies: ["I'll guide you so they won't get suspicious.", 'Stall time for me, please.'],
            options: [],
          },
        },
      },
      // managernim — iMessage conversation
      {
        id: 'managernim',
        with: 'managernim',
        sms: false,
        messages: [
          { from: 'managernim', text: 'REPLY ASAP XINYU', t: new Date(REF - 18000000) }, // 5 hrs ago
        ],
        unread: 1,
        node: null,
        queue: [],
        busy: false,
        field: '',
        avatar: null,
        avatarIcon: true,
      },
      // bff 4ever!! — iMessage conversation
      {
        id: 'bff-4ever',
        with: 'bff 4ever!!',
        sms: false,
        messages: [
          { from: 'bff 4ever!!', text: 'baks????? kinakabahan ako sayo ha', t: new Date(REF - 36000000) }, // 10 hrs ago
        ],
        unread: 1,
        node: null,
        queue: [],
        busy: false,
        field: '',
        avatar: 'assets/images/nien-iMessage.jpg',
      },
      // DO NOT REPLY — iMessage conversation
      {
        id: 'do-not-reply',
        with: 'DO NOT REPLY',
        sms: false,
        messages: [
          { from: 'DO NOT REPLY', text: 'hey i\'m worried about you', t: new Date(REF - 28800000) }, // 8 hrs ago
        ],
        unread: 1,
        node: null,
        queue: [],
        busy: false,
        field: '',
        avatar: null,
        avatarIcon: true,
      },
      // lover — iMessage conversation
      {
        id: 'lover',
        with: 'lover',
        sms: false,
        messages: [
          { from: 'lover', text: 'text me back okay?', t: new Date(REF - 86400000) }, // 1d ago
        ],
        unread: 1,
        node: null,
        queue: [],
        busy: false,
        field: '',
        avatar: 'assets/images/sohyun-iMesage.jpg',
      },
      // chaechae — iMessage conversation
      {
        id: 'chaechae',
        with: 'chaechae',
        sms: false,
        messages: [
          { from: 'chaechae', text: 'I\'m sorry ate T_T', t: new Date(REF - 172800000) }, // 2d ago
        ],
        unread: 1,
        node: null,
        queue: [],
        busy: false,
        field: '',
        avatar: null,
        avatarIcon: true,
      },
    ],
    koneks: {
      rooms: [
        { id: 1, name: 'Group Chat', type: 'group', lastMsg: 'bff 4ever!!: Lunch at 1pm?', time: '12:00', unread: 3, avatar: 'group1' },
        { id: 2, name: 'lover', type: 'dm', lastMsg: 'Sent a voice message', time: '11:30', unread: 1, avatar: 'avatar1' },
        { id: 3, name: 'DO NOT REPLY', type: 'dm', lastMsg: 'You: Thanks for the recommendation!', time: '16:00', unread: 0, avatar: 'avatar4' },
        { id: 4, name: 'Work Channel', type: 'channel', lastMsg: 'Announcement: Policy update', time: '09:00', unread: 0, avatar: 'work1' },
      ],
    },
    // Apple Home app (js/apps/home.js). All values below are PLACEHOLDERS: edit them to match the story.
    home: {
      name: 'Home',
      thermostat: { name: 'Thermostat', room: 'Living Room', temp: 16, target: 16, mode: 'Cooling', humidity: 41 },
      camera: {
        name: 'Living Room Camera',
        room: 'Living Room',
        liveShadow: true, // true = the silhouette also drifts through the LIVE picture every few seconds
        // shadowAt/shadowDur are in seconds inside the clip; shadowAt: null = no shadow in that clip
        clips: [
          { id: 'c1', label: 'Person Detected', time: '3:12 AM', length: 8, shadowAt: 2.5, shadowDur: 1.9 },
          { id: 'c2', label: 'Motion Detected', time: '1:47 AM', length: 8, shadowAt: null },
        ],
      },
      devices: [
        { id: 'door', type: 'lock', name: 'Front Door', room: 'Entrance', state: 'Unlocked' },
        { id: 'lights', type: 'light', name: 'Ceiling Light', room: 'Living Room', state: 'Off' },
        { id: 'motion', type: 'motion', name: 'Motion Sensor', room: 'Living Room', state: 'Motion Detected' },
      ],
      activity: [
        { time: '3:12 AM', text: 'Living Room Camera detected a person', clip: 'c1' },
        { time: '3:02 AM', text: 'Front Door was unlocked' },
        { time: '1:47 AM', text: 'Living Room Camera detected motion', clip: 'c2' },
        { time: '11:40 PM', text: 'Thermostat set to 16°' },
      ],
    },
    konek: {
      title: 'Konek',
      // Chat list rows, newest first. avatar: an image path, or null for the default silhouette.
      chats: [
        {
          id: 'placeholder', name: 'Placeholder', preview: 'Placeholder last message', time: '10h ago', avatar: null,
          // Messages from the contact, oldest first. Each is either
          //   { type: 'sticker', time, src }                       (src: image path, or null for a sample sticker)
          //   { quote: { title, text } | null, bubbles: [...], time }   (time shows under the last bubble)
          messages: [
            { type: 'sticker', time: '8:49 PM', src: null },
            { quote: { title: 'You replied', text: 'Placeholder quoted message' }, bubbles: ['Placeholder message one'], time: '8:49 PM' },
            { quote: { title: 'You replied', text: 'A longer placeholder quote' }, bubbles: ['Placeholder reply'], time: '8:50 PM' },
            { quote: null, bubbles: ['Placeholder text that wraps to two lines'], time: '8:50 PM' },
            { quote: null, bubbles: ['Placeholder short', 'Placeholder last message'], time: '8:52 PM' },
          ],
        },
      ],
    },
    // Maps app (js/apps/maps.js). The map is an Apple Maps screenshot of the area around Modhaus (Dosan-daero, Gangnam, Seoul)
    // that the player can drag. STORY RULE: the phone's location is permanently OFF (the player must never be able to locate or
    // track it), so there is no current-location dot, no favorites/recents, and the location arrow only shows the alert below.
    // images.dark / images.light = { src, width, height, focus } (size of the picture in pixels; focus = the spot it opens
    // centered on, here the ModHaus Entertainment label). The dark one is used in Dark Mode, the light one otherwise
    // (the light picture is the dark screenshot recolored; replace it with a real light Apple Maps screenshot if one is made).
    maps: {
      images: {
        dark: { src: 'assets/images/seoul-map-dark.jpg', width: 1752, height: 861, focus: { x: 1025, y: 425 } },
        light: { src: 'assets/images/seoul-map-light.jpg', width: 1752, height: 861, focus: { x: 1025, y: 425 } },
      },
      alertTitle: 'Turn On Location Services to Allow “Maps” to Determine Your Location',
    },
    // Instagram app (js/apps/instagram.js, app id 'momento'). PLACEHOLDER content until the author gives details.
    // me = the player's profile; users = the other accounts (stories row + Search tab); feed = Home posts;
    // comments = placeholder comments shown on every post; postInfo = optional per-post overrides for the
    // profile posts, keyed by photo number (e.g. 6: { caption, likes, commentCount }). The profile posts
    // themselves come from the photo library (pairs like 1, 1.1, 1.2 = one carousel post).
    instagram: {
      me: { username: 'xinyu.niverse', name: 'Xinyu', avatar: 'assets/images/avatar-Xinyu.jpg', bio: ['Placeholder bio', 'Second placeholder line'], followers: 115000, following: 187 },
      users: [
        { username: 'prkshyn', name: 'Sohyun', avatar: 'assets/images/sohyun-ig.jpg', followers: 1204, unseen: true },
        { username: 'niencolli', name: 'Nien', avatar: 'assets/images/nien-ig.jpg', followers: 980, unseen: true },
        { username: 'yooforever', name: 'Placeholder', avatar: null, followers: 640, unseen: true },
        { username: 'chaemomile', name: 'Placeholder', avatar: null, followers: 512, unseen: false },
        { username: 'ysy.zip', name: 'Placeholder', avatar: null, followers: 438, unseen: false },
      ],
      defaultCaption: 'Placeholder caption',
      feed: [
        { id: 'f1', user: 'prkshyn', caption: 'Placeholder caption', likes: 128, commentCount: 3, time: '2 hours ago' },
        { id: 'f2', user: 'niencolli', caption: 'Placeholder caption', likes: 96, commentCount: 3, time: '5 hours ago' },
        { id: 'f3', user: 'yooforever', caption: 'Placeholder caption', likes: 74, commentCount: 3, time: '8 hours ago' },
        { id: 'f4', user: 'chaemomile', caption: 'Placeholder caption', likes: 51, commentCount: 3, time: '1 day ago' },
        { id: 'f5', user: 'ysy.zip', caption: 'Placeholder caption', likes: 39, commentCount: 3, time: '2 days ago' },
      ],
      comments: [
        { user: 'prkshyn', text: 'Placeholder comment', time: '1h' },
        { user: 'niencolli', text: 'Placeholder comment', time: '2h' },
        { user: 'yooforever', text: 'Placeholder comment', time: '3h' },
      ],
      postInfo: {},
    },
    momento: {
      feed: [
        { id: 1, user: 'lover', avatar: 'avatar1', time: '2h', image: 'post1', likes: 42, caption: 'Morning coffee ☕', comments: 5 },
        { id: 2, user: 'bff 4ever!!', avatar: 'avatar2', time: '4h', image: 'post2', likes: 28, caption: 'Weekend vibes', comments: 3 },
        { id: 3, user: 'managernim', avatar: 'avatar3', time: '6h', image: 'post3', likes: 56, caption: 'New project launched!', comments: 12 },
        { id: 4, user: 'DO NOT REPLY', avatar: 'avatar4', time: '8h', image: 'post4', likes: 19, caption: 'Sunset walk', comments: 2 },
      ],
      stories: [
        { user: 'lover', avatar: 'avatar1', hasStory: true, seen: false },
        { user: 'bff 4ever!!', avatar: 'avatar2', hasStory: true, seen: false },
        { user: 'managernim', avatar: 'avatar3', hasStory: true, seen: true },
        { user: 'DO NOT REPLY', avatar: 'avatar4', hasStory: false, seen: false },
        { user: 'Your Story', avatar: 'avatar_me', hasStory: true, seen: false, isOwn: true },
      ],
    },
    music: {
      library: [
        { id: 1, title: 'Midnight Drive', artist: 'Artist One', album: 'Night Vibes', duration: '3:42', art: 'album1' },
        { id: 2, title: 'Sunrise', artist: 'Artist Two', album: 'Morning Light', duration: '4:15', art: 'album2' },
        { id: 3, title: 'City Lights', artist: 'Artist Three', album: 'Urban Dreams', duration: '3:28', art: 'album3' },
        { id: 4, title: 'Ocean Waves', artist: 'Artist One', album: 'Nature Sounds', duration: '5:01', art: 'album4' },
        { id: 5, title: 'Mountain High', artist: 'Artist Four', album: 'Adventure', duration: '4:33', art: 'album5' },
      ],
      nowPlaying: { id: 1, title: 'Midnight Drive', artist: 'Artist One', album: 'Night Vibes', duration: 222, art: 'album1', progress: 0 },
      playlists: [
        { name: 'Favorites', count: 12, art: 'album1' },
        { name: 'Workout', count: 20, art: 'album3' },
        { name: 'Chill', count: 15, art: 'album4' },
        { name: 'Road Trip', count: 30, art: 'album2' },
      ],
    },
    // Files app (js/apps/files.js). PLACEHOLDER content until the author gives details. `location`: 'phone'
    // (On My iPhone), 'icloud' (iCloud Drive) or 'trash' (Recently Deleted). `pages` = pages shown in the
    // viewer ({ title, lines: [text...] }); with no lines the page shows grey placeholder bars.
    files: {
      items: [
        { id: 'pdf-1', name: 'Document.pdf', date: 'Yesterday', size: '124 KB', location: 'phone', pages: [{ title: 'Document', lines: [] }] },
      ],
    },
    photos: {
      // Library content, oldest first. The first 3 are permanent (account icon, lock screen, home wallpaper).
      // Photos with the same number (1, 1.1, 1.2) are "pairs" taken on the same day, so they share a date.
      // Dates are PLACEHOLDERS (MM/DD/YYYY) until the author gives the real ones.
      // `favorite: true` puts a photo in the Favorites album from the start.
      items: [
        { id: 'xinyu', src: 'assets/images/avatar-Xinyu.jpg', date: '01/01/2025' },
        { id: 'lockscreen', src: 'assets/images/default-lockscreen.jpg', date: '01/01/2025' },
        { id: 'wallpaper', src: 'assets/images/main_wallpaper.jpg', date: '01/01/2025' },
        { id: 'ph-1', src: 'assets/images/1.jpg', date: '03/14/2025' },
        { id: 'ph-1-1', src: 'assets/images/1.1.jpg', date: '03/14/2025' },
        { id: 'ph-1-2', src: 'assets/images/1.2.jpg', date: '03/14/2025' },
        { id: 'ph-2', src: 'assets/images/2.jpg', date: '04/02/2025' },
        { id: 'ph-2-1', src: 'assets/images/2.1.jpg', date: '04/02/2025' },
        { id: 'ph-2-2', src: 'assets/images/2.2.jpg', date: '04/02/2025' },
        { id: 'ph-2-3', src: 'assets/images/2.3.jpg', date: '04/02/2025' },
        { id: 'ph-3', src: 'assets/images/3.jpg', date: '05/18/2025' },
        { id: 'ph-3-1', src: 'assets/images/3.1.jpg', date: '05/18/2025' },
        { id: 'ph-3-2', src: 'assets/images/3.2.jpg', date: '05/18/2025' },
        { id: 'ph-3-3', src: 'assets/images/3.3.jpg', date: '05/18/2025' },
        { id: 'ph-4', src: 'assets/images/4.jpg', date: '06/21/2025' },
        { id: 'ph-4-1', src: 'assets/images/4.1.jpg', date: '06/21/2025' },
        { id: 'ph-4-2', src: 'assets/images/4.2.jpg', date: '06/21/2025' },
        { id: 'ph-4-3', src: 'assets/images/4.3.jpg', date: '06/21/2025' },
        { id: 'ph-5', src: 'assets/images/5.jpg', date: '07/30/2025' },
        { id: 'ph-5-1', src: 'assets/images/5.1.jpg', date: '07/30/2025' },
        { id: 'ph-5-2', src: 'assets/images/5.2.jpg', date: '07/30/2025' },
        { id: 'ph-6', src: 'assets/images/6.jpg', date: '08/24/2025', favorite: true },
        { id: 'ph-6-1', src: 'assets/images/6.1.jpg', date: '08/24/2025', favorite: true },
        { id: 'ph-6-2', src: 'assets/images/6.2.jpg', date: '08/24/2025', favorite: true },
        { id: 'ph-6-3', src: 'assets/images/6.3.jpg', date: '08/24/2025', favorite: true },
        { id: 'ph-7', src: 'assets/images/7.jpg', date: '09/12/2025' },
        { id: 'ph-7-1', src: 'assets/images/7.1.jpg', date: '09/12/2025' },
        { id: 'ph-7-2', src: 'assets/images/7.2.jpg', date: '09/12/2025' },
        { id: 'ph-8', src: 'assets/images/8.jpg', date: '10/05/2025' },
        { id: 'ph-8-1', src: 'assets/images/8.1.jpg', date: '10/05/2025' },
        { id: 'ph-8-2', src: 'assets/images/8.2.jpg', date: '10/05/2025' },
        { id: 'ph-8-3', src: 'assets/images/8.3.jpg', date: '10/05/2025' },
      ],
    },
    camera: {
      modes: ['Photo', 'Video', 'Portrait', 'Pano'],
      currentMode: 0,
    },
    weather: {
      // Fixed forecast for the Weather app and the home-screen widget (Seoul, Celsius).
      // Only the clock-driven parts (hour labels, day/night, sunrise/sunset, UV at night,
      // day names) change in js/apps/weather.js. lat/lon/utcOffset are used for sunrise and sunset.
      city: 'Seoul',
      lat: 37.5665,
      lon: 126.978,
      utcOffset: 9,
      now: { temp: 18, high: 21, low: 12 },
      windGusts: 4, // m/s
      uv: { value: 3, label: 'Moderate' },
      // 6 hourly slots: "now" and the next 5 hours (icon: sun, partly or cloud)
      hourly: [
        { temp: 18, icon: 'sun' },
        { temp: 16, icon: 'partly' },
        { temp: 18, icon: 'sun' },
        { temp: 19, icon: 'sun' },
        { temp: 19, icon: 'sun' },
        { temp: 20, icon: 'sun' },
      ],
      // 10-day list: low, high, icon, and where the colored bar starts/ends (0 to 1)
      daily: [
        { low: 12, high: 21, icon: 'sun', from: 0.338, to: 0.928 },
        { low: 11, high: 20, icon: 'partly', from: 0.266, to: 0.863 },
        { low: 10, high: 18, icon: 'cloud', from: 0.201, to: 0.727 },
        { low: 9, high: 19, icon: 'sun', from: 0.129, to: 0.799 },
        { low: 10, high: 20, icon: 'sun', from: 0.201, to: 0.863 },
        { low: 11, high: 19, icon: 'partly', from: 0.266, to: 0.799 },
        { low: 8, high: 15, icon: 'cloud', from: 0.065, to: 0.525 },
        { low: 7, high: 16, icon: 'sun', from: 0, to: 0.597 },
        { low: 8, high: 17, icon: 'sun', from: 0.065, to: 0.662 },
        { low: 9, high: 18, icon: 'partly', from: 0.129, to: 0.727 },
      ],
    },
    calendar: {
      // `offset` = days from today (0 = today, -3 = three days ago, 2 = in two days), so the events
      // always sit around the real current date. Colors: blue, red, green, orange, purple.
      events: [
        { id: 1, title: 'Team Meeting', offset: -3, time: '10:00', endTime: '11:00', location: 'Conference Room A', color: 'blue' },
        { id: 2, title: 'Doctor Appointment', offset: -3, time: '15:30', endTime: '16:00', location: 'Medical Center', color: 'red' },
        { id: 3, title: 'Project Review', offset: -1, time: '11:00', endTime: '12:00', location: 'Meeting Room B', color: 'blue' },
        { id: 4, title: 'Gym Session', offset: 0, time: '18:00', endTime: '19:00', location: 'Fitness Center', color: 'green' },
        { id: 5, title: 'Lunch with bff 4ever!!', offset: 2, time: '13:00', endTime: '14:00', location: 'Downtown Cafe', color: 'orange' },
        { id: 6, title: 'Video Call', offset: 2, time: '16:00', endTime: '17:00', location: 'Online', color: 'purple' },
      ],
    },
    notes: {
      list: [
        { id: 1, title: 'Shopping List', content: 'Milk, Eggs, Bread, Fruits, Vegetables', date: '2024-01-15', pinned: true },
        { id: 2, title: 'Project Ideas', content: '1. Redesign dashboard\n2. Add dark mode\n3. Improve performance\n4. Write tests', date: '2024-01-14', pinned: false },
        { id: 3, title: 'Meeting Notes', content: 'Q1 goals discussed. Action items assigned to team members. Follow up next week.', date: '2024-01-16', pinned: false },
        { id: 4, title: 'Book Recommendations', content: '• Atomic Habits\n• Deep Work\n• The Pragmatic Programmer', date: '2024-01-13', pinned: false },
      ],
    },
    clock: {
      alarms: [
        { id: 1, time: '07:00', label: 'Wake Up', enabled: true, days: [1,2,3,4,5], sound: 'Radar' },
        { id: 2, time: '08:30', label: 'Morning Meeting', enabled: true, days: [1,2,3,4,5], sound: 'Chime' },
        { id: 3, time: '10:00', label: 'Weekend', enabled: false, days: [6,7], sound: 'Bell' },
      ],
      worldClocks: [
        { city: 'Cupertino', tz: 'America/Los_Angeles' },
        { city: 'New York', tz: 'America/New_York' },
        { city: 'London', tz: 'Europe/London' },
        { city: 'Tokyo', tz: 'Asia/Tokyo' },
      ],
      stopwatch: { running: false, elapsed: 0, laps: [] },
      timer: { duration: 0, remaining: 0, running: false },
    },
    web: {
      history: [
        { url: 'https://example.com', title: 'Example Domain', time: '2 hours ago' },
        { url: 'https://github.com', title: 'GitHub', time: 'Yesterday' },
        { url: 'https://stackoverflow.com', title: 'Stack Overflow', time: '3 days ago' },
      ],
      bookmarks: [
        { url: 'https://example.com', title: 'Example' },
        { url: 'https://developer.mozilla.org', title: 'MDN Web Docs' },
      ],
    },
    settings: {
      sections: [
        {
          title: 'CONNECTIVITY',
          items: [
            { id: 'wifi', title: 'Wi-Fi', subtitle: 'Connected: HomeNetwork', icon: 'wifi', type: 'nav', badge: null },
            { id: 'bluetooth', title: 'Bluetooth', subtitle: 'On', icon: 'bluetooth', type: 'nav', badge: null },
            { id: 'cellular', title: 'Cellular', subtitle: 'Carrier: Default', icon: 'antenna', type: 'nav', badge: null },
            { id: 'hotspot', title: 'Personal Hotspot', subtitle: 'Off', icon: 'personalhotspot', type: 'nav', badge: null },
            { id: 'vpn', title: 'VPN', subtitle: 'Not Connected', icon: 'lock.shield', type: 'nav', badge: null },
          ],
        },
        {
          title: 'DISPLAY',
          items: [
            { id: 'brightness', title: 'Brightness', subtitle: 'Auto', icon: 'sun.max', type: 'slider', badge: null },
            { id: 'darkmode', title: 'Dark Mode', subtitle: 'Off', icon: 'moon', type: 'toggle', badge: null },
            { id: 'textsize', title: 'Text Size', subtitle: 'Standard', icon: 'textformat.size', type: 'nav', badge: null },
            { id: 'wallpaper', title: 'Wallpaper', subtitle: 'Dynamic', icon: 'photo', type: 'nav', badge: null },
          ],
        },
        {
          title: 'SOUNDS & HAPTICS',
          items: [
            { id: 'ringtone', title: 'Ringtone', subtitle: 'Reflection', icon: 'bell', type: 'nav', badge: null },
            { id: 'volume', title: 'Volume', subtitle: '75%', icon: 'speaker.wave.2', type: 'slider', badge: null },
            { id: 'haptics', title: 'System Haptics', subtitle: 'On', icon: 'iphone.gen3.radiowaves.left.and.right', type: 'toggle', badge: null },
          ],
        },
        {
          title: 'GENERAL',
          items: [
            { id: 'about', title: 'About', subtitle: 'iPhone Simulator', icon: 'info.circle', type: 'nav', badge: null },
            { id: 'software', title: 'Software Update', subtitle: 'Up to Date', icon: 'arrow.clockwise', type: 'nav', badge: '1' },
            { id: 'storage', title: 'Storage', subtitle: '45.2 GB of 128 GB', icon: 'externaldrive', type: 'nav', badge: null },
            { id: 'language', title: 'Language & Region', subtitle: 'English (US)', icon: 'globe', type: 'nav', badge: null },
          ],
        },
        {
          title: 'PRIVACY & SECURITY',
          items: [
            { id: 'faceid', title: 'Face ID & Passcode', subtitle: 'Face ID Enabled', icon: 'faceid', type: 'nav', badge: null },
            { id: 'privacy', title: 'Privacy & Security', subtitle: 'App Permissions', icon: 'hand.raised', type: 'nav', badge: null },
            { id: 'tracking', title: 'Tracking', subtitle: 'Allow Apps to Request', icon: 'person.crop.circle.badge.questionmark', type: 'nav', badge: null },
          ],
        },
      ],
    },
    phone: {
      me: { name: 'Zhou Xinyu', ini: 'Z' },
      favorites: [
        { name: 'lover', number: '+1 555-0101', ini: 'L', sub: 'mobile', tone: 0, avatar: 'assets/images/sohyun-iMesage.jpg' },
        { name: 'bff 4ever!!', number: '+1 555-0102', ini: 'B', sub: 'mobile', tone: 1, avatar: 'assets/images/nien-iMessage.jpg' },
      ],
      // hrs = hours before the reference date (shown as a clock time / Yesterday / weekday / M/D/YY).
      // List order is the display order.
      recents: [
        { name: 'DO NOT REPLY', number: '+1 555-0104', sub: 'mobile', dir: 'in', missed: true, hrs: 5 },
        { name: 'lover', number: '+1 555-0101', sub: 'canceled', dir: 'out', count: 3, hrs: 24 },
        { name: 'bff 4ever!!', number: '+1 555-0102', sub: 'mobile', dir: 'in', missed: true, hrs: 14 },
        { name: 'managernim', number: '+1 555-0103', sub: 'mobile', dir: 'in', missed: true, hrs: 7 },
        { name: 'lover', number: '+1 555-0101', sub: 'mobile \u00b7 47 min', dir: 'in', hrs: 48 },
        { name: 'DO NOT REPLY', number: '+1 555-0104', sub: 'mobile', dir: 'in', missed: true, hrs: 72 },
        { name: 'bff 4ever!!', number: '+1 555-0102', sub: 'mobile', dir: 'in', missed: true, hrs: 96 },
      ],
      contacts: [
        { name: 'lover', number: '+1 555-0101', avatar: 'assets/images/sohyun-iMesage.jpg' },
        { name: 'bff 4ever!!', number: '+1 555-0102', avatar: 'assets/images/nien-iMessage.jpg' },
        { name: 'managernim', number: '+1 555-0103' },
        { name: 'DO NOT REPLY', number: '+1 555-0104' },
        { name: 'chaechae', number: '+1 555-0105' },
      ],
      voicemail: [
        { name: 'lover', duration: '0:14', days: 120, at: '09:30', unread: true, transcription: 'Hi, just checking in. Call me back when you can.' },
        { name: 'bff 4ever!!', duration: '0:09', days: 3, at: '17:20', transcription: 'Hi, just checking in. Call me back when you can.' },
      ],
    },
  },
};

// Current day tracker (1-3)
export let currentDay = 1;

export function setCurrentDay(day) {
  currentDay = Math.max(1, Math.min(3, day));
}

export function getCurrentDayData() {
  return STORY[`day${currentDay}`] || STORY.day1;
}