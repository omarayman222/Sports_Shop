/* =================================================================
   COMMON NAVBAR SCRIPT  – now includes an always-visible avatar
================================================================= */

/* ---- helpers with unique names ---- */
const getJwt      = () => localStorage.getItem('token');
const isAdmin     = () => localStorage.getItem('isAdmin') === 'true';
const getUserName = () => localStorage.getItem('username') || 'User';
const cartQty     = () => JSON.parse(localStorage.getItem('cart') || '[]')
                           .reduce((s, i) => s + i.qty, 0);

/* ---- build navbar once DOM is ready ---- */
document.addEventListener('DOMContentLoaded', async () => {
  const nav = document.querySelector('.navbar-nav.ms-auto');
  if (!nav) return;
  nav.innerHTML = '';                                           // clean slate

  const addLi = (href, html, extra = '') => {
    const li = document.createElement('li');
    li.className = 'nav-item';
    li.innerHTML = `<a class="nav-link" href="${href}" ${extra}>${html}</a>`;
    nav.appendChild(li);
    return li;
  };

  /* ---------- Cart & My Orders (regular users only) ---------- */
  if (!isAdmin()) {
    addLi('/cart.html',
          `Cart <span id="cartCount" class="badge bg-light text-dark">${cartQty()}</span>`);
    if (getJwt()) addLi('/orders.html', 'My Orders');
  }

  /* ---------- Admin-only links ---------- */
  if (isAdmin()) {
    addLi('/admin/refunds.html',  'Refund Requests');
    addLi('/admin/products.html', 'Products');
  }

  /* ---------- Profile link (both roles) ---------- */
  if (getJwt()) addLi('/profile.html', 'Profile');

  /* ---------- Logged-in label & Logout OR Login ---------- */
  if (getJwt()) {
    addLi('#', `Logged in as ${getUserName()}`);
    addLi('#', 'Logout').querySelector('a').onclick = () => {
      localStorage.clear();
      window.location.href = '/login.html';
    };
  } else {
    addLi('/login.html', 'Login');
  }

  /* ---------- Avatar – always last item ---------- */
  if (getJwt()) {
    const li = document.createElement('li');
    li.className = 'nav-item d-flex align-items-center ms-2';
    li.innerHTML = `
      <img id="navProfilePic" src="/default-avatar.png"
           style="width:32px;height:32px;object-fit:cover;border-radius:50%">
    `;
    nav.appendChild(li);

    /* fetch real avatar */
    try {
      const res = await fetch('http://localhost:5000/api/auth/me',
                              { headers:{ Authorization:'Bearer '+getJwt() } });
      if (res.ok) {
        const u = await res.json();
        document.getElementById('navProfilePic').src =
          u.profilePic
            ? `http://localhost:5000/uploads/${u.profilePic}`
            : '/default-avatar.png';
      }
    } catch {/* ignore network errors */}
  }

  /* ---------- live cart badge update ---------- */
  if (!isAdmin()) {
    window.addEventListener('storage', e => {
      if (e.key === 'cart')
        document.getElementById('cartCount').textContent = cartQty();
    });
  }

  /* ===== expose legacy globals for other scripts ===== */
  window.getToken     = getJwt;                // old name ➜ new helper
  window.setCartBadge = () => {                // reuse existing logic
    document.getElementById('cartCount').textContent = cartQty();
  };
});
