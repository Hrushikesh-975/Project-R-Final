const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');

const configuredPath = process.env.DATABASE_PATH || process.env.DB_PATH || path.join(__dirname, 'bookings.db');
const dbPath = path.isAbsolute(configuredPath)
  ? configuredPath
  : path.join(__dirname, configuredPath);

const dbDir = path.dirname(dbPath);
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const DEFAULT_ROOMS = [
  {
    slug: 'garden-view-cottage',
    name: 'Garden View Cottage',
    subtitle: 'Perfect for couples | Private sit-out | Garden-facing',
    description: 'Cozy and tranquil cottage surrounded by lush garden greenery. Enjoy quiet morning tea from your private sit-out balcony.',
    price: 3500,
    weekend_price: 4000,
    capacity: '2 Guests',
    max_guests: 2,
    total_rooms: 2,
    facilities: ['King Size Bed', 'Attached Bathroom', 'Private Sit-out', 'Garden View', 'Free Parking', '24/7 Hot Water'],
    image_url: '/resort-garden-pathway.jpeg',
    sort_order: 1
  },
  {
    slug: 'family-nisarga-cottage',
    name: 'Family Nisarga Cottage',
    subtitle: 'Spacious | 3–4 guests | Ideal for families & groups',
    description: 'Spacious cottage designed for family comfort. Features ample seating, nature views, and modern amenities in a natural setting.',
    price: 5500,
    weekend_price: 6200,
    capacity: '3-4 Guests',
    max_guests: 4,
    total_rooms: 2,
    facilities: ['2 Double Beds', 'Spacious Living Area', 'Attached Bathroom', 'Nature & Lawn View', 'Free Parking', '24/7 Hot Water'],
    image_url: '/resort-cottage-courtyard.jpeg',
    sort_order: 2
  },
  {
    slug: 'hill-mist-view-room',
    name: 'Hill & Mist View Room',
    subtitle: 'Soft mornings | Scenic views | Peaceful ambience',
    description: 'Elevated room offering breathtaking views of Ajara hills and morning mist. Ideal for nature lovers seeking quiet relaxation.',
    price: 4500,
    weekend_price: 5000,
    capacity: '2-3 Guests',
    max_guests: 3,
    total_rooms: 1,
    facilities: ['Queen Bed + Extra Bed Option', 'Panoramic Hill View', 'Attached Bathroom', 'Private Balcony', 'Free Parking', '24/7 Hot Water'],
    image_url: 'https://images.pexels.com/photos/2187605/pexels-photo-2187605.jpeg?auto=compress&cs=tinysrgb&w=1200',
    sort_order: 3
  }
];

