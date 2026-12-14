/* ==========================================================================
   Flour House Bakery - Full-Stack API Client & State Store (SQLite Backend)
   ========================================================================== */

(function () {
  const CART_KEY = "fhb_cart_v2";
  const TOKEN_KEY = "fhb_auth_token_v2";

  let cachedProducts = window.BAKERY_INITIAL_DATA?.products || [];
  let cachedUser = null;
  let cachedMemberOrders = [];
  let cachedAdminOverview = {
    products: [],
    orders: [],
    messages: [],
    members: []
  };

  function getToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
  }

  function setToken(token) {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  }

  function readCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function writeCart(cart) {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }

  async function apiFetch(path, options = {}) {
    const headers = {
      "Content-Type": "application/json",
      ...(options.headers || {})
    };
    const token = getToken();
    if (token) {
      headers["Authorization"] = "Bearer " + token;
    }

    const res = await fetch(path, {
      ...options,
      headers
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || "เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์");
    }
    return data;
  }

  window.BakeryStore = {
    async init() {
      try {
        const res = await apiFetch("/api/products");
        if (Array.isArray(res.products)) {
          cachedProducts = res.products;
        }
      } catch (e) {
        console.warn("Fallback to initial seed products:", e);
      }

      if (getToken()) {
        try {
          const me = await apiFetch("/api/auth/me");
          cachedUser = me.user || null;
          cachedMemberOrders = me.orders || [];
        } catch {
          setToken("");
          cachedUser = null;
          cachedMemberOrders = [];
        }
      }
    },

    // ---- PRODUCTS ----
    getProducts() {
      return cachedProducts;
    },
    getProductById(id) {
      return cachedProducts.find((p) => p.id === id) || null;
    },
    async refreshProducts() {
      const res = await apiFetch("/api/products");
      cachedProducts = res.products || [];
      return cachedProducts;
    },
    async saveProduct(productData) {
      if (productData.id) {
        await apiFetch(`/api/products/${encodeURIComponent(productData.id)}`, {
          method: "PUT",
          body: JSON.stringify(productData)
        });
      } else {
        await apiFetch("/api/products", {
          method: "POST",
          body: JSON.stringify(productData)
        });
      }
      return this.refreshProducts();
    },
    async deleteProduct(id) {
      await apiFetch(`/api/products/${encodeURIComponent(id)}`, {
        method: "DELETE"
      });
      const cart = readCart().filter((item) => item.productId !== id);
      writeCart(cart);
      return this.refreshProducts();
    },
    async uploadImage(dataUrl) {
      const res = await apiFetch("/api/upload", {
        method: "POST",
        body: JSON.stringify({ dataUrl })
      });
      return res.url;
    },

    // ---- CART ----
    getCart() {
      return readCart();
    },
    addToCart(productId, quantity = 1) {
      const product = this.getProductById(productId);
      if (!product) return readCart();
      const cart = readCart();
      const existing = cart.find((c) => c.productId === productId);
      if (existing) {
        existing.quantity += quantity;
      } else {
        cart.push({ productId, quantity });
      }
      writeCart(cart);
      return cart;
    },
    updateCartQuantity(productId, delta) {
      let cart = readCart();
      const item = cart.find((c) => c.productId === productId);
      if (!item) return cart;
      item.quantity += delta;
      if (item.quantity <= 0) {
        cart = cart.filter((c) => c.productId !== productId);
      }
      writeCart(cart);
      return cart;
    },
    removeFromCart(productId) {
      const cart = readCart().filter((c) => c.productId !== productId);
      writeCart(cart);
      return cart;
    },
    clearCart() {
      writeCart([]);
    },
    getCartDetailed() {
      return readCart()
        .map((c) => {
          const prod = cachedProducts.find((p) => p.id === c.productId);
          if (!prod) return null;
          return {
            ...prod,
            quantity: c.quantity,
            subtotal: prod.price * c.quantity
          };
        })
        .filter(Boolean);
    },
    getCartTotals(deliveryMethod = "จัดส่งถึงบ้าน") {
      const items = this.getCartDetailed();
      const totalCount = items.reduce((sum, i) => sum + i.quantity, 0);
      const subtotal = items.reduce((sum, i) => sum + i.subtotal, 0);
      let shipping = 0;
      if (items.length > 0 && deliveryMethod === "จัดส่งถึงบ้าน") {
        shipping = subtotal >= 300 ? 0 : 40;
      }
      return {
        items,
        totalCount,
        subtotal,
        shipping,
        total: subtotal + shipping
      };
    },

    // ---- ORDERS ----
    async createOrder(orderPayload) {
      const res = await apiFetch("/api/orders", {
        method: "POST",
        body: JSON.stringify(orderPayload)
      });
      this.clearCart();
      if (cachedUser) {
        await this.refreshMyProfile();
      }
      return res.order;
    },
    async updateOrderStatus(orderId, status) {
      await apiFetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      return this.fetchAdminOverview();
    },

    // ---- AUTH / MEMBERS ----
    getCurrentUser() {
      return cachedUser;
    },
    getMemberOrders() {
      return cachedMemberOrders;
    },
    async refreshMyProfile() {
      if (!getToken()) return null;
      const me = await apiFetch("/api/auth/me");
      cachedUser = me.user;
      cachedMemberOrders = me.orders || [];
      return me;
    },
    async updateProfile({ name, phone, address }) {
      const res = await apiFetch("/api/auth/profile", {
        method: "PUT",
        body: JSON.stringify({ name, phone, address })
      });
      cachedUser = res.user;
      return cachedUser;
    },
    async login(email, password) {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      setToken(res.token);
      cachedUser = res.user;
      await this.refreshMyProfile().catch(() => {});
      return res.user;
    },
    async loginDemo() {
      return this.login("demo@flourhouse.com", "demo1234");
    },
    async loginDemoAdmin() {
      return this.login("admin@flourhouse.com", "admin1234");
    },
    async register({ name, email, phone, password }) {
      const res = await apiFetch("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ name, email, phone, password })
      });
      setToken(res.token);
      cachedUser = res.user;
      cachedMemberOrders = [];
      return res.user;
    },
    async logout() {
      try {
        if (getToken()) {
          await apiFetch("/api/auth/logout", { method: "POST" });
        }
      } finally {
        setToken("");
        cachedUser = null;
        cachedMemberOrders = [];
      }
    },

    // ---- CONTACT MESSAGES ----
    async addMessage(msg) {
      return apiFetch("/api/messages", {
        method: "POST",
        body: JSON.stringify(msg)
      });
    },

    // ---- ADMIN OVERVIEW ----
    async fetchAdminOverview() {
      const res = await apiFetch("/api/admin/overview");
      cachedAdminOverview = res;
      if (Array.isArray(res.products)) {
        cachedProducts = res.products;
      }
      return cachedAdminOverview;
    },
    getAdminOverviewCache() {
      return cachedAdminOverview;
    }
  };
})();
