/* ==========================================================================
   Flour House Bakery - Application Controller & UI Rendering
   ========================================================================== */

(function () {
  const Store = window.BakeryStore;

  const state = {
    currentView: "home", // home | products | featured | about | contact | account
    isAdminMode: false,
    adminTab: "overview",
    filterCategory: "all",
    searchQuery: "",
    sortBy: "default",
    detailProductId: null,
    detailQty: 1,
    adminOrderFilter: "all"
  };

  // ==================== HELPERS ====================
  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatBaht(amount) {
    return Number(amount || 0).toLocaleString("th-TH") + " บาท";
  }

  function formatDateTime(iso) {
    try {
      return new Date(iso).toLocaleString("th-TH", {
        dateStyle: "medium",
        timeStyle: "short"
      });
    } catch {
      return iso;
    }
  }

  function getStatusClass(status) {
    switch (status) {
      case "รอดำเนินการ":
        return "status-pending";
      case "กำลังเตรียมสินค้า":
        return "status-prep";
      case "กำลังจัดส่ง":
        return "status-ship";
      case "สำเร็จแล้ว":
        return "status-done";
      case "ยกเลิก":
        return "status-cancel";
      default:
        return "status-pending";
    }
  }

  function showToast(message, icon = "🎀") {
    const container = document.getElementById("toastContainer");
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `<span>${icon}</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(10px)";
      toast.style.transition = "all 0.25s ease";
      setTimeout(() => toast.remove(), 260);
    }, 3200);
  }

  // ==================== NAVIGATION & VIEW SWITCHING ====================
  function navigateTo(target, opts = {}) {
    state.isAdminMode = false;
    document.getElementById("adminView").classList.add("hidden");
    document.getElementById("storefrontView").classList.remove("hidden");

    if (target === "featured") {
      state.currentView = "products";
      state.filterCategory = "featured";
      document.getElementById("productsPageTitle").textContent = "⭐ สินค้าแนะนำและสินค้าขายดี";
    } else if (target === "products") {
      state.currentView = "products";
      if (opts.category) {
        state.filterCategory = opts.category;
      } else if (state.filterCategory === "featured" && !opts.keepFilter) {
        state.filterCategory = "all";
      }
      document.getElementById("productsPageTitle").textContent = "เมนูเบเกอรี่โฮมเมดทั้งหมด";
    } else {
      state.currentView = target;
    }

    document.querySelectorAll(".page-section").forEach((sec) => sec.classList.remove("active"));
    const activeSec = document.getElementById(`view-${state.currentView}`);
    if (activeSec) activeSec.classList.add("active");

    document.querySelectorAll(".nav-link").forEach((link) => {
      const navTarget = link.getAttribute("data-nav");
      link.classList.toggle("active", navTarget === target);
    });

    closeMobileDrawer();
    window.scrollTo({ top: 0, behavior: "smooth" });
    renderAll();
  }

  async function enterAdminMode() {
    const user = Store.getCurrentUser();
    if (!user || user.role !== "admin") {
      closeMobileDrawer();
      openModal("adminLoginModalBackdrop");
      return;
    }

    state.isAdminMode = true;
    document.getElementById("storefrontView").classList.add("hidden");
    document.getElementById("adminView").classList.remove("hidden");
    document.querySelectorAll(".nav-link").forEach((link) => link.classList.remove("active"));
    document.getElementById("adminUserTag").textContent = `👤 ${user.name}`;
    closeMobileDrawer();
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      await Store.fetchAdminOverview();
      renderAdminDashboard();
    } catch (err) {
      showToast(err.message, "⚠️");
    }
  }

  // ==================== PRODUCT CARD RENDERING ====================
  function renderProductCard(product) {
    const badges = [];
    if (product.bestSeller) badges.push(`<span class="badge-tag badge-best">🔥 ขายดี</span>`);
    if (product.featured) badges.push(`<span class="badge-tag badge-feat">⭐ แนะนำ</span>`);

    return `
      <article class="product-card" data-product-id="${escapeHtml(product.id)}">
        <div class="product-img-wrap" data-open-detail="${escapeHtml(product.id)}">
          <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)} - ${escapeHtml(product.thaiName)}" loading="lazy" />
          <div class="product-badges">${badges.join("")}</div>
          <span class="quick-view-hint">🔍 ดูหลายมุม</span>
        </div>
        <div class="product-body">
          <div class="product-category-label">${escapeHtml(product.category)}</div>
          <h3 class="product-title" data-open-detail="${escapeHtml(product.id)}">${escapeHtml(product.name)}</h3>
          <div class="product-thai-name">${escapeHtml(product.thaiName)}</div>
          <p class="product-desc-short">${escapeHtml(product.description)}</p>
          <div class="product-footer">
            <div class="product-price">${product.price} <small>บาท</small></div>
            <button class="btn btn-primary btn-sm" data-quick-add="${escapeHtml(product.id)}">+ เพิ่มลงตะกร้า</button>
          </div>
        </div>
      </article>
    `;
  }

  function renderHomeFeatured() {
    const grid = document.getElementById("homeFeaturedGrid");
    const products = Store.getProducts();
    const highlighted = products.filter((p) => p.featured || p.bestSeller).slice(0, 6);
    grid.innerHTML = highlighted.map(renderProductCard).join("");
  }

  function renderCatalog() {
    const grid = document.getElementById("catalogProductsGrid");
    const meta = document.getElementById("catalogResultsMeta");
    const allProducts = Store.getProducts();

    document.querySelectorAll("#categoryFilterPills .filter-pill").forEach((pill) => {
      pill.classList.toggle("active", pill.getAttribute("data-category") === state.filterCategory);
    });

    const q = state.searchQuery.trim().toLowerCase();
    let filtered = allProducts.filter((p) => {
      const matchesCategory =
        state.filterCategory === "all"
          ? true
          : state.filterCategory === "featured"
            ? Boolean(p.featured)
            : p.category === state.filterCategory;

      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.thaiName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);

      return matchesCategory && matchesSearch;
    });

    if (state.sortBy === "price-asc") {
      filtered.sort((a, b) => a.price - b.price);
    } else if (state.sortBy === "price-desc") {
      filtered.sort((a, b) => b.price - a.price);
    } else if (state.sortBy === "name-asc") {
      filtered.sort((a, b) => a.name.localeCompare(b.name));
    }

    meta.textContent = `พบขนมเบเกอรี่ ${filtered.length} รายการ${q ? ` สำหรับคำค้น "${state.searchQuery}"` : ""}`;

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 48px 16px; background: #FFFDF9; border-radius: 20px; border: 1.5px dashed #EEDEE2;">
          <div style="font-size: 2.8rem; margin-bottom: 8px;">🧸</div>
          <h3>ไม่พบขนมที่คุณค้นหา</h3>
          <p class="text-muted">ลองค้นหาด้วยคำอื่น หรือดูขนมทั้งหมดในร้านของเรา</p>
          <button class="btn btn-primary" id="resetCatalogFilterBtn">แสดงสินค้าทั้งหมด</button>
        </div>
      `;
      document.getElementById("resetCatalogFilterBtn")?.addEventListener("click", () => {
        state.searchQuery = "";
        state.filterCategory = "all";
        document.getElementById("catalogSearchInput").value = "";
        document.getElementById("globalSearchInput").value = "";
        renderCatalog();
      });
      return;
    }

    grid.innerHTML = filtered.map(renderProductCard).join("");
  }

  // ==================== PRODUCT DETAIL MODAL (MULTI-ANGLE) ====================
  function openProductDetail(productId) {
    const product = Store.getProductById(productId);
    if (!product) return;

    state.detailProductId = productId;
    state.detailQty = 1;

    const related = Store.getProducts()
      .filter((p) => p.id !== product.id)
      .slice(0, 3);

    const angles = [
      { cls: "", label: "มุมมองหลัก" },
      { cls: "angle-closeup", label: "มุมใกล้เนื้อขนม" },
      { cls: "angle-side", label: "มุมจัดเสิร์ฟ" }
    ];

    const body = document.getElementById("productModalBody");
    body.innerHTML = `
      <div class="product-detail-wrap">
        <div class="product-detail-grid">
          <div>
            <div class="gallery-main-box">
              <img id="detailMainImg" src="${escapeHtml(product.image)}" alt="${escapeHtml(product.name)}" />
              <span class="gallery-angle-caption" id="detailAngleCaption">📷 มุมมองหลัก</span>
            </div>
            <div class="gallery-thumbs">
              ${angles
                .map(
                  (ang, idx) => `
                <button type="button" class="gallery-thumb-btn ${idx === 0 ? "active" : ""}" data-angle-cls="${ang.cls}" data-angle-label="${ang.label}">
                  <img class="${ang.cls}" src="${escapeHtml(product.image)}" alt="${ang.label}" />
                  <span class="thumb-label">${ang.label}</span>
                </button>
              `
                )
                .join("")}
            </div>
          </div>

          <div>
            <div class="product-category-label">${escapeHtml(product.category)}</div>
            <h2 id="modalProductTitle" style="margin: 4px 0 2px; font-size: 1.75rem;">${escapeHtml(product.name)}</h2>
            <div class="text-muted" style="margin-bottom: 8px;">${escapeHtml(product.thaiName)} • ⭐ ${product.rating || 4.9} (${product.reviews || 50} รีวิว)</div>
            <div class="detail-price">${formatBaht(product.price)}</div>
            <p style="margin: 0 0 12px; color: var(--brown-mid);">${escapeHtml(product.description)}</p>
            <div style="background: var(--cream); padding: 10px 14px; border-radius: 12px; font-size: 0.86rem;">
              <strong>🧈 วัตถุดิบหลัก:</strong> ${escapeHtml(product.ingredients || "เนยสดแท้ แป้งพรีเมียม อบใหม่ทุกวัน")}
            </div>

            <div class="detail-qty-row">
              <span>จำนวน:</span>
              <div class="qty-box-lg">
                <button type="button" id="detailQtyMinus" aria-label="ลดจำนวน">−</button>
                <strong id="detailQtyVal">1</strong>
                <button type="button" id="detailQtyPlus" aria-label="เพิ่มจำนวน">+</button>
              </div>
              <span class="text-muted">รวม <strong id="detailSubtotalVal">${formatBaht(product.price)}</strong></span>
            </div>

            <div style="display: flex; gap: 10px; flex-wrap: wrap;">
              <button type="button" class="btn btn-primary btn-lg" style="flex: 1;" id="detailAddToCartBtn">
                🛍️ เพิ่มลงตะกร้า (${formatBaht(product.price)})
              </button>
            </div>
          </div>
        </div>

        <div class="related-section">
          <h4 style="margin: 0;">🎀 ขนมแนะนำที่เข้ากัน (สินค้าที่เกี่ยวข้อง)</h4>
          <div class="related-grid">
            ${related
              .map(
                (rel) => `
              <div class="related-card" data-open-detail="${escapeHtml(rel.id)}">
                <img src="${escapeHtml(rel.image)}" alt="${escapeHtml(rel.name)}" />
                <div>
                  <strong style="display:block; font-size:0.9rem;">${escapeHtml(rel.name)}</strong>
                  <small style="color:var(--pink-deep); font-weight:600;">${formatBaht(rel.price)}</small>
                </div>
              </div>
            `
              )
              .join("")}
          </div>
        </div>
      </div>
    `;

    body.querySelectorAll(".gallery-thumb-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        body.querySelectorAll(".gallery-thumb-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        const mainImg = document.getElementById("detailMainImg");
        mainImg.className = btn.getAttribute("data-angle-cls");
        document.getElementById("detailAngleCaption").textContent = "📷 " + btn.getAttribute("data-angle-label");
      });
    });

    const updateQtyUI = () => {
      document.getElementById("detailQtyVal").textContent = state.detailQty;
      const sub = product.price * state.detailQty;
      document.getElementById("detailSubtotalVal").textContent = formatBaht(sub);
      document.getElementById("detailAddToCartBtn").textContent = `🛍️ เพิ่มลงตะกร้า (${formatBaht(sub)})`;
    };

    document.getElementById("detailQtyMinus").addEventListener("click", () => {
      if (state.detailQty > 1) {
        state.detailQty--;
        updateQtyUI();
      }
    });
    document.getElementById("detailQtyPlus").addEventListener("click", () => {
      state.detailQty++;
      updateQtyUI();
    });

    document.getElementById("detailAddToCartBtn").addEventListener("click", () => {
      Store.addToCart(product.id, state.detailQty);
      renderCart();
      closeModal("productModalBackdrop");
      showToast(`เพิ่ม ${product.name} (${state.detailQty} ชิ้น) ลงตะกร้าแล้ว`, "🥐");
      openCartDrawer();
    });

    openModal("productModalBackdrop");
  }

  // ==================== SHOPPING CART DRAWER ====================
  function openCartDrawer() {
    document.getElementById("cartBackdrop").classList.add("open");
    document.getElementById("cartDrawer").classList.add("open");
  }

  function closeCartDrawer() {
    document.getElementById("cartBackdrop").classList.remove("open");
    document.getElementById("cartDrawer").classList.remove("open");
  }

  function renderCart() {
    const totals = Store.getCartTotals("จัดส่งถึงบ้าน");
    document.getElementById("cartBadgeCount").textContent = totals.totalCount;
    document.getElementById("navCartPill").textContent = totals.totalCount;
    document.getElementById("cartHeaderSubtitle").textContent = `${totals.totalCount} รายการในตะกร้า`;

    const freeBar = document.getElementById("freeShippingBar");
    const remaining = Math.max(0, 300 - totals.subtotal);
    const pct = Math.min(100, Math.round((totals.subtotal / 300) * 100));
    freeBar.innerHTML =
      totals.subtotal >= 300
        ? `<div>🎀 ยินดีด้วย! คุณได้รับสิทธิ์ <strong>ส่งฟรี!</strong> (ครบ 300 บาท)</div>
           <div class="shipping-progress-track"><div class="shipping-progress-fill" style="width:100%"></div></div>`
        : `<div>🛵 สั่งเพิ่มอีก <strong>${formatBaht(remaining)}</strong> เพื่อรับสิทธิ์ส่งฟรี!</div>
           <div class="shipping-progress-track"><div class="shipping-progress-fill" style="width:${pct}%"></div></div>`;

    const container = document.getElementById("cartItemsContainer");
    const footer = document.getElementById("cartDrawerFooter");

    if (totals.items.length === 0) {
      container.innerHTML = `
        <div class="cart-empty-state">
          <div class="empty-emoji">🧺</div>
          <h4>ตะกร้าของคุณยังว่างอยู่</h4>
          <p class="text-muted">แวะเลือกขนมปัง เค้ก และคุกกี้อบสดใหม่ได้เลยค่ะ</p>
          <button class="btn btn-primary" id="emptyCartBrowseBtn">ไปเลือกซื้อสินค้า</button>
        </div>
      `;
      footer.classList.add("hidden");
      document.getElementById("emptyCartBrowseBtn")?.addEventListener("click", () => {
        closeCartDrawer();
        navigateTo("products");
      });
      return;
    }

    footer.classList.remove("hidden");
    container.innerHTML = totals.items
      .map(
        (item) => `
      <div class="cart-item-card">
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" />
        <div class="cart-item-info">
          <h4>${escapeHtml(item.name)}</h4>
          <div class="cart-item-unit">${escapeHtml(item.thaiName)} • ${formatBaht(item.price)}</div>
          <div class="cart-qty-ctrl">
            <button type="button" class="qty-btn" data-cart-delta="-1" data-id="${escapeHtml(item.id)}" aria-label="ลดจำนวน">−</button>
            <strong>${item.quantity}</strong>
            <button type="button" class="qty-btn" data-cart-delta="1" data-id="${escapeHtml(item.id)}" aria-label="เพิ่มจำนวน">+</button>
          </div>
        </div>
        <div class="cart-item-right">
          <div class="cart-item-subtotal">${formatBaht(item.subtotal)}</div>
          <button type="button" class="cart-remove-btn" data-cart-remove="${escapeHtml(item.id)}">🗑️ ลบ</button>
        </div>
      </div>
    `
      )
      .join("");

    document.getElementById("cartSubtotalDisplay").textContent = formatBaht(totals.subtotal);
    document.getElementById("cartShippingPreview").textContent =
      totals.shipping === 0 ? "ฟรี!" : formatBaht(totals.shipping);
    document.getElementById("cartTotalDisplay").textContent = formatBaht(totals.total);
  }

  // ==================== CHECKOUT FLOW ====================
  function openCheckout() {
    const totals = Store.getCartTotals();
    if (totals.items.length === 0) {
      showToast("กรุณาเลือกสินค้าลงตะกร้าก่อนสั่งซื้อค่ะ", "🛍️");
      return;
    }
    closeCartDrawer();

    const user = Store.getCurrentUser();
    if (user) {
      if (!document.getElementById("orderCustomerName").value) {
        document.getElementById("orderCustomerName").value = user.name || "";
      }
      if (!document.getElementById("orderCustomerPhone").value) {
        document.getElementById("orderCustomerPhone").value = user.phone || "";
      }
      if (!document.getElementById("orderAddress").value && user.address) {
        document.getElementById("orderAddress").value = user.address;
      }
    }

    updateCheckoutSummary();
    openModal("checkoutModalBackdrop");
  }

  function updateCheckoutSummary() {
    const deliveryMethod =
      document.querySelector('input[name="deliveryMethod"]:checked')?.value || "จัดส่งถึงบ้าน";
    const totals = Store.getCartTotals(deliveryMethod);

    const addressGroup = document.getElementById("deliveryAddressGroup");
    const addressInput = document.getElementById("orderAddress");
    if (deliveryMethod === "รับที่ร้าน") {
      addressGroup.classList.add("hidden");
      addressInput.required = false;
    } else {
      addressGroup.classList.remove("hidden");
      addressInput.required = true;
    }

    document.getElementById("checkoutItemsSummary").innerHTML = totals.items
      .map(
        (item) => `
      <div class="checkout-item-row">
        <span>${escapeHtml(item.name)} × ${item.quantity}</span>
        <strong>${formatBaht(item.subtotal)}</strong>
      </div>
    `
      )
      .join("");

    document.getElementById("checkoutSubtotal").textContent = formatBaht(totals.subtotal);
    document.getElementById("checkoutShipping").textContent =
      totals.shipping === 0 ? "ฟรี" : formatBaht(totals.shipping);
    document.getElementById("checkoutGrandTotal").textContent = formatBaht(totals.total);
  }

  async function handleCheckoutSubmit(e) {
    e.preventDefault();
    const customerName = document.getElementById("orderCustomerName").value.trim();
    const phone = document.getElementById("orderCustomerPhone").value.trim();
    const deliveryMethod =
      document.querySelector('input[name="deliveryMethod"]:checked')?.value || "จัดส่งถึงบ้าน";
    const paymentMethod =
      document.querySelector('input[name="paymentMethod"]:checked')?.value || "โอนเงิน / PromptPay";
    const address =
      deliveryMethod === "รับที่ร้าน"
        ? "รับสินค้าหน้าร้าน Flour House Bakery (ซอยสุขุมวิท 49)"
        : document.getElementById("orderAddress").value.trim();
    const note = document.getElementById("orderNote").value.trim();

    if (!customerName || !phone || !address) {
      showToast("กรุณากรอกข้อมูลผู้ซื้อและที่อยู่ให้ครบถ้วน", "⚠️");
      return;
    }

    const totals = Store.getCartTotals(deliveryMethod);
    try {
      const newOrder = await Store.createOrder({
        customerName,
        phone,
        deliveryMethod,
        address,
        paymentMethod,
        note,
        items: totals.items.map((i) => ({
          productId: i.id,
          quantity: i.quantity
        }))
      });

      closeModal("checkoutModalBackdrop");
      document.getElementById("checkoutForm").reset();
      renderCart();
      if (state.currentView === "account") renderAccountView();

      showToast(`สั่งซื้อสำเร็จ! บันทึกออเดอร์ ${newOrder.id} ลงฐานข้อมูลแล้ว`, "🎉");

      document.getElementById("orderSuccessContent").innerHTML = `
        <div class="success-emoji">🧸🎀</div>
        <h2>ขอบคุณที่สั่งซื้อขนมกับเรา!</h2>
        <p class="text-muted">คำสั่งซื้อของคุณถูกบันทึกลงในฐานข้อมูลเรียบร้อยแล้ว ทางร้านกำลังเตรียมอบขนมสดใหม่ให้คุณค่ะ</p>
        <div class="order-id-pill">รหัสคำสั่งซื้อ: ${escapeHtml(newOrder.id)}</div>
        <div style="text-align:left; background: var(--white); padding: 14px; border-radius: 14px; border: 1px solid var(--border); font-size:0.88rem; margin-bottom: 18px;">
          <div><strong>ผู้สั่งซื้อ:</strong> ${escapeHtml(newOrder.customerName)} (${escapeHtml(newOrder.phone)})</div>
          <div><strong>วิธีรับสินค้า:</strong> ${escapeHtml(newOrder.deliveryMethod)}</div>
          <div><strong>การชำระเงิน:</strong> ${escapeHtml(newOrder.paymentMethod)}</div>
          <div><strong>ยอดชำระทั้งหมด:</strong> <strong style="color: var(--pink-deep);">${formatBaht(newOrder.total)}</strong></div>
        </div>
        <button class="btn btn-primary btn-full" id="doneOrderSuccessBtn">กลับไปเลือกชมขนมต่อ 🥐</button>
      `;

      openModal("orderSuccessBackdrop");
      document.getElementById("doneOrderSuccessBtn").addEventListener("click", () => {
        closeModal("orderSuccessBackdrop");
      });
    } catch (err) {
      showToast(err.message, "⚠️");
    }
  }

  // ==================== AUTH & ACCOUNT ====================
  function updateAuthHeader() {
    const user = Store.getCurrentUser();
    const label = document.getElementById("authBtnLabel");
    const mobileBtn = document.getElementById("mobileAuthBtn");
    if (user) {
      label.textContent = user.name.split(" ")[0];
      mobileBtn.textContent = `👤 บัญชีของฉัน (${user.name.split(" ")[0]})`;
    } else {
      label.textContent = "เข้าสู่ระบบ";
      mobileBtn.textContent = "👤 สมาชิก / เข้าสู่ระบบ";
    }
  }

  function renderAccountView() {
    const container = document.getElementById("accountViewContent");
    const user = Store.getCurrentUser();
    if (!user) {
      container.innerHTML = `
        <div class="account-card text-center" style="max-width: 480px; margin: 0 auto 48px;">
          <div style="font-size: 2.5rem;">🧸</div>
          <h3>กรุณาเข้าสู่ระบบสมาชิก</h3>
          <p class="text-muted">เพื่อจัดการข้อมูลส่วนตัว บันทึกที่อยู่จัดส่ง และติดตามประวัติคำสั่งซื้อ</p>
          <button class="btn btn-primary" id="accountOpenLoginBtn">เข้าสู่ระบบ / สมัครสมาชิก</button>
        </div>
      `;
      document.getElementById("accountOpenLoginBtn").addEventListener("click", () => openModal("authModalBackdrop"));
      return;
    }

    const myOrders = Store.getMemberOrders();

    container.innerHTML = `
      <div class="account-grid">
        <div class="account-card">
          <h3>👤 ข้อมูลสมาชิก (${user.role === "admin" ? "ผู้ดูแลร้าน" : "สมาชิก"})</h3>
          <form id="memberProfileForm" class="bakery-form">
            <div class="form-group">
              <label>อีเมล</label>
              <input type="text" value="${escapeHtml(user.email)}" disabled />
            </div>
            <div class="form-group">
              <label for="profName">ชื่อ-นามสกุล</label>
              <input type="text" id="profName" value="${escapeHtml(user.name)}" required />
            </div>
            <div class="form-group">
              <label for="profPhone">เบอร์โทรศัพท์</label>
              <input type="tel" id="profPhone" value="${escapeHtml(user.phone || "")}" />
            </div>
            <div class="form-group">
              <label for="profAddress">ที่อยู่จัดส่งเริ่มต้น</label>
              <textarea id="profAddress" rows="3" placeholder="เพิ่มที่อยู่เพื่อความสะดวกในการสั่งซื้อ...">${escapeHtml(user.address || "")}</textarea>
            </div>
            <button type="submit" class="btn btn-primary btn-full">บันทึกข้อมูลส่วนตัว 💾</button>
          </form>
          ${
            user.role === "admin"
              ? `<button class="btn btn-cream btn-full" id="goAdminFromAccountBtn" style="margin-top: 10px;">🧁 เปิดระบบหลังบ้าน (Admin)</button>`
              : ""
          }
          <button class="btn btn-danger-soft btn-full" id="logoutBtn" style="margin-top: 10px;">ออกจากระบบ</button>
        </div>

        <div class="account-card">
          <h3>📦 ประวัติคำสั่งซื้อของคุณ (${myOrders.length})</h3>
          ${
            myOrders.length === 0
              ? `<p class="text-muted">ยังไม่มีประวัติคำสั่งซื้อ ลองสั่งขนมอร่อย ๆ สักชิ้นนะคะ 🥐</p>`
              : myOrders
                  .map(
                    (o) => `
              <div class="admin-order-card" style="margin-bottom: 12px;">
                <div class="admin-order-top">
                  <strong>${escapeHtml(o.id)}</strong>
                  <span class="status-pill ${getStatusClass(o.status)}">${escapeHtml(o.status)}</span>
                </div>
                <div class="text-muted" style="font-size:0.82rem; margin-bottom:6px;">${formatDateTime(o.createdAt)} • ${escapeHtml(o.deliveryMethod)}</div>
                <div>${(o.items || []).map((i) => `${escapeHtml(i.name)} ×${i.quantity}`).join(", ")}</div>
                <div style="margin-top:6px;"><strong>รวม ${formatBaht(o.total)}</strong></div>
              </div>
            `
                  )
                  .join("")
          }
        </div>
      </div>
    `;

    document.getElementById("memberProfileForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await Store.updateProfile({
          name: document.getElementById("profName").value.trim(),
          phone: document.getElementById("profPhone").value.trim(),
          address: document.getElementById("profAddress").value.trim()
        });
        updateAuthHeader();
        showToast("บันทึกข้อมูลสมาชิกเรียบร้อยแล้ว", "💾");
      } catch (err) {
        showToast(err.message, "⚠️");
      }
    });

    document.getElementById("goAdminFromAccountBtn")?.addEventListener("click", enterAdminMode);

    document.getElementById("logoutBtn").addEventListener("click", async () => {
      await Store.logout();
      updateAuthHeader();
      showToast("ออกจากระบบเรียบร้อยแล้ว", "👋");
      navigateTo("home");
    });
  }

  // ==================== ADMIN DASHBOARD ====================
  function renderAdminDashboard() {
    const overview = Store.getAdminOverviewCache();
    const products = overview.products || Store.getProducts();
    const orders = overview.orders || [];
    const messages = overview.messages || [];
    const members = overview.members || [];

    document.querySelectorAll(".admin-tab").forEach((tab) => {
      tab.classList.toggle("active", tab.getAttribute("data-admin-tab") === state.adminTab);
    });
    document.querySelectorAll(".admin-panel").forEach((panel) => {
      panel.classList.toggle("active", panel.id === `admin-panel-${state.adminTab}`);
    });

    // 1. Overview KPI & Revenue
    const validOrders = orders.filter((o) => o.status !== "ยกเลิก");
    const totalRevenue = validOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const pendingCount = orders.filter((o) => o.status === "รอดำเนินการ" || o.status === "กำลังเตรียมสินค้า").length;

    document.getElementById("adminKpiGrid").innerHTML = `
      <div class="kpi-card">
        <small>💰 ยอดขายและรายได้รวม</small>
        <div class="kpi-value">${formatBaht(totalRevenue)}</div>
        <div class="kpi-sub">จาก ${validOrders.length} ออเดอร์ (ไม่รวมยกเลิก)</div>
      </div>
      <div class="kpi-card">
        <small>📦 คำสั่งซื้อทั้งหมด</small>
        <div class="kpi-value">${orders.length}</div>
        <div class="kpi-sub">บันทึกใน SQLite แล้ว</div>
      </div>
      <div class="kpi-card">
        <small>⏳ รอดำเนินการ / กำลังอบ</small>
        <div class="kpi-value">${pendingCount}</div>
        <div class="kpi-sub">ต้องติดตามและจัดส่ง</div>
      </div>
      <div class="kpi-card">
        <small>👥 สมาชิกทั้งหมด</small>
        <div class="kpi-value">${members.length}</div>
        <div class="kpi-sub">สินค้าในร้าน ${products.length} รายการ</div>
      </div>
    `;

    // Category Revenue Breakdown
    const catTotals = {};
    validOrders.forEach((order) => {
      (order.items || []).forEach((item) => {
        const cat = item.category || "อื่น ๆ";
        catTotals[cat] = (catTotals[cat] || 0) + item.price * item.quantity;
      });
    });
    const maxCat = Math.max(1, ...Object.values(catTotals));
    const catEntries = Object.entries(catTotals);
    document.getElementById("adminSalesChart").innerHTML =
      catEntries.length === 0
        ? `<p class="text-muted">ยังไม่มีข้อมูลยอดขาย</p>`
        : catEntries
            .map(([cat, val]) => {
              const width = Math.round((val / maxCat) * 100);
              return `
          <div>
            <div class="bar-row-label">
              <span>${escapeHtml(cat)}</span>
              <strong>${formatBaht(val)}</strong>
            </div>
            <div class="bar-track"><div class="bar-fill" style="width:${width}%"></div></div>
          </div>
        `;
            })
            .join("");

    // Recent orders
    document.getElementById("adminRecentOrders").innerHTML =
      orders.slice(0, 4).length === 0
        ? `<p class="text-muted">ยังไม่มีคำสั่งซื้อ</p>`
        : orders
            .slice(0, 4)
            .map(
              (o) => `
          <div style="display:flex; justify-content:space-between; align-items:center; padding:10px 0; border-bottom:1px dashed var(--border);">
            <div>
              <strong>${escapeHtml(o.id)}</strong> • ${escapeHtml(o.customerName)}
              <div class="text-muted" style="font-size:0.78rem;">${formatDateTime(o.createdAt)}</div>
            </div>
            <div style="text-align:right;">
              <div><strong>${formatBaht(o.total)}</strong></div>
              <span class="status-pill ${getStatusClass(o.status)}">${escapeHtml(o.status)}</span>
            </div>
          </div>
        `
            )
            .join("");

    // 2. Products Table
    document.getElementById("adminProductsTableBody").innerHTML = products
      .map(
        (p) => `
      <tr>
        <td>
          <div class="admin-prod-cell">
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" />
            <div>
              <strong>${escapeHtml(p.name)}</strong>
              <div class="text-muted" style="font-size:0.82rem;">${escapeHtml(p.thaiName)}</div>
            </div>
          </div>
        </td>
        <td>${escapeHtml(p.category)}</td>
        <td><strong>${formatBaht(p.price)}</strong></td>
        <td>
          ${p.featured ? `<span class="badge-tag badge-feat">⭐ แนะนำ</span>` : ""}
          ${p.bestSeller ? `<span class="badge-tag badge-best">🔥 ขายดี</span>` : ""}
          ${!p.featured && !p.bestSeller ? `<span class="text-muted">ปกติ</span>` : ""}
        </td>
        <td>
          <div style="display:flex; gap:8px;">
            <button class="btn btn-cream btn-sm" data-admin-edit="${escapeHtml(p.id)}">✏️ แก้ไข</button>
            <button class="btn btn-danger-soft btn-sm" data-admin-delete="${escapeHtml(p.id)}">🗑️ ลบ</button>
          </div>
        </td>
      </tr>
    `
      )
      .join("");

    // 3. Orders List
    const filteredOrders =
      state.adminOrderFilter === "all"
        ? orders
        : orders.filter((o) => o.status === state.adminOrderFilter);

    const statuses = ["รอดำเนินการ", "กำลังเตรียมสินค้า", "กำลังจัดส่ง", "สำเร็จแล้ว", "ยกเลิก"];

    document.getElementById("adminOrdersList").innerHTML =
      filteredOrders.length === 0
        ? `<div class="admin-card text-center text-muted">ไม่พบคำสั่งซื้อในสถานะนี้</div>`
        : filteredOrders
            .map(
              (o) => `
          <div class="admin-order-card">
            <div class="admin-order-top">
              <div>
                <strong>${escapeHtml(o.id)}</strong> • <span class="text-muted">${formatDateTime(o.createdAt)}</span>
              </div>
              <div style="display:flex; align-items:center; gap:10px;">
                <span class="status-pill ${getStatusClass(o.status)}">${escapeHtml(o.status)}</span>
                <select class="form-select" data-order-status-id="${escapeHtml(o.id)}" aria-label="อัปเดตสถานะคำสั่งซื้อ">
                  ${statuses
                    .map(
                      (s) =>
                        `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`
                    )
                    .join("")}
                </select>
              </div>
            </div>
            <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; font-size:0.9rem;">
              <div>
                <div><strong>ลูกค้า:</strong> ${escapeHtml(o.customerName)}</div>
                <div><strong>โทร:</strong> ${escapeHtml(o.phone)}</div>
                <div><strong>วิธีรับ:</strong> ${escapeHtml(o.deliveryMethod)}</div>
                <div><strong>ที่อยู่:</strong> ${escapeHtml(o.address)}</div>
                ${o.note ? `<div><strong>หมายเหตุ:</strong> ${escapeHtml(o.note)}</div>` : ""}
              </div>
              <div>
                <div><strong>รายการสินค้า:</strong></div>
                <ul style="margin:4px 0; padding-left:18px;">
                  ${(o.items || [])
                    .map((i) => `<li>${escapeHtml(i.name)} × ${i.quantity} (${formatBaht(i.price * i.quantity)})</li>`)
                    .join("")}
                </ul>
                <div><strong>ชำระโดย:</strong> ${escapeHtml(o.paymentMethod)}</div>
                <div><strong>ยอดสุทธิ:</strong> <strong style="color:var(--pink-deep);">${formatBaht(o.total)}</strong></div>
              </div>
            </div>
          </div>
        `
            )
            .join("");

    // 4. Members Table
    document.getElementById("adminMembersTableBody").innerHTML = members
      .map(
        (m) => `
      <tr>
        <td><strong>${escapeHtml(m.name)}</strong></td>
        <td>${escapeHtml(m.email)}</td>
        <td>${escapeHtml(m.phone || "-")}</td>
        <td>
          <span class="badge-tag ${m.role === "admin" ? "badge-best" : "badge-feat"}">
            ${m.role === "admin" ? "🧁 ผู้ดูแลร้าน" : "🧸 สมาชิก"}
          </span>
        </td>
        <td>${formatDateTime(m.createdAt)}</td>
      </tr>
    `
      )
      .join("");

    // 5. Messages List
    document.getElementById("adminMessagesList").innerHTML =
      messages.length === 0
        ? `<div class="admin-card text-center text-muted">ยังไม่มีข้อความติดต่อ</div>`
        : messages
            .map(
              (m) => `
          <div class="admin-order-card">
            <div class="admin-order-top">
              <strong>💌 ${escapeHtml(m.topic)} — ${escapeHtml(m.name)} (${escapeHtml(m.phone)})</strong>
              <span class="text-muted">${formatDateTime(m.createdAt)}</span>
            </div>
            <p style="margin:0;">${escapeHtml(m.message)}</p>
          </div>
        `
            )
            .join("");
  }

  function openAdminProductModal(productId = null) {
    const form = document.getElementById("adminProductForm");
    form.reset();
    if (productId) {
      const p = Store.getProductById(productId);
      if (!p) return;
      document.getElementById("adminProductModalTitle").textContent = `แก้ไขสินค้า: ${p.name}`;
      document.getElementById("adminProdId").value = p.id;
      document.getElementById("adminProdName").value = p.name;
      document.getElementById("adminProdThaiName").value = p.thaiName;
      document.getElementById("adminProdCategory").value = p.category;
      document.getElementById("adminProdPrice").value = p.price;
      document.getElementById("adminProdImageUrl").value = p.image;
      document.getElementById("adminProdDesc").value = p.description;
      document.getElementById("adminProdFeatured").checked = Boolean(p.featured);
      document.getElementById("adminProdBestSeller").checked = Boolean(p.bestSeller);
    } else {
      document.getElementById("adminProductModalTitle").textContent = "เพิ่มสินค้าใหม่";
      document.getElementById("adminProdId").value = "";
      document.getElementById("adminProdImageUrl").value = "assets/cupcake.jpg";
    }
    openModal("adminProductModalBackdrop");
  }

  // ==================== MODAL & DRAWER HELPERS ====================
  function openModal(id) {
    document.getElementById(id).classList.add("open");
  }

  function closeModal(id) {
    document.getElementById(id).classList.remove("open");
  }

  function closeMobileDrawer() {
    document.getElementById("mobileDrawerBackdrop").classList.remove("open");
    document.getElementById("mobileDrawer").classList.remove("open");
  }

  function renderAll() {
    renderHomeFeatured();
    renderCatalog();
    renderCart();
    updateAuthHeader();
    if (state.currentView === "account") {
      renderAccountView();
    }
    if (state.isAdminMode) {
      renderAdminDashboard();
    }
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    document.addEventListener("click", async (e) => {
      const navEl = e.target.closest("[data-nav]");
      if (navEl) {
        e.preventDefault();
        navigateTo(navEl.getAttribute("data-nav"));
        return;
      }

      const catJump = e.target.closest("[data-category-jump]");
      if (catJump) {
        e.preventDefault();
        navigateTo("products", { category: catJump.getAttribute("data-category-jump") });
        return;
      }

      const openDetailEl = e.target.closest("[data-open-detail]");
      if (openDetailEl) {
        openProductDetail(openDetailEl.getAttribute("data-open-detail"));
        return;
      }

      const quickAddBtn = e.target.closest("[data-quick-add]");
      if (quickAddBtn) {
        const id = quickAddBtn.getAttribute("data-quick-add");
        const prod = Store.getProductById(id);
        Store.addToCart(id, 1);
        renderCart();
        showToast(`เพิ่ม ${prod ? prod.name : "สินค้า"} ลงตะกร้าแล้ว`, "🥐");
        return;
      }

      const cartDeltaBtn = e.target.closest("[data-cart-delta]");
      if (cartDeltaBtn) {
        const id = cartDeltaBtn.getAttribute("data-id");
        const delta = Number(cartDeltaBtn.getAttribute("data-cart-delta"));
        Store.updateCartQuantity(id, delta);
        renderCart();
        return;
      }

      const cartRemoveBtn = e.target.closest("[data-cart-remove]");
      if (cartRemoveBtn) {
        Store.removeFromCart(cartRemoveBtn.getAttribute("data-cart-remove"));
        renderCart();
        return;
      }

      const editBtn = e.target.closest("[data-admin-edit]");
      if (editBtn) {
        openAdminProductModal(editBtn.getAttribute("data-admin-edit"));
        return;
      }

      const delBtn = e.target.closest("[data-admin-delete]");
      if (delBtn) {
        const id = delBtn.getAttribute("data-admin-delete");
        const prod = Store.getProductById(id);
        if (confirm(`ยืนยันการลบสินค้า "${prod?.name}" ออกจากฐานข้อมูลใช่หรือไม่?`)) {
          try {
            await Store.deleteProduct(id);
            await Store.fetchAdminOverview();
            renderAll();
            showToast("ลบสินค้าออกจากฐานข้อมูลแล้ว", "🗑️");
          } catch (err) {
            showToast(err.message, "⚠️");
          }
        }
        return;
      }
    });

    // Cart Drawer
    document.getElementById("cartTriggerBtn").addEventListener("click", openCartDrawer);
    document.getElementById("navCartLink").addEventListener("click", (e) => {
      e.preventDefault();
      openCartDrawer();
    });
    document.getElementById("mobileCartLink").addEventListener("click", (e) => {
      e.preventDefault();
      closeMobileDrawer();
      openCartDrawer();
    });
    document.getElementById("closeCartBtn").addEventListener("click", closeCartDrawer);
    document.getElementById("cartBackdrop").addEventListener("click", closeCartDrawer);
    document.getElementById("proceedCheckoutBtn").addEventListener("click", openCheckout);

    document.querySelectorAll('input[name="deliveryMethod"]').forEach((r) => {
      r.addEventListener("change", updateCheckoutSummary);
    });
    document.getElementById("checkoutForm").addEventListener("submit", handleCheckoutSubmit);

    // Search
    const handleSearch = (val) => {
      state.searchQuery = val;
      document.getElementById("globalSearchInput").value = val;
      document.getElementById("catalogSearchInput").value = val;
      document.getElementById("mobileSearchInput").value = val;
      if (state.currentView !== "products") {
        navigateTo("products", { keepFilter: true });
      } else {
        renderCatalog();
      }
    };

    document.getElementById("globalSearchInput").addEventListener("input", (e) => handleSearch(e.target.value));
    document.getElementById("catalogSearchInput").addEventListener("input", (e) => handleSearch(e.target.value));
    document.getElementById("mobileSearchInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        handleSearch(e.target.value);
        closeMobileDrawer();
      }
    });

    document.querySelectorAll("#categoryFilterPills .filter-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.filterCategory = pill.getAttribute("data-category");
        renderCatalog();
      });
    });

    document.getElementById("sortSelect").addEventListener("change", (e) => {
      state.sortBy = e.target.value;
      renderCatalog();
    });

    // Mobile Menu Drawer
    document.getElementById("mobileMenuBtn").addEventListener("click", () => {
      document.getElementById("mobileDrawerBackdrop").classList.add("open");
      document.getElementById("mobileDrawer").classList.add("open");
    });
    document.getElementById("closeMobileMenuBtn").addEventListener("click", closeMobileDrawer);
    document.getElementById("mobileDrawerBackdrop").addEventListener("click", closeMobileDrawer);

    // Modals Close
    document.getElementById("closeProductModal").addEventListener("click", () => closeModal("productModalBackdrop"));
    document.getElementById("closeCheckoutModal").addEventListener("click", () => closeModal("checkoutModalBackdrop"));
    document.getElementById("closeOrderSuccessModal").addEventListener("click", () => closeModal("orderSuccessBackdrop"));
    document.getElementById("closeAuthModal").addEventListener("click", () => closeModal("authModalBackdrop"));
    document.getElementById("closeAdminLoginModal").addEventListener("click", () => closeModal("adminLoginModalBackdrop"));
    document.getElementById("closeAdminProductModal").addEventListener("click", () => closeModal("adminProductModalBackdrop"));
    document.getElementById("cancelAdminProductBtn").addEventListener("click", () => closeModal("adminProductModalBackdrop"));

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.classList.remove("open");
      });
    });

    // Auth & Member Account
    const openAuthOrAccount = () => {
      if (Store.getCurrentUser()) {
        navigateTo("account");
      } else {
        openModal("authModalBackdrop");
      }
    };
    document.getElementById("authBtn").addEventListener("click", openAuthOrAccount);
    document.getElementById("mobileAuthBtn").addEventListener("click", () => {
      closeMobileDrawer();
      openAuthOrAccount();
    });

    document.querySelectorAll(".auth-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".auth-tab").forEach((t) => t.classList.remove("active"));
        tab.classList.add("active");
        const mode = tab.getAttribute("data-auth-mode");
        document.getElementById("loginForm").classList.toggle("hidden", mode !== "login");
        document.getElementById("registerForm").classList.toggle("hidden", mode !== "register");
      });
    });

    document.getElementById("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const user = await Store.login(
          document.getElementById("loginEmail").value.trim(),
          document.getElementById("loginPassword").value
        );
        closeModal("authModalBackdrop");
        updateAuthHeader();
        showToast(`ยินดีต้อนรับกลับมาค่ะ ${user.name}`, "🧸");
        if (state.currentView === "account") renderAccountView();
      } catch (err) {
        showToast(err.message, "⚠️");
      }
    });

    document.getElementById("demoLoginBtn").addEventListener("click", async () => {
      try {
        const user = await Store.loginDemo();
        closeModal("authModalBackdrop");
        updateAuthHeader();
        showToast(`เข้าสู่ระบบสำเร็จในชื่อ ${user.name}`, "✨");
        if (state.currentView === "account") renderAccountView();
      } catch (err) {
        showToast(err.message, "⚠️");
      }
    });

    document.getElementById("registerForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const user = await Store.register({
          name: document.getElementById("regName").value.trim(),
          email: document.getElementById("regEmail").value.trim(),
          phone: document.getElementById("regPhone").value.trim(),
          password: document.getElementById("regPassword").value
        });
        closeModal("authModalBackdrop");
        updateAuthHeader();
        showToast(`สมัครสมาชิกสำเร็จ ยินดีต้อนรับ ${user.name} 🎀`, "🎉");
        if (state.currentView === "account") renderAccountView();
      } catch (err) {
        showToast(err.message, "⚠️");
      }
    });

    // Contact Form
    document.getElementById("contactForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await Store.addMessage({
          name: document.getElementById("contactName").value.trim(),
          phone: document.getElementById("contactPhone").value.trim(),
          topic: document.getElementById("contactTopic").value,
          message: document.getElementById("contactMessage").value.trim()
        });
        e.target.reset();
        showToast("ส่งข้อความถึงร้านเรียบร้อยแล้ว! ขอบคุณค่ะ", "💌");
      } catch (err) {
        showToast(err.message, "⚠️");
      }
    });

    // Admin Auth & Mode
    document.getElementById("adminToggleBtn").addEventListener("click", enterAdminMode);
    document.getElementById("mobileAdminBtn").addEventListener("click", enterAdminMode);
    document.getElementById("backToStoreBtn").addEventListener("click", () => navigateTo("home"));

    document.getElementById("adminLoginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        const user = await Store.login(
          document.getElementById("adminLoginEmail").value.trim(),
          document.getElementById("adminLoginPassword").value
        );
        if (user.role !== "admin") {
          showToast("บัญชีนี้ไม่มีสิทธิ์ผู้ดูแลร้าน กรุณาใช้อีเมลผู้ดูแล", "⚠️");
          return;
        }
        closeModal("adminLoginModalBackdrop");
        updateAuthHeader();
        showToast("เข้าสู่ระบบหลังบ้านสำเร็จ", "🧁");
        enterAdminMode();
      } catch (err) {
        showToast(err.message, "⚠️");
      }
    });

    document.getElementById("demoAdminLoginBtn").addEventListener("click", async () => {
      try {
        await Store.loginDemoAdmin();
        closeModal("adminLoginModalBackdrop");
        updateAuthHeader();
        showToast("เข้าสู่ระบบ Admin สำเร็จ", "🧁");
        enterAdminMode();
      } catch (err) {
        showToast(err.message, "⚠️");
      }
    });

    document.querySelectorAll(".admin-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.adminTab = tab.getAttribute("data-admin-tab");
        renderAdminDashboard();
      });
    });

    document.getElementById("openAddProductBtn").addEventListener("click", () => openAdminProductModal(null));

    document.querySelectorAll("#adminImagePresets button").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("adminProdImageUrl").value = btn.getAttribute("data-preset");
      });
    });

    document.getElementById("adminProdImageFile").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const uploadedUrl = await Store.uploadImage(reader.result);
          document.getElementById("adminProdImageUrl").value = uploadedUrl;
          showToast("อัปโหลดรูปภาพไปยังเซิร์ฟเวอร์เรียบร้อย", "📷");
        } catch (err) {
          showToast(err.message, "⚠️");
        }
      };
      reader.readAsDataURL(file);
    });

    document.getElementById("adminProductForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const id = document.getElementById("adminProdId").value || null;
      try {
        await Store.saveProduct({
          id,
          name: document.getElementById("adminProdName").value.trim(),
          thaiName: document.getElementById("adminProdThaiName").value.trim(),
          category: document.getElementById("adminProdCategory").value,
          price: Number(document.getElementById("adminProdPrice").value),
          image: document.getElementById("adminProdImageUrl").value.trim(),
          description: document.getElementById("adminProdDesc").value.trim(),
          featured: document.getElementById("adminProdFeatured").checked,
          bestSeller: document.getElementById("adminProdBestSeller").checked
        });
        await Store.fetchAdminOverview();
        closeModal("adminProductModalBackdrop");
        renderAll();
        showToast(id ? "บันทึกการแก้ไขสินค้าลงฐานข้อมูลแล้ว" : "เพิ่มสินค้าใหม่ลงฐานข้อมูลแล้ว", "🧁");
      } catch (err) {
        showToast(err.message, "⚠️");
      }
    });

    document.getElementById("adminOrderFilter").addEventListener("change", (e) => {
      state.adminOrderFilter = e.target.value;
      renderAdminDashboard();
    });

    document.getElementById("adminOrdersList").addEventListener("change", async (e) => {
      const select = e.target.closest("[data-order-status-id]");
      if (!select) return;
      const orderId = select.getAttribute("data-order-status-id");
      try {
        await Store.updateOrderStatus(orderId, select.value);
        renderAdminDashboard();
        showToast(`อัปเดตสถานะ ${orderId} เป็น "${select.value}"`, "📦");
      } catch (err) {
        showToast(err.message, "⚠️");
      }
    });
  }

  // ==================== INIT ====================
  async function boot() {
    bindEvents();
    await Store.init();
    renderAll();
  }

  boot();
})();
