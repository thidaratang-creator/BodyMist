/* =========================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable tbody
   ========================================================= */

const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbymoxu4VUti1U_Dl2l0oK5z-uNQxysfrL7IOa5ErzLmvZgo2VadPxdT0xKQ5u1Zpu-1Tg/exec';
const SHEET_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQYs4_pjW-GKPr7759xuh8niTFtPBwPDT9jZ1UNqHuLNZ6AISRVvW14TWaTAhuZQIcNyt9deSJnHDGU/pub?gid=0&single=true&output=csv';

const MOODS = [
  { key: 'all',       label: 'ทั้งหมด' },
  { key: 'fresh',     label: 'Fresh' },
  { key: 'sweet',     label: 'Sweet' },
  { key: 'confident', label: 'Confident' },
  { key: 'romance',   label: 'Romance' }
];

document.addEventListener('DOMContentLoaded', () => {
  initNavToggle();

  if (document.getElementById('product-list')) initProductPage();
  if (document.getElementById('orderForm')) initOrderPage();
  if (document.querySelector('#ordersTable tbody')) initAdminPage();
});

/* ---------- ทั่วไป ---------- */

// ป้องกันข้อความจากผู้ใช้ถูกตีความเป็น HTML
function escapeHTML(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPrice(num) {
  return Number(num).toLocaleString('th-TH');
}

// เมนูมือถือ (ใช้กับ .nav-toggle และ .nav ใน style.css)
function initNavToggle() {
  const toggle = document.querySelector('.nav-toggle');
  const nav = document.querySelector('.nav');
  if (!toggle || !nav) return;
  toggle.addEventListener('click', () => nav.classList.toggle('open'));
}

/* =========================================================
   1) product.html
   ========================================================= */

let allProducts = [];

function initProductPage() {
  const list = document.getElementById('product-list');
  const params = new URLSearchParams(window.location.search);
  const moodParam = (params.get('mood') || 'all').toLowerCase();
  const initialMood = MOODS.some(m => m.key === moodParam) ? moodParam : 'all';

  renderFilterBar(initialMood);

  fetch('products.json')
    .then(res => {
      if (!res.ok) throw new Error('โหลด products.json ไม่สำเร็จ');
      return res.json();
    })
    .then(products => {
      allProducts = products;
      renderProducts(initialMood);
    })
    .catch(err => {
      console.error(err);
      list.innerHTML = '<p class="notice notice--error">ไม่สามารถโหลดรายการสินค้าได้ กรุณาลองใหม่อีกครั้ง</p>';
    });
}

function renderFilterBar(activeMood) {
  const bar = document.getElementById('filter-bar');
  if (!bar) return;

  bar.classList.add('filters');
  bar.innerHTML = MOODS.map(m => `
    <button type="button"
            class="filter-btn${m.key === activeMood ? ' active' : ''}"
            data-filter="${m.key}"
            ${m.key !== 'all' ? `data-mood="${m.key}"` : ''}>
      ${m.key !== 'all' ? '<span class="mood-dot"></span>' : ''}
      ${m.label}
    </button>
  `).join('');

  bar.addEventListener('click', e => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;
    const mood = btn.dataset.filter;

    bar.querySelectorAll('.filter-btn').forEach(b => b.classList.toggle('active', b === btn));
    renderProducts(mood);

    // อัปเดต URL ให้แชร์ลิงก์ที่กรองแล้วได้ โดยไม่โหลดหน้าใหม่
    const url = new URL(window.location.href);
    if (mood === 'all') url.searchParams.delete('mood');
    else url.searchParams.set('mood', mood);
    history.replaceState(null, '', url);
  });
}

function renderProducts(mood) {
  const list = document.getElementById('product-list');
  list.classList.add('product-grid');

  const items = mood === 'all' ? allProducts : allProducts.filter(p => p.mood === mood);

  if (items.length === 0) {
    list.innerHTML = '<p class="muted">ยังไม่มีสินค้าในหมวดนี้</p>';
    return;
  }

  list.innerHTML = items.map(p => {
    const fullName = `${p.name} ${p.size}`;
    const orderParams = new URLSearchParams({ item: fullName, price: p.price });
    const typeLabel = p.type === 'rollon' ? 'Roll-on' : 'Spray';
    const moodLabel = p.mood.charAt(0).toUpperCase() + p.mood.slice(1);

    return `
      <article class="product-card" data-mood="${escapeHTML(p.mood)}">
        <div class="product-card__media">
          <img src="${escapeHTML(p.image)}" alt="${escapeHTML(fullName)}" loading="lazy">
          <span class="product-card__tag">${typeLabel}</span>
        </div>
        <div class="product-card__body">
          <span class="mood-label"><span class="mood-dot"></span>${moodLabel}</span>
          <h3 class="product-card__name">${escapeHTML(p.name)}</h3>
          <p class="product-card__desc">${escapeHTML(p.description)}</p>
          <div class="product-card__meta">
            <span class="product-card__size">${escapeHTML(p.size)}</span>
            <span class="price">${formatPrice(p.price)}<small>บาท</small></span>
          </div>
          <a class="btn btn--block" href="order.html?${orderParams.toString()}">สั่งซื้อ</a>
        </div>
      </article>
    `;
  }).join('');
}

