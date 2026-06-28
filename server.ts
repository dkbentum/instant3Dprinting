import express from "express";
import path from "path";
import fs from "fs";
import multer from "multer";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import {
  readDb,
  writeDb,
  generateOrderId,
  generateReceiptId,
  initDb,
  Project,
  Order,
} from "./db.js";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Ensure core upload directories exist
const UPLOADS_DIR = path.join(process.cwd(), "uploads");
const ORDERS_UPLOADS = path.join(UPLOADS_DIR, "orders");
const PROJECTS_UPLOADS = path.join(UPLOADS_DIR, "projects");

fs.mkdirSync(ORDERS_UPLOADS, { recursive: true });
fs.mkdirSync(PROJECTS_UPLOADS, { recursive: true });

// Serve uploaded files statically
app.use("/uploads", express.static(UPLOADS_DIR));

// Configure Multer for Order Uploads
const orderStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    // Dynamically retrieve or generate Order ID for isolation
    let orderId = (req as any).orderId;
    if (!orderId) {
      orderId = generateOrderId();
      (req as any).orderId = orderId;
    }
    const dir = path.join(ORDERS_UPLOADS, orderId);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    // Sanitizing names to be safe of execution injection
    const sanitized = file.originalname.replace(/[^a-zA-Z0-9.-]/g, "_");
    cb(null, sanitized);
  },
});
const uploadOrderFiles = multer({
  storage: orderStorage,
  limits: { fileSize: 50 * 1024 * 1024 }, // Max 50MB file size
});

// Configure Multer for Project CMS Uploads
const projectStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const projectId = req.params.projectId || `proj_${Date.now()}`;
    const dir = path.join(PROJECTS_UPLOADS, projectId);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const sanitized = file.originalname.replace(/[^a-zA-Z0-9.-]/g, "_");
    cb(null, sanitized);
  },
});
const uploadProjectFiles = multer({ storage: projectStorage });

// --- TELEGRAM NOTIFICATION HELPER ---
async function notifyTelegram(message: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.log("Telegram Token or Chat ID not specified; skipping notification.");
    return;
  }
  try {
    const url = `https://api.telegram.org/bot${token}/sendMessage`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: message,
        parse_mode: "HTML",
      }),
    });
    if (!response.ok) {
      console.error("Telegram notification failed", await response.text());
    }
  } catch (err) {
    console.error("Error sending Telegram notification:", err);
  }
}

async function sendTelegramDocument(filePath: string, originalName: string, caption?: string) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    console.log("Telegram Token or Chat ID not specified; skipping document notification.");
    return;
  }

  try {
    const url = `https://api.telegram.org/bot${token}/sendDocument`;
    const formData = new FormData();
    formData.append("chat_id", chatId);
    
    if (fs.existsSync(filePath)) {
      const fileBuffer = fs.readFileSync(filePath);
      const blob = new Blob([fileBuffer], { type: "application/octet-stream" });
      formData.append("document", blob, originalName);
    } else {
      console.error(`File not found at path for Telegram attachment: ${filePath}`);
      return;
    }

    if (caption) {
      formData.append("caption", caption);
      formData.append("parse_mode", "HTML");
    }

    const response = await fetch(url, {
      method: "POST",
      body: formData,
    });

    if (!response.ok) {
      console.error("Telegram sendDocument failed", await response.text());
    }
  } catch (err) {
    console.error("Error sending Telegram document:", err);
  }
}

// Simple Authorization Check for Admin endpoints
function checkAdminAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = req.headers.authorization;
  const expectedPassword = process.env.ADMIN_PASSWORD || "admin123";
  if (!authHeader) {
    res.status(401).json({ error: "No authentication credentials provided" });
    return;
  }
  const token = authHeader.replace("Bearer ", "").trim();
  if (token !== expectedPassword) {
    res.status(403).json({ error: "Invalid admin password" });
    return;
  }
  next();
}

// ==========================================
// 🚀 API ROUTES (Go FIRST)
// ==========================================

// 1. Projects (Public & Admin Context)
app.get("/api/projects", (req, res) => {
  const db = readDb();
  const isAdmin = req.query.admin === "true";
  
  // Filter out unpublished for general feed
  const visibleProjects = isAdmin 
    ? db.projects 
    : db.projects.filter((p) => p.published !== false);
    
  res.json(visibleProjects);
});

