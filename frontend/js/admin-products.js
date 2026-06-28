/* =================================================================
   ADMIN · PRODUCTS  +  PROMO CODES
   ---------------------------------------------------------------
   • Guards the page (admins only)
   • CRUD for products   (/api/products)
   • Add  + delete for coupons (/api/coupons)
   • After deleting a coupon, checkout pages are nudged via
     localStorage event so users instantly lose invalid codes.
================================================================= */

/* ---------- Access guard ---------- */
if (!localStorage.getItem('isAdmin')) {
  alert('Admins only');
  window.location.href = '/';
}

/* ---------- constants ---------- */
const API_PRODUCTS = 'http://localhost:5000/api/products';
const API_COUPONS  = 'http://localhost:5000/api/coupons';

const token  = localStorage.getItem('token');
const authH  = { Authorization: 'Bearer ' + token };

const prodTbody  = document.querySelector('#prodTable tbody');
const prodModal  = new bootstrap.Modal(document.getElementById('prodModal'));
const promoModal = new bootstrap.Modal(document.getElementById('promoModal'));

/* =================================================================
   PRODUCTS
================================================================= */

/* load and render products */
async function loadProducts () {
  const res = await fetch(API_PRODUCTS);
  const list = await res.json();
  prodTbody.innerHTML = '';
  list.forEach(p => {
    const img = p.image
      ? `<img src="http://localhost:5000/uploads/${p.image}" width="50">`
      : '';
    prodTbody.insertAdjacentHTML('beforeend', `
      <tr>
        <td>${p.name}<br>${img}</td>
        <td>$${p.price}</td>
        <td>${p.stock}</td>
        <td>
          <button class="btn btn-sm btn-primary" onclick="editProd('${p._id}')">Edit</button>
          <button class="btn btn-sm btn-danger"  onclick="delProd('${p._id}')">Del</button>
        </td>
      </tr>`);
  });
}

/* open empty modal for new product */
document.getElementById('newBtn').onclick = () => {
  ['pid','pname','pdesc','pprice','pstock','pcat'].forEach(id => (document.getElementById(id).value = ''));
  document.getElementById('pimg').value = '';
  prodModal.show();
};

/* edit existing product */
window.editProd = async id => {
  const p = await (await fetch(`${API_PRODUCTS}/${id}`)).json();
  pid.value   = id;
  pname.value = p.name;
  pdesc.value = p.description;
  pprice.value= p.price;
  pstock.value= p.stock;
  pcat.value  = p.category || '';
  prodModal.show();
};

/* delete product */
window.delProd = async id => {
  if (!confirm('Delete this product?')) return;
  await fetch(`${API_PRODUCTS}/${id}`, { method:'DELETE', headers:authH });
  loadProducts();
};

/* save (create or update) */
document.getElementById('saveProd').onclick = async () => {
  const id = pid.value;
  const fd = new FormData();
  fd.append('name',        pname.value);
  fd.append('description', pdesc.value);
  fd.append('price',       pprice.value);
  fd.append('stock',       pstock.value);
  fd.append('category',    pcat.value);
  if (pimg.files.length) fd.append('image', pimg.files[0]);

  const method = id ? 'PUT' : 'POST';
  const url    = id ? `${API_PRODUCTS}/${id}` : API_PRODUCTS;

  await fetch(url, { method, headers:authH, body:fd });
  prodModal.hide();
  loadProducts();
};

/* =================================================================
   PROMO CODES
================================================================= */

const promoTbody = document.getElementById('promoTable');

/* list promos */
async function loadPromos () {
  const res = await fetch(API_COUPONS, { headers:authH });
  if (!res.ok) { alert('Failed to load coupons'); return; }
  const list = await res.json();
  promoTbody.innerHTML = '';
  list.forEach(c => {
    promoTbody.insertAdjacentHTML('beforeend', `
      <tr>
        <td>${c.code}</td>
        <td>${c.discountPercent}%</td>
        <td>
          <button class="btn btn-sm btn-outline-danger delCoupon" data-id="${c._id}">
            <i class="bi bi-trash"></i>
          </button>
        </td>
      </tr>`);
  });
}

/* open modal to add new coupon */
document.getElementById('newPromoBtn').onclick = () => {
  promoCode.value     = '';
  promoDiscount.value = '';
  promoModal.show();
};

/* save coupon */
document.getElementById('savePromo').onclick = async () => {
  const code = promoCode.value.trim();
  const discountPercent = parseInt(promoDiscount.value, 10);
  if (!code || isNaN(discountPercent)) {
    alert('Fill code and % discount');
    return;
  }
  const res = await fetch(API_COUPONS, {
    method :'POST',
    headers:{ 'Content-Type':'application/json', ...authH },
    body   : JSON.stringify({ code, discountPercent })
  });
  if (res.ok) {
    promoModal.hide();
    loadPromos();
  } else alert('Failed to add coupon');
};

/* delete coupon */
promoTbody.addEventListener('click', async e=>{
  const btn = e.target.closest('.delCoupon');
  if (!btn) return;
  if (!confirm('Delete this coupon?')) return;

  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';

  const res = await fetch(`${API_COUPONS}/${btn.dataset.id}`, {
    method :'DELETE',
    headers: authH
  });

  if (res.ok) {
    btn.closest('tr').remove();
    /* notify checkout pages */
    localStorage.setItem('promoRefresh', Date.now().toString());
  } else {
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-trash"></i>';
    alert('Server responded ' + res.status);
  }
});

/* =================================================================
   INITIAL LOAD
================================================================= */
document.addEventListener('DOMContentLoaded', () => {
  loadProducts();
  loadPromos();
});