/* =========================================================
   2) order.html
   ========================================================= */

function initOrderPage() {
  const form = document.getElementById('orderForm');
  const itemsInput = document.getElementById('items');
  const totalInput = document.getElementById('total');

  // เติมค่าจาก URL parameter ทันทีที่โหลดหน้า — ทั้ง items และ total
  const params = new URLSearchParams(window.location.search);
  const item = params.get('item');
  const price = params.get('price');

  if (item && itemsInput) itemsInput.value = item;
  if (price && totalInput) totalInput.value = price;

  form.addEventListener('submit', e => {
    e.preventDefault();

    const payload = {
      customerName: document.getElementById('customerName').value.trim(),
      contact: document.getElementById('contact').value.trim(),
      items: document.getElementById('items').value.trim(),
      total: document.getElementById('total').value.trim(),
      note: document.getElementById('note').value.trim()
    };

    if (!payload.customerName || !payload.contact || !payload.items || !payload.total) {
      alert('กรุณากรอกชื่อ ช่องทางติดต่อ รายการสินค้า และยอดรวมให้ครบ');
      return;
    }

    // กันกดซ้ำระหว่างรอส่งข้อมูล
    const submitBtn = form.querySelector('[type="submit"]');
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.dataset.label = submitBtn.textContent;
      submitBtn.textContent = 'กำลังส่ง...';
    }

    fetch(SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify(payload)
    })
    .then(() => { window.location.href = 'thankyou.html'; })
    .catch(error => {
      console.error(error);
      alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = submitBtn.dataset.label;
      }
    });
  });
}

/* =========================================================
   3) admin.html
   ========================================================= */

function initAdminPage() {
  const tbody = document.querySelector('#ordersTable tbody');
  tbody.innerHTML = '<tr><td colspan="6" class="muted">กำลังโหลดข้อมูล...</td></tr>';

  fetch(SHEET_CSV_URL)
    .then(res => {
      if (!res.ok) throw new Error('โหลดข้อมูลจาก Google Sheet ไม่สำเร็จ');
      return res.text();
    })
    .then(text => {
      let rows = parseCSV(text).filter(r => r.some(cell => cell.trim() !== ''));

      // ถ้าแถวแรกเป็นหัวตาราง (คอลัมน์ A ไม่ใช่วันที่) ให้ข้ามไป
      if (rows.length && isNaN(Date.parse(rows[0][0])) && !/\d/.test(rows[0][0])) {
        rows = rows.slice(1);
      }

      // Apps Script appendRow เพิ่มแถวต่อท้ายเสมอ → กลับลำดับ = ล่าสุดขึ้นก่อน
      rows.reverse();
      renderOrders(rows);
    })
    .catch(err => {
      console.error(err);
      tbody.innerHTML = '<tr><td colspan="6" class="muted">ไม่สามารถโหลดข้อมูลคำสั่งซื้อได้</td></tr>';
    });
}

function renderOrders(rows) {
  const tbody = document.querySelector('#ordersTable tbody');

  if (rows.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="muted">ยังไม่มีคำสั่งซื้อ</td></tr>';
    return;
  }

  tbody.innerHTML = rows.map(r => {
    const [date, name, contact, items, total, note] = r;
    const totalNum = Number(String(total).replace(/,/g, ''));
    const totalText = total && !isNaN(totalNum) ? `${formatPrice(totalNum)} บาท` : escapeHTML(total);

    return `
      <tr>
        <td>${escapeHTML(date)}</td>
        <td>${escapeHTML(name)}</td>
        <td>${escapeHTML(contact)}</td>
        <td>${escapeHTML(items)}</td>
        <td>${totalText}</td>
        <td>${escapeHTML(note)}</td>
      </tr>
    `;
  }).join('');
}

/**
 * parse CSV เอง รองรับ:
 * - ค่าที่ครอบด้วย "..." และมี , หรือขึ้นบรรทัดใหม่อยู่ข้างใน
 * - เครื่องหมาย "" ภายในค่า (= " หนึ่งตัว)
 * - บรรทัดแบบ \n และ \r\n
 */
function parseCSV(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (inQuotes) {
      if (char === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; }
        else { inQuotes = false; }
      } else {
        field += char;
      }
      continue;
    }

    if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += char;
    }
  }

  // แถวสุดท้ายที่ไม่มีบรรทัดว่างปิดท้าย
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}