// Add like to project (Hearts Action)
app.post("/api/projects/:id/like", (req, res) => {
  const db = readDb();
  const project = db.projects.find((p) => p.id === req.params.id);
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }
  project.likes = (project.likes || 0) + 1;
  writeDb(db);
  res.json({ success: true, likes: project.likes });
});

// Create project (CMS Admin Only)
app.post("/api/projects", checkAdminAuth, (req, res) => {
  const { title, description, category, price_starting, video_url } = req.body;
  const db = readDb();
  const newProject: Project = {
    id: `proj_${Date.now()}`,
    title: title || "New 3D Printed Design",
    description: description || "",
    category: category || "General",
    price_starting: Number(price_starting) || 0,
    image_urls: [],
    video_url: video_url || "",
    published: true,
    likes: 0,
  };
  db.projects.push(newProject);
  writeDb(db);
  res.status(201).json(newProject);
});

// Upload images or video to specific project (CMS Admin Only)
app.post(
  "/api/projects/:projectId/upload",
  checkAdminAuth,
  uploadProjectFiles.array("project_files"),
  (req, res) => {
    const projectId = req.params.projectId;
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      res.status(400).json({ error: "No files uploaded" });
      return;
    }

    const db = readDb();
    const project = db.projects.find((p) => p.id === projectId);
    if (!project) {
      res.status(404).json({ error: "Project not found in database" });
      return;
    }

    const newImageUrls = files.map(
      (f) => `/uploads/projects/${projectId}/${f.filename}`
    );
    project.image_urls = [...(project.image_urls || []), ...newImageUrls];
    writeDb(db);

    res.json({ success: true, image_urls: project.image_urls });
  }
);

