import fs from "fs";
import path from "path";
import { initializeApp } from "firebase/app";
import {
  getFirestore,
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  deleteDoc,
  setLogLevel,
  Firestore
} from "firebase/firestore";

export interface Project {
  id: string;
  title: string;
  description: string;
  category: string;
  price_starting: number;
  image_urls: string[];
  video_url?: string;
  published: boolean;
  likes: number;
}

export interface Order {
  id: string; // Format: I3D-26A48372
  name: string;
  whatsapp: string;
  email?: string;
  quantity: number;
  material: string;
  description: string;
  file_urls: string[];
  original_filenames?: string[];
  status:
    | "Awaiting Review"
    | "Quotation Sent"
    | "Awaiting Payment"
    | "Paid"
    | "Printing"
    | "Completed"
    | "Ready For Pickup"
    | "Delivered"
    | "Cancelled";
  quote_amount?: number; // In GHS
  paid_amount?: number;
  receipt_id?: string; // Format: RCP-58291
  payment_reference?: string;
  payment_date?: string;
  created_at: string;
}

const DB_FILE = path.join(process.cwd(), "data", "db.json");

// Ensure data folder exists
function ensureDbDir() {
  const dir = path.dirname(DB_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Pre-seeded high quality designs
const INITIAL_PROJECTS: Project[] = [
  {
    id: "proj_1",
    title: "High-Tolerance Helical Gear Set",
    description: "Multi-part structural gear assembly printed in carbon-fiber reinforced PETG. Engineered for high mechanical stress, perfect for robotics and machinery prototypes.",
    category: "Engineering",
    price_starting: 120,
    image_urls: [
      "https://images.unsplash.com/photo-1615840287214-7fe58a8f3685?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=800&q=80"
    ],
    video_url: "",
    published: true,
    likes: 412
  },
  {
    id: "proj_2",
    title: "Articulated Imperial Dragon",
    description: "Fully articulated desktop dragon printed in silk dual-tone emerald gold PLA. Prints entirely in one piece with no support and high flexibility across 32 points.",
    category: "Art & Toys",
    price_starting: 75,
    image_urls: [
      "https://images.unsplash.com/photo-1608156639585-b3a032ef9689?auto=format&fit=crop&w=800&q=80"
    ],
    video_url: "",
    published: true,
    likes: 1205
  },
  {
    id: "proj_3",
    title: "Brutalist Architectural Villa Scale Model",
    description: "Detailed rendering of a modern split-level residence. Printed in high-refractive matte architectural white PLA, allowing architects to inspect overhangs and spatial shadows.",
    category: "Architecture",
    price_starting: 380,
    image_urls: [
      "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=800&q=80"
    ],
    video_url: "",
    published: true,
    likes: 318
  },
  {
    id: "proj_4",
    title: "Ergonomic Split Keyboard Enclosure",
    description: "Heavyweight matte black SLA printed enclosure with sandblasted finish. Designed with brass hot-swap thread inserts and custom acoustic interior dampening.",
    category: "Electronics",
    price_starting: 140,
    image_urls: [
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=800&q=80"
    ],
    video_url: "",
    published: true,
    likes: 645
  },
  {
    id: "proj_5",
    title: "SLA Orthodontic Dental Mandible Casts",
    description: "High-precision diagnostic arches printed in biocompatible gray photopolymer resin at 25-micron layer heights for clear aligner vacuum-forming guides.",
    category: "Medical",
    price_starting: 190,
    image_urls: [
      "https://images.unsplash.com/photo-1579684389782-64d84b5e905d?auto=format&fit=crop&w=800&q=80"
    ],
    video_url: "",
    published: true,
    likes: 189
  }
];

export interface ColorConfig {
  name: string;
  class: string;
}

export interface FilamentConfig {
  name: string;
}

export const INITIAL_COLORS: ColorConfig[] = [
  { name: "Imperial Violet", class: "bg-violet-600 border-violet-700 hover:ring-violet-300 text-violet-600" },
  { name: "Ultramarine Blue", class: "bg-blue-600 border-blue-700 hover:ring-blue-300 text-blue-600" },
  { name: "Serrated Red", class: "bg-red-500 border-red-600 hover:ring-red-200 text-red-500" },
  { name: "Toxic Green", class: "bg-emerald-500 border-emerald-600 hover:ring-emerald-200 text-emerald-500" },
  { name: "Neon Yellow", class: "bg-yellow-400 border-yellow-500 hover:ring-yellow-105 text-yellow-500" },
  { name: "Pure White", class: "bg-white border-gray-300 hover:ring-gray-100 text-gray-400" },
  { name: "Matte Black", class: "bg-neutral-900 border-black hover:ring-neutral-400 text-gray-800" },
];

export const INITIAL_FILAMENTS: FilamentConfig[] = [
  { name: "PLA (Biodegradable Standard)" },
  { name: "Silk/Matte Colored PLA" },
  { name: "PETG (Structural, Water resistant)" },
  { name: "SLA Precision resin (Smooth molds)" },
  { name: "Tough high-temp resin" },
  { name: "Nylon PA12" },
  { name: "Carbon Fiber PETG (High friction strength)" },
];

export interface DbStructure {
  projects: Project[];
  orders: Order[];
  availableColors?: ColorConfig[];
  availableFilaments?: FilamentConfig[];
}

let firestoreDb: Firestore | null = null;
let dbInitialized = false;
let cache: DbStructure = {
  projects: [],
  orders: [],
  availableColors: [],
  availableFilaments: []
};

function readLocalDb(): DbStructure {
  ensureDbDir();
  if (!fs.existsSync(DB_FILE)) {
    const data: DbStructure = {
      projects: INITIAL_PROJECTS,
      orders: [],
      availableColors: INITIAL_COLORS,
      availableFilaments: INITIAL_FILAMENTS,
    };
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
    } catch (e) {
      console.error("Failed to write initial DB file", e);
    }
    return data;
  }
  try {
    const content = fs.readFileSync(DB_FILE, "utf-8");
    const parsed = JSON.parse(content) as DbStructure;
    let modified = false;
    if (!parsed.availableColors) {
      parsed.availableColors = INITIAL_COLORS;
      modified = true;
    }
    if (!parsed.availableFilaments) {
      parsed.availableFilaments = INITIAL_FILAMENTS;
      modified = true;
    }
    if (modified) {
      try {
        fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2));
      } catch (e) {
        console.error("Failed to update DB file with defaults", e);
      }
    }
    return parsed;
  } catch (err) {
    console.error("Error reading database file, returning default structure", err);
    return {
      projects: INITIAL_PROJECTS,
      orders: [],
      availableColors: INITIAL_COLORS,
      availableFilaments: INITIAL_FILAMENTS,
    };
  }
}

