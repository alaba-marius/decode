import { get } from '../core/storage.js';

const REF = get('referenceDate', Date.now());

// Story data — neutral placeholders (replaces original character-driven narrative)
export const STORY = {
  // Day 1: Initial setup
  day1: {
    messages: [
      { from: 'Contact A', text: 'Welcome to your new phone!', time: '08:00', type: 'them' },
      { from: 'Contact B', text: 'Let me know if you need help setting things up.', time: '08:05', type: 'them' },
      { from: 'Me', text: 'Thanks! Getting used to it.', time: '08:10', type: 'me' },
    ],
    koneks: [
      { room: 'Group Chat', lastMsg: 'Contact C: Anyone free for lunch?', time: '12:30', unread: 2 },
      { room: 'Contact D', lastMsg: 'Sent a photo', time: '10:15', unread: 1 },
    ],
    momentos: [
      { user: 'Contact A', story: true, posts: 3 },
      { user: 'Contact B', story: false, posts: 1 },
      { user: 'Contact C', story: true, posts: 2 },
    ],
    emails: [
      { from: 'Service Provider', subject: 'Welcome to your new account', time: '07:30', read: false },
      { from: 'App Store', subject: 'Your receipt', time: '08:00', read: true },
    ],
    calendar: [
      { title: 'Team Meeting', time: '10:00', location: 'Conference Room A' },
      { title: 'Doctor Appointment', time: '15:30', location: 'Medical Center' },
    ],
    notes: [
      { title: 'Shopping List', content: 'Milk, Eggs, Bread, Fruits', date: '2024-01-15' },
      { title: 'Project Ideas', content: '1. Redesign dashboard\n2. Add dark mode\n3. Improve performance', date: '2024-01-14' },
    ],
    photos: [
      { album: 'Camera Roll', count: 24, cover: 'photo1' },
      { album: 'Favorites', count: 8, cover: 'photo2' },
      { album: 'Screenshots', count: 12, cover: 'photo3' },
    ],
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

  // Day 2: More activity
  day2: {
    messages: [
      { from: 'Contact A', text: 'How\'s the new phone working out?', time: '09:00', type: 'them' },
      { from: 'Me', text: 'Great! The camera is impressive.', time: '09:05', type: 'me' },
      { from: 'Contact B', text: 'Photo shared: "Sunset at the park"', time: '14:20', type: 'them', image: 'photo4' },
      { from: 'Me', text: 'Beautiful shot!', time: '14:25', type: 'me' },
    ],
    koneks: [
      { room: 'Group Chat', lastMsg: 'Contact A: Meeting moved to 11am', time: '08:45', unread: 1 },
      { room: 'Contact D', lastMsg: 'You: Thanks for the recommendation!', time: '16:00', unread: 0 },
    ],
    momentos: [
      { user: 'Contact A', story: true, posts: 2 },
      { user: 'Contact C', story: true, posts: 1 },
      { user: 'Contact D', story: false, posts: 3 },
    ],
    emails: [
      { from: 'Newsletter', subject: 'Weekly Digest - Tech Updates', time: '06:00', read: false },
      { from: 'Bank', subject: 'Transaction Alert', time: '11:30', read: false },
    ],
    calendar: [
      { title: 'Project Review', time: '11:00', location: 'Meeting Room B' },
      { title: 'Gym Session', time: '18:00', location: 'Fitness Center' },
    ],
    notes: [
      { title: 'Meeting Notes', content: 'Q1 goals discussed. Action items assigned.', date: '2024-01-16' },
    ],
    photos: [
      { album: 'Camera Roll', count: 27, cover: 'photo5' },
      { album: 'Favorites', count: 9, cover: 'photo6' },
    ],
  },

  // Day 3: Continued narrative
  day3: {
    messages: [
      { from: 'Contact C', text: 'Did you see the update?', time: '10:00', type: 'them' },
      { from: 'Me', text: 'Not yet. What changed?', time: '10:05', type: 'me' },
      { from: 'Contact C', text: 'New features in the latest version.', time: '10:10', type: 'them' },
    ],
    koneks: [
      { room: 'Group Chat', lastMsg: 'Contact B: Lunch at 1pm?', time: '12:00', unread: 3 },
      { room: 'Contact A', lastMsg: 'Sent a voice message', time: '11:30', unread: 1 },
    ],
    momentos: [
      { user: 'Contact B', story: true, posts: 2 },
      { user: 'Contact D', story: true, posts: 1 },
    ],
    emails: [
      { from: 'Subscription', subject: 'Your monthly invoice', time: '05:00', read: true },
    ],
    calendar: [
      { title: 'Lunch with Contact B', time: '13:00', location: 'Downtown Cafe' },
      { title: 'Video Call', time: '16:00', location: 'Online' },
    ],
    notes: [],
    photos: [
      { album: 'Camera Roll', count: 31, cover: 'photo7' },
    ],
  },

  // App data for each simulated app
  apps: {
    messages: {
      threads: [
        { id: 1, name: 'Contact A', lastMsg: 'How\'s the new phone working out?', time: '09:00', unread: 0, avatar: 'avatar1' },
        { id: 2, name: 'Contact B', lastMsg: 'Photo shared: "Sunset at the park"', time: '14:20', unread: 0, avatar: 'avatar2' },
        { id: 3, name: 'Contact C', lastMsg: 'Did you see the update?', time: '10:00', unread: 1, avatar: 'avatar3' },
        { id: 4, name: 'Contact D', lastMsg: 'Thanks for the recommendation!', time: '16:00', unread: 0, avatar: 'avatar4' },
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
          { from: '+63 999 999 9999', text: 'Unlock it.', t: new Date(REF - 172800000) },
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
        { id: 1, name: 'Group Chat', type: 'group', lastMsg: 'Contact B: Lunch at 1pm?', time: '12:00', unread: 3, avatar: 'group1' },
        { id: 2, name: 'Contact A', type: 'dm', lastMsg: 'Sent a voice message', time: '11:30', unread: 1, avatar: 'avatar1' },
        { id: 3, name: 'Contact D', type: 'dm', lastMsg: 'You: Thanks for the recommendation!', time: '16:00', unread: 0, avatar: 'avatar4' },
        { id: 4, name: 'Work Channel', type: 'channel', lastMsg: 'Announcement: Policy update', time: '09:00', unread: 0, avatar: 'work1' },
      ],
    },
    momento: {
      feed: [
        { id: 1, user: 'Contact A', avatar: 'avatar1', time: '2h', image: 'post1', likes: 42, caption: 'Morning coffee ☕', comments: 5 },
        { id: 2, user: 'Contact B', avatar: 'avatar2', time: '4h', image: 'post2', likes: 28, caption: 'Weekend vibes', comments: 3 },
        { id: 3, user: 'Contact C', avatar: 'avatar3', time: '6h', image: 'post3', likes: 56, caption: 'New project launched!', comments: 12 },
        { id: 4, user: 'Contact D', avatar: 'avatar4', time: '8h', image: 'post4', likes: 19, caption: 'Sunset walk', comments: 2 },
      ],
      stories: [
        { user: 'Contact A', avatar: 'avatar1', hasStory: true, seen: false },
        { user: 'Contact B', avatar: 'avatar2', hasStory: true, seen: false },
        { user: 'Contact C', avatar: 'avatar3', hasStory: true, seen: true },
        { user: 'Contact D', avatar: 'avatar4', hasStory: false, seen: false },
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
    photos: {
      albums: [
        { name: 'All Photos', count: 247, cover: 'photo1' },
        { name: 'Favorites', count: 23, cover: 'photo2' },
        { name: 'People', count: 45, cover: 'photo3' },
        { name: 'Places', count: 67, cover: 'photo4' },
        { name: 'Camera Roll', count: 247, cover: 'photo5' },
        { name: 'Screenshots', count: 34, cover: 'photo6' },
        { name: 'Selfies', count: 18, cover: 'photo7' },
        { name: 'Videos', count: 12, cover: 'photo8' },
      ],
      grid: Array.from({ length: 30 }, (_, i) => ({ id: i + 1, src: `photo${(i % 8) + 1}`, isVideo: i % 7 === 0 })),
    },
    camera: {
      modes: ['Photo', 'Video', 'Portrait', 'Pano'],
      currentMode: 0,
    },
    weather: {
      current: { city: 'San Francisco', temp: 62, condition: 'Partly Cloudy', high: 65, low: 54, humidity: 68, wind: 12, uv: 4 },
      hourly: [
        { time: 'Now', temp: 62, icon: 'cloud.sun' },
        { time: '1 PM', temp: 63, icon: 'cloud.sun' },
        { time: '2 PM', temp: 64, icon: 'sun.max' },
        { time: '3 PM', temp: 65, icon: 'sun.max' },
        { time: '4 PM', temp: 64, icon: 'sun.max' },
        { time: '5 PM', temp: 62, icon: 'cloud.sun' },
        { time: '6 PM', temp: 60, icon: 'cloud' },
        { time: '7 PM', temp: 58, icon: 'cloud.moon' },
      ],
      daily: [
        { day: 'Today', high: 65, low: 54, icon: 'cloud.sun', precip: 10 },
        { day: 'Tue', high: 63, low: 52, icon: 'cloud.rain', precip: 60 },
        { day: 'Wed', high: 61, low: 50, icon: 'cloud.sun', precip: 20 },
        { day: 'Thu', high: 64, low: 53, icon: 'sun.max', precip: 0 },
        { day: 'Fri', high: 66, low: 55, icon: 'cloud.sun', precip: 10 },
        { day: 'Sat', high: 68, low: 56, icon: 'sun.max', precip: 0 },
        { day: 'Sun', high: 67, low: 55, icon: 'cloud', precip: 30 },
      ],
    },
    calendar: {
      events: [
        { id: 1, title: 'Team Meeting', date: '2024-01-15', time: '10:00', endTime: '11:00', location: 'Conference Room A', color: 'blue' },
        { id: 2, title: 'Doctor Appointment', date: '2024-01-15', time: '15:30', endTime: '16:00', location: 'Medical Center', color: 'red' },
        { id: 3, title: 'Project Review', date: '2024-01-16', time: '11:00', endTime: '12:00', location: 'Meeting Room B', color: 'blue' },
        { id: 4, title: 'Gym Session', date: '2024-01-16', time: '18:00', endTime: '19:00', location: 'Fitness Center', color: 'green' },
        { id: 5, title: 'Lunch with Contact B', date: '2024-01-17', time: '13:00', endTime: '14:00', location: 'Downtown Cafe', color: 'orange' },
        { id: 6, title: 'Video Call', date: '2024-01-17', time: '16:00', endTime: '17:00', location: 'Online', color: 'purple' },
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
    maps: {
      searchHistory: ['Home', 'Work', 'Downtown Cafe', 'Medical Center', 'Fitness Center'],
      favorites: [
        { name: 'Home', address: '123 Main St', lat: 37.7749, lng: -122.4194 },
        { name: 'Work', address: '456 Market St', lat: 37.7849, lng: -122.4094 },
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
      me: { name: 'Me', ini: 'M' },
      favorites: [
        { name: 'Contact A', number: '+1 555-0101', ini: 'A', sub: 'mobile', tone: 0 },
        { name: 'Contact B', number: '+1 555-0102', ini: 'B', sub: 'mobile', tone: 1 },
        { name: 'Contact C', number: '+1 555-0103', ini: 'C', sub: 'mobile', tone: 2 },
        { name: 'Contact D', number: '+1 555-0104', ini: 'D', sub: 'mobile', tone: 3 },
      ],
      // days = whole days before the reference date, at = 24h "HH:MM".
      // Day labels are computed from these (time / Yesterday / weekday / M/D/YY).
      recents: [
        { name: 'Contact A', number: '+1 555-0101', sub: 'canceled', dir: 'out', count: 3, days: 1, at: '21:37' },
        { name: 'Contact B', number: '+1 555-0102', sub: 'mobile', dir: 'in', missed: true, days: 1, at: '11:39' },
        { name: 'Contact C', number: '+1 555-0103', sub: 'mobile', dir: 'in', days: 1, at: '08:59' },
        { name: 'Contact A', number: '+1 555-0101', sub: 'mobile \u00b7 47 min', dir: 'in', days: 2, at: '20:15' },
        { name: 'Contact D', number: '+1 555-0104', sub: 'mobile', dir: 'out', days: 3, at: '18:02' },
      ],
      contacts: [
        { name: 'Contact A', number: '+1 555-0101' },
        { name: 'Contact B', number: '+1 555-0102' },
        { name: 'Contact C', number: '+1 555-0103' },
        { name: 'Contact D', number: '+1 555-0104' },
      ],
      voicemail: [
        { name: 'Contact A', duration: '0:14', days: 120, at: '09:30', unread: true, transcription: 'Hi, just checking in. Call me back when you can.' },
        { name: 'Contact B', duration: '0:09', days: 3, at: '17:20', transcription: 'Hi, just checking in. Call me back when you can.' },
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