// Edit specific project (CMS Admin Only)
app.put("/api/projects/:id", checkAdminAuth, (req, res) => {
  const db = readDb();
  const index = db.projects.findIndex((p) => p.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const project = db.projects[index];
  const { title, description, category, price_starting, video_url, published, image_urls } = req.body;

  db.projects[index] = {
    ...project,
    title: title !== undefined ? title : project.title,
    description: description !== undefined ? description : project.description,
    category: category !== undefined ? category : project.category,
    price_starting: price_starting !== undefined ? Number(price_starting) : project.price_starting,
    image_urls: image_urls !== undefined ? image_urls : project.image_urls,
    video_url: video_url !== undefined ? video_url : project.video_url,
    published: published !== undefined ? Boolean(published) : project.published,
  };

  writeDb(db);
  res.json(db.projects[index]);
});

// Delete specific project (CMS Admin Only)
app.delete("/api/projects/:id", checkAdminAuth, (req, res) => {
  const db = readDb();
  const index = db.projects.findIndex((p) => p.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  // Remove uploaded images folder if it exists
  const folderPath = path.join(PROJECTS_UPLOADS, req.params.id);
  if (fs.existsSync(folderPath)) {
    try {
      fs.rmSync(folderPath, { recursive: true, force: true });
    } catch (err) {
      console.error("Could not remove project folder asset directory", err);
    }
  }

  db.projects.splice(index, 1);
  writeDb(db);
  res.json({ success: true, message: "Project deleted successfully" });
});

// 1.5 Colors & Filaments (Materials) Management
app.get("/api/colors", (req, res) => {
  const db = readDb();
  res.json(db.availableColors || []);
});

app.put("/api/admin/colors", checkAdminAuth, (req, res) => {
  const { colors } = req.body;
  if (!Array.isArray(colors)) {
    res.status(400).json({ error: "Colors must be an array" });
    return;
  }
  const db = readDb();
  db.availableColors = colors;
  writeDb(db);
  res.json({ success: true, colors: db.availableColors });
});

app.get("/api/filaments", (req, res) => {
  const db = readDb();
  res.json(db.availableFilaments || []);
});

app.put("/api/admin/filaments", checkAdminAuth, (req, res) => {
  const { filaments } = req.body;
  if (!Array.isArray(filaments)) {
    res.status(400).json({ error: "Filaments must be an array" });
    return;
  }
  const db = readDb();
  db.availableFilaments = filaments;
  writeDb(db);
  res.json({ success: true, filaments: db.availableFilaments });
});

// 2. Orders & Quotations System

// Get order details by ID
app.get("/api/orders/:orderId", (req, res) => {
  const db = readDb();
  const order = db.orders.find(
    (o) => o.id.toUpperCase() === req.params.orderId.toUpperCase()
  );
  if (!order) {
    res.status(404).json({ error: "Order details not found" });
    return;
  }
  res.json(order);
});

// Create continuous order (via Quote submission)
app.post("/api/orders", uploadOrderFiles.array("design_files"), (req, res) => {
  const orderId = (req as express.Request & { orderId?: string }).orderId;
  if (!orderId) {
    res.status(400).json({ error: "File parsing error. Request failed." });
    return;
  }

  const files = req.files as Express.Multer.File[];
  const { name, whatsapp, email, quantity, material, description } = req.body;

  if (!name || !whatsapp) {
    res.status(400).json({ error: "Name and WhatsApp fields are required." });
    return;
  }

  const fileUrls = files ? files.map((f) => `/uploads/orders/${orderId}/${f.filename}`) : [];
  const originalFilenames = files ? files.map((f) => f.originalname) : [];

  const db = readDb();
  const newOrder: Order = {
    id: orderId,
    name,
    whatsapp,
    email: email || "",
    quantity: Number(quantity) || 1,
    material: material || "PLA (Biodegradable Standard)",
    description: description || "",
    file_urls: fileUrls,
    original_filenames: originalFilenames,
    status: "Awaiting Review",
    created_at: new Date().toISOString(),
  };

  db.orders.unshift(newOrder); // Add to beginning of records
  writeDb(db);

  // Send Telegram notification with order details and files combined
  const cleanWhatsapp = whatsapp.replace(/[^\d]/g, "");
  const waCountryNum = cleanWhatsapp.startsWith("0")
    ? "233" + cleanWhatsapp.slice(1)
    : cleanWhatsapp.startsWith("233")
    ? cleanWhatsapp
    : "233" + cleanWhatsapp;
  
  const textParam = encodeURIComponent(
    `Hello ${name}, this is Instant 3D. 🇬🇭 I've successfully received and analyzed your 3D design file (Order: ${orderId}). Let me share your custom quotation/printing price:`
  );
  const waLink = `https://wa.me/${waCountryNum}?text=${textParam}`;

  const tgMessage = `📦 <b>NEW 3D PRINTING ORDER!</b>
━━━━━━━━━━━━━━━━━━━━
<b>🆔 Order ID:</b> <code>${newOrder.id}</code>
<b>👤 Customer:</b> ${newOrder.name}
<b>📞 WhatsApp:</b> <a href="${waLink}">Chat with Customer 💬</a>
<b>✉️ Email:</b> ${newOrder.email || "N/A"}
━━━━━━━━━━━━━━━━━━━━
<b>🔧 Specifications:</b>
• <b>Quantity:</b> ${newOrder.quantity} units
• <b>Material:</b> ${newOrder.material}
• <b>Description:</b> ${newOrder.description || "<i>No additional instructions provided.</i>"}
━━━━━━━━━━━━━━━━━━━━
<b>📂 Files Attached:</b>
${originalFilenames.map((fname, idx) => `• File ${idx + 1}: <code>${fname}</code>`).join("\n")}

<i>📥 Open the Admin Dashboard to review files, run slices, and assign quotation.</i>`;

  if (files && files.length > 0) {
    // Send the FIRST file with the detailed order message as the caption
    sendTelegramDocument(files[0].path, files[0].originalname, tgMessage).then(() => {
      // Send any extra files with simpler captions
      if (files.length > 1) {
        for (let i = 1; i < files.length; i++) {
          sendTelegramDocument(
            files[i].path,
            files[i].originalname,
            `📂 <b>Additional file [${i + 1}/${files.length}]</b> for Order: <code>${newOrder.id}</code>`
          );
        }
      }
    });
  } else {
    // Fallback if no files uploaded (by validation there are always files)
    notifyTelegram(tgMessage);
  }

  res.status(201).json(newOrder);
});

// Admin API to fetch all orders
app.get("/api/admin/orders", checkAdminAuth, (req, res) => {
  const db = readDb();
  res.json(db.orders);
});

// Admin API to submit a Quote price
app.post("/api/admin/orders/:orderId/quote", checkAdminAuth, (req, res) => {
  const orderId = req.params.orderId;
  const { quote_amount } = req.body;

  if (quote_amount === undefined || isNaN(quote_amount)) {
    res.status(400).json({ error: "Invalid quote amount provided" });
    return;
  }

  const db = readDb();
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  order.quote_amount = Number(quote_amount);
  order.status = "Quotation Sent";
  writeDb(db);

  // Send custom Telegram notification alert with direct customer WhatsApp contact action
  const cleanWhatsapp = order.whatsapp.replace(/[^\d]/g, "");
  const waCountryNum = cleanWhatsapp.startsWith("0")
    ? "233" + cleanWhatsapp.slice(1)
    : cleanWhatsapp.startsWith("233")
    ? cleanWhatsapp
    : "233" + cleanWhatsapp;

  const textParam = encodeURIComponent(
    `Hello ${order.name}, this is Instant 3D 🇬🇭. Your quotation for Order ID: ${order.id} is ready! The total amount is GHS ${Number(quote_amount).toFixed(2)}. You can review details on our portal and initiate quick pay. Please let me know if you would like me to proceed with printing.`
  );
  const waLink = `https://wa.me/${waCountryNum}?text=${textParam}`;

  const tgMessage = `💸 <b>QUOTATION ASSIGNED & SENT!</b>
━━━━━━━━━━━━━━━━━━━━
<b>🆔 Order ID:</b> <code>${order.id}</code>
<b>👤 Customer:</b> ${order.name}
<b>📞 WhatsApp:</b> <a href="${waLink}">Send Quote to Customer 💬</a>
━━━━━━━━━━━━━━━━━━━━
<b>💵 Financial Details:</b>
• <b>Quoted Price GHS:</b> <code>GHS ${order.quote_amount.toFixed(2)}</code>
• <b>Status:</b> Quotation Sent (Awaiting Payment)
━━━━━━━━━━━━━━━━━━━━
<i>🔔 A quotation invoice has been generated. The visitor can search their Order ID on the portal to finalize checkout instantly via Paystack.</i>`;

  notifyTelegram(tgMessage);

  res.json({ success: true, order });
});

// Admin API to update full order details or status
app.put("/api/admin/orders/:orderId", checkAdminAuth, (req, res) => {
  const orderId = req.params.orderId;
  const { status, quote_amount } = req.body;

  const db = readDb();
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) {
    res.status(404).json({ error: "Order details not found" });
    return;
  }

  if (status) {
    order.status = status;
  }
  if (quote_amount !== undefined) {
    order.quote_amount = Number(quote_amount);
  }

  writeDb(db);
  res.json({ success: true, order });
});

// 3. Paystack Transactions and Payments Verification Helper
app.post("/api/payments/verify", async (req, res) => {
  const { orderId, reference } = req.body;

  if (!orderId || !reference) {
    res.status(400).json({ error: "Missing order ID or transaction reference." });
    return;
  }

  const db = readDb();
  const order = db.orders.find((o) => o.id === orderId);
  if (!order) {
    res.status(404).json({ error: "Order associated with payment not found" });
    return;
  }

  const secretKey = process.env.PAYSTACK_SECRET_KEY;

  if (!secretKey) {
    // 💡 LOCAL DEMO/SANDBOX ACCREDITATION
    // If no secret key has been configured, automatically approve payments immediately
    order.status = "Paid";
    order.paid_amount = order.quote_amount || 0;
    order.payment_reference = reference;
    order.payment_date = new Date().toISOString();
    order.receipt_id = generateReceiptId();
    writeDb(db);

    const cleanWhatsapp = order.whatsapp.replace(/[^\d]/g, "");
    const waCountryNum = cleanWhatsapp.startsWith("0")
      ? "233" + cleanWhatsapp.slice(1)
      : cleanWhatsapp.startsWith("233")
      ? cleanWhatsapp
      : "233" + cleanWhatsapp;

    const textParam = encodeURIComponent(
      `Hello ${order.name}, thank you for your payment of GHS ${(order.quote_amount || 0).toFixed(2)} for Order: ${order.id}! We have received your payment, and your design model specs are now queued for printing. You can monitor construction progress using our tracking portal. Thank you!`
    );
    const waLink = `https://wa.me/${waCountryNum}?text=${textParam}`;

    const tgMsg = `🧪 <b>PAYMENT CONFIRMED (DEMO SIM)!</b>
━━━━━━━━━━━━━━━━━━━━
<b>🆔 Order ID:</b> <code>${order.id}</code>
<b>👤 Customer:</b> ${order.name}
<b>📞 WhatsApp:</b> <a href="${waLink}">Acknowledge & Queued 💬</a>
━━━━━━━━━━━━━━━━━━━━
<b>💵 Payment Details:</b>
• <b>Amount Paid GHS:</b> <code>GHS ${(order.quote_amount || 0).toFixed(2)}</code>
• <b>Receipt ID:</b> <code>${order.receipt_id}</code>
• <b>Reference:</b> <code>${reference}</code>
• <b>Mode:</b> Sandbox Simulation 🛠️
━━━━━━━━━━━━━━━━━━━━
<i>✅ The order has been updated to Paid. Production and slicing schedules have been opened.</i>`;

    notifyTelegram(tgMsg);

    res.json({
      success: true,
      demo: true,
      message: "Simulated sandbox payment authorized successfully.",
      order,
    });
    return;
  }

  // Real Paystack Verification flow
  try {
    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${secretKey}`,
          "Content-Type": "application/json",
        },
      }
    );

    if (!response.ok) {
      res.status(400).json({ error: "Could not request Paystack server verification." });
      return;
    }

    const verification = await response.json();
    if (verification.status && verification.data.status === "success") {
      // Divide by 100 since Paystack accepts inputs in GHS minor units (Pesewas)
      const parsedAmount = Number(verification.data.amount) / 100;

      order.status = "Paid";
      order.paid_amount = parsedAmount;
      order.payment_reference = reference;
      order.payment_date = new Date().toISOString();
      order.receipt_id = generateReceiptId();
      writeDb(db);

      const cleanWhatsapp = order.whatsapp.replace(/[^\d]/g, "");
      const waCountryNum = cleanWhatsapp.startsWith("0")
        ? "233" + cleanWhatsapp.slice(1)
        : cleanWhatsapp.startsWith("233")
        ? cleanWhatsapp
        : "233" + cleanWhatsapp;

      const textParam = encodeURIComponent(
        `Hello ${order.name}, thank you for your payment of GHS ${parsedAmount.toFixed(2)} for Order: ${order.id}! We have received your payment, and your design model specs are now queued for printing. You can monitor construction progress using our tracking portal. Thank you!`
      );
      const waLink = `https://wa.me/${waCountryNum}?text=${textParam}`;

      const tgMsg = `💰 <b>PAYMENT CONFIRMED (REAL TRXS)!</b>
━━━━━━━━━━━━━━━━━━━━
<b>🆔 Order ID:</b> <code>${order.id}</code>
<b>👤 Customer:</b> ${order.name}
<b>📞 WhatsApp:</b> <a href="${waLink}">Acknowledge & Queued 💬</a>
━━━━━━━━━━━━━━━━━━━━
<b>💵 Payment Details:</b>
• <b>Amount Paid GHS:</b> <code>GHS ${parsedAmount.toFixed(2)}</code>
• <b>Receipt ID:</b> <code>${order.receipt_id}</code>
• <b>Reference:</b> <code>${reference}</code>
• <b>Mode:</b> Real Transaction Live 💳
━━━━━━━━━━━━━━━━━━━━
<i>✅ Real funds successfully captured and authorized via Paystack. Order automatically entered inside print queues.</i>`;

      notifyTelegram(tgMsg);

      res.json({ success: true, order });
    } else {
      res.status(400).json({
        success: false,
        error: "Transaction was not marked success by Paystack networks.",
      });
    }
  } catch (err) {
    console.error("Internal Paystack failure verification:", err);
    res.status(500).json({ error: "Internal payment processing error" });
  }
});