export async function initDb() {
  if (dbInitialized) return;

  const configPath = path.join(process.cwd(), "firebase-applet-config.json");
  if (!fs.existsSync(configPath)) {
    console.warn("[Firebase] firebase-applet-config.json not found, falling back to local file database.");
    cache = readLocalDb();
    dbInitialized = true;
    return;
  }

  try {
    const configContent = fs.readFileSync(configPath, "utf-8");
    const firebaseConfig = JSON.parse(configContent);

    const app = initializeApp(firebaseConfig);
    const dbId = firebaseConfig.firestoreDatabaseId || "(default)";
    
    // Silence internal Firestore SDK logs (e.g. benign idle stream disconnect warnings in Node.js)
    setLogLevel("silent");
    
    firestoreDb = getFirestore(app, dbId);

    console.log("[Firebase] Successfully connected to Firestore database:", firebaseConfig.firestoreDatabaseId);

    const [projectsSnap, ordersSnap, colorsDoc, filamentsDoc] = await Promise.all([
      getDocs(collection(firestoreDb, "projects")),
      getDocs(collection(firestoreDb, "orders")),
      getDoc(doc(firestoreDb, "config", "colors")),
      getDoc(doc(firestoreDb, "config", "filaments"))
    ]);

    let projects = projectsSnap.docs.map(doc => doc.data() as Project);
    let orders = ordersSnap.docs.map(doc => doc.data() as Order);
    let colors = colorsDoc.exists() ? colorsDoc.data().list as ColorConfig[] : [];
    let filaments = filamentsDoc.exists() ? filamentsDoc.data().list as FilamentConfig[] : [];

    let needSeed = false;
    if (projects.length === 0) {
      console.log("[Firebase] Seeding initial projects to Firestore...");
      for (const p of INITIAL_PROJECTS) {
        await setDoc(doc(firestoreDb, "projects", p.id), p);
      }
      projects = [...INITIAL_PROJECTS];
      needSeed = true;
    }

    if (colors.length === 0) {
      console.log("[Firebase] Seeding initial colors to Firestore...");
      await setDoc(doc(firestoreDb, "config", "colors"), { list: INITIAL_COLORS });
      colors = [...INITIAL_COLORS];
      needSeed = true;
    }

    if (filaments.length === 0) {
      console.log("[Firebase] Seeding initial filaments to Firestore...");
      await setDoc(doc(firestoreDb, "config", "filaments"), { list: INITIAL_FILAMENTS });
      filaments = [...INITIAL_FILAMENTS];
      needSeed = true;
    }

    cache = {
      projects,
      orders,
      availableColors: colors,
      availableFilaments: filaments
    };

    // Also update local JSON file backup so they are kept warm
    ensureDbDir();
    try {
      fs.writeFileSync(DB_FILE, JSON.stringify(cache, null, 2));
    } catch (err) {
      console.error("[Firebase] Warning: Failed to write local JSON file backup", err);
    }

    dbInitialized = true;
    console.log("[Firebase] Cache fully populated from cloud Firestore database.");
  } catch (err) {
    console.error("[Firebase] Failed to initialize cloud Firestore. Falling back to local filesystem database:", err);
    cache = readLocalDb();
    dbInitialized = true;
  }
}

