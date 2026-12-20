import React, { useState, useEffect } from "react";
import { Menu, X } from "lucide-react";
import { Link } from "react-router-dom";
import RatesPopup from "./RatesPopup";

const navLinks = [
  { label: "Team", href: "/Team", internal: true },
  { label: "Expertise", href: "/expertise", internal: true },
  { label: "Listings", href: "/listings", internal: true },
  { label: "News", href: "/news", internal: true },
  { label: "Industry Insights", href: "/industry-insights", internal: true },
  { label: "Rates", popup: true },
];

export default function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [showRates, setShowRates] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 40);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className="fixed top-0 left-0 right-0 z-50 transition-all duration-500" style={{ background: "linear-gradient(to bottom, #F0F0F0 75%, transparent 100%)" }}
    >
      {/* The header is fixed, so the browser draws it as its own layer and does not
          round its contents to whole pixels. Centring 1200px in an odd-width window
          puts the logo on a half pixel and blurs it; rounding the left margin keeps it
          sharp. Browsers without CSS round() ignore this and use mx-auto. */}
      <div
        className="max-w-[1200px] mx-auto px-6"
        style={{ marginLeft: "max(0px, round(down, calc((100% - 1200px) / 2), 1px))" }}
      >
        <div className="flex items-center justify-between h-20">
          {/* Logo */}
          <Link
            to="/"
            className="flex items-center gap-3 flex-shrink-0"
          >
            {/* Logo images made at the exact pixel sizes shown (36px tall on phones,
                40px from tablet up) so they stay sharp. */}
            <picture>
              <source
                media="(min-width: 768px)"
                srcSet="/images/faris-lee-logo-40.png 1x, /images/faris-lee-logo-40@2x.png 2x, /images/faris-lee-logo-40@3x.png 3x"
              />
              <img
                src="/images/faris-lee-logo-36.png"
                srcSet="/images/faris-lee-logo-36.png 1x, /images/faris-lee-logo-36@2x.png 2x, /images/faris-lee-logo-36@3x.png 3x"
                alt="Faris Lee Investments"
                width="142" height="36"
                className="h-9 w-[142px] md:h-10 md:w-[158px]"
              />
            </picture>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((link) =>
              link.popup ? (
                <button
                  key={link.label}
                  type="button"
                  onClick={() => setShowRates(true)}
                  className="text-[#0A1628]/80 hover:text-brand text-xs tracking-[0.15em] uppercase font-medium px-3 py-2 transition-colors duration-200"
                  style={{ fontFamily: "'Inter', sans-serif" }}
                >
                  {link.label}
                </button>
              ) : link.internal ? (
                <Link
                  key={link.label}
                  to={link.href}
                  className="text-[#0A1628]/80 hover:text-brand text-xs tracking-[0.15em] uppercase font-medium px-3 py-2 transition-colors duration-200"
                  style={{ fontFamily: "'Inter', sans-serif" }}
                >
                  {link.label}
                </Link>

              ) : (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#0A1628]/80 hover:text-brand text-xs tracking-[0.15em] uppercase font-medium px-3 py-2 transition-colors duration-200"
                  style={{ fontFamily: "'Inter', sans-serif" }}
                >
                  {link.label}
                </a>
              )
            )}
          </nav>

          {/* Mobile Toggle */}
          <button
            className="lg:hidden text-[#0A1628] p-2"
            onClick={() => setMobileOpen(!mobileOpen)}
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="lg:hidden bg-white/90 border-t border-black/10 px-6 py-4">
          {navLinks.map((link) =>
            link.popup ? (
              <button
                key={link.label}
                type="button"
                onClick={() => { setMobileOpen(false); setShowRates(true); }}
                className="block text-left w-full text-[#0A1628]/80 hover:text-brand text-xs tracking-[0.15em] uppercase font-medium py-3 border-b border-black/5 transition-colors"
              >
                {link.label}
              </button>
            ) : link.internal ? (
              <Link
                key={link.label}
                to={link.href}
                className="block text-[#0A1628]/80 hover:text-brand text-xs tracking-[0.15em] uppercase font-medium py-3 border-b border-black/5 transition-colors"
                onClick={() => setMobileOpen(false)}
              >
                {link.label}
              </Link>

            ) : (
              <a
                key={link.label}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-[#0A1628]/80 hover:text-brand text-xs tracking-[0.15em] uppercase font-medium py-3 border-b border-black/5 transition-colors"
                onClick={() => setMobileOpen(false)}
              >
                {link.label}
              </a>
            )
          )}
        </div>
      )}
      {showRates && <RatesPopup onClose={() => setShowRates(false)} />}
    </header>
  );
}