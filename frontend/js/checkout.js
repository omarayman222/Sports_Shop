/* =================================================================
   CHECKOUT
   ---------------------------------------------------------------
   • Live totals incl. discount
   • List + apply promo codes
   • React when an admin deletes a coupon
================================================================= */

let discount      = 0;                      // numeric value in $
let appliedCoupon = null;                   // { code, percent }

const API = {
  coupons : 'http://localhost:5000/api/coupons',
  order   : 'http://localhost:5000/api/orders'
};

/* ---------- helpers ---------- */
const cartData     = () => JSON.parse(localStorage.getItem('cart') || '[]');
const token        = () =>  localStorage.getItem('token');
const shipCost     = () =>  shippingMethod.value === 'express' ? 15 : 5;

function calcTotals (ship = 5, disc = 0) {
  const subtotal = cartData().reduce((s, i) => s + i.price * i.qty, 0);
  const tax      = +(subtotal * 0.10).toFixed(2);
  const total    = +(subtotal + tax + ship - disc).toFixed(2);
  return { subtotal, tax, total, shippingCost: ship, discount: disc };
}

function renderSummary () {
  const t = calcTotals(shipCost(), discount);
  summary.innerHTML = `
    Subtotal: $${t.subtotal.toFixed(2)}<br>
    Tax (10%): $${t.tax.toFixed(2)}<br>
    Shipping: $${t.shippingCost.toFixed(2)}<br>
    Discount: -$${t.discount.toFixed(2)}<br>
    <strong>Total: $${t.total.toFixed(2)}</strong>`;
}

/* =================================================================
   PROMO CODES
================================================================= */
async function listPromos () {
  try {
    const res   = await fetch(API.coupons);
    const codes = await res.json();

    availablePromos.innerHTML =
      codes.length
        ? '<strong>Available Promo Codes:</strong><br>' +
          codes.map(c => `${c.code} (${c.discountPercent}% off)`).join('<br>')
        : 'No promo codes available at this time.';

    /* auto-revoke coupon if admin deleted it */
    if (appliedCoupon && !codes.find(c => c.code === appliedCoupon.code)) {
      alert(`Coupon ${appliedCoupon.code} is no longer valid and has been removed.`);
      appliedCoupon = null;
      discount      = 0;
      renderSummary();
    }
  } catch (err) {
    console.error('promo list error', err);
    availablePromos.textContent = 'Error loading promo codes.';
  }
}

async function applyCoupon () {
  const code = coupon.value.trim();
  if (!code) return;

  const res = await fetch(`${API.coupons}/validate/${code}`);
  if (!res.ok) { alert('Invalid promo code'); return; }

  const { discountPercent } = await res.json();
  appliedCoupon = { code, percent: discountPercent };
  discount      = calcTotals().subtotal * discountPercent / 100;

  alert(`Promo applied: ${discountPercent}% off`);
  renderSummary();
}

/* react live to coupon deletions (triggered by admin-products.js) */
window.addEventListener('storage', e => {
  if (e.key === 'promoRefresh') listPromos();
});

/* =================================================================
   EVENT WIRING
================================================================= */
shippingMethod.onchange = renderSummary;
applyCoupon.onclick     = applyCoupon;

/* =================================================================
   SUBMIT ORDER
================================================================= */
checkoutForm.onsubmit = async e => {
  e.preventDefault();
  if (!token()) { alert('Please login to place order'); return; }

  const totals = calcTotals(shipCost(), discount);

  const order = {
    items: cartData().map(i => ({
      productId: i.id, qty: i.qty, price: i.price, name: i.name
    })),
    shipping: {
      address : address.value,
      city    : city.value,
      country : country.value,
      method  : shippingMethod.value,
      cost    : shipCost()
    },
    tax      : totals.tax,
    subtotal : totals.subtotal,
    total    : totals.total,
    coupon   : appliedCoupon?.code || null,
    paymentMethod: paymentMethod.value
  };

  const res = await fetch(API.order, {
    method :'POST',
    headers:{ 'Content-Type':'application/json', Authorization:'Bearer '+token() },
    body   : JSON.stringify(order)
  });

  if (res.ok) {
    alert('Order placed!');
    localStorage.removeItem('cart');
    window.location.href = '/orders.html';
  } else alert('Server error placing order');
};

/* =================================================================
   INITIALISE
================================================================= */
document.addEventListener('DOMContentLoaded', () => {
  renderSummary();
  listPromos();
});