export function readDb(): DbStructure {
  if (!dbInitialized) {
    // Return local database copy as a safe early startup fallback
    return readLocalDb();
  }
  return cache;
}

async function writeDbAsync(newData: DbStructure, oldData: DbStructure) {
  if (!firestoreDb) return;

  try {
    // 1. Sync projects
    const oldProjectsMap = new Map(oldData.projects.map(p => [p.id, p]));
    const newProjectsMap = new Map(newData.projects.map(p => [p.id, p]));

    // Write new or updated projects
    for (const [id, p] of newProjectsMap) {
      const oldP = oldProjectsMap.get(id);
      if (!oldP || JSON.stringify(oldP) !== JSON.stringify(p)) {
        await setDoc(doc(firestoreDb, "projects", id), p);
      }
    }
    // Delete removed projects
    for (const id of oldProjectsMap.keys()) {
      if (!newProjectsMap.has(id)) {
        await deleteDoc(doc(firestoreDb, "projects", id));
      }
    }

    // 2. Sync orders
    const oldOrdersMap = new Map(oldData.orders.map(o => [o.id, o]));
    const newOrdersMap = new Map(newData.orders.map(o => [o.id, o]));

    // Write new or updated orders
    for (const [id, o] of newOrdersMap) {
      const oldO = oldOrdersMap.get(id);
      if (!oldO || JSON.stringify(oldO) !== JSON.stringify(o)) {
        await setDoc(doc(firestoreDb, "orders", id), o);
      }
    }
    // Delete removed orders
    for (const id of oldOrdersMap.keys()) {
      if (!newOrdersMap.has(id)) {
        await deleteDoc(doc(firestoreDb, "orders", id));
      }
    }

    // 3. Sync colors
    if (JSON.stringify(oldData.availableColors) !== JSON.stringify(newData.availableColors)) {
      await setDoc(doc(firestoreDb, "config", "colors"), { list: newData.availableColors || [] });
    }

    // 4. Sync filaments
    if (JSON.stringify(oldData.availableFilaments) !== JSON.stringify(newData.availableFilaments)) {
      await setDoc(doc(firestoreDb, "config", "filaments"), { list: newData.availableFilaments || [] });
    }

    console.log("[Firebase] Successfully updated changed records in cloud Firestore.");
  } catch (err) {
    console.error("[Firebase] Error writing change-diff to Firestore:", err);
  }
}

export function writeDb(data: DbStructure) {
  const oldCache = JSON.parse(JSON.stringify(cache));
  cache = JSON.parse(JSON.stringify(data));

  ensureDbDir();
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Local write fallback error", err);
  }

  // Trigger non-blocking cloud replication
  writeDbAsync(data, oldCache).catch(err => {
    console.error("[Firebase] Background Firestore sync failed:", err);
  });
}

export function generateOrderId(): string {
  const chars = "0123456789ABCDEF";
  let result = "";
  for (let i = 0; i < 8; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return `I3D-${result}`;
}

export function generateReceiptId(): string {
  const num = Math.floor(10000 + Math.random() * 90000); // 5 digits
  return `RCP-${num}`;
}
