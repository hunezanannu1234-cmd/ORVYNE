"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const CART_KEY = "orvyne-cart";

function readItemCount() {
  try {
    const items = JSON.parse(window.localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(items)
      ? items.reduce((count, item) => count + Math.max(0, Number(item?.quantity) || 0), 0)
      : 0;
  } catch {
    return 0;
  }
}

function useStoreSettings() {
  const [settings, setSettings] = useState(null);
  useEffect(() => {
    fetch("/api/storefront/settings", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((payload) => setSettings(payload?.settings || null))
      .catch(() => setSettings(null));
  }, []);
  return settings;
}

function safeSocialUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}

export function CommerceHeader() {
  const [count, setCount] = useState(0);
  const settings = useStoreSettings();

  useEffect(() => {
    const update = () => setCount(readItemCount());
    update();
    window.addEventListener("storage", update);
    window.addEventListener("orvyne:cart-updated", update);
    return () => {
      window.removeEventListener("storage", update);
      window.removeEventListener("orvyne:cart-updated", update);
    };
  }, []);

  return (
    <header className="site-header">
      <div className="wrap nav-row">
        <Link className="brand" href="/" aria-label="ORVYNE home">
          <img className="brand-logo" src={settings?.logo_url || "/img/ORVYNE%20logo.png.jpeg"} alt={settings?.store_name || "ORVYNE"} />
        </Link>
        <nav className="main-nav" aria-label="Store">
          <Link href="/">Shop</Link>
        </nav>
        <div className="nav-actions">
          <Link className="icon-btn commerce-cart-link" href="/cart" aria-label={`Shopping cart${count ? `, ${count} items` : ""}`}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>
            {count > 0 && <span className="cart-count">{count > 99 ? "99+" : count}</span>}
          </Link>
          <Link className="btn-t nav-buy" href="/">Continue shopping</Link>
        </div>
      </div>
    </header>
  );
}

export function CommerceFooter() {
  const settings = useStoreSettings();
  const facebook = safeSocialUrl(settings?.facebook_url || "");
  const instagram = safeSocialUrl(settings?.instagram_url || "");
  const contactPhone = settings?.contact_phone || "";
  const contactEmail = settings?.contact_email || "";
  const hasContact = Boolean(facebook || instagram || contactPhone || contactEmail);

  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-top">
          <div className="footer-brand">
            <Link className="brand" href="/" aria-label="ORVYNE home">
              <img className="brand-logo" src={settings?.logo_url || "/img/ORVYNE%20logo.png.jpeg"} alt={settings?.store_name || "ORVYNE"} />
            </Link>
            <p>{settings?.store_description || "Jewellery by ORVYNE."}</p>
          </div>
          <div className="footer-col">
            <h4>Explore</h4>
            <ul><li><Link href="/">Shop</Link></li></ul>
          </div>
          {hasContact && <div className="footer-col">
            <h4>Contact</h4>
            <ul>
              {contactPhone && <li><a href={`tel:${contactPhone.replace(/[^+0-9]/g, "")}`}>{contactPhone}</a></li>}
              {contactEmail && <li><a href={`mailto:${contactEmail}`}>{contactEmail}</a></li>}
              {facebook && <li><a href={facebook} target="_blank" rel="noopener noreferrer">Facebook</a></li>}
              {instagram && <li><a href={instagram} target="_blank" rel="noopener noreferrer">Instagram</a></li>}
            </ul>
          </div>}
        </div>
        <div className="footer-bottom">
          <span>{settings?.store_name || "ORVYNE"}</span>
        </div>
      </div>
    </footer>
  );
}