const DEFAULT_GALLERY = [
  { title: 'Ajara Nisarga Resort swimming pool and veranda', category: 'Resort', image_url: '/resort3.jpeg', sort_order: 1 },
  { title: 'Red laterite cottage veranda under green tree canopy at Ajara Nisarga Resort', category: 'Cottages', image_url: '/resort-cottage-courtyard.jpeg', sort_order: 2 },
  { title: 'Landscaped garden pathway leading to cottages at Ajara Nisarga Resort', category: 'Nature', image_url: '/resort-garden-pathway.jpeg', sort_order: 3 },
  { title: 'Palm-lined entrance gate of Ajara Nisarga Resort', category: 'Resort', image_url: '/resort-entrance.jpeg', sort_order: 4 },
  { title: 'Cozy cottage interior and sit-out inspiration', category: 'Cottages', image_url: 'https://images.unsplash.com/photo-1587061949409-02df41d5e562?w=1200&q=80', sort_order: 5 },
  { title: 'Evening campfire ambience at a nature stay', category: 'Activities', image_url: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?w=1200&q=80', sort_order: 6 },
  { title: 'Misty greenery and natural surroundings', category: 'Nature', image_url: 'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=1200&q=80', sort_order: 7 },
  { title: 'Swimming pool relaxation area', category: 'Swimming Pool', image_url: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=1200&q=80', sort_order: 8 },
  { title: 'Home-style meal presentation', category: 'Food', image_url: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?w=1200&q=80', sort_order: 9 },
  { title: 'Comfortable room and stay setting', category: 'Cottages', image_url: 'https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?w=1200&q=80', sort_order: 10 },
  { title: 'Outdoor activity and scenic landscape', category: 'Activities', image_url: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1200&q=80', sort_order: 11 }
];

const DEFAULT_REVIEWS = [
  { author: 'Priya Deshmukh', city: 'Pune', rating: 5, review_text: 'The place is very peaceful and clean. We had a relaxing stay and the food was good. Will visit again!' },
  { author: 'Rahul Patil', city: 'Mumbai', rating: 5, review_text: 'Nice place for a weekend with family. The swimming pool and surroundings were well maintained.' },
  { author: 'Sneha Kulkarni', city: 'Kolhapur', rating: 5, review_text: 'Rooms were clean and the staff was helpful. Overall a comfortable stay.' },
  { author: 'Anjali Shetage', city: 'Kolhapur', rating: 5, review_text: 'The food felt like it was made at home. The place is calm and good for short trips.' },
  { author: 'Rahul Shinde', city: 'Sangli', rating: 5, review_text: 'Good location away from city noise. Perfect for relaxing and spending quality time with family.' },
  { author: 'Rohan Deshpande', city: 'Kolhapur', rating: 5, review_text: 'We hosted a birthday party here. The staff was incredibly helpful and the campfire night was the highlight!' }
];

const DEFAULT_SITE_CONTENT = {
  settings: {
    name: 'Ajara Nisarga Resort',
    shortName: 'Ajara Nisarga',
    tagline: 'We Love Nature',
    logoUrl: '',
    phone: '+91 99238 62323',
    phoneRaw: '9923862323',
    whatsappNumber: '919923862323',
    email: 'ajaranisargresort@gmail.com',
    instagramHandle: '@ajaranisargresort',
    instagramUrl: 'https://www.instagram.com/ajaranisargresort/',
    address: 'Near Parewadi & Pethewadi, Ajara, Kolhapur District, Maharashtra 416505',
    locationShort: 'Ajara, Kolhapur, Maharashtra',
    checkIn: '11:00 AM',
    checkOut: '11:00 AM',
    bookingPolicy: 'Valid Government ID (Aadhaar/Passport/Driving License) is required for all adult guests at check-in. Advance payment confirms cottage reservation.',
    cancellationPolicy: 'Free cancellation or date modification up to 48 hours before check-in. Cancellations within 48 hours may retain the advance amount.'
  },
  home: {
    heroBannerUrl: 'https://content3.jdmagicbox.com/v2/comp/kolhapur/a8/0231px231.x231.240506014916.f1a8/catalogue/ajara-nisarge-resort-pethewadi-kolhapur-home-stay-ER7B5Bd59a.jpg',
    heroTitle: 'Ajara Nisarga',
    heroSubtitle: 'Resort',
    heroDescription: 'A peaceful nature retreat in Ajara, offering cozy cottages, refreshing activities, and warm hospitality.',
    welcomeTag: 'Welcome',
    welcomeTitle: 'Your Nature Escape in Ajara',
    welcomeDescription: 'Ajara Nisarga Resort offers a calm and refreshing getaway surrounded by greenery and village charm. Whether you are planning a family trip, a friends’ outing, or a peaceful weekend stay, our resort provides a comfortable base to relax and reconnect with nature.',
    welcomeImageUrl: '/resort3.jpeg',
    propertySize: '4+ Acres'
  },
  about: {
    storyTitle: 'About Ajara Nisarga Resort',
    storyDescription: 'Ajara Nisarga Resort is located near Parewadi and Pethewadi in Ajara, Maharashtra, offering a peaceful and comfortable stay surrounded by lush greenery, hills, and fresh mountain air. Away from city noise, our resort is an ideal retreat to relax and reconnect with nature.',
    tourTitle: 'Experience Wild Serene Beauty',
    tourDescription: 'Enjoy a comfortable stay at Ajara Nisarga Resort with peaceful surroundings, nature views, campfire evenings, and swimming pool enjoyment.',
    facilities: ['Swimming Pool', 'Evening Campfire', 'Rain Dance Setup', 'Home-Cooked Meals']
  }
};

let dbReadyPromiseResolve;
const dbReadyPromise = new Promise((resolve) => {
  dbReadyPromiseResolve = resolve;
});

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database at:', dbPath);
    db.run('PRAGMA journal_mode = WAL;');
    db.run('PRAGMA foreign_keys = ON;');
    initializeDatabase();
  }
});

function dbRunAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function dbGetAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function dbAllAsync(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
}

async function migrateColumns(tableName, columns) {
  const existingCols = await dbAllAsync(`PRAGMA table_info(${tableName})`);
  const existingNames = existingCols.map((c) => c.name);
  for (const col of columns) {
    if (!existingNames.includes(col.name)) {
      try {
        await dbRunAsync(`ALTER TABLE ${tableName} ADD COLUMN ${col.name} ${col.type}`);
        console.log(`Migrated column ${col.name} on ${tableName}`);
      } catch (err) {
        console.error(`Migration error on ${tableName}.${col.name}:`, err.message);
      }
    }
  }
}

async function initializeDatabase() {
  try {
    // 1. Stay bookings (preserve existing schema + add admin fields)
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS stay_bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        booking_reference TEXT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        email TEXT DEFAULT '',
        check_in TEXT NOT NULL DEFAULT '',
        check_out TEXT NOT NULL DEFAULT '',
        date TEXT,
        guests TEXT NOT NULL,
        room_name TEXT DEFAULT 'General Stay',
        message TEXT DEFAULT '',
        status TEXT DEFAULT 'pending',
        admin_notes TEXT DEFAULT '',
        quoted_amount INTEGER DEFAULT 0,
        advance_paid INTEGER DEFAULT 0,
        payment_status TEXT DEFAULT 'unpaid',
        source TEXT DEFAULT 'website',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await migrateColumns('stay_bookings', [
      { name: 'booking_reference', type: 'TEXT' },
      { name: 'phone', type: "TEXT DEFAULT ''" },
      { name: 'email', type: "TEXT DEFAULT ''" },
      { name: 'check_in', type: "TEXT DEFAULT ''" },
      { name: 'check_out', type: "TEXT DEFAULT ''" },
      { name: 'room_name', type: "TEXT DEFAULT 'General Stay'" },
      { name: 'status', type: "TEXT DEFAULT 'pending'" },
      { name: 'admin_notes', type: "TEXT DEFAULT ''" },
      { name: 'quoted_amount', type: 'INTEGER DEFAULT 0' },
      { name: 'advance_paid', type: 'INTEGER DEFAULT 0' },
      { name: 'payment_status', type: "TEXT DEFAULT 'unpaid'" },
      { name: 'source', type: "TEXT DEFAULT 'website'" },
      { name: 'updated_at', type: 'DATETIME' }
    ]);
    await dbRunAsync(`CREATE UNIQUE INDEX IF NOT EXISTS idx_stay_ref_unique ON stay_bookings(booking_reference) WHERE booking_reference IS NOT NULL`);
    await dbRunAsync(`CREATE INDEX IF NOT EXISTS idx_stay_status ON stay_bookings(status)`);
    await dbRunAsync(`CREATE INDEX IF NOT EXISTS idx_stay_created ON stay_bookings(created_at)`);
    await dbRunAsync(`CREATE INDEX IF NOT EXISTS idx_stay_phone ON stay_bookings(phone)`);

    // 2. Event bookings (preserved for public event enquiries & admin)
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS event_bookings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        booking_reference TEXT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT DEFAULT '',
        event_type TEXT NOT NULL,
        event_date TEXT NOT NULL,
        expected_guests TEXT DEFAULT '',
        accommodation_req TEXT DEFAULT 'no',
        food_req TEXT DEFAULT 'yes',
        decoration_req TEXT DEFAULT 'no',
        message TEXT DEFAULT '',
        status TEXT DEFAULT 'new',
        admin_notes TEXT DEFAULT '',
        quoted_amount INTEGER DEFAULT 0,
        advance_paid INTEGER DEFAULT 0,
        payment_status TEXT DEFAULT 'unpaid',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await migrateColumns('event_bookings', [
      { name: 'booking_reference', type: 'TEXT' },
      { name: 'email', type: "TEXT DEFAULT ''" },
      { name: 'expected_guests', type: "TEXT DEFAULT ''" },
      { name: 'accommodation_req', type: "TEXT DEFAULT 'no'" },
      { name: 'food_req', type: "TEXT DEFAULT 'yes'" },
      { name: 'decoration_req', type: "TEXT DEFAULT 'no'" },
      { name: 'status', type: "TEXT DEFAULT 'new'" },
      { name: 'admin_notes', type: "TEXT DEFAULT ''" },
      { name: 'quoted_amount', type: 'INTEGER DEFAULT 0' },
      { name: 'advance_paid', type: 'INTEGER DEFAULT 0' },
      { name: 'payment_status', type: "TEXT DEFAULT 'unpaid'" },
      { name: 'updated_at', type: 'DATETIME' }
    ]);
    await dbRunAsync(`CREATE UNIQUE INDEX IF NOT EXISTS idx_event_ref_unique ON event_bookings(booking_reference) WHERE booking_reference IS NOT NULL`);
    await dbRunAsync(`CREATE INDEX IF NOT EXISTS idx_event_status ON event_bookings(status)`);
    await dbRunAsync(`CREATE INDEX IF NOT EXISTS idx_event_phone ON event_bookings(phone)`);

    // 3. Admin users & persistent sessions
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS admin_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT DEFAULT '',
        password_hash TEXT NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS admin_sessions (
        token TEXT PRIMARY KEY,
        admin_id INTEGER NOT NULL,
        username TEXT NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Seed default admin from environment if no admin user exists yet
    const adminRow = await dbGetAsync('SELECT id FROM admin_users LIMIT 1');
    if (!adminRow) {
      const envUsername = (process.env.ADMIN_USERNAME || 'admin').trim();
      const envEmail = (process.env.ADMIN_EMAIL || 'ajaranisargresort@gmail.com').trim();
      let passwordHash = (process.env.ADMIN_PASSWORD_HASH || '').trim();
      if (!passwordHash && process.env.NODE_ENV !== 'production') {
        const devPass = process.env.ADMIN_PASSWORD || 'change-me-in-development';
        passwordHash = await bcrypt.hash(devPass, 10);
      }
      if (passwordHash) {
        await dbRunAsync(
          'INSERT INTO admin_users (username, email, password_hash) VALUES (?, ?, ?)',
          [envUsername, envEmail, passwordHash]
        );
        console.log(`Initialized admin account: ${envUsername}`);
      }
    }

    // 4. Rooms & pricing
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS rooms (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        subtitle TEXT DEFAULT '',
        description TEXT DEFAULT '',
        price INTEGER NOT NULL DEFAULT 3500,
        weekend_price INTEGER DEFAULT 0,
        currency TEXT DEFAULT '₹',
        price_unit TEXT DEFAULT '/ night',
        capacity TEXT DEFAULT '2 Guests',
        max_guests INTEGER DEFAULT 2,
        total_rooms INTEGER NOT NULL DEFAULT 2,
        facilities_json TEXT DEFAULT '[]',
        image_url TEXT DEFAULT '',
        is_active INTEGER DEFAULT 1,
        sort_order INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await migrateColumns('rooms', [
      { name: 'total_rooms', type: 'INTEGER NOT NULL DEFAULT 2' }
    ]);
    const roomCount = await dbGetAsync('SELECT COUNT(*) AS cnt FROM rooms');
    if (!roomCount || roomCount.cnt === 0) {
      for (const rm of DEFAULT_ROOMS) {
        await dbRunAsync(
          `INSERT INTO rooms (slug, name, subtitle, description, price, weekend_price, capacity, max_guests, total_rooms, facilities_json, image_url, is_active, sort_order)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
          [rm.slug, rm.name, rm.subtitle, rm.description, rm.price, rm.weekend_price, rm.capacity, rm.max_guests, rm.total_rooms || 1, JSON.stringify(rm.facilities), rm.image_url, rm.sort_order]
        );
      }
    }

    // 5. Special offers & packages
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS special_offers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT DEFAULT '',
        discount_text TEXT DEFAULT '',
        valid_until TEXT DEFAULT '',
        code TEXT DEFAULT '',
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 6. Room availability blocks
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS room_blocks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        room_id INTEGER NOT NULL,
        room_name TEXT NOT NULL,
        block_date TEXT NOT NULL,
        reason TEXT DEFAULT 'Blocked by admin',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(room_id, block_date)
      )
    `);
    await dbRunAsync(`CREATE INDEX IF NOT EXISTS idx_room_blocks_date ON room_blocks(block_date)`);

    // 7. Payment history
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS payments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        booking_type TEXT NOT NULL DEFAULT 'stay',
        booking_id INTEGER NOT NULL,
        booking_reference TEXT DEFAULT '',
        guest_name TEXT DEFAULT '',
        amount INTEGER NOT NULL,
        payment_method TEXT NOT NULL DEFAULT 'upi',
        reference_note TEXT DEFAULT '',
        payment_date TEXT NOT NULL,
        recorded_by TEXT DEFAULT 'admin',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await dbRunAsync(`CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments(booking_type, booking_id)`);

    // 8. General & website enquiries
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS enquiries (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        email TEXT DEFAULT '',
        subject TEXT DEFAULT 'Stay Enquiry',
        message TEXT DEFAULT '',
        preferred_date TEXT DEFAULT '',
        room_name TEXT DEFAULT '',
        guests TEXT DEFAULT '2',
        status TEXT DEFAULT 'new',
        admin_notes TEXT DEFAULT '',
        converted_booking_ref TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 9. Website content & settings
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS site_content (
        section_key TEXT PRIMARY KEY,
        content_json TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    for (const [key, value] of Object.entries(DEFAULT_SITE_CONTENT)) {
      const existing = await dbGetAsync('SELECT section_key FROM site_content WHERE section_key = ?', [key]);
      if (!existing) {
        await dbRunAsync(
          'INSERT INTO site_content (section_key, content_json) VALUES (?, ?)',
          [key, JSON.stringify(value)]
        );
      }
    }

    // 10. Gallery images
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS gallery_images (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        category TEXT DEFAULT 'Resort',
        image_url TEXT NOT NULL,
        sort_order INTEGER DEFAULT 0,
        is_active INTEGER DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const galleryCount = await dbGetAsync('SELECT COUNT(*) AS cnt FROM gallery_images');
    if (!galleryCount || galleryCount.cnt === 0) {
      for (const img of DEFAULT_GALLERY) {
        await dbRunAsync(
          'INSERT INTO gallery_images (title, category, image_url, sort_order, is_active) VALUES (?, ?, ?, ?, 1)',
          [img.title, img.category, img.image_url, img.sort_order]
        );
      }
    }

    // 11. Persistent uploaded media (stored in SQLite so uploads survive Azure redeploys)
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS uploaded_media (
        id TEXT PRIMARY KEY,
        mime_type TEXT NOT NULL,
        size_bytes INTEGER NOT NULL,
        data BLOB NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 12. Guest reviews (submitted on website, displayed when approved by admin)
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS guest_reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        author TEXT NOT NULL,
        city TEXT DEFAULT '',
        rating INTEGER NOT NULL DEFAULT 5,
        review_text TEXT NOT NULL,
        is_approved INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const reviewCount = await dbGetAsync('SELECT COUNT(*) AS cnt FROM guest_reviews');
    if (!reviewCount || reviewCount.cnt === 0) {
      for (const rev of DEFAULT_REVIEWS) {
        await dbRunAsync(
          'INSERT INTO guest_reviews (author, city, rating, review_text, is_approved) VALUES (?, ?, ?, ?, 1)',
          [rev.author, rev.city, rev.rating, rev.review_text]
        );
      }
    }

    // 13. Admin phone push subscriptions & internal app config
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS push_subscriptions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        endpoint TEXT NOT NULL UNIQUE,
        p256dh TEXT NOT NULL,
        auth TEXT NOT NULL,
        user_agent TEXT DEFAULT '',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);
    await dbRunAsync(`
      CREATE TABLE IF NOT EXISTS app_config (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    dbReadyPromiseResolve();
  } catch (err) {
    console.error('Database initialization failed:', err);
    dbReadyPromiseResolve();
  }
}

db.runAsync = dbRunAsync;
db.getAsync = dbGetAsync;
db.allAsync = dbAllAsync;
db.ready = dbReadyPromise;
db.DEFAULT_SITE_CONTENT = DEFAULT_SITE_CONTENT;

module.exports = db;
