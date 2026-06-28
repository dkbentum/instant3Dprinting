import React, { useState, useEffect, useRef } from "react";
import {
  Package,
  Upload,
  Clock,
  CreditCard,
  Plus,
  Trash2,
  Edit,
  Shield,
  Search,
  Share2,
  Heart,
  ChevronDown,
  ChevronUp,
  Settings,
  Activity,
  FileText,
  Check,
  ExternalLink,
  Phone,
  ArrowRight,
  Info,
  Calendar,
  X,
  FileDown,
  RefreshCw,
  AlertCircle
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { MaterialsEditor } from "./components/MaterialsEditor";

// Types mapping matching server models
interface Project {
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

interface Order {
  id: string;
  name: string;
  whatsapp: string;
  email?: string;
  quantity: number;
  material: string;
  description: string;
  file_urls: string[];
  original_filenames?: string[];
  status: string;
  quote_amount?: number;
  paid_amount?: number;
  receipt_id?: string;
  payment_reference?: string;
  payment_date?: string;
  created_at: string;
}

export default function App() {
  const [view, setView] = useState<"feed" | "quote" | "payment" | "track" | "admin">("feed");
  
  // Projects states
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeFeedIndex, setActiveFeedIndex] = useState(0);
  const [activeProjectImageIdx, setActiveProjectImageIdx] = useState<{ [id: string]: number }>({});
  const [likedProjectIds, setLikedProjectIds] = useState<string[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");
  
  // Animation states for likes
  const [heartAnimateId, setHeartAnimateId] = useState<string | null>(null);

  // Hidden admin activation
  const [logoClicks, setLogoClicks] = useState(0);

  // Quote form states
  const [formData, setFormData] = useState({
    name: "",
    whatsapp: "",
    email: "",
    quantity: 1,
    material: "PLA (Biodegradable Standard)",
    color: "Imperial Violet",
    description: "",
  });
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSuccessOrder, setUploadSuccessOrder] = useState<Order | null>(null);
  const [customizingProject, setCustomizingProject] = useState<Project | null>(null);
  const [isIdCopied, setIsIdCopied] = useState(false);

  // Tracking states
  const [trackOrderId, setTrackOrderId] = useState("");
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [trackError, setTrackError] = useState("");
  const [isSearchingTrack, setIsSearchingTrack] = useState(false);

  // Payment states
  const [paymentOrderId, setPaymentOrderId] = useState("");
  const [paymentOrder, setPaymentOrder] = useState<Order | null>(null);
  const [paymentError, setPaymentError] = useState("");
  const [isSearchingPayment, setIsSearchingPayment] = useState(false);
  const [paystackConfig, setPaystackConfig] = useState({ publicKey: "", isDemo: true });
  const [paymentStatusMessage, setPaymentStatusMessage] = useState("");
  const [paymentInProgress, setPaymentInProgress] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);

  const showToast = (message: string, type: "success" | "error" | "info" = "info") => {
    setToast({ message, type });
    // Auto-dismiss after 4.5 seconds
    setTimeout(() => {
      setToast(prev => prev && prev.message === message ? null : prev);
    }, 4500);
  };

  // Admin states
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [adminPassword, setAdminPassword] = useState("");
  const [adminAuthError, setAdminAuthError] = useState("");
  
  // Dashboard states
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminProjects, setAdminProjects] = useState<Project[]>([]);
  const [adminTab, setAdminTab] = useState<"orders" | "projects" | "materials" | "analytics">("orders");
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [editingQuoteAmount, setEditingQuoteAmount] = useState<number>(0);
  const [editingOrderStatus, setEditingOrderStatus] = useState<string>("");
  const [isActioningOrder, setIsActioningOrder] = useState(false);

  // Admin Project CMS Form states
  const [showAddProjectModal, setShowAddProjectModal] = useState(false);
  const [projectForm, setProjectForm] = useState({
    title: "",
    description: "",
    category: "Engineering",
    price_starting: 50,
    video_url: "",
  });
  const [projectFormFiles, setProjectFormFiles] = useState<File[]>([]);
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  // Dynamic lists of colors and filaments managed by admin
  const [availableColors, setAvailableColors] = useState<{ name: string; class: string }[]>([]);
  const [availableFilaments, setAvailableFilaments] = useState<{ name: string }[]>([]);
  
  // Keep form selection aligned when colors & filaments load or are changed
  useEffect(() => {
    if (availableColors.length > 0 && !availableColors.some(c => c.name === formData.color)) {
      setFormData(prev => ({ ...prev, color: availableColors[0].name }));
    }
  }, [availableColors]);

  useEffect(() => {
    if (availableFilaments.length > 0 && !availableFilaments.some(f => f.name === formData.material)) {
      setFormData(prev => ({ ...prev, material: availableFilaments[0].name }));
    }
  }, [availableFilaments]);

  // Sync route hashes
  useEffect(() => {
    const handleHashChange = () => {
      const hash = window.location.hash;
      if (hash === "" || hash === "#/") {
        setView("feed");
      } else if (hash.startsWith("#/quote")) {
        setView("quote");
        // Scroll back to top
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else if (hash.startsWith("#/payment")) {
        setView("payment");
        const urlParams = new URLSearchParams(hash.split("?")[1] || "");
        const orderId = urlParams.get("order");
        if (orderId) {
          setPaymentOrderId(orderId);
          fetchPaymentOrderDetails(orderId);
        }
      } else if (hash.startsWith("#/track")) {
        setView("track");
        const urlParams = new URLSearchParams(hash.split("?")[1] || "");
        const orderId = urlParams.get("order");
        if (orderId) {
          setTrackOrderId(orderId);
          fetchTrackingDetails(orderId);
        }
      } else if (hash.startsWith("#/admin")) {
        setView("admin");
      }
    };

    window.addEventListener("hashchange", handleHashChange);
    handleHashChange(); // Initial run

    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  // Reset logo click count after 3 seconds of inactivity
  useEffect(() => {
    if (logoClicks > 0) {
      const timer = setTimeout(() => {
        setLogoClicks(0);
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [logoClicks]);

  // Fetch initial project feed with adaptive silent retries during server startup
  const loadProjects = async (isAdminContext = false) => {
    try {
      const url = isAdminContext ? "/api/projects?admin=true" : "/api/projects";
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setProjects(data);
        if (isAdminContext) {
          setAdminProjects(data);
        }
      } else {
        // Schedule silent retry if server responds with error
        setTimeout(() => loadProjects(isAdminContext), 3000);
      }
    } catch (err) {
      console.log("Projects load pending server startup...");
      setTimeout(() => loadProjects(isAdminContext), 3000);
    }
  };

  const loadColorsAndFilaments = async () => {
    try {
      const colorsRes = await fetch("/api/colors");
      if (colorsRes.ok) {
        const colorsData = await colorsRes.json();
        setAvailableColors(colorsData);
      }
      const filamentsRes = await fetch("/api/filaments");
      if (filamentsRes.ok) {
        const filamentsData = await filamentsRes.json();
        setAvailableFilaments(filamentsData);
      }
    } catch (err) {
      console.error("Error loading colors/filaments:", err);
    }
  };

  useEffect(() => {
    loadProjects();
    fetchPaystackKeyConfig();
    loadColorsAndFilaments();
  }, []);

  // Paystack verification configuration with silent auto-retry
  const fetchPaystackKeyConfig = async () => {
    try {
      const res = await fetch("/api/paystack-key");
      if (res.ok) {
        const data = await res.json();
        setPaystackConfig(data);
      } else {
        setTimeout(fetchPaystackKeyConfig, 3000);
      }
    } catch (err) {
      console.log("Paystack configuration pending server startup...");
      setTimeout(fetchPaystackKeyConfig, 3000);
    }
  };

  // Nav helper
  const navigateTo = (path: string) => {
    window.location.hash = path;
  };

  // Hearts incrementation loop
  const handleLikeProject = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (likedProjectIds.includes(id)) return; // Only allow one like per session
    
    setLikedProjectIds(prev => [...prev, id]);
    setHeartAnimateId(id);
    setTimeout(() => setHeartAnimateId(null), 600);
    
    // Optimistic update
    setProjects(prev =>
      prev.map(p => (p.id === id ? { ...p, likes: (p.likes || 0) + 1 } : p))
    );

    try {
      await fetch(`/api/projects/${id}/like`, { method: "POST" });
    } catch (err) {
      console.error("Failed posting project heart counts", err);
    }
  };

  // Custom multi-file selector handlers
  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer.files) {
      const newFiles = Array.from(e.dataTransfer.files);
      setSelectedFiles((prev) => [...prev, ...newFiles]);
    }
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files);
      setSelectedFiles((prev) => [...prev, ...newFiles]);
    }
  };

  const removeSelectedFile = (idx: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  // Pre-fill quote form parameters from active slide print
  const orderProjectShortcut = (proj: Project) => {
    setCustomizingProject(proj);
    setFormData({
      ...formData,
      description: "", // Reset description so they can write their custom details freely.
    });
    setSelectedFiles([]); // Customize order does not require any additional file upload.
    navigateTo("#/quote");
  };

  // Submit quote to server
  const handleSubmitQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.whatsapp.trim()) {
      alert("Please fill in Name and WhatsApp fields.");
      return;
    }
    
    // If NOT from gallery catalog, file upload is required
    if (!customizingProject && selectedFiles.length === 0) {
      alert("Please upload at least one 3D design file (STL, OBJ, STEP, or supporting drawings) to receive an accurate quote.");
      return;
    }

    setIsUploading(true);
    const body = new FormData();
    body.append("name", formData.name);
    body.append("whatsapp", formData.whatsapp);
    body.append("email", formData.email);
    body.append("quantity", String(formData.quantity));
    body.append("material", formData.material);

    // Append color & project reference ID so user can't manually edit or delete it
    const finalDescription = customizingProject
      ? `${formData.description}\n\n[SELECTED GALLERY CUSTOMIZATION ITEM ID: ${customizingProject.id} (${customizingProject.title})]`
      : formData.description;
    
    body.append("description", finalDescription);

    selectedFiles.forEach((file) => {
      body.append("design_files", file);
    });

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        body,
      });

      if (res.ok) {
        const order: Order = await res.json();
        setUploadSuccessOrder(order);
        // Reset state values
        setFormData({
          name: "",
          whatsapp: "",
          email: "",
          quantity: 1,
          material: availableFilaments[0]?.name || "PLA (Biodegradable Standard)",
          color: availableColors[0]?.name || "Imperial Violet",
          description: "",
        });
        setSelectedFiles([]);
        setCustomizingProject(null);
      } else {
        const err = await res.json();
        alert(`Failed to upload quotation request: ${err.error || "Server issue."}`);
      }
    } catch (err) {
      console.error("Quotation submission error:", err);
      alert("Failed connecting to operational servers. Please review connection.");
    } finally {
      setIsUploading(false);
    }
  };

  // Direct Tracking details finder
  const handleSearchTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError("");
    setTrackedOrder(null);
    if (!trackOrderId.trim()) return;

    setIsSearchingTrack(true);
    try {
      const res = await fetch(`/api/orders/${trackOrderId.trim()}`);
      if (res.ok) {
        const data = await res.json();
        setTrackedOrder(data);
      } else {
        setTrackError("Order ID not found inside database. Double check spacing and structure.");
      }
    } catch (err) {
      setTrackError("Failed matching tracking codes. Please try again.");
    } finally {
      setIsSearchingTrack(false);
    }
  };

  const fetchTrackingDetails = async (id: string) => {
    try {
      const res = await fetch(`/api/orders/${id}`);
      if (res.ok) {
        const data = await res.json();
        setTrackedOrder(data);
      }
    } catch (err) {}
  };

  // Fetch Payment order details
  const fetchPaymentOrderDetails = async (id: string) => {
    setPaymentError("");
    setPaymentOrder(null);
    setIsSearchingPayment(true);
    try {
      const res = await fetch(`/api/orders/${id}`);
      if (res.ok) {
        const data = await res.json();
        setPaymentOrder(data);
      } else {
        setPaymentError("Could not retrieve payment parameters for this Order ID.");
      }
    } catch (err) {
      setPaymentError("Server inquiry failure tracking order details.");
    } finally {
      setIsSearchingPayment(false);
    }
  };

  const handleSearchPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentOrderId.trim()) return;
    fetchPaymentOrderDetails(paymentOrderId.trim());
  };

  // Dynamic injection load of Paystack Scripts
  const loadPaystackScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if ((window as any).PaystackPop) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://js.paystack.co/v1/inline.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // Paystack transaction process trigger
  const handlePaystackPayment = async () => {
    if (!paymentOrder || !paymentOrder.quote_amount) return;

    setPaymentInProgress(true);
    setPaymentStatusMessage("Initializing Paystack Payment inline modules...");

    const isDemoMode = paystackConfig.isDemo;
    const publicKey = paystackConfig.publicKey;

    if (isDemoMode) {
      // 💡 Simulate Sandbox Paystack inline experience seamlessly
      setPaymentStatusMessage("Simulating Paystack checkout credentials...");
      setTimeout(async () => {
        const mockReference = `MOCK_PAY_${Date.now()}_REF`;
        try {
          const verifyRes = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: paymentOrder.id,
              reference: mockReference,
            }),
          });
          const responseData = await verifyRes.json();
          if (responseData.success) {
            setPaymentOrder(responseData.order);
            setPaymentStatusMessage("Payment success! Simulation completed.");
            showToast("Payment successful! Direct receipt issued instantly.", "success");
          } else {
            showToast("Verification failed in sandbox mode.", "error");
          }
        } catch (err) {
          console.error(err);
          showToast("Network fault executing payment simulation.", "error");
        } finally {
          setPaymentInProgress(false);
        }
      }, 1500);
      return;
    }

    // REAL PAYSTACK IN LINE TRANSACTION DIALOG
    const success = await loadPaystackScript();
    if (!success) {
      showToast("Could not load payment checkout script. Check internet connectivity.", "error");
      setPaymentInProgress(false);
      return;
    }

    try {
      const paystackHandler = (window as any).PaystackPop.setup({
        key: publicKey,
        email: paymentOrder.email || "billing@instant3d.fabrication",
        amount: Math.round(paymentOrder.quote_amount * 100), // Converted to Pesewas
        currency: "GHS",
        ref: paymentOrder.id + "_" + Date.now(), // Unique format
        callback: function (response: any) {
          setPaymentStatusMessage("Verifying receipt securely with servers...");
          fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              orderId: paymentOrder.id,
              reference: response.reference,
            }),
          })
            .then((res) => res.json())
            .then((responseData) => {
              if (responseData.success) {
                setPaymentOrder(responseData.order);
                showToast("Payment successfully processed! Invoice and Receipt issued below.", "success");
              } else {
                showToast("Server validation failed for Paystack reference. Please contact support.", "error");
              }
            })
            .catch((err) => {
              console.error(err);
              showToast("Transaction was sent successfully but backend could not verify instant state.", "error");
            })
            .finally(() => {
              setPaymentInProgress(false);
            });
        },
        onClose: () => {
          showToast("Payment modal dismissed. System will retain pending quote reference.", "info");
          setPaymentInProgress(false);
        },
      });
      paystackHandler.openIframe();
    } catch (e) {
      console.error(e);
      showToast("Failed to initialize Paystack inline form.", "error");
      setPaymentInProgress(false);
    }
  };

  // ==========================================
  // AUTHORIZED ADMIN CMS BOARD ENGINE
  // ==========================================

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError("");
    if (adminPassword.trim() === "") return;

    try {
      const headers = { Authorization: `Bearer ${adminPassword}` };
      const ordersRes = await fetch("/api/admin/orders", { headers });
      
      if (ordersRes.ok) {
        setIsAdminAuthenticated(true);
        const data = await ordersRes.json();
        setAdminOrders(data);
        
        // Parallel fetch for projects as well
        const projectsRes = await fetch("/api/projects?admin=true", { headers });
        if (projectsRes.ok) {
          setAdminProjects(await projectsRes.json());
        }
      } else {
        setAdminAuthError("Invalid administrative security password key.");
      }
    } catch (err) {
      console.error("Login verification failure:", err);
      setAdminAuthError("Failed connecting to administrative servers.");
    }
  };

  const fetchAdminData = async () => {
    const headers = { Authorization: `Bearer ${adminPassword}` };
    try {
      const ordersRes = await fetch("/api/admin/orders", { headers });
      const projectsRes = await fetch("/api/projects?admin=true", { headers });

      if (ordersRes.ok && projectsRes.ok) {
        setAdminOrders(await ordersRes.json());
        setAdminProjects(await projectsRes.json());
      }
    } catch (err) {
      console.error("Dashboard ingestion error loading datasets", err);
    }
  };

  const handleOpenOrderEditor = (order: Order) => {
    setEditingOrder(order);
    setEditingQuoteAmount(order.quote_amount || 0);
    setEditingOrderStatus(order.status);
  };

  const handleSaveOrderQuoteStatus = async () => {
    if (!editingOrder) return;
    setIsActioningOrder(true);

    const headers = {
      Authorization: `Bearer ${adminPassword}`,
      "Content-Type": "application/json",
    };

    try {
      // First assign quote price if updated
      const resQuote = await fetch(`/api/admin/orders/${editingOrder.id}/quote`, {
        method: "POST",
        headers,
        body: JSON.stringify({ quote_amount: editingQuoteAmount }),
      });

      // Update actual process status explicitly
      const resStatus = await fetch(`/api/admin/orders/${editingOrder.id}`, {
        method: "PUT",
        headers,
        body: JSON.stringify({ status: editingOrderStatus }),
      });

      if (resQuote.ok && resStatus.ok) {
        await fetchAdminData(); // refresh
        setEditingOrder(null);
        alert("Action completed! Quotation pricing models updated successfully.");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsActioningOrder(false);
    }
  };

  // Add Dynamic Project (CMS feature verification)
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectForm.title.trim()) {
      alert("Title is required");
      return;
    }

    setIsSavingProject(true);
    const headers = {
      Authorization: `Bearer ${adminPassword}`,
      "Content-Type": "application/json",
    };

    try {
      // 1. Create structure entry
      const pRes = await fetch("/api/projects", {
        method: "POST",
        headers,
        body: JSON.stringify(projectForm),
      });

      if (pRes.ok) {
        const newProject: Project = await pRes.json();

        // 2. Upload asset files if any
        if (projectFormFiles.length > 0) {
          const body = new FormData();
          projectFormFiles.forEach((file) => {
            body.append("project_files", file);
          });

          await fetch(`/api/projects/${newProject.id}/upload`, {
            method: "POST",
            headers: { Authorization: `Bearer ${adminPassword}` },
            body,
          });
        }

        await fetchAdminData(); // Refresh CMS listing
        loadProjects(); // Refresh public slide listing
        setShowAddProjectModal(false);
        setProjectForm({
          title: "",
          description: "",
          category: "Engineering",
          price_starting: 50,
          video_url: "",
        });
        setProjectFormFiles([]);
        alert("Innovative project design published live to social sliding feed!");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsSavingProject(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    if (!confirm("Are you sure you want to delete this custom project design off public display?")) return;

    try {
      const res = await fetch(`/api/projects/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${adminPassword}` },
      });
      if (res.ok) {
        await fetchAdminData();
        loadProjects();
        alert("Project deleted success.");
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleSaveColors = async (colors: { name: string; class: string }[]) => {
    try {
      const res = await fetch("/api/admin/colors", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminPassword}`,
        },
        body: JSON.stringify({ colors }),
      });
      if (res.ok) {
        setAvailableColors(colors);
        alert("Color swatches saved successfully to server!");
      } else {
        const data = await res.json();
        alert("Failed to save colors: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error(err);
      alert("Error saving colors.");
    }
  };

  const handleSaveFilaments = async (filaments: { name: string }[]) => {
    try {
      const res = await fetch("/api/admin/filaments", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${adminPassword}`,
        },
        body: JSON.stringify({ filaments }),
      });
      if (res.ok) {
        setAvailableFilaments(filaments);
        alert("Filaments and materials configurations saved successfully to server!");
      } else {
        const data = await res.json();
        alert("Failed to save filaments: " + (data.error || "Unknown error"));
      }
    } catch (err) {
      console.error(err);
      alert("Error saving filaments.");
    }
  };

  const handleExportCSV = async () => {
    try {
      const res = await fetch("/api/admin/export-csv", {
        headers: { Authorization: `Bearer ${adminPassword}` },
      });
      if (res.ok) {
        const text = await res.text();
        const blob = new Blob([text], { type: "text/csv" });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `instant3d-orders-${Date.now()}.csv`;
        a.click();
      }
    } catch (err) {
      alert("Export failed.");
    }
  };

  // Helper calculating administrative operational values
  const getAdminStats = () => {
    const totalQuoted = adminOrders.reduce((acc, o) => acc + (o.quote_amount || 0), 0);
    const totalPaid = adminOrders.reduce((acc, o) => acc + (o.paid_amount || 0), 0);
    const awaitingReview = adminOrders.filter((o) => o.status === "Awaiting Review").length;
    return { totalQuoted, totalPaid, awaitingReview };
  };

  const changeSlideImageIdx = (id: string, delta: number, max: number) => {
    const current = activeProjectImageIdx[id] || 0;
    let next = current + delta;
    if (next < 0) next = max - 1;
    if (next >= max) next = 0;
    setActiveProjectImageIdx({
      ...activeProjectImageIdx,
      [id]: next
    });
  };

  const handleLogoClick = (e: React.MouseEvent) => {
    e.preventDefault();
    setLogoClicks((prev) => {
      const next = prev + 1;
      if (next >= 5) {
        navigateTo("#/admin");
        return 0;
      }
      return next;
    });
    if (logoClicks < 4) {
      navigateTo("#/");
    }
  };

  return (
    <div id="full-page-container" className="min-h-screen bg-white text-[#111827] flex flex-col font-sans selection:bg-violet-100 selection:text-violet-900 transition-colors duration-200 relative overflow-x-hidden">
      
      {/* 🔮 Frosted Background Mesh Decorative Blobs (Layered behind everything) */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[10%] left-[-10%] w-[45vw] h-[45vw] rounded-full bg-gradient-to-tr from-violet-500/5 to-fuchsia-500/5 blur-[120px]" />
        <div className="absolute top-[50%] right-[-10%] w-[50vw] h-[50vw] rounded-full bg-gradient-to-br from-indigo-500/5 to-purple-500/5 blur-[130px]" />
        <div className="absolute bottom-[-10%] left-[20%] w-[40vw] h-[40vw] rounded-full bg-gradient-to-r from-violet-500/5 to-transparent blur-[100px]" />
      </div>

      {/* 🧭 FLOATING GLASS UNIFIED HEADER */}
      <header id="main-glass-header" className="fixed top-0 left-0 right-0 z-50 h-16 glass-header flex items-center justify-between px-4 sm:px-6">
        <div className="flex items-center space-x-3 z-10">
          <div
            onClick={handleLogoClick}
            className="flex items-center space-x-2.5 group cursor-pointer select-none"
          >
            <div className="w-8 h-8 flex items-center justify-center transition-transform duration-300 group-hover:scale-105">
              <svg className="w-full h-full" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Outer outward-pointing 3D arrows */}
                <g transform="rotate(0, 50, 56)">
                  <path d="M50,14 L42,24 H47 V34 H53 V24 H58 Z" fill="#7c3aed" />
                </g>
                <g transform="rotate(-120, 50, 56)">
                  <path d="M50,14 L42,24 H47 V34 H53 V24 H58 Z" fill="#7c3aed" />
                </g>
                <g transform="rotate(120, 50, 56)">
                  <path d="M50,14 L42,24 H47 V34 H53 V24 H58 Z" fill="#7c3aed" />
                </g>

                {/* Solid isometric floating cube at the center */}
                {/* Top Face */}
                <polygon points="50,38 66,47 50,56 34,47" fill="#27272a" />
                {/* Left Face */}
                <polygon points="34,47 50,56 50,74 34,65" fill="#000000" />
                {/* Right Face */}
                <polygon points="66,47 50,56 50,74 66,65" fill="#52525b" />
              </svg>
            </div>
            <div className="hidden min-[540px]:flex flex-col">
              <span className="font-extrabold text-sm md:text-sm tracking-widest text-zinc-900 uppercase font-sans leading-none">
                Triple Dimension
              </span>
              <span className="text-[10px] text-violet-600 font-extrabold tracking-wider uppercase leading-none mt-0.5">
                Instant 3D Printing
              </span>
            </div>
          </div>
        </div>

        {/* Dynamic Route Navigation Menu Items */}
        <nav className="flex items-center space-x-1 sm:space-x-3 text-xs sm:text-sm font-medium z-10">
          <a
            onClick={() => navigateTo("#/")}
            className={`cursor-pointer px-2 py-1.5 sm:px-3 sm:py-1.5 rounded-lg transition-all ${
              view === "feed" ? "bg-violet-50 text-violet-600 font-semibold shadow-sm border border-violet-100 backdrop-blur-md" : "text-gray-650 hover:text-gray-900 hover:bg-white/40"
            }`}
          >
            Browse
          </a>
          <a
            onClick={() => navigateTo("#/quote")}
            className={`cursor-pointer px-2 py-1.5 sm:px-3 sm:py-1.5 rounded-lg transition-all ${
              view === "quote" ? "bg-violet-50 text-violet-600 font-semibold shadow-sm border border-violet-100 backdrop-blur-md" : "text-gray-650 hover:text-gray-900 hover:bg-white/40"
            }`}
          >
            Get Quote
          </a>
          <a
            onClick={() => navigateTo("#/track")}
            className={`cursor-pointer px-2 py-1.5 sm:px-3 sm:py-1.5 rounded-lg transition-all ${
              view === "track" ? "bg-violet-50 text-violet-600 font-semibold shadow-sm border border-violet-100 backdrop-blur-md" : "text-gray-650 hover:text-gray-900 hover:bg-white/40"
            }`}
          >
            <span className="hidden sm:inline">Track Order</span>
            <span className="sm:hidden">Track</span>
          </a>

          {/* 💳 Payment Route Fast entry */}
          <a
            onClick={() => navigateTo("#/payment")}
            className="p-1.5 min-[480px]:p-2 sm:px-3 sm:py-1.5 bg-blue-50/40 backdrop-blur-md text-blue-700 rounded-lg border border-blue-200/40 hover:bg-blue-100/50 flex items-center space-x-1 transition-all"
            title="Fast Payment Desk"
          >
            <CreditCard className="w-4 h-4" />
            <span className="hidden min-[480px]:inline font-semibold">Pay Quote</span>
          </a>
        </nav>
      </header>

      {/* ==========================================
          🧱 CLIENT ROUTE DISPATCH PANEL
          ========================================== */}
      <main className="flex-grow pt-16">
        <AnimatePresence mode="wait">
          
          {/* 📱 1. VIEW: PREMIUM PORTFOLIO SHOWCASE GRID DISPLAY */}
          {view === "feed" && (
            <motion.div
              key="feed-view"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 space-y-8"
            >
              {/* 🔍 Search & Filters Panel Bar */}
              <div className="bg-white rounded-2xl p-4 sm:p-6 border border-gray-200/60 shadow-xl space-y-4 max-w-6xl mx-auto">
                <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
                  
                  {/* Category Capsules */}
                  <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 w-full md:w-auto -mx-4 px-4 md:mx-0 md:px-0 scrollbar-none snap-x whitespace-nowrap scroll-smooth">
                    {["All", "Engineering", "Art & Toys", "Architectural", "Prototyping", "Medical"].map((cat) => (
                      <button
                        key={cat}
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all border shrink-0 snap-start ${
                          selectedCategory === cat
                            ? "bg-violet-600 text-white border-violet-600 shadow-md"
                            : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100 hover:text-gray-950"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Search Bar Input */}
                  <div className="relative w-full md:w-80">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                      <Search className="w-4 h-4" />
                    </span>
                    <input
                      type="text"
                      placeholder="Search design gallery..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-violet-600 transition-all font-medium text-gray-800"
                    />
                  </div>

                </div>
              </div>

              {/* 📦 Showcase Prints Catalog Grid */}
              {projects.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-gray-400 space-y-4">
                  <RefreshCw className="w-10 h-10 animate-spin text-violet-600" />
                  <p className="font-semibold text-base tracking-wide">Loading custom print works catalog...</p>
                </div>
              ) : (() => {
                const filtered = projects.filter(proj => {
                  const mClass = selectedCategory === "All" || proj.category === selectedCategory;
                  const mQuery = proj.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                                 proj.description.toLowerCase().includes(searchQuery.toLowerCase());
                  return mClass && mQuery;
                });

                if (filtered.length === 0) {
                  return (
                    <div className="text-center py-20 bg-gray-50 rounded-2xl border border-dashed border-gray-200 max-w-6xl mx-auto space-y-3">
                      <p className="text-gray-400 font-bold text-lg">No matching print designs found</p>
                      <p className="text-gray-500 text-sm">Try choosing another category or clearing your search term.</p>
                      <button
                        onClick={() => { setSelectedCategory("All"); setSearchQuery(""); }}
                        className="p-2.5 px-6 bg-gray-105 hover:bg-gray-200 rounded-xl font-bold text-xs uppercase transition-all"
                      >
                        Reset filters
                      </button>
                    </div>
                  );
                }

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8 max-w-6xl mx-auto pb-12">
                    {filtered.map((proj) => {
                      const currentImgIdx = activeProjectImageIdx[proj.id] || 0;
                      const maxImages = proj.image_urls.length;

                      return (
                        <div
                          key={proj.id}
                          className="group bg-white rounded-2xl border border-gray-200/70 overflow-hidden shadow-sm hover:shadow-xl transition-all flex flex-col justify-between"
                        >
                          {/* Card Image Container */}
                          <div className="relative aspect-square w-full bg-slate-50 overflow-hidden border-b border-gray-100">
                            
                            {maxImages > 0 ? (
                              <img
                                loading="lazy"
                                src={proj.image_urls[currentImgIdx]}
                                alt={proj.title}
                                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="flex flex-col items-center justify-center h-full text-gray-400 space-y-2">
                                <svg className="w-12 h-12 stroke-current" viewBox="0 0 24 24" fill="none" strokeWidth="1.5">
                                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
                                </svg>
                                <span className="text-xs font-semibold">CAD Design Model</span>
                              </div>
                            )}

                            {/* Overlaid Badges */}
                            <div className="absolute top-3 left-3 z-10 flex flex-col gap-1.5">
                              <span className="px-2.5 py-1 rounded-full text-[10px] uppercase font-extrabold tracking-wider bg-black/60 text-white backdrop-blur-md shadow-sm">
                                {proj.category}
                              </span>
                            </div>
                               {proj.price_starting > 0 && (
                              <div className="absolute top-3 right-3 z-10">
                                <span className="px-2.5 py-1 rounded-full text-[10px] font-mono font-black bg-violet-600 text-white shadow-md">
                                  Starting GH₵ {proj.price_starting}
                                </span>
                              </div>
                            )}

                            {/* Image Slider Controls (Overlay on hover) */}
                            {maxImages > 1 && (
                              <div className="absolute inset-x-0 bottom-4 px-3 flex justify-between items-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    changeSlideImageIdx(proj.id, -1, maxImages);
                                  }}
                                  className="p-1 px-2 bg-black/50 hover:bg-black/85 text-white rounded-lg text-xs font-bold transition-all shadow-md cursor-pointer"
                                >
                                  &larr;
                                </button>
                                
                                <div className="flex space-x-1">
                                  {proj.image_urls.map((_, dotIdx) => (
                                    <span
                                      key={dotIdx}
                                      className={`h-1.5 rounded-full transition-all ${
                                        dotIdx === currentImgIdx ? "w-3 bg-violet-600" : "w-1.5 bg-white/60"
                                      }`}
                                    />
                                  ))}
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    changeSlideImageIdx(proj.id, 1, maxImages);
                                  }}
                                  className="p-1 px-2 bg-black/50 hover:bg-black/85 text-white rounded-lg text-xs font-bold transition-all shadow-md cursor-pointer"
                                >
                                  &rarr;
                                </button>
                              </div>
                            )}

                          </div>

                          {/* Card Body */}
                          <div className="p-5 flex-grow flex flex-col justify-between space-y-4">
                            <div className="space-y-1.5">
                              <h3 className="text-base font-extrabold text-gray-900 leading-snug group-hover:text-violet-600 transition-colors">
                                {proj.title}
                              </h3>
                              <p className="text-xs text-gray-500 font-medium leading-relaxed line-clamp-2">
                                {proj.description}
                              </p>
                            </div>

                            {/* Card Footer Actions */}
                            <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                              
                              {/* Likes indicator */}
                              <div className="flex items-center space-x-1.5">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleLikeProject(proj.id, e);
                                  }}
                                  className="p-1.5 hover:bg-red-50 text-gray-400 hover:text-red-500 rounded-lg transition-colors flex items-center justify-center"
                                  title="Like design"
                                >
                                  <Heart className={`w-4 h-4 ${likedProjectIds.includes(proj.id) ? "fill-red-500 text-red-500" : ""}`} />
                                </button>
                                <span className="text-[11px] font-bold text-gray-600 font-mono">
                                  {proj.likes} Likes
                                </span>
                              </div>

                              <button
                                onClick={() => orderProjectShortcut(proj)}
                                className="p-2 px-3.5 bg-gray-50 hover:bg-violet-600 font-extrabold text-violet-600 hover:text-white rounded-xl text-[11px] transition-all flex items-center space-x-1 border border-violet-100"
                              >
                                <span>Customize</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>

                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}

            </motion.div>
          )}

          {/* 🧾 2. VIEW: ORDER FORM / QUOTE REQUEST */}
          {view === "quote" && (
            <motion.div
              key="quote-view"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="max-w-3xl mx-auto px-4 py-8 sm:py-12 space-y-8"
            >
              <div className="text-center space-y-3 font-sans">
                <span className="text-xs font-bold uppercase tracking-wider text-violet-600">Triple Dimension Fabrication</span>
                <h2 className="text-3xl font-extrabold tracking-tight text-gray-900">Instant 3D Printing Quote Engine</h2>
                <p className="text-gray-500 text-sm max-w-xl mx-auto leading-relaxed">
                  Upload your 3D models below to begin specifications setup. We process custom production runs and issue quotes in real-time.
                </p>
              </div>

              {/* Multi-step submission form */}
              <div className="frosted-card rounded-2xl p-6 sm:p-8 z-10">
                
                {uploadSuccessOrder ? (
                  // Success layout screen
                  <div className="text-center py-6 space-y-6">
                    <div className="w-16 h-16 bg-violet-50 text-violet-600 rounded-full flex items-center justify-center mx-auto border border-violet-200">
                      <Check className="w-8 h-8 font-bold" />
                    </div>
                    
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-violet-600 uppercase tracking-wide">Request Logged Successfully</p>
                      <h3 className="text-2xl font-bold text-gray-900">Order ID Issued</h3>
                      <div className="bg-white/50 backdrop-blur-md py-3 px-6 rounded-lg font-mono text-xl font-extrabold text-violet-600 tracking-wide inline-flex items-center justify-center space-x-3 border border-white/70 shadow-inner">
                        <span>{uploadSuccessOrder.id}</span>
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(uploadSuccessOrder.id);
                            setIsIdCopied(true);
                            setTimeout(() => setIsIdCopied(false), 4000);
                          }}
                          className={`p-1 px-2.5 rounded text-xs font-semibold shadow-sm transition-all duration-200 ${
                            isIdCopied 
                              ? "bg-emerald-100 border border-emerald-300 text-emerald-800 scale-105" 
                              : "bg-violet-50 border border-violet-200/40 text-violet-600 hover:bg-violet-100/50"
                          }`}
                          title="Copy Code"
                        >
                          {isIdCopied ? "Copied" : "Copy"}
                        </button>
                      </div>
                    </div>

                    <div className="text-sm text-gray-600 max-w-md mx-auto leading-relaxed space-y-4">
                      <p>
                        Thank you, <span className="font-bold text-gray-900">{uploadSuccessOrder.name}</span>. Your 3D design files are successfully stored in our <b>{uploadSuccessOrder.id}</b> folder registry.
                      </p>
                      <p>Our engineers will review the geometry constraints and issue a pricing quote. You can track this instantly using the options below.</p>
                    </div>

                    <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3">
                      <button
                        onClick={() => {
                          setUploadSuccessOrder(null);
                          setIsIdCopied(false);
                        }}
                        className="w-full sm:w-auto px-5 py-2.5 bg-white/40 hover:bg-white/60 border border-white/60 rounded-lg text-sm font-bold transition-all text-gray-800"
                      >
                        Submit another print
                      </button>

                      <button
                        onClick={() => navigateTo(`#/track?order=${uploadSuccessOrder.id}`)}
                        className="w-full sm:w-auto px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-sm transition-all flex items-center justify-center space-x-1"
                      >
                        <span>Track Status</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      <a
                        href={`https://wa.me/233537090117?text=Hello%20Triple%20Dimension,%20I%20just%20uploaded%20my%203D%20model.%20My%20Order%20ID%20is%20${uploadSuccessOrder.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full sm:w-auto px-5 py-2.5 bg-[#25D366] hover:bg-[#20ba5a] text-white font-bold rounded-lg text-sm transition-all flex items-center justify-center space-x-2"
                      >
                        <Phone className="w-4 h-4 fill-white text-transparent shrink-0" />
                        <span>Send to WhatsApp</span>
                      </a>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitQuote} className="space-y-6">
                    
                    {/* Customer Identity Parameters */}
                    <div className="space-y-4">
                      <h3 className="text-lg font-bold text-gray-950 border-b border-gray-200/55 pb-2.5 flex items-center space-x-2">
                        <span className="w-1 h-3.5 bg-violet-600 rounded"></span>
                        <span>1. Contact Information</span>
                      </h3>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-700">Full Name <span className="text-red-500">*</span></label>
                          <input
                            required
                            type="text"
                            placeholder="John Doe"
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            className="w-full p-2.5 bg-white/40 border border-gray-300 hover:border-gray-450 rounded-lg text-sm input-focus select-all font-medium"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-700">WhatsApp Phone <span className="text-red-500">*</span></label>
                          <input
                            required
                            type="tel"
                            placeholder="e.g. 053 709 117"
                            value={formData.whatsapp}
                            onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                            className="w-full p-2.5 bg-white/40 border border-gray-300 hover:border-gray-450 rounded-lg text-sm input-focus select-all font-medium font-mono"
                          />
                          <p className="text-[10px] text-gray-500">Must be active/linked for WhatsApp updates.</p>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-700">Email Address (Optional)</label>
                        <input
                          type="email"
                          placeholder="john@example.com"
                          value={formData.email}
                          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                          className="w-full p-2.5 bg-white/40 border border-gray-300 hover:border-gray-450 rounded-lg text-sm input-focus font-medium"
                        />
                      </div>
                    </div>

                    {/* Industrial Parameters */}
                    <div className="space-y-4 pt-4">
                      <h3 className="text-lg font-bold text-gray-950 border-b border-gray-200/55 pb-2.5 flex items-center space-x-2">
                        <span className="w-1 h-3.5 bg-violet-600 rounded"></span>
                        <span>2. Fabrication Parameters</span>
                      </h3>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-gray-700">Order Quantity</label>
                          <input
                            type="number"
                            min="1"
                            value={formData.quantity}
                            onChange={(e) => setFormData({ ...formData, quantity: Number(e.target.value) || 1 })}
                            className="w-full p-2.5 bg-white/40 border border-gray-300 hover:border-gray-450 rounded-lg text-sm input-focus font-mono font-bold"
                          />
                        </div>

                        <div className="space-y-1.5 flex flex-col justify-between">
                          <div className="space-y-1.5">
                            <label className="text-xs font-bold text-gray-700">Filament/Material Class</label>
                            <select
                              value={formData.material}
                              onChange={(e) => setFormData({ ...formData, material: e.target.value })}
                              className="w-full p-2.5 bg-white/40 border border-gray-300 hover:border-gray-450 rounded-lg text-sm input-focus font-medium"
                            >
                              {availableFilaments.length > 0 ? (
                                availableFilaments.map((f) => (
                                  <option key={f.name} value={f.name}>{f.name}</option>
                                ))
                              ) : (
                                <>
                                  <option value="PLA (Biodegradable Standard)">PLA (Biodegradable Standard)</option>
                                  <option value="Silk/Matte Colored PLA">Silk/Matte Colored PLA</option>
                                  <option value="PETG (Structural, Water resistant)">PETG (Structural, Water resistant)</option>
                                  <option value="SLA Precision resin (Smooth molds)">SLA Precision resin (Smooth molds)</option>
                                  <option value="Tough high-temp resin">Tough high-temp resin</option>
                                  <option value="Nylon PA12">Nylon PA12</option>
                                  <option value="Carbon Fiber PETG (High friction strength)">Carbon Fiber PETG (High friction strength)</option>
                                </>
                              )}
                            </select>
                          </div>
                        </div>
                      </div>

                      {/* Vibrant Swatches Circular choice buttons */}
                      <div className="space-y-2.5 p-3 rounded-xl bg-violet-50/40 border border-violet-100/50">
                        <label className="text-xs font-extrabold text-gray-800 tracking-wide block uppercase">Filament Product Selection (Color Swatches)</label>
                        <div className="flex flex-wrap gap-2.5 items-center">
                          {(availableColors.length > 0 ? availableColors : [
                            { name: "Imperial Violet", class: "bg-violet-600 border-violet-700 hover:ring-violet-300 text-violet-600" },
                            { name: "Ultramarine Blue", class: "bg-blue-600 border-blue-700 hover:ring-blue-300 text-blue-600" },
                            { name: "Serrated Red", class: "bg-red-500 border-red-600 hover:ring-red-200 text-red-500" },
                            { name: "Toxic Green", class: "bg-emerald-500 border-emerald-600 hover:ring-emerald-200 text-emerald-500" },
                            { name: "Neon Yellow", class: "bg-yellow-400 border-yellow-500 hover:ring-yellow-105 text-yellow-500" },
                            { name: "Pure White", class: "bg-white border-gray-300 hover:ring-gray-100 text-gray-400" },
                            { name: "Matte Black", class: "bg-neutral-900 border-black hover:ring-neutral-400 text-gray-800" },
                          ]).map((col) => (
                            <button
                              key={col.name}
                              type="button"
                              onClick={() => setFormData({ ...formData, color: col.name })}
                              className={`w-7 h-7 rounded-full border cursor-pointer transition-all hover:scale-110 flex items-center justify-center focus:ring-2 focus:ring-violet-500 focus:outline-none ${col.class} ${
                                formData.color === col.name ? "ring-2 ring-violet-500 scale-110 shadow-md" : "scale-100"
                              }`}
                              title={col.name}
                            >
                              {formData.color === col.name && (
                                <span className={`w-1.5 h-1.5 rounded-full ${col.name === "Pure White" || col.class.includes("bg-white") ? "bg-black" : "bg-white"}`} />
                              )}
                            </button>
                          ))}
                        </div>
                        <p className="text-[10px] text-gray-500">
                          Active Filament Choice: <span className="font-bold text-violet-700 uppercase tracking-widest">{formData.color}</span>
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-gray-700 block">Print Instructions & Notes</label>
                        <textarea
                          rows={4}
                          placeholder="Please note layer height (0.2mm / 0.12mm), infill densities (e.g. 20% cubic), scaling dimensions, or if you require supportive engineering mounts."
                          value={formData.description}
                          onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                          className="w-full p-2.5 bg-white/40 border border-gray-300 hover:border-gray-450 rounded-lg text-sm input-focus leading-relaxed font-medium"
                        />
                        {customizingProject && (
                          <div className="mt-2.5 p-3 bg-violet-50/80 border border-violet-200/50 rounded-xl space-y-1 shadow-sm">
                            <span className="text-[10px] font-extrabold text-violet-700 tracking-wider block uppercase">📌 LOCKED DESIGN SPEC Suffix (System Appended)</span>
                            <div className="flex items-center justify-between gap-3 flex-wrap">
                              <p className="text-xs text-gray-750 leading-relaxed">
                                This order will customize template <b>{customizingProject.title}</b>. Reference ID: <code className="bg-white px-1.5 py-0.5 rounded border border-gray-150 font-bold text-violet-800 font-mono text-[11px] select-all">{customizingProject.id}</code>
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setCustomizingProject(null);
                                  setSelectedFiles([]);
                                }}
                                className="px-2.5 py-1 bg-white hover:bg-red-50 text-[10px] text-red-600 font-bold border border-red-200 rounded-lg shadow-sm transition-all"
                              >
                                Cancel Customization
                              </button>
                            </div>
                            <span className="text-[9px] text-gray-500 italic block">This ID guarantees the fabricator matches your custom print with our catalog design. You do not need to upload any design file.</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* STL Uploader Interface */}
                    <div className="space-y-4 pt-4">
                      <h3 className="text-lg font-bold text-gray-900 border-b border-gray-200/50 pb-2 flex items-center space-x-2">
                        <span className="w-1 h-3.5 bg-violet-600 rounded"></span>
                        <span>3. Design Files</span>
                      </h3>
                      
                      {customizingProject ? (
                        <div className="border border-violet-100/80 bg-violet-50/30 rounded-2xl p-6 text-center space-y-4 shadow-inner">
                          <div className="w-12 h-12 rounded-full bg-violet-100 flex items-center justify-center mx-auto text-violet-600 font-bold text-sm">
                            ✓
                          </div>
                          <div className="space-y-1">
                            <p className="text-sm font-extrabold text-gray-900">Custom File Upload Bypassed</p>
                            <p className="text-xs text-gray-650 max-w-md mx-auto leading-relaxed">
                              You selected gallery item <b>"{customizingProject.title}"</b> (Reference ID: <b>{customizingProject.id}</b>). The admin will manufacture this template using your color & filament specs.
                            </p>
                          </div>
                          <div className="pt-1 border-t border-violet-100/50">
                            <button
                              type="button"
                              onClick={() => {
                                setCustomizingProject(null);
                                setSelectedFiles([]);
                              }}
                              className="text-xs font-bold text-violet-600 hover:text-violet-800 underline underline-offset-2"
                            >
                              Want to print your own custom STL file instead? Click here
                            </button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <div
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={handleFileDrop}
                            className="border-2 border-dashed border-violet-200 hover:border-violet-600 rounded-2xl p-6 text-center space-y-3 cursor-pointer bg-white/10 hover:bg-violet-50/20 transition-all"
                            onClick={() => fileInputRef.current?.click()}
                          >
                            <Upload className="w-10 h-10 text-gray-400 mx-auto" />
                            <div>
                              <p className="text-sm font-bold text-gray-800">Drag & Drop files here, or click to browse</p>
                              <p className="text-[10px] text-gray-500 mt-1">Accepting files like .STL, .OBJ, .STEP, .IGS, .3MF, .PDF models (Max 50MB)</p>
                            </div>
                            <input
                              ref={fileInputRef}
                              type="file"
                              multiple
                              onChange={handleFileSelect}
                              className="hidden"
                            />
                          </div>

                          {selectedFiles.length > 0 && (
                            <div className="space-y-2">
                              <p className="text-xs font-bold text-gray-700">Selected Files ({selectedFiles.length})</p>
                              <div className="divide-y divide-gray-100 max-h-48 overflow-y-auto bg-white/40 border border-gray-200/50 rounded-lg">
                                {selectedFiles.map((file, idx) => (
                                  <div key={idx} className="flex items-center justify-between p-2.5 text-xs text-gray-650">
                                    <div className="flex items-center space-x-2 truncate">
                                      <span className="p-1 px-1.5 bg-violet-50 border border-violet-200/40 text-violet-600 rounded shrink-0 font-bold text-[10px]">3D</span>
                                      <span className="font-semibold truncate text-gray-800">{file.name}</span>
                                      <span className="text-gray-500 font-mono">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={(e) => { e.stopPropagation(); removeSelectedFile(idx); }}
                                      className="p-1 hover:bg-gray-200 text-gray-400 hover:text-red-650 rounded"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </div>

                    {/* Submission triggers */}
                    <div className="pt-4">
                      <button
                        type="submit"
                        disabled={isUploading}
                        className="w-full py-4 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl tracking-wider uppercase transition-all shadow-md hover:shadow-violet-200/50 flex items-center justify-center space-x-2 disabled:bg-gray-300 disabled:cursor-not-allowed border border-white/10"
                      >
                        {isUploading ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>Processing geometry data... please wait</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            <span>📁 Submitting designs for review</span>
                          </>
                        )}
                      </button>
                    </div>

                  </form>
                )}

              </div>

            </motion.div>
          )}

          {/* 💳 3. VIEW: PAYMENT CHECKOUT CORNER */}
          {view === "payment" && (
            <motion.div
              key="payment-view"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="max-w-2xl mx-auto px-4 py-8 sm:py-16 text-center space-y-8 z-10 relative"
            >
              <div className="space-y-3">
                <span className="p-3 bg-violet-50 text-violet-600 rounded-full inline-flex border border-violet-100 shadow-md">
                  <CreditCard className="w-8 h-8" />
                </span>
                <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">Payment Checkout Center</h1>
                <p className="text-gray-500 text-sm max-w-sm mx-auto">
                  Instant Paystack quotation portal. Securely finalize payments and authorize your print queues.
                </p>
              </div>

              {/* Inquiry Input Form */}
              <form onSubmit={handleSearchPayment} className="max-w-md mx-auto flex items-center space-x-2 bg-white/40 backdrop-blur-md p-2 border border-white/70 rounded-xl shadow-md">
                <Search className="w-4 h-4 text-violet-600 ml-2 font-bold" />
                <input
                  required
                  type="text"
                  placeholder="Enter Order ID (e.g., I3D-8E14B82A)"
                  value={paymentOrderId}
                  onChange={(e) => setPaymentOrderId(e.target.value.toUpperCase())}
                  className="flex-grow p-1.5 text-sm bg-transparent outline-none focus:ring-0 font-mono font-bold text-gray-800"
                />
                <button
                  type="submit"
                  disabled={isSearchingPayment}
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold uppercase rounded-lg transition-all border border-white/10"
                >
                  {isSearchingPayment ? "Locating..." : "Find"}
                </button>
              </form>

              {paymentError && (
                <div className="p-4 rounded-xl bg-red-50/50 backdrop-blur-md text-red-700 text-sm flex items-center space-x-2 max-w-md mx-auto border border-red-200/50">
                  <Info className="w-4 h-4 shrink-0" />
                  <span className="font-semibold">{paymentError}</span>
                </div>
              )}

              {/* Order payment card container */}
              {paymentOrder && (
                <div className="frosted-card rounded-2xl max-w-lg mx-auto overflow-hidden text-left shadow-2xl border border-white/60">
                  
                  {/* Status header ribbon */}
                  <div className={`py-4 px-6 flex items-center justify-between border-b border-gray-200/50 ${
                    paymentOrder.status === "Paid" ? "bg-green-100/40 text-green-800" :
                    paymentOrder.status === "Quotation Sent" ? "bg-blue-100/40 text-blue-800" :
                    "bg-gray-100/40 text-gray-700"
                  }`}>
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-xs tracking-wider uppercase text-gray-500">Order Status:</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        paymentOrder.status === "Paid" ? "badge-green" :
                        paymentOrder.status === "Quotation Sent" ? "badge-blue" :
                        "badge-amber"
                      }`}>
                        {paymentOrder.status}
                      </span>
                    </div>
                    <span className="font-mono text-sm font-bold text-gray-800">{paymentOrder.id}</span>
                  </div>

                  {/* Body values description */}
                  <div className="p-6 space-y-5">
                    
                    <div className="grid grid-cols-2 gap-4 text-xs border-b border-gray-200/50 pb-4">
                      <div>
                        <p className="text-gray-400 uppercase tracking-widest text-[9px] font-bold">Client name</p>
                        <p className="font-bold text-gray-800 mt-0.5">{paymentOrder.name}</p>
                      </div>
                      <div>
                        <p className="text-gray-400 uppercase tracking-widest text-[9px] font-bold">Fabrication Material</p>
                        <p className="font-semibold text-gray-800 mt-0.5">{paymentOrder.material}</p>
                      </div>
                      <div>
                        <p className="text-gray-400 uppercase tracking-widest text-[9px] font-bold">Quantity Request</p>
                        <p className="font-mono font-bold text-gray-800 mt-0.5">{paymentOrder.quantity} units</p>
                      </div>
                      <div>
                        <p className="text-gray-400 uppercase tracking-widest text-[9px] font-bold">Created On</p>
                        <p className="font-semibold text-gray-800 mt-0.5">{new Date(paymentOrder.created_at).toLocaleDateString()}</p>
                      </div>
                    </div>

                    {paymentOrder.status === "Awaiting Review" ? (
                      <div className="p-5 rounded-xl bg-yellow-50/45 backdrop-blur-md border border-yellow-200/50 text-xs text-yellow-800 space-y-3">
                        <div className="flex items-start space-x-2">
                          <Clock className="w-5 h-5 text-yellow-600 shrink-0" />
                          <div>
                            <p className="font-bold">Geometry assessment in progress</p>
                            <p className="mt-1 leading-relaxed">
                              Our structural engineers are reviewing your designs in our workshop. Once pricing rates are set, you can process instant checkouts here.
                            </p>
                          </div>
                        </div>
                        <a
                          href={`https://wa.me/233537090117?text=Hello%20Instant%203D,%20can%20you%20please%20review%20my%20Order%3A%20${paymentOrder.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="block text-center py-2 bg-yellow-600 hover:bg-yellow-700 text-white font-bold rounded-lg uppercase tracking-wide transition-all shadow-sm"
                        >
                          Ping Review on WhatsApp
                        </a>
                      </div>
                    ) : paymentOrder.status === "Quotation Sent" || paymentOrder.status === "Awaiting Payment" ? (
                      
                      // Checkout Quote values
                      <div className="space-y-4">
                        <div className="bg-white/40 border border-gray-200/30 p-4 rounded-xl text-center backdrop-blur-sm">
                          <p className="text-xs uppercase text-gray-400 tracking-wider font-bold">Quoted Printing Cost</p>
                          <p className="text-3xl font-extrabold text-violet-600 font-mono mt-1">GHS {paymentOrder.quote_amount?.toFixed(2)}</p>
                          <p className="text-[10px] text-gray-400 mt-1 font-medium">Price is absolute and pre-determined by our engineering team.</p>
                        </div>

                        <button
                          onClick={handlePaystackPayment}
                          disabled={paymentInProgress}
                          className="w-full py-4 bg-violet-600 hover:bg-violet-700 text-white font-bold rounded-xl uppercase tracking-wider text-sm transition-all shadow-xl hover:shadow-violet-200/50 flex items-center justify-center space-x-2 disabled:bg-gray-300 border border-white/10"
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>{paymentInProgress ? paymentStatusMessage : "💳 Pay instantly via Paystack"}</span>
                        </button>
                      </div>

                    ) : (
                      // Display Transaction details and digital receipts
                      <div className="space-y-4">
                        <div className="p-4 rounded-xl bg-violet-50 border border-violet-200 text-center space-y-1 backdrop-blur-sm">
                          <p className="text-xs text-violet-700 font-bold uppercase tracking-wider">Payment authorized successfully</p>
                          <p className="text-2xl font-black font-mono text-violet-900">Paid GHS {paymentOrder.paid_amount?.toFixed(2)}</p>
                        </div>

                        {/* DIGITAL RECEIPT SECTION */}
                        <div className="p-4 border border-dashed border-violet-200 rounded-lg space-y-3 bg-white/40 text-xs text-gray-650 backdrop-blur-sm">
                          <p className="font-bold text-center text-gray-900 uppercase border-b border-gray-200/50 pb-2">Triple Dimension Official Receipt</p>
                          
                          <div className="space-y-1.5 font-mono">
                            <div className="flex justify-between">
                              <span>Receipt ID:</span>
                              <span className="font-bold text-gray-900">{paymentOrder.receipt_id}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Order Associated:</span>
                              <span className="font-bold text-gray-900">{paymentOrder.id}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Transaction Ref:</span>
                              <span className="font-bold truncate max-w-[150px] text-gray-900" title={paymentOrder.payment_reference}>{paymentOrder.payment_reference}</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Authorization Date:</span>
                              <span className="text-gray-900">{paymentOrder.payment_date ? new Date(paymentOrder.payment_date).toLocaleString() : ""}</span>
                            </div>
                          </div>
                          
                          <div className="pt-2 text-[10px] text-gray-400 text-center border-t border-gray-200/50 select-all font-mono">
                            Verification: RC-{paymentOrder.receipt_id?.replace("RCP-","")}-{paymentOrder.id.replace("I3D-","")}
                          </div>
                        </div>

                        {/* Quick Action printable tracker */}
                        <button
                          onClick={() => navigateTo(`#/track?order=${paymentOrder.id}`)}
                          className="w-full py-2.5 bg-white/40 hover:bg-white/60 text-gray-800 text-xs font-bold uppercase rounded-xl transition-all border border-white/50"
                        >
                          Check printer stage details
                        </button>
                      </div>
                    )}

                  </div>

                </div>
              )}

            </motion.div>
          )}

          {/* 📊 4. VIEW: TIMELINE PROGRESS INTEGRATED TRACKER */}
          {view === "track" && (
            <motion.div
              key="track-view"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="max-w-xl mx-auto px-4 py-8 sm:py-16 space-y-8 z-10 relative"
            >
              <div className="space-y-2 text-center">
                <span className="p-3 bg-violet-50 text-violet-600 rounded-full inline-flex border border-violet-100 shadow-md">
                  <Activity className="w-8 h-8 font-bold" />
                </span>
                <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">Live Execution Tracker</h1>
                <p className="text-gray-500 text-sm max-w-sm mx-auto">
                  Find order queues, layer heights, and production metrics at our facility.
                </p>
              </div>

              {/* Locator Search Form */}
              <form onSubmit={handleSearchTracking} className="flex items-center space-x-2 bg-white/40 backdrop-blur-md p-2 border border-white/70 rounded-xl shadow-md">
                <Search className="w-4 h-4 text-violet-600 ml-2 animate-pulse font-bold" />
                <input
                  required
                  type="text"
                  placeholder="Insert Order ID (e.g., I3D-26A48372)"
                  value={trackOrderId}
                  onChange={(e) => setTrackOrderId(e.target.value.toUpperCase())}
                  className="flex-grow p-1.5 text-sm bg-transparent outline-none focus:ring-0 font-mono font-bold text-gray-800"
                />
                <button
                  type="submit"
                  disabled={isSearchingTrack}
                  className="px-4 py-2 bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold uppercase rounded-lg transition-all border border-white/10"
                >
                  {isSearchingTrack ? "Searching..." : "Track"}
                </button>
              </form>

              {trackError && (
                <div className="p-4 rounded-xl bg-red-50/50 backdrop-blur-md text-red-700 text-sm flex items-center space-x-2 border border-red-200/50">
                  <Info className="w-4 h-4 shrink-0" />
                  <span className="font-semibold">{trackError}</span>
                </div>
              )}

              {/* Linear Status Timeline details */}
              {trackedOrder ? (
                <div className="frosted-card rounded-2xl p-6 shadow-2xl border border-white/60 space-y-6">
                  
                  <div className="flex justify-between items-center border-b border-gray-200/50 pb-4">
                    <div>
                      <p className="text-xs text-gray-400 uppercase tracking-widest font-bold">Tracking code</p>
                      <h3 className="font-mono text-lg font-bold text-gray-900">{trackedOrder.id}</h3>
                    </div>
                    <span className="px-3 py-1 bg-violet-50 rounded-full text-xs font-bold text-violet-600 border border-violet-200 uppercase">
                      {trackedOrder.status}
                    </span>
                  </div>

                  {/* Progressive indicator bar */}
                  <div className="space-y-6 relative pl-6 border-l border-gray-200/55 ml-3">
                    
                    {/* Step 1: Submission */}
                    <div className="relative">
                      <span className="absolute -left-[31px] top-0 w-4.5 h-4.5 rounded-full bg-violet-600 text-white flex items-center justify-center font-bold text-[9px] border-2 border-white ring-4 ring-violet-50">
                        ✓
                      </span>
                      <div className="space-y-0.5">
                        <p className="font-bold text-gray-800 text-sm">Design file received</p>
                        <p className="text-xs text-gray-500 font-medium">Design upload complete & logged successfully to the server registries.</p>
                      </div>
                    </div>

                    {/* Step 2: Model Review and Slicing */}
                    <div className="relative">
                      <span className={`absolute -left-[31px] top-0 w-4.5 h-4.5 rounded-full flex items-center justify-center font-bold text-[9px] border-2 border-white ${
                        trackedOrder.status !== "Awaiting Review" ? "bg-violet-600 text-white ring-4 ring-violet-50" : "bg-gray-200 text-gray-500"
                      }`}>
                        {trackedOrder.status !== "Awaiting Review" ? "✓" : "2"}
                      </span>
                      <div className="space-y-0.5">
                        <p className="font-bold text-gray-800 text-sm">Model Review and Slicing</p>
                        <p className="text-xs text-gray-500 font-medium">
                          {trackedOrder.status === "Awaiting Review" ? "Engineers assessing design overhang structures and calculating print layouts..." : "Geometry reviewed & slicing configurations ready."}
                        </p>
                      </div>
                    </div>

                    {/* Step 3: Awaiting Payment */}
                    <div className="relative">
                      <span className={`absolute -left-[31px] top-0 w-4.5 h-4.5 rounded-full flex items-center justify-center font-bold text-[9px] border-2 border-white ${
                        ["Paid", "Printing", "Completed", "Ready For Pickup", "Delivered"].includes(trackedOrder.status) ? "bg-violet-600 text-white ring-4 ring-violet-50" : "bg-gray-200 text-gray-500"
                      }`}>
                        {["Paid", "Printing", "Completed", "Ready For Pickup", "Delivered"].includes(trackedOrder.status) ? "✓" : "3"}
                      </span>
                      <div className="space-y-0.5">
                        <p className="font-bold text-gray-800 text-sm">Awaiting Payment</p>
                        <p className="text-xs text-gray-500 font-medium">
                          {["Paid", "Printing", "Completed", "Ready For Pickup", "Delivered"].includes(trackedOrder.status) 
                            ? `Payment confirmed (Amount: GHS ${trackedOrder.paid_amount ? trackedOrder.paid_amount.toFixed(2) : trackedOrder.quote_amount?.toFixed(2)}).` 
                            : trackedOrder.status === "Awaiting Review" 
                              ? "Awaiting review completion to generate payment link." 
                              : `Invoice generated for GHS ${trackedOrder.quote_amount?.toFixed(2)}. Complete checkout payment via Paystack.`}
                        </p>
                      </div>
                    </div>

                    {/* Step 4: Printing */}
                    <div className="relative">
                      <span className={`absolute -left-[31px] top-0 w-4.5 h-4.5 rounded-full flex items-center justify-center font-bold text-[9px] border-2 border-white ${
                        ["Completed", "Ready For Pickup", "Delivered"].includes(trackedOrder.status) ? "bg-violet-600 text-white ring-4 ring-violet-50" : "bg-gray-200 text-gray-500"
                      }`}>
                        {["Completed", "Ready For Pickup", "Delivered"].includes(trackedOrder.status) ? "✓" : "4"}
                      </span>
                      <div className="space-y-0.5">
                        <p className="font-bold text-gray-800 text-sm">Printing</p>
                        <p className="text-xs text-gray-500 font-medium">
                          {trackedOrder.status === "Printing" 
                            ? "Printer active. Extruder temperature stable, translating layer paths to filament physically..." 
                            : ["Completed", "Ready For Pickup", "Delivered"].includes(trackedOrder.status) 
                              ? "Fabrication cycles finished successfully." 
                              : "Reserved & scheduled in the printing queue."}
                        </p>
                      </div>
                    </div>

                    {/* Step 5: Complete */}
                    <div className="relative">
                      <span className={`absolute -left-[31px] top-0 w-4.5 h-4.5 rounded-full flex items-center justify-center font-bold text-[9px] border-2 border-white ${
                        ["Completed", "Ready For Pickup", "Delivered"].includes(trackedOrder.status) ? "bg-violet-600 text-white ring-4 ring-violet-50" : "bg-gray-200 text-gray-500"
                      }`}>
                        {["Completed", "Ready For Pickup", "Delivered"].includes(trackedOrder.status) ? "✓" : "5"}
                      </span>
                      <div className="space-y-0.5">
                        <p className="font-bold text-gray-800 text-sm">Complete</p>
                        <p className="text-xs text-gray-500 font-medium">
                          {["Completed", "Ready For Pickup", "Delivered"].includes(trackedOrder.status) 
                            ? "Order processed! Your fabricated models are ready for delivery/pickup." 
                            : "Awaiting preceding print queue completion."}
                        </p>
                      </div>
                    </div>

                  </div>

                  {/* Actions checking WhatsApp redirect */}
                  <div className="pt-4 border-t border-gray-200/50 flex items-center justify-between text-xs font-semibold">
                    <span className="text-gray-500 font-semibold">Require expedited timelines?</span>
                    <a
                      href={`https://wa.me/233537090117?text=Hello%20Instant%203D,%20regarding%20my%20order%20status%20${trackedOrder.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded bg-violet-50 hover:bg-violet-100 font-bold text-violet-600 transition-colors border border-violet-100"
                    >
                      Ping workshop desk
                    </a>
                  </div>

                </div>
              ) : (
                <div className="text-center py-8 text-gray-400 font-bold bg-white/30 rounded-2xl border border-white/50 backdrop-blur-sm shadow-inner p-6">
                  Insert your tracking numbers to display interactive timelines.
                </div>
              )}

            </motion.div>
          )}

          {/* 🧑💻 5. VIEW: ADMINISTRATIVE AND OPERATIONAL CONTROL PANEL (CMS DIRECT) */}
          {view === "admin" && (
            <motion.div
              key="admin-view"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-7xl mx-auto px-4 py-8 space-y-8"
            >
              
              {!isAdminAuthenticated ? (
                // Administrator Gate login screen
                <div className="max-w-md mx-auto frosted-card rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl text-center border border-white/60 z-10 relative">
                  <div className="w-12 h-12 bg-red-50/50 backdrop-blur-md text-red-650 border border-red-200/50 rounded-full flex items-center justify-center mx-auto">
                    <Shield className="w-6 h-6 font-bold" />
                  </div>

                  <div>
                    <h2 className="text-xl font-extrabold text-gray-900">Triple Dimension Administration Gate</h2>
                    <p className="text-xs text-gray-500 mt-1 font-medium">Authorized access to checkout catalogs and billing models.</p>
                  </div>

                  <form onSubmit={handleAdminLogin} className="space-y-4 text-left">
                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-gray-700">Enter Security Password</label>
                      <input
                        required
                        type="password"
                        placeholder="••••••••"
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        className="w-full p-2.5 bg-white/40 border border-gray-300 rounded-lg text-sm input-focus select-all font-mono font-bold"
                      />
                    </div>

                    {adminAuthError && (
                      <p className="text-xs text-red-600 font-bold bg-red-50/50 backdrop-blur-md p-2 rounded-lg border border-red-200/50">{adminAuthError}</p>
                    )}

                    <p className="text-[10px] text-gray-500 font-bold">Default: <code className="bg-white/50 backdrop-blur-md border border-gray-250/20 px-1.5 py-0.5 rounded">admin123</code></p>

                    <button
                      type="submit"
                      className="w-full py-3 bg-[#2F855A] hover:bg-[#276749] text-white font-bold text-sm tracking-wide rounded-xl uppercase transition-all shadow-md"
                    >
                      Authenticate credentials
                    </button>
                  </form>
                </div>
              ) : (
                // FULL ADMINISTRATIVE DASHBOARD LAYOUT CMS CONTROL
                <div className="space-y-6">
                  
                  {/* Dashboard header values */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-200 pb-5">
                    <div>
                      <span className="text-xs font-bold text-green-700 uppercase">Operational dashboard</span>
                      <h1 className="text-3xl font-extrabold tracking-tight text-gray-900">Triple Dimension Fabrication CSM</h1>
                    </div>

                    <div className="flex items-center space-x-2">
                      <button
                        onClick={handleExportCSV}
                        className="px-4 py-2 bg-white hover:bg-gray-50 border border-gray-300 rounded-lg text-xs font-bold uppercase transition-all flex items-center space-x-1"
                      >
                        <FileDown className="w-4 h-4 text-gray-600" />
                        <span>Export CSV</span>
                      </button>

                      <button
                        onClick={() => {
                          setIsAdminAuthenticated(false);
                          setAdminPassword("");
                        }}
                        className="px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-bold uppercase"
                      >
                        Log off
                      </button>
                    </div>
                  </div>

                  {/* Operational stats cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <div className="frosted-card p-5 rounded-2xl border border-white/60 shadow-2xl space-y-1">
                      <p className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Gross Billings System</p>
                      <p className="text-2xl font-black font-mono text-gray-900">GHS {getAdminStats().totalPaid.toFixed(2)}</p>
                      <p className="text-[10px] text-green-700 font-bold mt-1">✓ Authorized transaction receipts</p>
                    </div>

                    <div className="frosted-card p-5 rounded-2xl border border-white/60 shadow-2xl space-y-1">
                      <p className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Awaiting Engineering Reviews</p>
                      <p className="text-2xl font-black font-mono text-blue-600">{getAdminStats().awaitingReview}</p>
                      <p className="text-[10px] text-blue-700 font-bold mt-1">Requires geometry check & quote</p>
                    </div>

                    <div className="frosted-card p-5 rounded-2xl border border-white/60 shadow-2xl space-y-1">
                      <p className="text-[10px] uppercase font-bold text-gray-500 tracking-wider">Public Slide Display</p>
                      <p className="text-2xl font-black font-mono text-gray-900">{adminProjects.length} Designs</p>
                      <p className="text-[10px] text-[#2F855A] font-bold mt-1">Database-driven (NOT hardcoded)</p>
                    </div>
                  </div>

                  {/* CMS Inner Tab navigation controls */}
                  <div className="flex space-x-2 border-b border-gray-200/50 pb-px font-sans">
                    <button
                      onClick={() => setAdminTab("orders")}
                      className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all ${
                        adminTab === "orders" ? "border-violet-600 text-violet-600 font-bold" : "border-transparent text-gray-500 hover:text-gray-950"
                      }`}
                    >
                      Active Orders & Quotations ({adminOrders.length})
                    </button>
                    <button
                      onClick={() => setAdminTab("projects")}
                      className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all ${
                        adminTab === "projects" ? "border-violet-600 text-violet-600 font-bold" : "border-transparent text-gray-500 hover:text-gray-950"
                      }`}
                    >
                      Project Feed CMS ({adminProjects.length})
                    </button>
                    <button
                      onClick={() => setAdminTab("materials")}
                      className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all ${
                        adminTab === "materials" ? "border-violet-600 text-violet-600 font-bold" : "border-transparent text-gray-500 hover:text-gray-950"
                      }`}
                    >
                      Materials & Colors
                    </button>
                  </div>

                  {/* 1. ORDERS MONITOR TAB BOARD */}
                  {adminTab === "orders" && (
                    <div className="frosted-card rounded-2xl border border-white/60 shadow-2xl overflow-hidden">
                      <div className="p-4 border-b border-gray-200/50 bg-white/30 text-xs font-bold text-gray-600 flex justify-between items-center">
                        <span>List of all recorded customer uploaded configurations</span>
                        <button
                          onClick={fetchAdminData}
                          className="p-1 px-3 bg-white/55 border border-gray-300 rounded-lg text-gray-700 hover:text-gray-900 shadow-sm flex items-center space-x-1 font-bold text-[11px]"
                        >
                          <RefreshCw className="w-3 h-3 animate-spin duration-1000" />
                          <span>Refresh List</span>
                        </button>
                      </div>

                      {adminOrders.length === 0 ? (
                        <div className="p-12 text-center text-gray-400 font-bold text-sm">No transaction files logged yet.</div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-white/45 text-gray-800 uppercase font-bold border-b border-gray-200/50">
                                <th className="p-3">Order ID</th>
                                <th className="p-3">Client details</th>
                                <th className="p-3">Design Materials</th>
                                <th className="p-3">Files / Prints</th>
                                <th className="p-3">Status</th>
                                <th className="p-3">Quoted Amount</th>
                                <th className="p-3 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 font-medium">
                              {adminOrders.map((order) => (
                                <tr key={order.id} className="hover:bg-gray-50/50">
                                  <td className="p-3 font-mono font-bold text-gray-800">{order.id}</td>
                                  <td className="p-3 space-y-0.5">
                                    <p className="font-bold text-gray-900">{order.name}</p>
                                    <p className="text-gray-500 font-mono select-all">WA: {order.whatsapp}</p>
                                    {order.email && <p className="text-[10px] text-gray-400 select-all">{order.email}</p>}
                                  </td>
                                  <td className="p-3 space-y-1">
                                    <p className="font-semibold text-gray-800">{order.material}</p>
                                    <p className="text-[10px] text-gray-500 font-extrabold font-mono">Qty: {order.quantity}x</p>
                                  </td>
                                  <td className="p-3 space-y-1 max-w-[150px]">
                                    {order.file_urls && order.file_urls.length > 0 ? (
                                      <div className="space-y-1">
                                        {order.file_urls.map((url, fIdx) => (
                                          <a
                                            key={fIdx}
                                            href={url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="text-blue-600 hover:underline flex items-center space-x-1 truncate"
                                            title="Click to download design file"
                                          >
                                            <ExternalLink className="w-3 h-3 shrink-0" />
                                            <span className="truncate">{order.original_filenames?.[fIdx] || `File-${fIdx}`}</span>
                                          </a>
                                        ))}
                                      </div>
                                    ) : (
                                      <span className="text-gray-400">No mesh parameters</span>
                                    )}
                                  </td>
                                  <td className="p-3">
                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase inline-block ${
                                      order.status === "Paid" ? "badge-green" :
                                      order.status === "Quotation Sent" ? "badge-blue" :
                                      order.status === "Awaiting Review" ? "badge-gray" :
                                      "badge-amber"
                                    }`}>
                                      {order.status}
                                    </span>
                                  </td>
                                  <td className="p-3 font-mono font-bold text-gray-800">
                                    {order.quote_amount ? `GHS ${order.quote_amount.toFixed(2)}` : <span className="text-red-600 italic">No quote yet</span>}
                                  </td>
                                  <td className="p-3 text-right">
                                    <button
                                      onClick={() => handleOpenOrderEditor(order)}
                                      className="px-2.5 py-1.5 bg-gray-900 text-white rounded hover:bg-black font-bold uppercase text-[10px]"
                                    >
                                      Edit Order
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}

                  {/* 2. PROJECTS INSTANT PUBLIC FEED CMS */}
                  {adminTab === "projects" && (
                    <div className="space-y-6">
                      
                      {/* Section CTA */}
                      <div className="flex items-center justify-between">
                        <p className="text-xs text-gray-500 font-medium">Add, edit, remove or publish 3D prints into homepage TikTok scrolling loop instantly.</p>
                        
                        <button
                          onClick={() => {
                            setEditingProject(null);
                            setProjectForm({
                              title: "",
                              description: "",
                              category: "Engineering",
                              price_starting: 50,
                              video_url: "",
                            });
                            setProjectFormFiles([]);
                            setShowAddProjectModal(true);
                          }}
                          className="px-4 py-2 bg-green-700 hover:bg-green-800 text-white text-xs font-bold uppercase rounded-lg flex items-center space-x-1.5"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Publish Project</span>
                        </button>
                      </div>

                      {/* Display public designs CMS index */}
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {adminProjects.map((p) => (
                          <div key={p.id} className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm flex flex-col justify-between">
                            
                            {/* Card image container */}
                            <div className="h-44 bg-slate-100 relative">
                              {p.image_urls && p.image_urls.length > 0 ? (
                                <img
                                  src={p.image_urls[0]}
                                  alt={p.title}
                                  className="w-full h-full object-cover"
                                  referrerPolicy="no-referrer"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-gray-400">Rendering project files...</div>
                              )}
                              <span className="absolute top-3 left-3 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-black/60 text-white">
                                {p.category}
                              </span>
                            </div>

                            {/* Info parameters */}
                            <div className="p-4 space-y-2 flex-grow">
                              <h4 className="font-bold text-gray-900 truncate" title={p.title}>{p.title}</h4>
                              <p className="text-xs text-gray-500 line-clamp-2 leading-relaxed">{p.description}</p>
                              <div className="flex justify-between items-center pt-2 font-mono text-[10px]">
                                <span className="font-bold text-gray-700">Starting GHS {p.price_starting}</span>
                                <span className="text-red-500">❤️ {p.likes || 0} Likes</span>
                              </div>
                            </div>

                            {/* Deletion CMS Controls */}
                            <div className="p-3 bg-gray-50 border-t border-gray-100 flex justify-end space-x-1.5 text-xs">
                              <button
                                onClick={() => handleDeleteProject(p.id)}
                                className="p-1 px-2.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold uppercase rounded text-[10px] flex items-center space-x-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete Design</span>
                              </button>
                            </div>

                          </div>
                        ))}
                      </div>

                    </div>
                  )}

                  {adminTab === "materials" && (
                    <MaterialsEditor
                      availableColors={availableColors}
                      availableFilaments={availableFilaments}
                      onUpdateColors={setAvailableColors}
                      onUpdateFilaments={setAvailableFilaments}
                      handleSaveColors={handleSaveColors}
                      handleSaveFilaments={handleSaveFilaments}
                    />
                  )}

                </div>
              )}

            </motion.div>
          )}

        </AnimatePresence>
      </main>

      {/* ==========================================
          🔘 MODALS AND OVERLAYS SECTION
          ========================================== */}
      
      {/* 1. Modal: Admin Quote and Status modification panel */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-md" onClick={() => setEditingOrder(null)}></div>
          
          <div className="relative z-10 w-full max-w-md frosted-card border border-white/60 rounded-2xl p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex justify-between items-center border-b border-gray-200/50 pb-2">
              <h3 className="font-extrabold text-gray-900 text-base">Assign Quote & Manage Project</h3>
              <button onClick={() => setEditingOrder(null)} className="p-1 rounded-lg hover:bg-gray-200 text-gray-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-gray-600">
              <div className="bg-white/45 p-3 rounded-xl border border-gray-200/40 space-y-1 backdrop-blur-sm">
                <p className="font-bold text-gray-950">Custom design metrics for {editingOrder.id}:</p>
                <p className="font-medium">Client: {editingOrder.name}</p>
                <p className="font-medium">Quantity request: {editingOrder.quantity} units</p>
                <p className="font-medium">Material class: {editingOrder.material}</p>
              </div>

              {/* Quotation pricing setting */}
              <div className="space-y-1.5">
                <label className="font-bold text-gray-800">Assign Final Price Quote (Ghana Cedis GHS)</label>
                <input
                  type="number"
                  min="0"
                  value={editingQuoteAmount}
                  onChange={(e) => setEditingQuoteAmount(Number(e.target.value) || 0)}
                  className="w-full p-2.5 bg-white/40 border border-gray-300 rounded-lg text-sm input-focus font-mono font-bold"
                />
              </div>

              {/* Order progress status updating */}
              <div className="space-y-1.5">
                <label className="font-bold text-gray-800">Operational Phase / Status</label>
                <select
                  value={editingOrderStatus}
                  onChange={(e) => setEditingOrderStatus(e.target.value)}
                  className="w-full p-2.5 bg-white/40 border border-gray-300 rounded-lg text-sm input-focus font-medium"
                >
                  <option value="Awaiting Review">Awaiting Review</option>
                  <option value="Quotation Sent">Quotation Sent</option>
                  <option value="Awaiting Payment">Awaiting Payment</option>
                  <option value="Paid">Paid (Clearing confirmed)</option>
                  <option value="Printing">Printing active at workshop</option>
                  <option value="Completed">Completed cycles</option>
                  <option value="Ready For Pickup">Ready For Pickup (At workshop)</option>
                  <option value="Delivered">Delivered</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <div className="pt-3 flex space-x-2">
              <button
                type="button"
                onClick={() => setEditingOrder(null)}
                className="flex-1 py-2.5 bg-white/50 hover:bg-white/70 text-gray-800 font-bold text-xs uppercase rounded-xl border border-white/50 transition-all font-sans"
              >
                Dismiss Cancel
              </button>

              <button
                type="button"
                disabled={isActioningOrder}
                onClick={handleSaveOrderQuoteStatus}
                className="flex-1 py-2.5 bg-[#2F855A] hover:bg-[#276749] text-white font-bold text-xs uppercase rounded-xl transition-all font-sans border border-white/10"
              >
                {isActioningOrder ? "Saving..." : "Save updates"}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* 2. Modal: Admin Create public project catalog form */}
      {showAddProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-md" onClick={() => setShowAddProjectModal(false)}></div>
          
          <form onSubmit={handleCreateProject} className="relative z-10 w-full max-w-lg frosted-card border border-white/60 rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-gray-200/50 pb-2">
              <h3 className="font-extrabold text-gray-900 text-base">Issue Design Live to homepage</h3>
              <button type="button" onClick={() => setShowAddProjectModal(false)} className="p-1 rounded-lg hover:bg-gray-200 text-gray-500">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-gray-650">
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-gray-800">Project Title</label>
                  <input
                    required
                    type="text"
                    placeholder="e.g. Spiral Turbine Model"
                    value={projectForm.title}
                    onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
                    className="w-full p-2 bg-white/40 border border-gray-300 rounded-lg text-sm input-focus font-medium"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-gray-800">Display Category tag</label>
                  <select
                    value={projectForm.category}
                    onChange={(e) => setProjectForm({ ...projectForm, category: e.target.value })}
                    className="w-full p-2 bg-white/40 border border-gray-300 rounded-lg text-sm input-focus font-medium"
                  >
                    <option value="Engineering">Engineering</option>
                    <option value="Art & Toys">Art & Toys</option>
                    <option value="Architecture">Architecture</option>
                    <option value="Medical">Medical</option>
                    <option value="Electronics">Electronics</option>
                    <option value="General">General</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-800">Starting Price display (Optional GHS)</label>
                <input
                  type="number"
                  min="1"
                  value={projectForm.price_starting}
                  onChange={(e) => setProjectForm({ ...projectForm, price_starting: Number(e.target.value) || 0 })}
                  className="w-full p-2 bg-white/40 border border-gray-300 rounded-lg text-sm input-focus font-mono font-bold"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-800">Detailed Description overlay</label>
                <textarea
                  rows={3}
                  placeholder="Structural properties, material specs, print duration..."
                  value={projectForm.description}
                  onChange={(e) => setProjectForm({ ...projectForm, description: e.target.value })}
                  className="w-full p-2 bg-white/40 border border-gray-300 rounded-lg text-sm input-focus leading-relaxed font-semibold text-gray-800"
                />
              </div>

              {/* Multiple local file selector uploads */}
              <div className="space-y-1">
                <label className="font-bold text-gray-800">Select Image Assets</label>
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  onChange={(e) => {
                    if (e.target.files) {
                      setProjectFormFiles(Array.from(e.target.files));
                    }
                  }}
                  className="w-full p-2 bg-white/30 border border-gray-300 rounded-lg text-sm file:mr-4 file:py-1 file:px-2 file:rounded-lg file:border-0 file:text-[10px] file:font-semibold file:bg-gray-200 hover:file:bg-gray-300"
                />
              </div>

              {projectFormFiles.length > 0 && (
                <div className="p-2.5 border border-dashed border-violet-200 rounded-xl text-violet-600 bg-white/30 font-mono">
                  {projectFormFiles.map((f, i) => (
                    <p key={i}>📁 {f.name} ({(f.size/1024).toFixed(0)} KB)</p>
                  ))}
                </div>
              )}

            </div>

            <div className="pt-3 flex space-x-2">
              <button
                type="button"
                onClick={() => setShowAddProjectModal(false)}
                className="flex-1 py-2.5 bg-white/50 hover:bg-white/70 text-gray-800 font-bold text-xs uppercase rounded-xl border border-white/50 transition-all font-sans"
              >
                Cancel dismissal
              </button>

              <button
                type="submit"
                disabled={isSavingProject}
                className="flex-1 py-2.5 bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs uppercase rounded-xl font-sans transition-all border border-white/10"
              >
                {isSavingProject ? "Publishing..." : "Publish design"}
              </button>
            </div>

          </form>
        </div>
      )}

      {/* 🧾 STANDARD FOOTER BRUSH-UP CONTACTS DISPLAY */}
      <footer className="bg-slate-900 border-t border-slate-800 text-zinc-400 py-12 px-6 text-sm text-center">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-8 sm:gap-16 text-xs font-mono">
            <div>
              <p className="font-bold text-zinc-300 uppercase tracking-wider">Support Contacts</p>
              <p className="mt-1 text-violet-400 font-extrabold">WhatsApp: 053 709 0117 / Tele: 020 911 5526</p>
            </div>
            <div>
              <p className="font-bold text-zinc-300 uppercase tracking-wider">Workshop Location</p>
              <p className="mt-1 text-zinc-300">Ghana Main Production Center &bull; FDM &amp; SLA Resin output facilities</p>
            </div>
          </div>
          
          <p className="text-zinc-500 text-[11px] pt-6 border-t border-slate-800">
            &copy; {new Date().getFullYear()} Triple Dimension Fabrication. Featured Instant 3D printing service, with on-demand engineering-grade filament and SLA UV photopolymer production runs. Ghana operations center. All Rights Reserved.
          </p>
        </div>
      </footer>

      {/* 🔔 Premium Custom Toast Notification Overlay */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 30 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed bottom-6 right-6 z-[100] max-w-sm w-[90vw] p-4 rounded-xl shadow-2xl border flex items-start space-x-3 backdrop-blur-md bg-white/95 text-gray-800"
            style={{
              borderColor: toast.type === "error" ? "#fecaca" : toast.type === "success" ? "#a7f3d0" : "#ddd6fe",
            }}
          >
            <div className={`p-1.5 rounded-lg shrink-0 ${
              toast.type === "error" ? "bg-red-50 text-red-600" :
              toast.type === "success" ? "bg-emerald-50 text-emerald-600" :
              "bg-violet-50 text-violet-600"
            }`}>
              {toast.type === "error" && <AlertCircle className="w-5 h-5" />}
              {toast.type === "success" && <Check className="w-5 h-5" />}
              {toast.type === "info" && <Info className="w-5 h-5" />}
            </div>
            <div className="flex-1 min-w-0 pt-0.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                {toast.type === "error" ? "System Error" : toast.type === "success" ? "Operation Success" : "Notification"}
              </p>
              <p className="text-xs text-gray-700 mt-1 leading-relaxed font-semibold">{toast.message}</p>
            </div>
            <button
              onClick={() => setToast(null)}
              className="text-gray-400 hover:text-gray-650 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