// Clean CSV compilation for Order Export (CMS feature validation)
app.get("/api/admin/export-csv", checkAdminAuth, (req, res) => {
  const db = readDb();
  let csv = "Order ID,Name,WhatsApp,Email,Quantity,Material,Status,Quote GHS,Created At\n";
  for (const o of db.orders) {
    const cleanDesc = o.description.replace(/"/g, '""');
    csv += `"${o.id}","${o.name}","${o.whatsapp}","${o.email || ""}","${o.quantity}","${o.material}","${o.status}","${o.quote_amount || 0}","${o.created_at}"\n`;
  }
  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename=instant-3d-orders-${Date.now()}.csv`);
  res.send(csv);
});

// Check payment key status
app.get("/api/paystack-key", (req, res) => {
  res.json({
    publicKey: process.env.PAYSTACK_PUBLIC_KEY || "pk_test_demo_public_key_instant3D",
    isDemo: !process.env.PAYSTACK_PUBLIC_KEY,
  });
});

// Check if credentials are set
app.get("/api/admin/check-credentials", (req, res) => {
  res.json({
    telegramEnabled: !!(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID),
    paystackEnabled: !!process.env.PAYSTACK_PUBLIC_KEY,
  });
});

// ==========================================
// 🚀 VITE & STATIC HANDLING
// ==========================================

async function start() {
  // Initialize Cloud Firestore connection & populate in-memory database cache
  await initDb();

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`[Instant 3D Platform] Service fully listening on http://localhost:${PORT}`);
  });
}

start();
