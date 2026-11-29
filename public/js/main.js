/* ORVYNE template interactions and customer cart. */
(function () {
  "use strict";

  var CART_KEY = "orvyne-cart";
  var BUY_NOW_KEY = "orvyne-buy-now";
  var MAX_ITEM_QUANTITY = 5;
  var syncQuantityControls = function () {};

  function readCart() {
    try {
      var stored = JSON.parse(window.localStorage.getItem(CART_KEY) || "[]");
      return Array.isArray(stored) ? stored.filter(function (item) {
        return item && typeof item.product_id === "string" && Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0;
      }).map(function (item) {
        return Object.assign({}, item, {
          quantity: Math.min(MAX_ITEM_QUANTITY, Number(item.quantity)),
        });
      }) : [];
    } catch (_error) {
      return [];
    }
  }

  function refreshCartCount() {
    var count = document.getElementById("cartCount");
    if (!count) return;
    var total = readCart().reduce(function (sum, item) { return sum + Number(item.quantity); }, 0);
    count.textContent = total > 99 ? "99+" : String(total);
    count.hidden = total < 1;
  }

  function saveCart(items) {
    window.localStorage.setItem(CART_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event("orvyne:cart-updated"));
    refreshCartCount();
  }

  function initStorefrontSettings() {
    fetch("/api/storefront/settings", { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("Store settings are not available.");
        return response.json();
      })
      .then(function (payload) {
        var settings = payload && payload.settings;
        if (!settings || typeof settings !== "object") return;
        window.orvyneStoreSettings = settings;

        var storeName = String(settings.store_name || "ORVYNE").trim() || "ORVYNE";
        document.querySelectorAll("[data-storefront-logo]").forEach(function (logo) {
          if (typeof settings.logo_url === "string" && settings.logo_url.trim()) logo.src = settings.logo_url;
          logo.alt = storeName;
        });
        document.querySelectorAll("[data-storefront-name], [data-storefront-field='store_name']").forEach(function (element) {
          element.textContent = storeName;
        });
        document.querySelectorAll("[data-storefront-field]").forEach(function (element) {
          var key = element.getAttribute("data-storefront-field");
          if (key && key !== "store_name" && typeof settings[key] === "string") element.textContent = settings[key];
        });

        var announcement = document.querySelector("[data-storefront-announcement]");
        if (announcement) {
          announcement.textContent = String(settings.announcement || "").trim();
          announcement.hidden = !announcement.textContent;
        }

        var contacts = document.getElementById("storefrontContacts");
        var hasContact = false;
        document.querySelectorAll("[data-storefront-link]").forEach(function (link) {
          var key = link.getAttribute("data-storefront-link");
          var value = typeof settings[key] === "string" ? settings[key].trim() : "";
          if (!value) {
            link.hidden = true;
            return;
          }
          if (key === "contact_phone") {
            link.href = "tel:" + value.replace(/[^+0-9]/g, "");
            link.textContent = value;
          } else if (key === "contact_email") {
            link.href = "mailto:" + value;
            link.textContent = value;
          } else {
            try {
              var url = new URL(value);
              if (url.protocol !== "https:") throw new Error("Invalid URL");
              link.href = url.toString();
            } catch (_error) {
              link.hidden = true;
              return;
            }
          }
          link.hidden = false;
          hasContact = true;
        });
        if (contacts) contacts.hidden = !hasContact;

        var faqContainer = document.querySelector("[data-storefront-faq]");
        if (faqContainer && Array.isArray(settings.faqs)) {
          faqContainer.replaceChildren();
          settings.faqs.filter(function (faq) {
            return faq && typeof faq.question === "string" && typeof faq.answer === "string" && faq.question.trim() && faq.answer.trim();
          }).forEach(function (faq) {
            var details = document.createElement("details");
            details.className = "faq";
            var summary = document.createElement("summary");
            summary.appendChild(document.createTextNode(faq.question.trim() + " "));
            var plus = document.createElement("span");
            plus.className = "plus";
            plus.setAttribute("aria-hidden", "true");
            summary.appendChild(plus);
            var body = document.createElement("div");
            body.className = "faq-body";
            var paragraph = document.createElement("p");
            paragraph.textContent = faq.answer.trim();
            body.appendChild(paragraph);
            details.appendChild(summary);
            details.appendChild(body);
            faqContainer.appendChild(details);
          });
          initFaq();
        }

        if (typeof window.orvyneApplyDeliveryCharge === "function") {
          window.orvyneApplyDeliveryCharge(settings.delivery_charge);
        }
      })
      .catch(function () {
        var status = document.getElementById("placeOrderStatus");
        if (status) {
          status.hidden = false;
          status.textContent = "Checkout settings are unavailable. Please refresh and try again later.";
        }
      });
  }

  function formatCustomerPrice(value) {
    if (value === null || typeof value === "undefined") return "";
    var number = Number(value);
    return Number.isFinite(number)
      ? "Rs. " + new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 }).format(number)
      : "";
  }

  var reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function initHeader() {
    var header = document.getElementById("header");
    if (!header) return;
    var onScroll = function () {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  function initMobileNav() {
    var toggle = document.getElementById("navToggle");
    var drawer = document.getElementById("drawer");
    var backdrop = document.getElementById("drawerBackdrop");
    var closeBtn = document.getElementById("drawerClose");
    if (!toggle || !drawer || !backdrop) return;

    function open() {
      drawer.classList.add("open");
      backdrop.classList.add("open");
      drawer.setAttribute("aria-hidden", "false");
      toggle.setAttribute("aria-expanded", "true");
      document.body.style.overflow = "hidden";
    }

    function close() {
      drawer.classList.remove("open");
      backdrop.classList.remove("open");
      drawer.setAttribute("aria-hidden", "true");
      toggle.setAttribute("aria-expanded", "false");
      document.body.style.overflow = "";
    }

    toggle.addEventListener("click", open);
    backdrop.addEventListener("click", close);
    if (closeBtn) closeBtn.addEventListener("click", close);
    drawer.querySelectorAll("a").forEach(function (link) {
      link.addEventListener("click", close);
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && drawer.classList.contains("open")) close();
    });
  }

  function initGallery() {
    var main = document.getElementById("heroImg");
    var group = document.querySelector(".thumbs");
    if (!main || !group) return;

    var thumbs = Array.from(group.querySelectorAll(".thumb")).filter(function (button) {
      return Boolean(button.getAttribute("data-full"));
    });
    var placeholders = group.querySelectorAll(".thumb-placeholder");
    group.hidden = thumbs.length === 0 && placeholders.length === 0;
    if (!thumbs.length) return;

    function selectImage(button) {
      var full = button.getAttribute("data-full");
      var alt = button.getAttribute("data-alt") ||
        (button.querySelector("img") && button.querySelector("img").getAttribute("alt")) ||
        "Product image";

      thumbs.forEach(function (thumb) {
        thumb.setAttribute("aria-pressed", thumb === button ? "true" : "false");
      });

      if (main.tagName === "IMG") {
        main.src = full;
        main.alt = alt;
      } else {
        main.style.backgroundImage = 'url("' + full.replace(/"/g, "\\\"") + '")';
        main.setAttribute("aria-label", alt);
      }
    }

    thumbs.forEach(function (button) {
      button.addEventListener("click", function () { selectImage(button); });
    });

    selectImage(thumbs.find(function (button) {
      return button.getAttribute("aria-pressed") === "true";
    }) || thumbs[0]);
  }

  /*
   * Future product view contract (no product is loaded here):
  * { title, description, price,
   *   variants: [{ label, selected, available }],
   *   images: [{ url, thumbnailUrl, alt }] }
   * A future data adapter can call window.orvyneProductUI.render(product).
   */
  function initProductData() {
    var section = document.getElementById("buy");
    var fallbackTitle = document.querySelector("[data-product-fallback]");
    var titleSlot = document.querySelector('[data-product-slot="title"]');
    var descriptionSlot = document.querySelector('[data-product-slot="description"]');
    var priceSlot = document.querySelector('[data-product-slot="price"]');
    var originalPriceSlot = priceSlot && priceSlot.querySelector("[data-product-original-price]");
    var discountSlot = priceSlot && priceSlot.querySelector("[data-product-discount]");
    var savingsSlot = priceSlot && priceSlot.querySelector("[data-product-savings]");
    var metricsSlot = document.querySelector('[data-product-slot="metrics"]');
    var stockSlot = metricsSlot && metricsSlot.querySelector("[data-product-stock]");
    var soldSlot = metricsSlot && metricsSlot.querySelector("[data-product-sold]");
    var variantsSlot = document.querySelector('[data-product-slot="variants"]');
    var variantList = variantsSlot && variantsSlot.querySelector("[data-product-value]");
    var gallery = document.querySelector(".hero-media");
    var mainImage = document.getElementById("heroImg");
    var thumbGroup = gallery && gallery.querySelector(".thumbs");
    var addToCartButton = document.getElementById("addToCartButton");
    var buyNowButton = document.getElementById("buyNowButton");
    var cartStatus = document.getElementById("cartStatus");
    var unavailableMessage = document.getElementById("cartUnavailable");
    var placeOrderForm = document.getElementById("placeOrderForm");
    var placeOrderButton = document.getElementById("placeOrderButton");
    var placeOrderImage = document.getElementById("placeOrderImage");
    var placeOrderProductTitle = document.getElementById("placeOrderProductTitle");
    var placeOrderVariant = document.getElementById("placeOrderVariant");
    var placeOrderQuantity = document.getElementById("placeOrderQuantity");
    var placeOrderUnitPrice = document.getElementById("placeOrderUnitPrice");
    var placeOrderSubtotal = document.getElementById("placeOrderSubtotal");
    var placeOrderDeliveryAmount = document.getElementById("placeOrderDeliveryAmount");
    var placeOrderGrandTotal = document.getElementById("placeOrderGrandTotal");
    var placeOrderButtonAmount = document.getElementById("placeOrderButtonAmount");
    var placeOrderStatus = document.getElementById("placeOrderStatus");
    var activeProduct = null;
    var deliveryFee = 0;
    var hasDeliveryFee = false;
    var placeOrderSubmitting = false;

    function setText(slot, value) {
      if (!slot) return false;
      var text = value === null || typeof value === "undefined" ? "" : String(value).trim();
      var target = slot.querySelector("[data-product-value]") || slot;
      target.textContent = text;
      slot.hidden = !text;
      return Boolean(text);
    }

    function renderVariants(variants) {
      if (!variantList || !variantsSlot) return;
      variantList.replaceChildren();
      var entries = Array.isArray(variants) ? variants : [];

      var firstAvailable = entries.findIndex(function (variant) {
        return !(variant && typeof variant === "object" && variant.available === false);
      });
      var hasSelected = entries.some(function (variant) {
        return Boolean(variant && typeof variant === "object" && variant.selected === true);
      });

      entries.forEach(function (variant, index) {
        var label = typeof variant === "string" ? variant : variant && variant.label;
        if (typeof label !== "string" || !label.trim()) return;

        var button = document.createElement("button");
        button.type = "button";
        button.className = "btn-t btn-ghost variant-choice";
        button.textContent = label.trim();
        var selected = Boolean(variant && typeof variant === "object" && variant.selected === true) || (!hasSelected && index === firstAvailable);
        button.setAttribute("aria-pressed", selected ? "true" : "false");
        if (variant && variant.available === false) button.disabled = true;
        button.addEventListener("click", function () {
          if (button.disabled) return;
          variantList.querySelectorAll(".variant-choice").forEach(function (choice) {
            choice.setAttribute("aria-pressed", choice === button ? "true" : "false");
          });
          updateAddToCartState();
        });
        variantList.appendChild(button);
      });

      variantsSlot.hidden = variantList.children.length === 0;
    }

    function createEmptyThumbnails() {
      if (!thumbGroup) return;
      thumbGroup.replaceChildren();
      var count = Number.parseInt(thumbGroup.getAttribute("data-empty-slots"), 10) || 0;
      for (var i = 0; i < count; i += 1) {
        var placeholder = document.createElement("span");
        placeholder.className = "thumb thumb-placeholder";
        placeholder.setAttribute("aria-hidden", "true");
        thumbGroup.appendChild(placeholder);
      }
      thumbGroup.hidden = count === 0;
    }

    function renderGallery(images) {
      if (!thumbGroup || !mainImage) return;
      var entries = Array.isArray(images) ? images.filter(function (image) {
        return image && typeof image.url === "string" && image.url.trim();
      }) : [];

      if (!entries.length) {
        mainImage.style.backgroundImage = "";
        mainImage.setAttribute("aria-label", "Product image area");
        createEmptyThumbnails();
        return;
      }

      thumbGroup.replaceChildren();
      thumbGroup.hidden = false;
      entries.forEach(function (image, index) {
        var alt = typeof image.alt === "string" && image.alt.trim()
          ? image.alt.trim()
          : "Product image " + (index + 1);
        var button = document.createElement("button");
        button.type = "button";
        button.className = "thumb";
        button.setAttribute("data-full", image.url);
        button.setAttribute("data-alt", alt);
        button.setAttribute("aria-label", "View " + alt);
        button.setAttribute("aria-pressed", index === 0 ? "true" : "false");

        var thumbnail = document.createElement("img");
        thumbnail.src = typeof image.thumbnailUrl === "string" && image.thumbnailUrl
          ? image.thumbnailUrl
          : image.url;
        thumbnail.alt = "";
        thumbnail.loading = "lazy";
        button.appendChild(thumbnail);
        thumbGroup.appendChild(button);
      });

      initGallery();
    }

    function formatWholeCounter(value, fallback) {
      var parsed = Number(value);
      var count = Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
      return new Intl.NumberFormat("en-IN").format(count);
    }

    function renderPricing(data) {
      var hasSellingPrice = setText(priceSlot, formatCustomerPrice(data.price));
      var sellingPrice = Number(data.price);
      var originalPrice = data.compare_at_price === null || typeof data.compare_at_price === "undefined"
        ? NaN
        : Number(data.compare_at_price);
      var hasDiscount = hasSellingPrice &&
        Number.isFinite(sellingPrice) &&
        sellingPrice >= 0 &&
        Number.isFinite(originalPrice) &&
        originalPrice > sellingPrice &&
        originalPrice > 0;

      if (originalPriceSlot) {
        originalPriceSlot.textContent = hasDiscount ? formatCustomerPrice(originalPrice) : "";
        originalPriceSlot.hidden = !hasDiscount;
      }

      if (hasDiscount) {
        var savings = Math.round((originalPrice - sellingPrice) * 100) / 100;
        var discountPercent = Math.round(((originalPrice - sellingPrice) / originalPrice) * 100);
        if (discountSlot) {
          discountSlot.textContent = discountPercent > 0 ? discountPercent + "% OFF" : "";
          discountSlot.hidden = discountPercent <= 0;
        }
        if (savingsSlot) {
          savingsSlot.textContent = savings > 0 ? "Save " + formatCustomerPrice(savings) : "";
          savingsSlot.hidden = savings <= 0;
        }
      } else {
        if (discountSlot) {
          discountSlot.textContent = "";
          discountSlot.hidden = true;
        }
        if (savingsSlot) {
          savingsSlot.textContent = "";
          savingsSlot.hidden = true;
        }
      }
    }

    function renderMetrics(data) {
      if (!metricsSlot) return;
      if (!data || !data.id) {
        metricsSlot.hidden = true;
        if (stockSlot) {
          stockSlot.textContent = "";
          stockSlot.hidden = true;
        }
        if (soldSlot) {
          soldSlot.textContent = "";
          soldSlot.hidden = true;
        }
        return;
      }

      if (stockSlot) {
        stockSlot.textContent = formatWholeCounter(data.display_stock, 69) + " In Stock";
        stockSlot.hidden = false;
      }
      if (soldSlot) {
        soldSlot.textContent = formatWholeCounter(data.sold_count, 300) + " Sold";
        soldSlot.hidden = false;
      }
      metricsSlot.hidden = false;
    }

    function renderProduct(product) {
      var data = product && typeof product === "object" ? product : {};
      activeProduct = data.id ? data : null;
      var hasTitle = setText(titleSlot, data.title);
      setText(descriptionSlot, data.description);
      renderPricing(data);
      renderMetrics(data);
      renderVariants(data.variants);

      var quantityInput = document.getElementById("qtyInput");
      if (quantityInput) {
        quantityInput.max = String(MAX_ITEM_QUANTITY);
        syncQuantityControls();
      }

      if (fallbackTitle) fallbackTitle.hidden = hasTitle;
      if (section) section.setAttribute("aria-labelledby", hasTitle ? "product-title" : "hero-title");
      renderGallery(data.images);
      updateAddToCartState();
    }

    function selectedVariant() {
      if (!variantList || !variantList.children.length) return null;
      var selected = variantList.querySelector('.variant-choice[aria-pressed="true"]');
      return selected ? selected.textContent.trim() : null;
    }

    function currentOrderQuantity() {
      var heroQuantity = document.getElementById("qtyInput");
      var value = heroQuantity ? heroQuantity.value : placeOrderQuantity && placeOrderQuantity.value;
      var quantity = Number.parseInt(value, 10);
      return Number.isFinite(quantity) ? Math.min(MAX_ITEM_QUANTITY, Math.max(1, quantity)) : 1;
    }

    function updateOrderSummary() {
      if (!placeOrderForm) return;
      var quantity = currentOrderQuantity();
      var heroQuantity = document.getElementById("qtyInput");
      if (heroQuantity && heroQuantity.value !== String(quantity)) heroQuantity.value = String(quantity);
      if (placeOrderQuantity && placeOrderQuantity.value !== String(quantity)) placeOrderQuantity.value = String(quantity);

      if (placeOrderProductTitle) placeOrderProductTitle.textContent = activeProduct ? String(activeProduct.title || "") : "ORVYNE";
      if (placeOrderVariant) placeOrderVariant.textContent = selectedVariant() || "—";

      var firstImage = activeProduct && Array.isArray(activeProduct.images) ? activeProduct.images.find(function (image) {
        return image && typeof image.url === "string" && image.url.trim();
      }) : null;
      if (placeOrderImage && firstImage) {
        placeOrderImage.src = firstImage.url;
        placeOrderImage.alt = firstImage.alt || String(activeProduct.title || "ORVYNE necklace");
      }

      var unitPrice = activeProduct && Number.isFinite(Number(activeProduct.price)) ? Number(activeProduct.price) : null;
      var subtotal = unitPrice === null ? null : Math.round(unitPrice * 100) * quantity / 100;
      var total = subtotal === null || !hasDeliveryFee ? null : Math.round((subtotal + deliveryFee) * 100) / 100;
      if (placeOrderUnitPrice) placeOrderUnitPrice.textContent = unitPrice === null ? "—" : formatCustomerPrice(unitPrice);
      if (placeOrderSubtotal) placeOrderSubtotal.textContent = subtotal === null ? "—" : formatCustomerPrice(subtotal);
      if (placeOrderDeliveryAmount) placeOrderDeliveryAmount.textContent = !hasDeliveryFee ? "—" : deliveryFee === 0 ? "FREE" : formatCustomerPrice(deliveryFee);
      var deliveryLabel = document.getElementById("placeOrderDeliveryLabel");
      var deliveryTag = document.getElementById("placeOrderDeliveryTag");
      if (deliveryLabel) deliveryLabel.textContent = deliveryFee === 0 ? "Delivery Charges" : "Delivery Charge";
      if (deliveryTag) deliveryTag.textContent = !hasDeliveryFee ? "CHECKING DELIVERY" : deliveryFee === 0 ? "FREE DELIVERY" : "DELIVERY";
      if (placeOrderGrandTotal) placeOrderGrandTotal.textContent = total === null ? "—" : formatCustomerPrice(total);
      if (placeOrderButtonAmount) placeOrderButtonAmount.textContent = total === null ? "—" : formatCustomerPrice(total);
    }

    function updateAddToCartState() {
      var variantsRequired = Boolean(variantList && variantList.children.length);
      var canPurchase = Boolean(activeProduct && activeProduct.id && (!variantsRequired || selectedVariant()));
      [addToCartButton, buyNowButton].forEach(function (button) {
        if (!button) return;
        button.disabled = !canPurchase;
        button.setAttribute("aria-disabled", canPurchase ? "false" : "true");
      });
      if (placeOrderButton) {
        placeOrderButton.disabled = !canPurchase || !hasDeliveryFee;
        placeOrderButton.setAttribute("aria-disabled", placeOrderButton.disabled ? "true" : "false");
      }
      if (unavailableMessage) {
        unavailableMessage.textContent = "Purchases are not available yet.";
      }
      [addToCartButton, buyNowButton].forEach(function (button) {
        if (!button) return;
        if (canPurchase) button.removeAttribute("aria-describedby");
        else button.setAttribute("aria-describedby", "cartUnavailable");
      });
      updateOrderSummary();
    }

    window.orvyneApplyDeliveryCharge = function (value) {
      var amount = Number(value);
      if (!Number.isFinite(amount) || amount < 0) return;
      deliveryFee = Math.round(amount * 100) / 100;
      hasDeliveryFee = true;
      updateAddToCartState();
    };

    window.orvyneOrderSummarySync = updateOrderSummary;
    window.orvyneProductUI = { render: renderProduct };
    if (window.orvyneProductData) renderProduct(window.orvyneProductData);

    if (addToCartButton) {
      addToCartButton.addEventListener("click", function () {
        if (!activeProduct || addToCartButton.disabled) return;
        var quantityInput = document.getElementById("qtyInput");
        var quantity = Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.floor(Number(quantityInput && quantityInput.value) || 1)));
        var variant = selectedVariant();
        var cart = readCart();
        var existing = cart.find(function (item) {
          return item.product_id === activeProduct.id && (item.variant || null) === variant;
        });
        if (existing) existing.quantity = Math.min(MAX_ITEM_QUANTITY, Number(existing.quantity) + quantity);
        else cart.push({ product_id: activeProduct.id, quantity: quantity, variant: variant });
        saveCart(cart);
        if (cartStatus) cartStatus.textContent = "Added to your shopping cart.";
        window.location.assign("/cart?added=1");
      });
    }

    if (buyNowButton) {
      buyNowButton.addEventListener("click", function () {
        if (!activeProduct || buyNowButton.disabled) return;
        var quantityInput = document.getElementById("qtyInput");
        var quantity = Math.min(MAX_ITEM_QUANTITY, Math.max(1, Math.floor(Number(quantityInput && quantityInput.value) || 1)));
        window.sessionStorage.setItem(BUY_NOW_KEY, JSON.stringify({
          product_id: activeProduct.id,
          quantity: quantity,
          variant: selectedVariant(),
        }));
        window.location.assign("/checkout?buyNow=1");
      });
    }

    if (placeOrderForm && placeOrderButton) {
      var customerFields = Array.from(placeOrderForm.querySelectorAll("[required][name]"));

      function validationMessage(field) {
        var trimmedValue = String(field.value || "").trim();
        if (field.validity.valueMissing || !trimmedValue) {
          var labels = {
            customer_name: "Enter your full name.",
            customer_phone: "Enter your mobile number.",
            customer_city: "Enter your city.",
            delivery_address: "Enter your complete delivery address.",
          };
          return labels[field.name] || "Complete this field.";
        }
        if (field.name === "customer_name" && trimmedValue.length < 2) return "Enter your full name.";
        if (field.name === "customer_phone") {
          var digits = trimmedValue.replace(/\D/g, "");
          if (digits.startsWith("0092")) digits = digits.slice(4);
          else if (digits.startsWith("92")) digits = digits.slice(2);
          if (digits.startsWith("0")) digits = digits.slice(1);
          if (!/^3\d{9}$/.test(digits)) {
            return "Enter a valid Pakistani mobile number, e.g. 03XXXXXXXXX or +923XXXXXXXXX.";
          }
        }
        if (field.name === "customer_city" && trimmedValue.length < 2) return "Enter your city.";
        if (field.name === "delivery_address" && trimmedValue.length < 8) return "Enter a complete delivery address.";
        if (field.validity.tooShort) return "Enter at least " + field.minLength + " characters.";
        return "";
      }

      function updateFieldValidation(field, forceShow) {
        field.setCustomValidity("");
        var message = validationMessage(field);
        var errorElement = document.getElementById(field.getAttribute("aria-describedby"));
        var shouldShow = forceShow || field.dataset.touched === "true";
        if (errorElement) {
          errorElement.textContent = shouldShow ? message : "";
          errorElement.hidden = !shouldShow || !message;
        }
        field.setAttribute("aria-invalid", shouldShow && message ? "true" : "false");
        if (message) field.setCustomValidity(message);
        return !message;
      }

      customerFields.forEach(function (field) {
        field.addEventListener("invalid", function (event) {
          event.preventDefault();
          field.dataset.touched = "true";
          updateFieldValidation(field, true);
        });
        field.addEventListener("input", function () {
          updateFieldValidation(field, false);
        });
        field.addEventListener("blur", function () {
          field.dataset.touched = "true";
          updateFieldValidation(field, true);
        });
      });

      if (placeOrderQuantity) {
        placeOrderQuantity.addEventListener("change", function () {
          var quantity = Number.parseInt(placeOrderQuantity.value, 10);
          quantity = Number.isFinite(quantity) ? Math.min(MAX_ITEM_QUANTITY, Math.max(1, quantity)) : 1;
          placeOrderQuantity.value = String(quantity);
          var heroQuantity = document.getElementById("qtyInput");
          if (heroQuantity) heroQuantity.value = String(quantity);
          syncQuantityControls();
          updateOrderSummary();
        });
      }

      var heroQuantityInput = document.getElementById("qtyInput");
      if (heroQuantityInput && placeOrderQuantity) {
        heroQuantityInput.addEventListener("input", function () {
          placeOrderQuantity.value = String(currentOrderQuantity());
          updateOrderSummary();
        });
      }

      placeOrderForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (placeOrderSubmitting) return;
        var fieldsValid = customerFields.reduce(function (allValid, field) {
          return updateFieldValidation(field, true) && allValid;
        }, true);
        if (!fieldsValid) {
          var firstInvalid = customerFields.find(function (field) { return !field.checkValidity(); });
          if (firstInvalid) firstInvalid.focus();
          return;
        }
        if (!hasDeliveryFee) {
          if (placeOrderStatus) {
            placeOrderStatus.hidden = false;
            placeOrderStatus.textContent = "The delivery charge must be confirmed before this order can be placed.";
          }
          return;
        }
        if (!activeProduct || placeOrderButton.disabled) return;

        var formData = new FormData(placeOrderForm);
        var quantity = currentOrderQuantity();
        var body = {
          customer_name: String(formData.get("customer_name") || "").trim(),
          customer_phone: String(formData.get("customer_phone") || "").trim(),
          customer_city: String(formData.get("customer_city") || "").trim(),
          delivery_address: String(formData.get("delivery_address") || "").trim(),
          items: [{
            product_id: activeProduct.id,
            quantity: quantity,
            variant: selectedVariant(),
          }],
        };

        placeOrderSubmitting = true;
        placeOrderButton.disabled = true;
        if (placeOrderStatus) {
          placeOrderStatus.hidden = false;
          placeOrderStatus.textContent = "Submitting your order…";
        }

        fetch("/api/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        })
          .then(function (response) {
            return response.json().then(function (result) {
              if (!response.ok) throw new Error(result.error || "Your order could not be placed.");
              return result;
            });
          })
          .then(function (result) {
            window.location.assign("/order-confirmation/" + encodeURIComponent(result.order_number));
          })
          .catch(function (error) {
            placeOrderSubmitting = false;
            if (placeOrderStatus) placeOrderStatus.textContent = error.message || "Your order could not be placed. Please try again.";
            updateAddToCartState();
          });
      });
    }

    fetch("/api/storefront/products", { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("Product data unavailable");
        return response.json();
      })
      .then(function (payload) {
        var products = payload && Array.isArray(payload.products) ? payload.products : [];
        renderProduct(products[0] || {});
      })
      .catch(function () {
        renderProduct({});
      });
  }

  function initQuantity() {
    var input = document.getElementById("qtyInput");
    var minus = document.getElementById("qtyMinus");
    var plus = document.getElementById("qtyPlus");
    if (!input || !minus || !plus) return;

    function syncButtons() {
      var quantity = Number.parseInt(input.value, 10);
      if (!Number.isFinite(quantity) || quantity < 1) quantity = 1;
      var max = Number.parseInt(input.max, 10);
      var atMinimum = quantity <= 1;
      var atMaximum = Number.isFinite(max) && max > 0 && quantity >= Math.min(max, MAX_ITEM_QUANTITY);
      minus.disabled = atMinimum;
      plus.disabled = atMaximum;
      minus.setAttribute("aria-disabled", String(atMinimum));
      plus.setAttribute("aria-disabled", String(atMaximum));
    }

    function setQuantity(value) {
      var quantity = Number.parseInt(value, 10);
      if (!Number.isFinite(quantity) || quantity < 1) quantity = 1;
      var max = Number.parseInt(input.max, 10);
      if (Number.isFinite(max) && max > 0) quantity = Math.min(quantity, max, MAX_ITEM_QUANTITY);
      input.value = String(quantity);
      syncButtons();
      if (typeof window.orvyneOrderSummarySync === "function") window.orvyneOrderSummarySync();
    }

    minus.addEventListener("click", function () {
      setQuantity(Number(input.value) - 1);
    });
    plus.addEventListener("click", function () {
      setQuantity(Number(input.value) + 1);
    });
    input.addEventListener("input", function () {
      setQuantity(input.value);
    });
    input.addEventListener("change", function () {
      setQuantity(input.value);
    });

    syncQuantityControls = function () {
      setQuantity(input.value);
    };
    syncQuantityControls();
  }

  function initBuyBar() {
    var bar = document.getElementById("buybar");
    var anchor = document.getElementById("buy");
    if (!bar || !anchor) return;

    if (!("IntersectionObserver" in window)) {
      window.addEventListener("scroll", function () {
        var visible = window.scrollY <= 700;
        bar.classList.toggle("show", !visible);
        bar.setAttribute("aria-hidden", visible ? "true" : "false");
      }, { passive: true });
      return;
    }

    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var visible = entry.isIntersecting;
        bar.classList.toggle("show", !visible);
        bar.setAttribute("aria-hidden", visible ? "true" : "false");
      });
    }, { rootMargin: "-40% 0px 0px 0px" });
    observer.observe(anchor);
  }

  function initReveal() {
    var elements = document.querySelectorAll(".reveal");
    if (!elements.length) return;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      elements.forEach(function (element) { element.classList.add("in"); });
      return;
    }

    var observer = new IntersectionObserver(function (entries, activeObserver) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          activeObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });
    elements.forEach(function (element) { observer.observe(element); });
  }

  function initFaq() {
    var items = document.querySelectorAll("details.faq");
    if (!items.length) return;
    items.forEach(function (item) {
      if (item.getAttribute("data-accordion-bound") === "true") return;
      item.setAttribute("data-accordion-bound", "true");
      item.addEventListener("toggle", function () {
        if (!item.open) return;
        document.querySelectorAll("details.faq").forEach(function (other) {
          if (other !== item) other.open = false;
        });
      });
    });
  }

  function initReviews() {
    var section = document.getElementById("customer-reviews");
    var grid = section && section.querySelector("[data-storefront-reviews]");
    if (!section || !grid) return;

    fetch("/api/storefront/reviews", { cache: "no-store" })
      .then(function (response) {
        if (!response.ok) throw new Error("Reviews are unavailable.");
        return response.json();
      })
      .then(function (payload) {
        var reviews = Array.isArray(payload && payload.reviews) ? payload.reviews : [];
        var publicReviews = reviews.filter(function (review) {
          return review && typeof review.customer_name === "string" && review.customer_name.trim() &&
            typeof review.city === "string" && review.city.trim() &&
            Number.isInteger(Number(review.rating)) && Number(review.rating) >= 1 && Number(review.rating) <= 5 &&
            typeof review.review_text === "string" && review.review_text.trim();
        });

        grid.replaceChildren();
        publicReviews.forEach(function (review) {
          var card = document.createElement("article");
          card.className = "rev-card";

          var stars = document.createElement("div");
          stars.className = "stars";
          stars.setAttribute("role", "img");
          stars.setAttribute("aria-label", String(review.rating) + " out of 5 stars");
          stars.textContent = "★".repeat(Number(review.rating)) + "☆".repeat(5 - Number(review.rating));

          var rating = document.createElement("span");
          rating.className = "review-rating-value";
          rating.textContent = String(review.rating) + " / 5";

          var quote = document.createElement("blockquote");
          quote.textContent = review.review_text.trim();

          var customer = document.createElement("div");
          customer.className = "who";
          var name = document.createElement("span");
          name.className = "nm";
          name.textContent = review.customer_name.trim();
          var city = document.createElement("span");
          city.className = "rl";
          city.textContent = review.city.trim();

          customer.appendChild(name);
          customer.appendChild(city);
          card.appendChild(stars);
          card.appendChild(rating);
          card.appendChild(quote);
          card.appendChild(customer);
          grid.appendChild(card);
        });

        section.hidden = publicReviews.length === 0;
      })
      .catch(function () {
        section.hidden = true;
      });
  }

  function boot() {
    refreshCartCount();
    window.addEventListener("storage", refreshCartCount);
    window.addEventListener("orvyne:cart-updated", refreshCartCount);
    initHeader();
    initMobileNav();
    initGallery();
    initProductData();
    initStorefrontSettings();
    initReviews();
    initQuantity();
    initBuyBar();
    initReveal();
    initFaq();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
