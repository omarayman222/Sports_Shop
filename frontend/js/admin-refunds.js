/* ===================================================================
   Admin · Refund Requests  (robust, session-proof, tri-filter)
   ------------------------------------------------------------------
   Shows “Refund Requested”, “Refunded” or “All” via a dropdown.
   Keeps the original admin token even if another tab logs in as
   a customer and overwrites localStorage.
=================================================================== */

const ADMIN_TOKEN   = localStorage.getItem('token');
const ADMIN_ISADMIN = localStorage.getItem('isAdmin') === 'true';
const AUTH          = { Authorization : 'Bearer ' + ADMIN_TOKEN };

const API_ROOT      = 'http://localhost:5000/api/orders';

/* ---- guard: if this page somehow opens without an admin token ---- */
if (!ADMIN_TOKEN || !ADMIN_ISADMIN) {
  alert('Admin credentials missing. Please log in as admin.');
  window.location.href = '/login.html';
}

/* ---- protect admin token from being overwritten by another tab --- */
window.addEventListener('storage', ev => {
  if (ev.key === 'token' && ev.newValue !== ADMIN_TOKEN)
    localStorage.setItem('token', ADMIN_TOKEN);
  if (ev.key === 'isAdmin' && (ev.newValue === 'false' || ev.newValue === null))
    localStorage.setItem('isAdmin', 'true');
});

/* ===================================================================
   UI elements
=================================================================== */
const tbody      = document.getElementById('refundBody');
const spinnerDiv = document.getElementById('refundSpinner');

/* filter dropdown we inject next to the title */
const filterSel = document.createElement('select');
filterSel.className = 'form-select form-select-sm d-inline w-auto ms-2';
['Refund Requested','Refunded','All'].forEach(txt=>{
  const o = document.createElement('option'); o.textContent = txt; filterSel.appendChild(o);
});
document.querySelector('h2').appendChild(filterSel);

/* ===================================================================
   Helpers
=================================================================== */
function withSpinner(btn, fn){
  btn.disabled = true;
  const old = btn.innerHTML;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm"></span>';
  return fn().finally(()=>{ btn.disabled=false; btn.innerHTML=old; });
}

async function smartCall(id, actionType){   // actionType = 'approve' | 'reject'
  const trialPaths = actionType === 'approve'
    ? ['/refund-approve','/refund/approve','/refund']
    : ['/refund-reject','/refund/reject','/refund-deny','/refund/cancel'];

  for (const p of trialPaths){
    let res = await fetch(`${API_ROOT}/${id}${p}`, { method:'PUT', headers:AUTH });
    if (res.status===405||res.status===404) res = await fetch(`${API_ROOT}/${id}${p}`, { method:'POST', headers:AUTH });
    if (res.ok) return true;
  }
  /* last-ditch generic patch */
  if (actionType === 'reject'){
    const res = await fetch(`${API_ROOT}/${id}/admin/patch`, {
      method :'PATCH',
      headers:{ 'Content-Type':'application/json', ...AUTH },
      body   : JSON.stringify({ refundRequested:false, refundReason:'' })
    });
    if (res.ok) return true;
  }
  return false;
}

/* unify status field */
function normStatus(o){
  if (o.refunded) return 'Refunded';
  if (o.status === 'Refund Requested') return 'Refund Requested';
  if (o.refundRequested || o.refundReason) return 'Refund Requested';
  return o.status || 'Pending';
}

/* ===================================================================
   Load & render
=================================================================== */
async function load(){
  spinnerDiv.style.display='block';

  let res = await fetch(`${API_ROOT}?all=true`, { headers:AUTH });
  if (!res.ok) res = await fetch(API_ROOT, { headers:AUTH });  // fallback
  const ordersRaw = res.ok ? await res.json() : [];

  spinnerDiv.style.display='none';

  const orders = ordersRaw.map(o=>({...o, _status:normStatus(o)}));

  /* filter */
  const mode = filterSel.value;
  const shown = mode==='All' ? orders
               : orders.filter(o=>o._status===mode);

  tbody.innerHTML = shown.length
    ? ''
    : `<tr><td colspan="6" class="text-center text-muted py-3">No ${mode.toLowerCase()} orders</td></tr>`;

  shown.forEach((o,i)=>{
    tbody.insertAdjacentHTML('beforeend',`
      <tr data-id="${o._id}">
        <td>${i+1}</td>
        <td>${o.user?.name||'Guest'}</td>
        <td>$${o.total.toFixed(2)}</td>
        <td>${new Date(o.createdAt).toLocaleString()}</td>
        <td>${o.refundReason||'—'}</td>
        <td>
          ${o._status==='Refund Requested' ? `
            <button class="btn btn-sm btn-success approve">Approve</button>
            <button class="btn btn-sm btn-outline-secondary reject ms-1">Reject</button>`
          : '<span class="badge bg-success">Refunded</span>'}
        </td>
      </tr>`);
  });
}

filterSel.onchange = load;

/* ===================================================================
   Button actions
=================================================================== */
tbody.addEventListener('click', e=>{
  const row = e.target.closest('tr');
  if (!row) return;
  const id = row.dataset.id;

  if (e.target.classList.contains('approve')){
    if (!confirm('Approve refund?')) return;
    withSpinner(e.target, async()=>{
      if (await smartCall(id,'approve')) row.remove();
      else alert('Could not approve (all endpoints failed)');
    });
  } else if (e.target.classList.contains('reject')){
    if (!confirm('Reject refund?')) return;
    withSpinner(e.target, async()=>{
      if (await smartCall(id,'reject')) row.remove();
      else alert('Could not reject (all endpoints failed)');
    });
  }
});

document.addEventListener('DOMContentLoaded', load);
