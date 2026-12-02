'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart, FREE_SHIPPING_THRESHOLD } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { 
  ShieldCheck, 
  Lock, 
  CreditCard, 
  Truck, 
  ArrowLeft, 
  CheckCircle2, 
  Loader2, 
  ShoppingBag,
  AlertCircle,
  Zap,
  Plus
} from 'lucide-react';

const INDIAN_STATES = [
  'Kerala', 'Tamil Nadu', 'Karnataka', 'Maharashtra', 'Delhi', 'Andhra Pradesh', 
  'Telangana', 'Goa', 'Gujarat', 'West Bengal', 'Punjab', 'Rajasthan', 
  'Uttar Pradesh', 'Madhya Pradesh', 'Haryana', 'Bihar', 'Odisha', 'Assam', 
  'Jammu & Kashmir', 'Himachal Pradesh', 'Uttarakhand', 'Other'
];

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if (window.Razorpay) return resolve(true);

    const existing = document.getElementById('razorpay-script');
    if (existing) {
      if (window.Razorpay) return resolve(true);
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.id = 'razorpay-script';
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const router = useRouter();
  const { cartItems, subtotal, clearCart, addToCart } = useCart();
  const { user, loading: authLoading } = useAuth();
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Shipping form state
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: 'Kerala',
    pincode: ''
  });

  // Postal Shipping Method State: 'normal' (India Post ₹50) | 'speed' (EMS Speed Post ₹70)
  const [shippingMethod, setShippingMethod] = useState('normal');

  const shippingFee = shippingMethod === 'speed' ? 70 : 50;
  const shippingMethodName = shippingMethod === 'speed' ? 'EMS Speed Post (₹70)' : 'India Post Normal (₹50)';

  const totalAmount = subtotal + shippingFee;

  useEffect(() => {
    setMounted(true);

    if (user) {
      setForm(prev => ({
        ...prev,
        email: prev.email || user.email || '',
        name: prev.name || user.user_metadata?.full_name || ''
      }));
    }

    // Dynamically inject Razorpay Checkout script
    loadRazorpayScript();
  }, [user]);

  if (!mounted) {
    return (
      <div style={{ minHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Loader2 size={32} className="animate-spin" />
      </div>
    );
  }

  if (cartItems.length === 0) {
    return (
      <div style={{ minHeight: '70vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '2rem', textAlign: 'center' }}>
        <ShoppingBag size={56} style={{ color: '#888', marginBottom: '1rem' }} />
        <h2 style={{ textTransform: 'uppercase', letterSpacing: '0.1em', fontSize: '1.25rem', marginBottom: '0.5rem' }}>Your bag is empty</h2>
        <p style={{ color: '#666', fontSize: '0.875rem', marginBottom: '1.5rem', maxWidth: '420px' }}>
          Add official matchday jerseys before proceeding to checkout.
        </p>
        <Link href="/collections/all" className="btn btn-primary" style={{ padding: '0.75rem 1.5rem' }}>
          Explore Collections
        </Link>
      </div>
    );
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    // Form validations
    if (!form.name.trim() || !form.phone.trim() || !form.email.trim() || !form.address.trim() || !form.city.trim() || !form.pincode.trim()) {
      setErrorMsg('Please complete all delivery fields including email before proceeding.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setErrorMsg('Please enter a valid email address for order confirmation & tracking.');
      return;
    }

    if (form.phone.trim().replace(/\D/g, '').length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (form.pincode.trim().length !== 6) {
      setErrorMsg('Please enter a valid 6-digit postal PIN code.');
      return;
    }

    setLoading(true);

    if (typeof window.Razorpay === 'undefined') {
      const loaded = await loadRazorpayScript();
      if (!loaded || typeof window.Razorpay === 'undefined') {
        setErrorMsg('Razorpay payment gateway could not be loaded. Please check your internet connection.');
        setLoading(false);
        return;
      }
    }

    try {
      // Step 1: Create Order on backend
      const res = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cartItems,
          customer: {
            name: form.name.trim(),
            phone: form.phone.trim(),
            email: form.email.trim()
          },
          shippingAddress: {
            address: form.address.trim(),
            city: form.city.trim(),
            state: form.state,
            pincode: form.pincode.trim(),
            shipping_method: shippingMethodName
          },
          userId: user?.id || null,
          subtotal,
          shippingFee,
          totalAmount
        })
      });

      const orderData = await res.json();

      if (!res.ok || !orderData.orderId) {
        throw new Error(orderData.error || 'Failed to initialize payment gateway');
      }

      // Step 2: Open Razorpay checkout modal
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'MATCHDAY',
        description: `Order ${orderData.orderNumber} — Official Matchday Kits`,
        order_id: orderData.orderId,
        prefill: {
          name: form.name.trim(),
          contact: form.phone.trim(),
          email: form.email.trim() || ''
        },
        theme: {
          color: '#09090b'
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
          }
        },
        handler: async (response) => {
          try {
            // Step 3: Verify signature on backend
            const verifyRes = await fetch('/api/razorpay/verify-payment', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                orderNumber: orderData.orderNumber,
                items: cartItems,
                customer: {
                  name: form.name.trim(),
                  phone: form.phone.trim(),
                  email: form.email.trim()
                },
                shippingAddress: {
                  address: form.address.trim(),
                  city: form.city.trim(),
                  state: form.state,
                  pincode: form.pincode.trim(),
                  shipping_method: shippingMethodName
                },
                userId: user?.id || null,
                subtotal,
                shippingFee,
                totalAmount
              })
            });

            const verifyData = await verifyRes.json();

            if (verifyRes.ok && verifyData.success) {
              // Store summary for order success page
              if (typeof window !== 'undefined') {
                sessionStorage.setItem(`order_${orderData.orderNumber}`, JSON.stringify({
                  orderNumber: orderData.orderNumber,
                  paymentId: response.razorpay_payment_id,
                  totalAmount,
                  customer: form,
                  items: cartItems
                }));
              }

              // Clear bag & route to confirmation
              clearCart();
              router.push(`/order-success?order_number=${orderData.orderNumber}&payment_id=${response.razorpay_payment_id}`);
            } else {
              throw new Error(verifyData.error || 'Payment signature could not be verified');
            }
          } catch (verifyErr) {
            console.error('Verification error:', verifyErr);
            setErrorMsg(verifyErr.message || 'Payment verification encountered an issue. Contact support.');
            setLoading(false);
          }
        }
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (resp) {
        setErrorMsg(`Payment failed: ${resp.error.description || resp.error.reason || 'Transaction declined'}`);
        setLoading(false);
      });
      rzp.open();
    } catch (err) {
      console.error('Checkout error:', err);
      setErrorMsg(err.message || 'Could not launch checkout');
      setLoading(false);
    }
  };

  return (
    <div style={{ backgroundColor: '#fafafa', minHeight: '100vh', padding: '2rem 1rem 5rem' }}>
      <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
        
        {/* Top Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem', paddingBottom: '1rem', borderBottom: '1px solid #e5e5e5' }}>
          <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8125rem', fontWeight: 600, color: '#666', textDecoration: 'none' }}>
            <ArrowLeft size={16} /> Back to Store
          </Link>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.05em', color: '#16a34a', textTransform: 'uppercase' }}>
            <ShieldCheck size={16} /> 256-Bit Encrypted Checkout
          </div>
        </div>

        {errorMsg && (
          <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '0.875rem 1.25rem', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem' }}>
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="checkout-layout">
          
          {/* Left Form: Delivery Details */}
          <div className="checkout-card">
            <h2 style={{ fontSize: '1.125rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Truck size={20} /> Shipping & Contact Details
            </h2>

            <form onSubmit={handlePayment} id="checkout-form" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#444', marginBottom: '0.4rem' }}>
                  Full Name *
                </label>
                <input
                  type="text"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Hafees Mytheen"
                  required
                  style={{ width: '100%', padding: '0.75rem 0.875rem', border: '1px solid #d4d4d8', borderRadius: '6px', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }}
                />
              </div>

              <div className="checkout-form-grid-2">
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#444', marginBottom: '0.4rem' }}>
                    Phone (WhatsApp) *
                  </label>
                  <input
                    type="tel"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="9567484830"
                    required
                    style={{ width: '100%', padding: '0.75rem 0.875rem', border: '1px solid #d4d4d8', borderRadius: '6px', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#444', marginBottom: '0.4rem' }}>
                    Email Address *
                  </label>
                  <input
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    placeholder="name@email.com"
                    required
                    style={{ width: '100%', padding: '0.75rem 0.875rem', border: '1px solid #d4d4d8', borderRadius: '6px', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#444', marginBottom: '0.4rem' }}>
                  Flat / House / Street Address *
                </label>
                <input
                  type="text"
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  placeholder="Building, Street name, Locality"
                  required
                  style={{ width: '100%', padding: '0.75rem 0.875rem', border: '1px solid #d4d4d8', borderRadius: '6px', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }}
                />
              </div>

              <div className="checkout-form-grid-3">
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#444', marginBottom: '0.4rem' }}>
                    City / District *
                  </label>
                  <input
                    type="text"
                    name="city"
                    value={form.city}
                    onChange={handleChange}
                    placeholder="Kochi"
                    required
                    style={{ width: '100%', padding: '0.75rem 0.875rem', border: '1px solid #d4d4d8', borderRadius: '6px', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#444', marginBottom: '0.4rem' }}>
                    State *
                  </label>
                  <select
                    name="state"
                    value={form.state}
                    onChange={handleChange}
                    style={{ width: '100%', padding: '0.75rem 0.875rem', border: '1px solid #d4d4d8', borderRadius: '6px', fontSize: '0.9rem', outline: 'none', backgroundColor: '#fff', boxSizing: 'border-box' }}
                  >
                    {INDIAN_STATES.map(st => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#444', marginBottom: '0.4rem' }}>
                    PIN Code *
                  </label>
                  <input
                    type="text"
                    name="pincode"
                    value={form.pincode}
                    onChange={handleChange}
                    placeholder="682001"
                    maxLength={6}
                    required
                    style={{ width: '100%', padding: '0.75rem 0.875rem', border: '1px solid #d4d4d8', borderRadius: '6px', fontSize: '0.9rem', outline: 'none', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              {/* Postal Shipping Method Selection */}
              <div style={{ marginTop: '0.25rem' }}>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#444', marginBottom: '0.5rem' }}>
                  Delivery Partner & Speed *
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
                  {/* Option 1: Normal India Post (₹50) */}
                  <div
                    onClick={() => setShippingMethod('normal')}
                    style={{
                      border: shippingMethod === 'normal' ? '2px solid #09090b' : '1px solid #d4d4d8',
                      backgroundColor: shippingMethod === 'normal' ? '#f8fafc' : '#ffffff',
                      borderRadius: '8px',
                      padding: '0.875rem',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <input
                          type="radio"
                          name="shippingMethod"
                          checked={shippingMethod === 'normal'}
                          onChange={() => setShippingMethod('normal')}
                          style={{ accentColor: '#09090b', cursor: 'pointer' }}
                        />
                        <span style={{ fontSize: '0.8125rem', fontWeight: 800 }}>India Post</span>
                      </div>
                      <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#09090b' }}>
                        ₹50
                      </span>
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#666', paddingLeft: '1.25rem' }}>
                      Normal Registered Post (5–7 days)
                    </div>
                  </div>

                  {/* Option 2: EMS Speed Post (₹70) */}
                  <div
                    onClick={() => setShippingMethod('speed')}
                    style={{
                      border: shippingMethod === 'speed' ? '2px solid #09090b' : '1px solid #d4d4d8',
                      backgroundColor: shippingMethod === 'speed' ? '#f8fafc' : '#ffffff',
                      borderRadius: '8px',
                      padding: '0.875rem',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                        <input
                          type="radio"
                          name="shippingMethod"
                          checked={shippingMethod === 'speed'}
                          onChange={() => setShippingMethod('speed')}
                          style={{ accentColor: '#09090b', cursor: 'pointer' }}
                        />
                        <span style={{ fontSize: '0.8125rem', fontWeight: 800 }}>EMS Speed Post</span>
                      </div>
                      <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#09090b' }}>
                        ₹70
                      </span>
                    </div>
                    <div style={{ fontSize: '0.7rem', color: '#666', paddingLeft: '1.25rem' }}>
                      Express Priority Delivery (2–4 days)
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment Option Card */}
              <div style={{ marginTop: '0.5rem', padding: '1rem', border: '2px solid #09090b', borderRadius: '8px', backgroundColor: '#fcfcfc' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <div style={{ width: '14px', height: '14px', borderRadius: '50%', backgroundColor: '#09090b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <div style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: '#ffffff' }} />
                    </div>
                    <span style={{ fontWeight: 800, fontSize: '0.875rem', textTransform: 'uppercase' }}>
                      Razorpay Official Gateway
                    </span>
                  </div>
                  <span style={{ fontSize: '0.6875rem', backgroundColor: '#dcfce7', color: '#15803d', padding: '2px 8px', borderRadius: '4px', fontWeight: 700 }}>
                    Instant & Zero Extra Fee
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: '0.75rem', color: '#666', lineHeight: 1.4 }}>
                  Pay smoothly using <strong>Google Pay, PhonePe, Paytm, BHIM UPI, Cards (Visa, Mastercard, RuPay), NetBanking</strong>.
                </p>
              </div>

              <button
                type="submit"
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '1rem',
                  backgroundColor: '#09090b',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  fontSize: '0.9375rem',
                  fontWeight: 800,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  cursor: loading ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  marginTop: '0.5rem',
                  opacity: loading ? 0.7 : 1
                }}
              >
                {loading ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    <span>Connecting to Razorpay...</span>
                  </>
                ) : (
                  <>
                    <Lock size={16} />
                    <span>Pay ₹{totalAmount} via Razorpay</span>
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Right Column: Order Summary */}
          <div style={{ backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #eaeaea', padding: '2rem', boxShadow: '0 2px 10px rgba(0,0,0,0.03)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
              <h2 style={{ fontSize: '1.125rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <CreditCard size={20} /> Order Summary ({cartItems.length} {cartItems.length === 1 ? 'kit' : 'kits'})
              </h2>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', maxHeight: '360px', overflowY: 'auto', paddingRight: '0.5rem', marginBottom: '1.5rem' }}>
              {cartItems.map((item, idx) => (
                <div key={`${item.product.id}-${item.size}-${idx}`} style={{ display: 'flex', gap: '1rem', alignItems: 'center', paddingBottom: '0.75rem', borderBottom: '1px solid #f0f0f0' }}>
                  <img
                    src={item.product.images?.[0] || '/images/hero-home.jpg'}
                    alt={item.product.name}
                    style={{ width: '56px', height: '64px', objectFit: 'cover', borderRadius: '6px', backgroundColor: '#f4f4f5' }}
                  />
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: '0.8125rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '0.2rem', color: '#111' }}>
                      {item.product.name}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#666', display: 'flex', gap: '0.75rem' }}>
                      <span>Size: <strong>{item.size}</strong></span>
                      <span>Qty: <strong>{item.quantity}</strong></span>
                    </div>
                  </div>
                  <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#09090b' }}>
                    ₹{item.product.price * item.quantity}
                  </div>
                </div>
              ))}
            </div>

            {/* Calculations */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', fontSize: '0.875rem', borderTop: '1px solid #e5e5e5', paddingTop: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#555' }}>
                <span>Subtotal</span>
                <span>₹{subtotal}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#555' }}>
                <span>Delivery ({shippingMethod === 'speed' ? 'EMS Speed Post' : 'India Post Normal'})</span>
                <span>₹{shippingFee}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.125rem', fontWeight: 800, color: '#09090b', marginTop: '0.5rem', paddingTop: '0.75rem', borderTop: '1px dashed #d4d4d8' }}>
                <span>Total Amount</span>
                <span>₹{totalAmount}</span>
              </div>
            </div>

            {/* Trust badge */}
            <div style={{ marginTop: '1.5rem', padding: '0.875rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <CheckCircle2 size={20} color="#16a34a" style={{ flexShrink: 0 }} />
              <div style={{ fontSize: '0.75rem', color: '#475569', lineHeight: 1.4 }}>
                <strong>Official Matchday Authenticity:</strong> Premium player & stadium edition jersey quality with verified payment security.
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

