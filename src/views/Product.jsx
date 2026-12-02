'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '../context/CartContext';
import { useModals } from '../app/providers';
import { PRODUCTS as DEFAULT_PRODUCTS } from '../data/products';
import { getProducts } from '../lib/supabase';
import ProductGrid from '../components/ProductGrid';
import {
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  Truck,
  RotateCcw,
  Ruler,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  Share2,
  Check,
  Shield,
  Calendar,
  Sparkles
} from 'lucide-react';

export default function Product({ productId }) {
  const router = useRouter();
  const { addToCart } = useCart();
  const { openSizeChart } = useModals();
  const [allProducts, setAllProducts] = useState([]);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [selectedSize, setSelectedSize] = useState('M');
  const [quantity, setQuantity] = useState(1);
  const [openAccordion, setOpenAccordion] = useState('details'); // 'details' | 'shipping' | 'returns'
  const [copiedLink, setCopiedLink] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getProducts().then(data => {
      setAllProducts(Array.isArray(data) ? data : []);
      setLoading(false);
    }).catch(err => {
      console.error(err);
      setLoading(false);
    });
  }, []);

  const product = useMemo(() => {
    return allProducts.find(p => p.id === productId) || null;
  }, [allProducts, productId]);

  // Ensure Team is ALWAYS present (smart extraction fallback so it never displays N/A)
  const displayTeam = useMemo(() => {
    if (product?.team && product.team.trim()) return product.team.trim();
    if (product?.country && product.country.trim()) return product.country.trim();
    const name = product?.name || '';
    const knownClubs = [
      'Real Madrid', 'Barcelona', 'Barca', 'Manchester United', 'Man United',
      'Manchester City', 'Man City', 'Arsenal', 'Chelsea', 'Liverpool',
      'Bayern Munich', 'Bayern', 'PSG', 'Paris Saint-Germain', 'Juventus',
      'AC Milan', 'Inter Milan', 'Inter', 'Borussia Dortmund', 'Dortmund',
      'Atletico Madrid', 'Tottenham', 'Spurs', 'Ajax', 'Portugal', 'Argentina',
      'Brazil', 'France', 'Germany', 'Spain', 'England', 'Italy', 'Japan',
      'Netherlands', 'India', 'Al Nassr', 'Inter Miami'
    ];
    for (const club of knownClubs) {
      if (new RegExp(`\\b${club}\\b`, 'i').test(name)) {
        return club;
      }
    }
    return 'Official Club Edition';
  }, [product]);

  // Ensure Year is formatted
  const displayYear = useMemo(() => {
    if (product?.year && product.year.trim()) return product.year.trim();
    const match = product?.name?.match(/\b(19\d\d|20\d\d(-\d{2})?)\b/);
    return match ? match[0] : '2025-26';
  }, [product]);

  // Ensure Kit Type (Home/Away) is formatted
  const kitInfo = useMemo(() => {
    const raw = (product?.kit_type || product?.kitType || '').toUpperCase();
    if (raw.includes('HOME')) return { label: 'HOME KIT', param: 'HOME' };
    if (raw.includes('AWAY')) return { label: 'AWAY KIT', param: 'AWAY' };
    if (raw.includes('THIRD')) return { label: 'THIRD KIT', param: 'THIRD' };
    if (raw.includes('FOURTH')) return { label: 'FOURTH KIT', param: 'FOURTH' };
    if (raw.includes('SPECIAL')) return { label: 'SPECIAL EDITION', param: 'SPECIAL' };
    
    // Fallback based on product name
    const n = (product?.name || '').toLowerCase();
    if (n.includes('away')) return { label: 'AWAY KIT', param: 'AWAY' };
    if (n.includes('third')) return { label: 'THIRD KIT', param: 'THIRD' };
    if (n.includes('fourth')) return { label: 'FOURTH KIT', param: 'FOURTH' };
    return { label: 'HOME KIT', param: 'HOME' };
  }, [product]);

  // Ensure Quality / Version is formatted
  const displayVersion = useMemo(() => {
    return product?.version || 'MASTER QUALITY';
  }, [product]);

  // Derived display player and color
  const displayPlayer = useMemo(() => {
    return (product?.player && product.player.trim()) ? product.player.trim() : '';
  }, [product]);

  const displayColor = useMemo(() => {
    if (product?.primaryColor && product.primaryColor.trim()) return product.primaryColor.trim();
    if (product?.color && product.color.trim()) {
      return product.color.split('/')[0]?.trim();
    }
    return '';
  }, [product]);

  // Dynamic available sizes (supports jerseys, boots/footwear, accessories)
  const availableSizes = useMemo(() => {
    if (product?.sizes && Array.isArray(product.sizes) && product.sizes.length > 0) {
      return product.sizes;
    }
    if (product?.stock_per_size && typeof product.stock_per_size === 'object') {
      const keys = Object.keys(product.stock_per_size);
      if (keys.length > 0) return keys;
    }
    return ['S', 'M', 'L', 'XL', '2XL'];
  }, [product]);

  useEffect(() => {
    if (availableSizes.length > 0 && !availableSizes.includes(selectedSize)) {
      setSelectedSize(availableSizes[0]);
    }
  }, [availableSizes, selectedSize]);

  const discountPercent = useMemo(() => {
    if (!product) return null;
    if (product.original_price && product.original_price > product.price) {
      return Math.round(((product.original_price - product.price) / product.original_price) * 100);
    }
    return null;
  }, [product]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    return allProducts
      .filter(p => p.id !== product.id && (p.category === product.category || p.player === product.player))
      .slice(0, 4);
  }, [allProducts, product]);

  const handleAddToCart = () => {
    if (product) addToCart(product, selectedSize, quantity);
  };

  const handleBuyNow = () => {
    if (!product) return;
    const added = addToCart(product, selectedSize, quantity);
    if (added) {
      router.push('/checkout');
    }
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const toggleAccordion = (section) => {
    setOpenAccordion(prev => prev === section ? null : section);
  };

  if (!product) {
    return (
      <main style={{ backgroundColor: '#ffffff', minHeight: '80vh', padding: '5rem 0', textAlign: 'center' }}>
        <div className="container">
          <p style={{ letterSpacing: '0.12em', textTransform: 'uppercase', fontSize: '0.9rem', color: '#888' }}>
            {loading ? 'Loading Product...' : 'Product Not Found in Inventory.'}
          </p>
          <Link href="/" className="btn btn-primary" style={{ marginTop: '1.5rem', display: 'inline-flex' }}>
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="product-page-main" style={{ backgroundColor: '#ffffff', minHeight: '90vh' }}>
      <div className="container">
        {/* Breadcrumb */}
        <div style={{
          fontSize: '0.72rem',
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: '#888',
          marginBottom: '2rem',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          maxWidth: '100%'
        }}>
          <Link href="/" style={{ color: '#000' }}>HOME</Link>
          <span style={{ margin: '0 0.5rem' }}>/</span>
          <Link
            href={`/collections/${product.category.toLowerCase().replace(/\s+/g, '-')}`}
            style={{ color: '#000' }}
          >
            {product.category}
          </Link>
          <span style={{ margin: '0 0.5rem' }}>/</span>
          <span style={{ color: '#666', fontWeight: 600 }}>{product.name}</span>
        </div>

        {/* Product Detail Grid */}
        <div className="product-detail-grid">
          {/* LEFT: Image Gallery */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', minWidth: 0, maxWidth: '100%' }}>
            {/* Main Stage Image */}
            <div className="product-stage-image-box">
              {product.badge && (
                <span className="product-badge" style={{ top: 14, right: 14, fontSize: '0.7rem', padding: '0.3rem 0.8rem' }}>
                  {product.badge}
                </span>
              )}
              <img
                src={product.images[selectedImageIndex] || product.images[0]}
                alt={product.name}
                className="product-stage-img"
              />

              {product.images.length > 1 && (
                <>
                  <button
                    type="button"
                    aria-label="Previous image"
                    onClick={() => setSelectedImageIndex(prev => (prev - 1 + product.images.length) % product.images.length)}
                    style={{
                      position: 'absolute',
                      left: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      backgroundColor: 'rgba(255, 255, 255, 0.88)',
                      color: '#000',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                      zIndex: 6,
                      cursor: 'pointer'
                    }}
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next image"
                    onClick={() => setSelectedImageIndex(prev => (prev + 1) % product.images.length)}
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '36px',
                      height: '36px',
                      borderRadius: '50%',
                      backgroundColor: 'rgba(255, 255, 255, 0.88)',
                      color: '#000',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
                      zIndex: 6,
                      cursor: 'pointer'
                    }}
                  >
                    <ChevronRight size={18} />
                  </button>
                  <span style={{
                    position: 'absolute',
                    bottom: '12px',
                    right: '12px',
                    backgroundColor: 'rgba(0, 0, 0, 0.72)',
                    color: '#fff',
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                    padding: '0.25rem 0.6rem',
                    borderRadius: '999px',
                    zIndex: 6
                  }}>
                    {selectedImageIndex + 1} / {product.images.length}
                  </span>
                </>
              )}
            </div>

            {/* Thumbnail switcher if multiple images */}
            {product.images.length > 1 && (
              <div style={{
                display: 'flex',
                gap: '0.65rem',
                overflowX: 'auto',
                WebkitOverflowScrolling: 'touch',
                scrollSnapType: 'x mandatory',
                paddingBottom: '0.4rem',
                maxWidth: '100%'
              }}>
                {product.images.map((imgUrl, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setSelectedImageIndex(index)}
                    style={{
                      flexShrink: 0,
                      width: '68px',
                      aspectRatio: '4 / 5',
                      border: selectedImageIndex === index ? '2px solid #000' : '1px solid #e0e0e0',
                      padding: 0,
                      backgroundColor: '#f7f7f7',
                      cursor: 'pointer',
                      overflow: 'hidden',
                      scrollSnapAlign: 'start'
                    }}
                  >
                    <img
                      src={imgUrl}
                      alt={`Thumbnail ${index + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* RIGHT: Product Details & Controls */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', minWidth: 0, maxWidth: '100%' }}>
            {/* Top Bar: Brand, Category, Share */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', letterSpacing: '0.18em', textTransform: 'uppercase', color: '#666', fontWeight: 600 }}>
                MATCHDAY • {product.category}
              </span>
              <button
                onClick={handleShare}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.72rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: '#555', cursor: 'pointer' }}
                title="Share link"
              >
                {copiedLink ? <Check size={14} color="#008a00" /> : <Share2 size={14} />}
                {copiedLink ? "COPIED" : "SHARE"}
              </button>
            </div>

            {/* Title */}
            <h1 className="heading-section" style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2.2rem)', lineHeight: 1.15 }}>
              {product.name}
            </h1>

            {/* Jersey Specs Hyperlink Badges */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginTop: '-0.75rem' }}>
              <Link
                href={`/collections/all?team=${encodeURIComponent(displayTeam)}`}
                style={{
                  fontSize: '0.6875rem',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  padding: '4px 10px',
                  backgroundColor: '#000000',
                  color: '#ffffff',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  textDecoration: 'none',
                  borderRadius: '3px'
                }}
                title={`Explore all ${displayTeam} jerseys`}
              >
                <Shield size={11} color="#38bdf8" /> {displayTeam}
              </Link>

              <Link
                href={`/collections/all?year=${encodeURIComponent(product.year || displayYear)}`}
                style={{
                  fontSize: '0.6875rem',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  padding: '4px 10px',
                  backgroundColor: '#f4f4f5',
                  color: '#18181b',
                  border: '1px solid #e4e4e7',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  textDecoration: 'none',
                  borderRadius: '3px'
                }}
                title={`Explore all ${displayYear} kits`}
              >
                <Calendar size={11} /> {displayYear}
              </Link>

              <Link
                href={`/collections/all?kit_type=${encodeURIComponent(kitInfo.param)}`}
                style={{
                  fontSize: '0.6875rem',
                  fontWeight: 700,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  padding: '4px 10px',
                  backgroundColor: '#f4f4f5',
                  color: '#18181b',
                  border: '1px solid #e4e4e7',
                  textDecoration: 'none',
                  borderRadius: '3px'
                }}
                title={`Explore all ${kitInfo.label}s`}
              >
                {kitInfo.label}
              </Link>

              <Link
                href={`/collections/all?version=${encodeURIComponent(displayVersion)}`}
                style={{
                  fontSize: '0.6875rem',
                  fontWeight: 800,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                  padding: '4px 10px',
                  backgroundColor: '#e5ff00',
                  color: '#000000',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  textDecoration: 'none',
                  borderRadius: '3px'
                }}
                title={`Explore all ${displayVersion} jerseys`}
              >
                <Sparkles size={11} /> {displayVersion}
              </Link>
            </div>

            {/* Pricing & Savings */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '1.4rem', fontWeight: 800 }}>₹{product.price}</span>
              {product.original_price && (
                <span style={{ fontSize: '1.1rem', color: '#8e8e93', textDecoration: 'line-through' }}>
                  ₹{product.original_price}
                </span>
              )}
              {discountPercent && (
                <span style={{
                  backgroundColor: '#000',
                  color: '#fff',
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  padding: '0.2rem 0.6rem'
                }}>
                  SAVE {discountPercent}%
                </span>
              )}
            </div>

            <p style={{ fontSize: '0.72rem', color: '#777', marginTop: '-0.8rem' }}>
              Tax included. Free express shipping on orders above ₹999.
            </p>

            <div style={{ width: '100%', height: '1px', backgroundColor: '#e5e5e5' }} />

            {/* Size Selector & Size Chart Trigger */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase' }}>
                  SELECT SIZE
                </span>
                <button
                  type="button"
                  onClick={openSizeChart}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.72rem', textDecoration: 'underline', color: '#000', cursor: 'pointer' }}
                >
                  <Ruler size={13} />
                  SIZE GUIDE
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem' }}>
                {availableSizes.map((size) => {
                  const stock = product.stock_per_size?.[size];
                  const isOutOfStock = stock === 0;
                  const isSelected = selectedSize === size;

                  return (
                    <button
                      key={size}
                      type="button"
                      disabled={isOutOfStock}
                      onClick={() => setSelectedSize(size)}
                      style={{
                        minWidth: '54px',
                        height: '42px',
                        padding: '0 0.8rem',
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        letterSpacing: '0.05em',
                        border: isSelected ? '2px solid #000' : '1px solid #ccc',
                        backgroundColor: isSelected ? '#000' : isOutOfStock ? '#fafafa' : '#fff',
                        color: isSelected ? '#fff' : isOutOfStock ? '#aaa' : '#000',
                        cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                        position: 'relative',
                        textDecoration: isOutOfStock ? 'line-through' : 'none'
                      }}
                    >
                      {size}
                    </button>
                  );
                })}
              </div>

              {product.stock_per_size?.[selectedSize] > 0 && product.stock_per_size[selectedSize] <= 3 && (
                <p style={{ fontSize: '0.72rem', color: '#c00', marginTop: '0.6rem', fontWeight: 600, letterSpacing: '0.05em' }}>
                  ⚡ Only {product.stock_per_size[selectedSize]} left in size {selectedSize} — order soon!
                </p>
              )}
            </div>

            {/* Quantity Selector & CTAs */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem', marginTop: '0.5rem' }}>
              <div className="product-cart-cta-row">
                {/* Quantity */}
                <div className="product-qty-box">
                  <button
                    onClick={() => setQuantity(q => Math.max(1, q - 1))}
                    style={{ flex: 1, height: '100%', fontSize: '1rem', cursor: 'pointer' }}
                  >
                    -
                  </button>
                  <span style={{ flex: 1, textAlign: 'center', fontSize: '0.85rem', fontWeight: 700 }}>
                    {quantity}
                  </span>
                  <button
                    onClick={() => setQuantity(q => q + 1)}
                    style={{ flex: 1, height: '100%', fontSize: '1rem', cursor: 'pointer' }}
                  >
                    +
                  </button>
                </div>

                {/* Add to Cart */}
                <button
                  onClick={handleAddToCart}
                  className="btn btn-primary"
                  style={{ flex: 1, height: '48px' }}
                  id="add-to-cart-btn"
                >
                  <ShoppingBag size={16} />
                  ADD TO CART
                </button>
              </div>

              {/* Buy Now Direct Button */}
              <button
                onClick={handleBuyNow}
                className="btn btn-secondary"
                style={{ width: '100%', height: '46px' }}
                id="buy-now-btn"
              >
                BUY IT NOW
                <ArrowRight size={14} />
              </button>

              {/* VIP Restock WhatsApp Community Card */}
              <div style={{
                marginTop: '0.75rem',
                padding: '0.875rem 1rem',
                backgroundColor: '#09090b',
                backgroundImage: 'radial-gradient(circle at 100% 0%, rgba(37, 211, 102, 0.12) 0%, transparent 60%)',
                border: '1px solid #27272a',
                borderRadius: '8px',
                color: '#ffffff',
                boxShadow: '0 4px 14px rgba(0, 0, 0, 0.08)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <span style={{
                      display: 'inline-block',
                      width: '7px',
                      height: '7px',
                      borderRadius: '50%',
                      backgroundColor: '#22c55e',
                      boxShadow: '0 0 8px #22c55e'
                    }} />
                    <span style={{
                      fontSize: '0.6875rem',
                      fontWeight: 800,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      color: '#4ade80'
                    }}>
                      RESTOCK ALERTS & DROPS
                    </span>
                  </div>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M12.004 2C6.478 2 2 6.478 2 12.004C2 13.784 2.473 15.457 3.3 16.91L2 22L7.227 20.732C8.636 21.522 10.264 22 12.004 22C17.53 22 22.008 17.53 22.008 12.004C22.008 6.478 17.53 2 12.004 2Z" fill="#25D366" />
                    <path d="M17.498 14.385C17.26 13.987 16.623 13.788 15.667 13.31C14.711 12.832 14.113 12.593 13.954 12.912C13.794 13.23 13.316 13.788 13.157 13.987C12.998 14.186 12.838 14.226 12.201 13.908C11.564 13.589 9.518 12.28 8.083 10.999C6.967 10.003 6.216 8.775 5.977 8.377C5.738 7.979 5.952 7.763 6.191 7.525C6.406 7.31 6.669 6.967 6.908 6.688C7.147 6.409 7.227 6.21 7.386 5.892C7.546 5.573 7.466 5.294 7.347 5.055C7.227 4.816 6.271 2.466 5.873 1.51C5.487 0.582 5.093 0.706 4.798 0.706C4.52 0.706 4.197 0.706 3.878 0.706C3.559 0.706 3.041 0.826 2.603 1.304C2.165 1.782 0.93 2.937 0.93 5.287C0.93 7.637 2.643 9.907 2.882 10.226C3.121 10.545 6.228 15.347 11.028 17.417C14.869 19.074 15.65 18.736 16.486 18.656C17.323 18.576 19.066 17.62 19.424 16.624C19.783 15.628 19.783 14.783 19.664 14.604C19.544 14.425 19.345 14.345 19.026 14.186L17.498 14.385Z" transform="translate(2 2) scale(0.833)" fill="#ffffff" />
                  </svg>
                </div>
                <p style={{
                  margin: '0 0 0.65rem',
                  fontSize: '0.78125rem',
                  color: '#d4d4d8',
                  lineHeight: 1.45
                }}>
                  Looking for size restocks or rare edition kits? Join our official VIP community for live restock notifications & secret drops.
                </p>
                <a
                  href="https://chat.whatsapp.com/LYk0GyD5fzT3lTT6mCnno2?s=cl&p=a&iam=2"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                    width: '100%',
                    padding: '0.625rem 1rem',
                    backgroundColor: '#25D366',
                    color: '#09090b',
                    borderRadius: '6px',
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    letterSpacing: '0.04em',
                    textTransform: 'uppercase',
                    textDecoration: 'none',
                    textAlign: 'center',
                    whiteSpace: 'normal',
                    boxShadow: '0 2px 10px rgba(37, 211, 102, 0.25)',
                    transition: 'all 0.15s ease',
                    boxSizing: 'border-box'
                  }}
                >
                  <span>Join WhatsApp Group For Restocks</span>
                  <ArrowRight size={13} />
                </a>
              </div>
            </div>

            {/* Guarantees Strip */}
            <div className="product-guarantees-strip">
              <div>
                <Truck size={18} style={{ margin: '0 auto 0.3rem', color: '#000' }} />
                <span style={{ display: 'block', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>Fast Delivery</span>
                <span style={{ fontSize: '0.65rem', color: '#777' }}>3-5 Days across India</span>
              </div>
              <div>
                <RotateCcw size={18} style={{ margin: '0 auto 0.3rem', color: '#000' }} />
                <span style={{ display: 'block', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>7-Day Returns</span>
                <span style={{ fontSize: '0.65rem', color: '#777' }}>Hassle-free guarantee</span>
              </div>
              <div>
                <ShieldCheck size={18} style={{ margin: '0 auto 0.3rem', color: '#000' }} />
                <span style={{ display: 'block', fontSize: '0.68rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' }}>100% Verified</span>
                <span style={{ fontSize: '0.65rem', color: '#777' }}>Quality Dotknit Fabric</span>
              </div>
            </div>

            {/* Accordions */}
            <div style={{ display: 'flex', flexDirection: 'column', borderTop: '1px solid #e5e5e5' }}>
              {/* Product Specifications */}
              <div style={{ borderBottom: '1px solid #e5e5e5' }}>
                <button
                  onClick={() => toggleAccordion('details')}
                  style={{
                    width: '100%',
                    padding: '1rem 0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    cursor: 'pointer'
                  }}
                >
                  <span>PRODUCT SPECIFICATIONS & DETAILS</span>
                  {openAccordion === 'details' ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {openAccordion === 'details' && (
                  <div style={{ paddingBottom: '1.25rem', fontSize: '0.8125rem', color: '#444', lineHeight: 1.6 }}>
                    {/* Main Description Paragraph */}
                    {product.description && (
                      <div style={{ marginBottom: '1.25rem', lineHeight: 1.75 }}>
                        <p style={{ color: '#27272a' }}>
                          {product.description}
                        </p>
                      </div>
                    )}

                    {/* Interactive Spec Cards (6 boxes) */}
                    <div className="product-specs-grid">
                      {/* Box 1: Team / Club */}
                      <Link
                        href={`/collections/all?team=${encodeURIComponent(displayTeam)}`}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          backgroundColor: '#ffffff',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '4px',
                          border: '1px solid #e4e4e7',
                          textDecoration: 'none'
                        }}
                      >
                        <span style={{ fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.08em', color: '#71717a', textTransform: 'uppercase' }}>
                          Team / Club
                        </span>
                        <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#000000', textTransform: 'uppercase', marginTop: '2px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          {displayTeam} <ArrowRight size={12} />
                        </span>
                      </Link>

                      {/* Box 2: Season / Year */}
                      <Link
                        href={`/collections/all?year=${encodeURIComponent(product.year || displayYear)}`}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          backgroundColor: '#ffffff',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '4px',
                          border: '1px solid #e4e4e7',
                          textDecoration: 'none'
                        }}
                      >
                        <span style={{ fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.08em', color: '#71717a', textTransform: 'uppercase' }}>
                          Season / Year
                        </span>
                        <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#000000', textTransform: 'uppercase', marginTop: '2px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          {displayYear} <ArrowRight size={12} />
                        </span>
                      </Link>

                      {/* Box 3: Kit Type */}
                      <Link
                        href={`/collections/all?kit_type=${encodeURIComponent(kitInfo.param)}`}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          backgroundColor: '#ffffff',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '4px',
                          border: '1px solid #e4e4e7',
                          textDecoration: 'none'
                        }}
                      >
                        <span style={{ fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.08em', color: '#71717a', textTransform: 'uppercase' }}>
                          Kit Type
                        </span>
                        <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#000000', textTransform: 'uppercase', marginTop: '2px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          {kitInfo.label} <ArrowRight size={12} />
                        </span>
                      </Link>

                      {/* Box 4: Quality / Version */}
                      <Link
                        href={`/collections/all?version=${encodeURIComponent(displayVersion)}`}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          backgroundColor: '#ffffff',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '4px',
                          border: '1px solid #e4e4e7',
                          textDecoration: 'none'
                        }}
                      >
                        <span style={{ fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.08em', color: '#71717a', textTransform: 'uppercase' }}>
                          Quality / Craft
                        </span>
                        <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#000000', textTransform: 'uppercase', marginTop: '2px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          {displayVersion} <ArrowRight size={12} />
                        </span>
                      </Link>

                      {/* Box 5: Player */}
                      <Link
                        href={displayPlayer ? `/collections/all?player=${encodeURIComponent(displayPlayer)}` : '/collections/all'}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          backgroundColor: '#ffffff',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '4px',
                          border: '1px solid #e4e4e7',
                          textDecoration: 'none'
                        }}
                      >
                        <span style={{ fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.08em', color: '#71717a', textTransform: 'uppercase' }}>
                          Player
                        </span>
                        <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#000000', textTransform: 'uppercase', marginTop: '2px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          {displayPlayer || 'Fan Edition'} <ArrowRight size={12} />
                        </span>
                      </Link>

                      {/* Box 6: Color Code */}
                      <Link
                        href={displayColor ? `/collections/all?color=${encodeURIComponent(displayColor)}` : '/collections/all'}
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          backgroundColor: '#ffffff',
                          padding: '0.65rem 0.85rem',
                          borderRadius: '4px',
                          border: '1px solid #e4e4e7',
                          textDecoration: 'none'
                        }}
                      >
                        <span style={{ fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.08em', color: '#71717a', textTransform: 'uppercase' }}>
                          Color Code
                        </span>
                        <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#000000', textTransform: 'uppercase', marginTop: '2px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                            {displayColor && (
                              <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', backgroundColor: displayColor.toLowerCase(), border: '1px solid #d4d4d8' }}></span>
                            )}
                            {product.primaryColor ? `${product.primaryColor}${product.secondaryColor ? ' / ' + product.secondaryColor : ''}` : (product.color || 'Official Palette')}
                          </span>
                          <ArrowRight size={12} />
                        </span>
                      </Link>
                    </div>
                  </div>
                )}
              </div>

              {/* Shipping Information */}
              <div style={{ borderBottom: '1px solid #e5e5e5' }}>
                <button
                  onClick={() => toggleAccordion('shipping')}
                  style={{
                    width: '100%',
                    padding: '1rem 0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    cursor: 'pointer'
                  }}
                >
                  <span>SHIPPING & DELIVERY</span>
                  {openAccordion === 'shipping' ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {openAccordion === 'shipping' && (
                  <div style={{ paddingBottom: '1.25rem', fontSize: '0.8rem', color: '#555', lineHeight: 1.6 }}>
                    <ul style={{ paddingLeft: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                      <li>Orders dispatched within 24 hours of payment verification.</li>
                      <li>Free express tracked shipping across India for all carts over ₹999.</li>
                      <li>Estimated delivery: Metro cities 2-3 business days; rest of India 4-5 business days.</li>
                      <li>Live SMS & WhatsApp tracking link sent immediately upon shipment.</li>
                    </ul>
                  </div>
                )}
              </div>

              {/* Returns & Exchange */}
              <div style={{ borderBottom: '1px solid #e5e5e5' }}>
                <button
                  onClick={() => toggleAccordion('returns')}
                  style={{
                    width: '100%',
                    padding: '1rem 0',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    letterSpacing: '0.12em',
                    textTransform: 'uppercase',
                    cursor: 'pointer'
                  }}
                >
                  <span>7-DAY RETURNS & SIZE EXCHANGES</span>
                  {openAccordion === 'returns' ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>

                {openAccordion === 'returns' && (
                  <div style={{ paddingBottom: '1.25rem', fontSize: '0.8rem', color: '#555', lineHeight: 1.6 }}>
                    <p>
                      If your jersey doesn't fit exactly as you hoped, we offer a hassle-free 7-day exchange or refund guarantee. Just retain original tags and packaging, and message our support team on WhatsApp for prompt doorstep pickup.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* RELATED KITS SECTION */}
        {relatedProducts.length > 0 && (
          <div style={{ marginTop: '5.5rem', paddingTop: '3.5rem', borderTop: '1px solid #e5e5e5' }}>
            <div style={{ textAlign: 'center', marginBottom: '2.5rem' }}>
              <span className="heading-sub">YOU MIGHT ALSO LIKE</span>
              <h2 className="heading-section" style={{ marginTop: '0.4rem' }}>RELATED JERSEYS</h2>
            </div>
            <ProductGrid
              products={relatedProducts}
            />
          </div>
        )}
      </div>
    </main>
  );
}
