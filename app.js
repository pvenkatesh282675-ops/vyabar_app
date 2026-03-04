/* VyaparLocal — app.js v2.0 */


// Called when user clicks "Continue" button
function appInit() {
  loadDB();
  refreshDashboard();
  loadSettings();
}

let DB = {
  invoices:[], customers:[], suppliers:[], products:[],
  expenses:[], orders:[], accounts:[], ledgerEntries:[],
  settings:{bizName:'My Business',bizGST:'',bizPhone:'',bizWhatsApp:'',bizEmail:'',bizAddress:'',printerSize:'A4',printerConn:'usb'},
  invoiceCounter:1, orderCounter:1, lastSync:null
};

function loadDB() {
  const saved = localStorage.getItem('vyapar_db');
  if (saved) { try { DB = {...DB,...JSON.parse(saved)}; } catch(e){} }
  ['orders','accounts','ledgerEntries'].forEach(k=>{if(!Array.isArray(DB[k]))DB[k]=[];});
  if(!DB.orderCounter)DB.orderCounter=1;
  if(!DB.settings.printerSize)DB.settings.printerSize='A4';
}

function saveDB() {
  localStorage.setItem('vyapar_db', JSON.stringify(DB));
  clearTimeout(window._driveSyncTimer);
  window._driveSyncTimer = setTimeout(()=>{if(window.driveReady)syncToDrive();},3000);
}

// PAGE NAV
const pageTitles={dashboard:'Dashboard',invoices:'Invoices',customers:'Customers',suppliers:'Suppliers',products:'Products',expenses:'Expenses',orders:'Orders',barcode:'Barcode & QR',accounting:'Accounting',reports:'Reports',reminders:'Payment Reminders',settings:'Settings'};
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  const page=document.getElementById('page-'+pageId);
  if(page)page.classList.add('active');
  const nav=document.querySelector(`.nav-item[data-page="${pageId}"]`);
  if(nav)nav.classList.add('active');
  document.getElementById('pageTitle').textContent=pageTitles[pageId]||pageId;
  const r={dashboard:refreshDashboard,invoices:renderInvoices,customers:renderCustomers,suppliers:renderSuppliers,products:renderProducts,expenses:renderExpenses,orders:renderOrders,reports:renderReports,reminders:renderReminders,accounting:()=>{renderAccounts();populateLedgerFilter();},barcode:initBarcodeTab,settings:loadSettings};
  if(r[pageId])r[pageId]();
  document.getElementById('sidebar').classList.remove('open');
}
function openModal(id){document.getElementById(id).classList.remove('hidden');}
function closeModal(id){document.getElementById(id).classList.add('hidden');}
function toast(msg,type=''){
  const el=document.getElementById('toast');
  el.textContent=msg;el.className='toast'+(type?' '+type:'');el.classList.remove('hidden');
  clearTimeout(window._tt);window._tt=setTimeout(()=>el.classList.add('hidden'),3500);
}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2);}
function fmtCurrency(n){return '₹'+Number(n||0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});}
function fmtDate(d){return d?new Date(d).toLocaleDateString('en-IN'):'—';}
function today(){return new Date().toISOString().split('T')[0];}
function thisMonth(){const n=new Date();return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}`;}

// DASHBOARD
let salesExpChart,expPieChart;
function refreshDashboard(){
  const month=thisMonth();
  const rev=DB.invoices.filter(i=>i.date?.startsWith(month)).reduce((s,i)=>s+Number(i.total||0),0);
  const exp=DB.expenses.filter(e=>e.date?.startsWith(month)).reduce((s,e)=>s+Number(e.amount||0),0);
  const rec=DB.invoices.filter(i=>i.status==='pending'||i.status==='overdue').reduce((s,i)=>s+Number(i.total||0),0);
  document.getElementById('statRevenue').textContent=fmtCurrency(rev);
  document.getElementById('statExpenses').textContent=fmtCurrency(exp);
  document.getElementById('statReceivables').textContent=fmtCurrency(rec);
  document.getElementById('statStock').textContent=DB.products.length;
  const recent=[...DB.invoices].reverse().slice(0,5);
  document.getElementById('recentInvoices').innerHTML=recent.length===0?'<div class="empty-state">No invoices yet.</div>':
    recent.map(inv=>{const c=DB.customers.find(x=>x.id===inv.customerId);return`<div style="display:flex;justify-content:space-between;align-items:center;padding:0.6rem 0;border-bottom:1px solid var(--border)"><div><div style="font-weight:600;font-size:0.875rem">${inv.number}</div><div style="color:var(--text2);font-size:0.78rem">${c?c.name:'Unknown'} · ${fmtDate(inv.date)}</div></div><div style="text-align:right"><div style="font-weight:700;font-family:var(--mono)">${fmtCurrency(inv.total)}</div><span class="badge badge-${inv.status}">${inv.status}</span></div></div>`;}).join('');
  const ls=DB.products.filter(p=>Number(p.stock)<=Number(p.lowStockAlert||5));
  document.getElementById('lowStockList').innerHTML=ls.length===0?'<div class="empty-state">All stock fine ✓</div>':ls.map(p=>`<div style="display:flex;justify-content:space-between;padding:0.5rem 0;border-bottom:1px solid var(--border)"><span style="font-size:0.875rem">${p.name}</span><span style="color:var(--red);font-weight:700">${p.stock} ${p.unit||'pcs'}</span></div>`).join('');
  renderDashboardCharts();
}
function renderDashboardCharts(){
  const months=[],sD=[],eD=[];
  for(let i=5;i>=0;i--){const d=new Date();d.setMonth(d.getMonth()-i);const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;months.push(d.toLocaleDateString('en-IN',{month:'short',year:'2-digit'}));sD.push(DB.invoices.filter(x=>x.date?.startsWith(k)).reduce((s,x)=>s+Number(x.total||0),0));eD.push(DB.expenses.filter(x=>x.date?.startsWith(k)).reduce((s,x)=>s+Number(x.amount||0),0));}
  const c1=document.getElementById('salesExpenseChart');if(!c1)return;
  if(salesExpChart)salesExpChart.destroy();
  salesExpChart=new Chart(c1,{type:'bar',data:{labels:months,datasets:[{label:'Sales',data:sD,backgroundColor:'rgba(34,197,94,0.7)',borderRadius:4},{label:'Expenses',data:eD,backgroundColor:'rgba(239,68,68,0.7)',borderRadius:4}]},options:{responsive:true,plugins:{legend:{labels:{color:'#8494b0'}}},scales:{x:{ticks:{color:'#8494b0'},grid:{color:'#2a3348'}},y:{ticks:{color:'#8494b0'},grid:{color:'#2a3348'}}}}});
  const catMap={};DB.expenses.forEach(e=>{catMap[e.category]=(catMap[e.category]||0)+Number(e.amount||0);});
  const c2=document.getElementById('expensePieChart');if(!c2)return;
  if(expPieChart)expPieChart.destroy();
  expPieChart=new Chart(c2,{type:'doughnut',data:{labels:Object.keys(catMap),datasets:[{data:Object.values(catMap),backgroundColor:['#3d7eff','#22c55e','#f97316','#eab308','#ef4444','#a78bfa','#06b6d4','#f43f5e']}]},options:{responsive:true,plugins:{legend:{labels:{color:'#8494b0'}}}}});
}

// CUSTOMER AUTOCOMPLETE
function onCustInput(){
  const input=document.getElementById('inv_customer_input');
  const dropdown=document.getElementById('custDropdown');
  const hint=document.getElementById('custNewHint');
  const hintText=document.getElementById('custNewHintText');
  const val=input.value.trim();
  document.getElementById('inv_customer_id').value='';
  const badge=document.getElementById('custSelectedBadge');
  if(badge)badge.style.display='none';
  const matches=DB.customers.filter(c=>c.name.toLowerCase().includes(val.toLowerCase())||(c.phone&&c.phone.includes(val)));
  if(val===''){
    dropdown.innerHTML=DB.customers.length===0?`<div class="cust-option" style="color:var(--text2);cursor:default">No customers yet — type a name to add one</div>`:DB.customers.map(c=>custOptionHTML(c)).join('');
    dropdown.classList.remove('hidden');hint.classList.add('hidden');return;
  }
  if(matches.length>0){dropdown.innerHTML=matches.map(c=>custOptionHTML(c)).join('');dropdown.classList.remove('hidden');}
  else{dropdown.classList.add('hidden');}
  const exact=DB.customers.find(c=>c.name.toLowerCase()===val.toLowerCase());
  if(!exact){hintText.textContent=`"${val}" not found.`;hint.classList.remove('hidden');}
  else hint.classList.add('hidden');
}
function custOptionHTML(c){
  const safe=c.name.replace(/\\/g,'\\\\').replace(/'/g,"\\'");
  return `<div class="cust-option" onclick="selectCustomer('${c.id}','${safe}')"><span class="cust-name">👤 ${c.name}</span><span class="cust-phone">${c.phone||''}</span></div>`;
}
function selectCustomer(id,name){
  document.getElementById('inv_customer_id').value=id;
  document.getElementById('inv_customer_input').value=name;
  document.getElementById('custDropdown').classList.add('hidden');
  document.getElementById('custNewHint').classList.add('hidden');
  let badge=document.getElementById('custSelectedBadge');
  if(!badge){badge=document.createElement('div');badge.id='custSelectedBadge';badge.className='cust-selected-badge';document.getElementById('custAutoWrap').after(badge);}
  badge.innerHTML=`✅ ${name} <button onclick="clearCustSelection()" title="Change">✕</button>`;
  badge.style.display='inline-flex';
}
function clearCustSelection(){
  document.getElementById('inv_customer_id').value='';
  document.getElementById('inv_customer_input').value='';
  const b=document.getElementById('custSelectedBadge');if(b)b.style.display='none';
  document.getElementById('custNewHint').classList.add('hidden');
  document.getElementById('inv_customer_input').focus();
}
function quickAddCustomer(){
  const name=document.getElementById('inv_customer_input').value.trim();
  if(!name)return toast('Enter a customer name first','error');
  const nc={id:uid(),name,phone:'',whatsapp:'',email:'',gstin:'',address:'',createdAt:new Date().toISOString()};
  DB.customers.push(nc);saveDB();
  selectCustomer(nc.id,nc.name);
  document.getElementById('custNewHint').classList.add('hidden');
  document.getElementById('custDropdown').classList.add('hidden');
  toast(`Customer "${name}" added & selected ✓`,'success');
}
document.addEventListener('click',e=>{
  const wrap=document.getElementById('custAutoWrap');
  if(wrap&&!wrap.contains(e.target))document.getElementById('custDropdown')?.classList.add('hidden');
});

// INVOICES
function renderInvoices(filter=''){
  const tbody=document.getElementById('invoicesTable');
  const rows=DB.invoices.filter(i=>!filter||i.number?.toLowerCase().includes(filter)||DB.customers.find(c=>c.id===i.customerId)?.name?.toLowerCase().includes(filter)).reverse();
  if(!rows.length){tbody.innerHTML='<tr><td colspan="6" class="empty-cell">No invoices found.</td></tr>';return;}
  tbody.innerHTML=rows.map(inv=>{const c=DB.customers.find(x=>x.id===inv.customerId);return`<tr><td style="font-family:var(--mono);font-weight:600">${inv.number}</td><td>${c?c.name:'—'}</td><td>${fmtDate(inv.date)}</td><td style="font-family:var(--mono);font-weight:600">${fmtCurrency(inv.total)}</td><td><span class="badge badge-${inv.status}">${inv.status}</span></td><td><button class="btn-icon" onclick="previewInvoice('${inv.id}')">👁️</button><button class="btn-icon" onclick="editInvoice('${inv.id}')">✏️</button><button class="btn-icon" onclick="sendReminder('${inv.id}')">🔔</button><button class="btn-icon" onclick="deleteRecord('invoices','${inv.id}')">🗑️</button></td></tr>`;}).join('');
}
function openNewInvoice(){
  document.getElementById('invoiceModalTitle').textContent='New Invoice';
  document.getElementById('inv_number').value='INV-'+String(DB.invoiceCounter).padStart(4,'0');
  document.getElementById('inv_date').value=today();
  document.getElementById('inv_due').value='';
  document.getElementById('inv_status').value='pending';
  document.getElementById('inv_notes').value='';
  document.getElementById('inv_customer_id').value='';
  document.getElementById('inv_customer_input').value='';
  document.getElementById('custDropdown').classList.add('hidden');
  document.getElementById('custNewHint').classList.add('hidden');
  const badge=document.getElementById('custSelectedBadge');if(badge)badge.style.display='none';
  document.getElementById('invoiceItems').innerHTML='';
  window._editingInvoiceId=null;
  addInvoiceItem();calcInvoiceTotals();openModal('invoiceModal');
}
function addInvoiceItem(productId='',qty=1,price='',gst=18){
  const container=document.getElementById('invoiceItems');
  const opts=DB.products.map(p=>`<option value="${p.id}" data-price="${p.salePrice}" data-gst="${p.gst}">${p.name}</option>`).join('');
  const row=document.createElement('div');row.className='invoice-item-row';
  row.innerHTML=`<select class="item-product" onchange="onProductSelect(this)"><option value="">Select product</option>${opts}</select><input type="number" class="qty-input" value="${qty}" min="1" oninput="calcInvoiceTotals()"><input type="number" class="price-input" value="${price}" placeholder="Price" min="0" oninput="calcInvoiceTotals()"><input type="number" class="gst-input" value="${gst}" min="0" oninput="calcInvoiceTotals()"><div class="total-display">₹0</div><button class="btn-icon" onclick="this.closest('.invoice-item-row').remove();calcInvoiceTotals()">✕</button>`;
  container.appendChild(row);
  if(productId){const sel=row.querySelector('.item-product');sel.value=productId;onProductSelect(sel);}
  calcInvoiceTotals();
}
function onProductSelect(sel){const row=sel.closest('.invoice-item-row'),opt=sel.options[sel.selectedIndex];if(opt.value){row.querySelector('.price-input').value=opt.dataset.price||'';row.querySelector('.gst-input').value=opt.dataset.gst||18;calcInvoiceTotals();}}
function calcInvoiceTotals(){
  let sub=0,gt=0;
  document.querySelectorAll('.invoice-item-row').forEach(row=>{const qty=Number(row.querySelector('.qty-input')?.value)||0,price=Number(row.querySelector('.price-input')?.value)||0,gst=Number(row.querySelector('.gst-input')?.value)||0,base=qty*price,ga=base*(gst/100);sub+=base;gt+=ga;const d=row.querySelector('.total-display');if(d)d.textContent=fmtCurrency(base+ga);});
  document.getElementById('calcSubtotal').textContent=fmtCurrency(sub);
  document.getElementById('calcGST').textContent=fmtCurrency(gt);
  document.getElementById('calcTotal').textContent=fmtCurrency(sub+gt);
}
function saveInvoice(){
  const customerId=document.getElementById('inv_customer_id').value;
  const customerName=document.getElementById('inv_customer_input').value.trim();
  if(!customerId&&!customerName)return toast('Please select or enter a customer','error');
  let resolvedId=customerId;
  if(!resolvedId&&customerName){
    const existing=DB.customers.find(c=>c.name.toLowerCase()===customerName.toLowerCase());
    if(existing)resolvedId=existing.id;
    else{const nc={id:uid(),name:customerName,phone:'',whatsapp:'',email:'',gstin:'',address:'',createdAt:new Date().toISOString()};DB.customers.push(nc);resolvedId=nc.id;toast(`Customer "${customerName}" saved`,'success');}
  }
  if(!resolvedId)return toast('Could not resolve customer','error');
  const items=[];
  document.querySelectorAll('.invoice-item-row').forEach(row=>{
    const sel=row.querySelector('.item-product'),qty=Number(row.querySelector('.qty-input')?.value)||0,price=Number(row.querySelector('.price-input')?.value)||0,gst=Number(row.querySelector('.gst-input')?.value)||0;
    const productId=sel?.value||'',productName=productId?DB.products.find(p=>p.id===productId)?.name||'Item':'Item';
    if(qty>0&&price>0)items.push({productId,productName,qty,price,gst});
  });
  if(!items.length)return toast('Add at least one item','error');
  const subtotal=items.reduce((s,i)=>s+i.qty*i.price,0),gstAmt=items.reduce((s,i)=>s+i.qty*i.price*(i.gst/100),0),total=subtotal+gstAmt;
  const date=document.getElementById('inv_date').value,due=document.getElementById('inv_due').value,status=document.getElementById('inv_status').value,notes=document.getElementById('inv_notes').value;
  if(window._editingInvoiceId){
    const idx=DB.invoices.findIndex(i=>i.id===window._editingInvoiceId);
    if(idx>-1)DB.invoices[idx]={...DB.invoices[idx],customerId:resolvedId,date,due,status,notes,items,subtotal,gstAmt,total};
    toast('Invoice updated ✓','success');
  }else{
    const inv={id:uid(),number:'INV-'+String(DB.invoiceCounter).padStart(4,'0'),customerId:resolvedId,date,due,status,notes,items,subtotal,gstAmt,total,createdAt:new Date().toISOString()};
    DB.invoices.push(inv);DB.invoiceCounter++;
    items.forEach(item=>{if(item.productId){const p=DB.products.find(x=>x.id===item.productId);if(p)p.stock=Math.max(0,Number(p.stock||0)-item.qty);}});
    addLedgerEntry('Sales Revenue','income',total,`Invoice ${inv.number}`,date);
    toast('Invoice created ✓','success');
  }
  saveDB();closeModal('invoiceModal');renderInvoices();refreshDashboard();
}
function editInvoice(id){
  const inv=DB.invoices.find(i=>i.id===id);if(!inv)return;
  window._editingInvoiceId=id;
  document.getElementById('invoiceModalTitle').textContent='Edit Invoice';
  document.getElementById('inv_number').value=inv.number;
  document.getElementById('inv_date').value=inv.date||today();
  document.getElementById('inv_due').value=inv.due||'';
  document.getElementById('inv_status').value=inv.status||'pending';
  document.getElementById('inv_notes').value=inv.notes||'';
  const cust=DB.customers.find(c=>c.id===inv.customerId);
  document.getElementById('inv_customer_id').value=inv.customerId||'';
  document.getElementById('inv_customer_input').value=cust?cust.name:'';
  document.getElementById('custDropdown').classList.add('hidden');
  document.getElementById('custNewHint').classList.add('hidden');
  if(cust){let b=document.getElementById('custSelectedBadge');if(!b){b=document.createElement('div');b.id='custSelectedBadge';b.className='cust-selected-badge';document.getElementById('custAutoWrap').after(b);}b.innerHTML=`✅ ${cust.name} <button onclick="clearCustSelection()" title="Change">✕</button>`;b.style.display='inline-flex';}
  document.getElementById('invoiceItems').innerHTML='';
  (inv.items||[]).forEach(i=>addInvoiceItem(i.productId,i.qty,i.price,i.gst));
  calcInvoiceTotals();openModal('invoiceModal');
}
function previewInvoice(id){
  const inv=DB.invoices.find(i=>i.id===id);if(!inv)return;
  const cust=DB.customers.find(c=>c.id===inv.customerId),biz=DB.settings;
  const sz=biz.printerSize||'A4',isThermal=sz.startsWith('thermal'),w=isThermal?(sz==='thermal2'?'200px':'280px'):'100%';
  const itemsHTML=(inv.items||[]).map(i=>`<tr><td>${i.productName}</td><td>${i.qty}</td><td>${fmtCurrency(i.price)}</td><td>${i.gst}%</td><td>${fmtCurrency(i.qty*i.price*(1+i.gst/100))}</td></tr>`).join('');
  document.getElementById('printPreviewBody').innerHTML=`<div class="print-invoice" style="max-width:${w};${isThermal?'font-size:11px;':''}"><div class="inv-header"><div><div class="biz-name">${biz.bizName||'My Business'}</div><div style="font-size:0.75rem;color:#555">${biz.bizGST?'GSTIN: '+biz.bizGST:''}</div><div style="font-size:0.75rem;color:#555">${biz.bizPhone||''}</div><div style="font-size:0.75rem;color:#555">${biz.bizAddress||''}</div></div><div><div class="inv-title">TAX INVOICE</div><div class="inv-meta">Invoice #: <strong>${inv.number}</strong></div><div class="inv-meta">Date: ${fmtDate(inv.date)}</div>${inv.due?`<div class="inv-meta">Due: ${fmtDate(inv.due)}</div>`:''}</div></div><hr><div style="margin-bottom:1rem"><div style="font-size:0.7rem;font-weight:700;color:#888;text-transform:uppercase">Bill To</div><div style="font-weight:700">${cust?.name||'Customer'}</div><div style="font-size:0.8rem;color:#555">${cust?.phone||''}</div>${cust?.gstin?`<div style="font-size:0.8rem;color:#555">GSTIN: ${cust.gstin}</div>`:''}<div style="font-size:0.8rem;color:#555">${cust?.address||''}</div></div><table><thead><tr><th>Item</th><th>Qty</th><th>Rate</th><th>GST</th><th>Amt</th></tr></thead><tbody>${itemsHTML}</tbody></table><div class="totals" style="margin-top:1rem"><div style="font-size:0.85rem;color:#555">Subtotal: ${fmtCurrency(inv.subtotal)}</div><div style="font-size:0.85rem;color:#555">GST: ${fmtCurrency(inv.gstAmt)}</div><div class="grand-total">Total: ${fmtCurrency(inv.total)}</div></div>${inv.notes?`<hr><div style="font-size:0.8rem;color:#555"><strong>Notes:</strong> ${inv.notes}</div>`:''}</div>`;
  openModal('printModal');
}

// CUSTOMERS
function renderCustomers(filter=''){
  const tbody=document.getElementById('customersTable');
  const rows=DB.customers.filter(c=>!filter||c.name.toLowerCase().includes(filter));
  if(!rows.length){tbody.innerHTML='<tr><td colspan="5" class="empty-cell">No customers.</td></tr>';return;}
  tbody.innerHTML=rows.map(c=>{const tot=DB.invoices.filter(i=>i.customerId===c.id).reduce((s,i)=>s+Number(i.total||0),0);return`<tr><td style="font-weight:600">${c.name}</td><td>${c.phone||'—'}</td><td style="font-family:var(--mono);font-size:0.8rem">${c.gstin||'—'}</td><td style="font-family:var(--mono);font-weight:600">${fmtCurrency(tot)}</td><td><button class="btn-icon" onclick="editCustomer('${c.id}')">✏️</button><button class="btn-icon" onclick="sendReminderByCustomer('${c.id}','whatsapp')">🔔</button><button class="btn-icon" onclick="deleteRecord('customers','${c.id}')">🗑️</button></td></tr>`;}).join('');
}
function saveCustomer(){
  const id=document.getElementById('cust_id').value,name=document.getElementById('cust_name').value.trim();
  if(!name)return toast('Name required','error');
  const data={name,phone:document.getElementById('cust_phone').value,whatsapp:document.getElementById('cust_whatsapp').value,email:document.getElementById('cust_email').value,gstin:document.getElementById('cust_gstin').value,address:document.getElementById('cust_address').value};
  if(id){const idx=DB.customers.findIndex(c=>c.id===id);if(idx>-1){DB.customers[idx]={...DB.customers[idx],...data};toast('Updated ✓','success');}}
  else{DB.customers.push({id:uid(),...data,createdAt:new Date().toISOString()});toast('Customer added ✓','success');}
  saveDB();closeModal('customerModal');renderCustomers();
  document.getElementById('cust_id').value='';
  ['cust_name','cust_phone','cust_whatsapp','cust_email','cust_gstin','cust_address'].forEach(f=>document.getElementById(f).value='');
}
function editCustomer(id){
  const c=DB.customers.find(c=>c.id===id);if(!c)return;
  document.getElementById('cust_id').value=c.id;
  ['name','phone','whatsapp','email','gstin','address'].forEach(f=>{const el=document.getElementById('cust_'+f);if(el)el.value=c[f]||'';});
  openModal('customerModal');
}

// SUPPLIERS
function renderSuppliers(filter=''){
  const tbody=document.getElementById('suppliersTable');
  const rows=DB.suppliers.filter(s=>!filter||s.name.toLowerCase().includes(filter));
  if(!rows.length){tbody.innerHTML='<tr><td colspan="4" class="empty-cell">No suppliers.</td></tr>';return;}
  tbody.innerHTML=rows.map(s=>`<tr><td style="font-weight:600">${s.name}</td><td>${s.phone||'—'}</td><td style="font-family:var(--mono);font-size:0.8rem">${s.gstin||'—'}</td><td><button class="btn-icon" onclick="editSupplier('${s.id}')">✏️</button><button class="btn-icon" onclick="deleteRecord('suppliers','${s.id}')">🗑️</button></td></tr>`).join('');
}
function saveSupplier(){
  const id=document.getElementById('supp_id').value,name=document.getElementById('supp_name').value.trim();
  if(!name)return toast('Name required','error');
  const data={name,phone:document.getElementById('supp_phone').value,email:document.getElementById('supp_email').value,gstin:document.getElementById('supp_gstin').value,address:document.getElementById('supp_address').value};
  if(id){const idx=DB.suppliers.findIndex(s=>s.id===id);if(idx>-1){DB.suppliers[idx]={...DB.suppliers[idx],...data};toast('Updated ✓','success');}}
  else{DB.suppliers.push({id:uid(),...data,createdAt:new Date().toISOString()});toast('Supplier added ✓','success');}
  saveDB();closeModal('supplierModal');renderSuppliers();
  document.getElementById('supp_id').value='';
  ['supp_name','supp_phone','supp_email','supp_gstin','supp_address'].forEach(f=>document.getElementById(f).value='');
}
function editSupplier(id){
  const s=DB.suppliers.find(s=>s.id===id);if(!s)return;
  document.getElementById('supp_id').value=s.id;
  ['name','phone','email','gstin','address'].forEach(f=>{const el=document.getElementById('supp_'+f);if(el)el.value=s[f]||'';});
  openModal('supplierModal');
}

// PRODUCTS
function renderProducts(filter=''){
  const tbody=document.getElementById('productsTable');
  const rows=DB.products.filter(p=>!filter||p.name.toLowerCase().includes(filter)||p.barcode?.includes(filter));
  if(!rows.length){tbody.innerHTML='<tr><td colspan="7" class="empty-cell">No products.</td></tr>';return;}
  tbody.innerHTML=rows.map(p=>{const sc=Number(p.stock)<=Number(p.lowStockAlert||5)?'color:var(--red);font-weight:700':'';return`<tr><td style="font-weight:600">${p.name}</td><td style="font-family:var(--mono);font-size:0.8rem">${p.hsn||'—'}</td><td style="font-family:var(--mono);font-size:0.8rem">${p.barcode||'—'}</td><td style="font-family:var(--mono)">${fmtCurrency(p.salePrice)}</td><td style="${sc}">${p.stock||0} ${p.unit||'pcs'}</td><td>${p.gst||0}%</td><td><button class="btn-icon" onclick="editProduct('${p.id}')">✏️</button><button class="btn-icon" onclick="generateProductBarcode('${p.id}')">🔲</button><button class="btn-icon" onclick="deleteRecord('products','${p.id}')">🗑️</button></td></tr>`;}).join('');
}
function saveProduct(){
  const id=document.getElementById('prod_id').value,name=document.getElementById('prod_name').value.trim();
  if(!name)return toast('Name required','error');
  const data={name,hsn:document.getElementById('prod_hsn').value,barcode:document.getElementById('prod_barcode').value,gst:document.getElementById('prod_gst').value,purchasePrice:document.getElementById('prod_purchase').value,salePrice:document.getElementById('prod_sale').value,stock:document.getElementById('prod_stock').value||0,lowStockAlert:document.getElementById('prod_lowstock').value||5,unit:document.getElementById('prod_unit').value||'pcs'};
  if(id){const idx=DB.products.findIndex(p=>p.id===id);if(idx>-1){DB.products[idx]={...DB.products[idx],...data};toast('Updated ✓','success');}}
  else{DB.products.push({id:uid(),...data,createdAt:new Date().toISOString()});toast('Product added ✓','success');}
  saveDB();closeModal('productModal');renderProducts();
  document.getElementById('prod_id').value='';
  ['prod_name','prod_hsn','prod_barcode','prod_purchase','prod_sale','prod_stock','prod_lowstock','prod_unit'].forEach(f=>document.getElementById(f).value='');
}
function editProduct(id){
  const p=DB.products.find(p=>p.id===id);if(!p)return;
  document.getElementById('prod_id').value=p.id;
  document.getElementById('prod_name').value=p.name||'';document.getElementById('prod_hsn').value=p.hsn||'';document.getElementById('prod_barcode').value=p.barcode||'';document.getElementById('prod_gst').value=p.gst||'18';document.getElementById('prod_purchase').value=p.purchasePrice||'';document.getElementById('prod_sale').value=p.salePrice||'';document.getElementById('prod_stock').value=p.stock||'';document.getElementById('prod_lowstock').value=p.lowStockAlert||'';document.getElementById('prod_unit').value=p.unit||'';
  openModal('productModal');
}
function generateProductBarcode(id){
  const p=DB.products.find(x=>x.id===id);if(!p)return;
  showPage('barcode');
  setTimeout(()=>{switchBarcodeTab('generate');document.getElementById('bcProduct').value=id;onBcProductSelect();},200);
}

// EXPENSES
function renderExpenses(filter=''){
  const tbody=document.getElementById('expensesTable');
  const rows=DB.expenses.filter(e=>!filter||e.category?.toLowerCase().includes(filter)||e.description?.toLowerCase().includes(filter)).reverse();
  if(!rows.length){tbody.innerHTML='<tr><td colspan="6" class="empty-cell">No expenses.</td></tr>';return;}
  tbody.innerHTML=rows.map(e=>`<tr><td>${fmtDate(e.date)}</td><td><span class="badge" style="background:rgba(99,102,241,0.15);color:#818cf8">${e.category}</span></td><td>${e.description||'—'}</td><td style="font-family:var(--mono);font-weight:600;color:var(--red)">${fmtCurrency(e.amount)}</td><td style="font-size:0.8rem">${e.mode||'—'}</td><td><button class="btn-icon" onclick="editExpense('${e.id}')">✏️</button><button class="btn-icon" onclick="deleteRecord('expenses','${e.id}')">🗑️</button></td></tr>`).join('');
}
function saveExpense(){
  const id=document.getElementById('exp_id').value,amount=document.getElementById('exp_amount').value;
  if(!amount||Number(amount)<=0)return toast('Enter valid amount','error');
  const data={date:document.getElementById('exp_date').value||today(),category:document.getElementById('exp_category').value,description:document.getElementById('exp_desc').value,amount:Number(amount),mode:document.getElementById('exp_mode').value};
  if(id){const idx=DB.expenses.findIndex(e=>e.id===id);if(idx>-1){DB.expenses[idx]={...DB.expenses[idx],...data};toast('Updated ✓','success');}}
  else{DB.expenses.push({id:uid(),...data,createdAt:new Date().toISOString()});addLedgerEntry(data.category,'expense',data.amount,data.description||data.category,data.date);toast('Expense added ✓','success');}
  saveDB();closeModal('expenseModal');renderExpenses();
  document.getElementById('exp_id').value='';['exp_desc','exp_amount'].forEach(f=>document.getElementById(f).value='');document.getElementById('exp_date').value=today();
}
function editExpense(id){
  const e=DB.expenses.find(e=>e.id===id);if(!e)return;
  document.getElementById('exp_id').value=e.id;document.getElementById('exp_date').value=e.date||today();document.getElementById('exp_category').value=e.category||'Other';document.getElementById('exp_desc').value=e.description||'';document.getElementById('exp_amount').value=e.amount||'';document.getElementById('exp_mode').value=e.mode||'Cash';
  openModal('expenseModal');
}

// ORDERS
function renderOrders(filter=''){
  const tbody=document.getElementById('ordersTable');
  const rows=DB.orders.filter(o=>!filter||o.number?.toLowerCase().includes(filter)).reverse();
  if(!rows.length){tbody.innerHTML='<tr><td colspan="7" class="empty-cell">No orders.</td></tr>';return;}
  tbody.innerHTML=rows.map(o=>{const party=o.type==='sale'?DB.customers.find(c=>c.id===o.partyId):DB.suppliers.find(s=>s.id===o.partyId);return`<tr><td style="font-family:var(--mono);font-weight:600">${o.number}</td><td><span class="badge" style="background:rgba(61,126,255,0.15);color:#5b93ff">${o.type==='sale'?'Sales':'Purchase'}</span></td><td>${party?party.name:'—'}</td><td>${fmtDate(o.date)}</td><td style="font-family:var(--mono);font-weight:600">${fmtCurrency(o.total)}</td><td><span class="badge badge-${o.status}">${o.status}</span></td><td><button class="btn-icon" onclick="editOrder('${o.id}')">✏️</button><button class="btn-icon" onclick="convertOrderToInvoiceDirect('${o.id}')" title="To Invoice">🧾</button><button class="btn-icon" onclick="deleteRecord('orders','${o.id}')">🗑️</button></td></tr>`;}).join('');
}
function openNewOrder(){
  document.getElementById('orderModalTitle').textContent='New Order';
  document.getElementById('ord_id').value='';document.getElementById('ord_number').value='ORD-'+String(DB.orderCounter).padStart(4,'0');document.getElementById('ord_date').value=today();document.getElementById('ord_due').value='';document.getElementById('ord_type').value='sale';document.getElementById('ord_status').value='open';document.getElementById('ord_notes').value='';
  populateOrderParty('sale');document.getElementById('orderItems').innerHTML='';addOrderItem();calcOrderTotals();openModal('orderModal');
}
function populateOrderParty(type){
  const list=type==='sale'?DB.customers:DB.suppliers;
  document.getElementById('ord_party').innerHTML='<option value="">Select Party</option>'+list.map(p=>`<option value="${p.id}">${p.name}</option>`).join('');
}
function addOrderItem(){
  const container=document.getElementById('orderItems');
  const opts=DB.products.map(p=>`<option value="${p.id}" data-price="${p.salePrice}" data-gst="${p.gst}">${p.name}</option>`).join('');
  const row=document.createElement('div');row.className='invoice-item-row';
  row.innerHTML=`<select class="item-product" onchange="onOrderProductSelect(this)"><option value="">Select product</option>${opts}</select><input type="number" class="qty-input" value="1" min="1" oninput="calcOrderTotals()"><input type="number" class="price-input" placeholder="Price" min="0" oninput="calcOrderTotals()"><input type="number" class="gst-input" value="18" min="0" oninput="calcOrderTotals()"><div class="total-display">₹0</div><button class="btn-icon" onclick="this.closest('.invoice-item-row').remove();calcOrderTotals()">✕</button>`;
  container.appendChild(row);calcOrderTotals();
}
function onOrderProductSelect(sel){const row=sel.closest('.invoice-item-row'),opt=sel.options[sel.selectedIndex];if(opt.value){row.querySelector('.price-input').value=opt.dataset.price||'';row.querySelector('.gst-input').value=opt.dataset.gst||18;calcOrderTotals();}}
function calcOrderTotals(){
  let sub=0,gt=0;
  document.querySelectorAll('#orderItems .invoice-item-row').forEach(row=>{const qty=Number(row.querySelector('.qty-input')?.value)||0,price=Number(row.querySelector('.price-input')?.value)||0,gst=Number(row.querySelector('.gst-input')?.value)||0,base=qty*price,ga=base*(gst/100);sub+=base;gt+=ga;const d=row.querySelector('.total-display');if(d)d.textContent=fmtCurrency(base+ga);});
  document.getElementById('ordCalcSubtotal').textContent=fmtCurrency(sub);document.getElementById('ordCalcGST').textContent=fmtCurrency(gt);document.getElementById('ordCalcTotal').textContent=fmtCurrency(sub+gt);
}
function saveOrder(){
  const partyId=document.getElementById('ord_party').value;
  if(!partyId)return toast('Select a party','error');
  const items=[];
  document.querySelectorAll('#orderItems .invoice-item-row').forEach(row=>{const sel=row.querySelector('.item-product'),qty=Number(row.querySelector('.qty-input')?.value)||0,price=Number(row.querySelector('.price-input')?.value)||0,gst=Number(row.querySelector('.gst-input')?.value)||0,productId=sel?.value||'',productName=productId?DB.products.find(p=>p.id===productId)?.name||'Item':'Item';if(qty>0&&price>0)items.push({productId,productName,qty,price,gst});});
  if(!items.length)return toast('Add at least one item','error');
  const subtotal=items.reduce((s,i)=>s+i.qty*i.price,0),gstAmt=items.reduce((s,i)=>s+i.qty*i.price*(i.gst/100),0),total=subtotal+gstAmt;
  const editId=document.getElementById('ord_id').value;
  const data={partyId,type:document.getElementById('ord_type').value,date:document.getElementById('ord_date').value,due:document.getElementById('ord_due').value,status:document.getElementById('ord_status').value,notes:document.getElementById('ord_notes').value,items,subtotal,gstAmt,total};
  if(editId){const idx=DB.orders.findIndex(o=>o.id===editId);if(idx>-1){DB.orders[idx]={...DB.orders[idx],...data};toast('Order updated ✓','success');}}
  else{DB.orders.push({id:uid(),number:'ORD-'+String(DB.orderCounter).padStart(4,'0'),...data,createdAt:new Date().toISOString()});DB.orderCounter++;toast('Order saved ✓','success');}
  saveDB();closeModal('orderModal');renderOrders();
}
function editOrder(id){
  const o=DB.orders.find(x=>x.id===id);if(!o)return;
  document.getElementById('ord_id').value=o.id;document.getElementById('orderModalTitle').textContent='Edit Order';document.getElementById('ord_number').value=o.number;document.getElementById('ord_date').value=o.date||today();document.getElementById('ord_due').value=o.due||'';document.getElementById('ord_type').value=o.type||'sale';document.getElementById('ord_status').value=o.status||'open';document.getElementById('ord_notes').value=o.notes||'';
  populateOrderParty(o.type||'sale');document.getElementById('ord_party').value=o.partyId||'';document.getElementById('orderItems').innerHTML='';
  (o.items||[]).forEach(i=>{addOrderItem();const rows=document.querySelectorAll('#orderItems .invoice-item-row');const row=rows[rows.length-1];row.querySelector('.item-product').value=i.productId||'';row.querySelector('.qty-input').value=i.qty;row.querySelector('.price-input').value=i.price;row.querySelector('.gst-input').value=i.gst;});
  calcOrderTotals();openModal('orderModal');
}
function convertOrderToInvoice(){const id=document.getElementById('ord_id').value;if(id)convertOrderToInvoiceDirect(id);}
function convertOrderToInvoiceDirect(ordId){
  const o=DB.orders.find(x=>x.id===ordId);if(!o||o.type!=='sale')return toast('Only sales orders can convert','error');
  const inv={id:uid(),number:'INV-'+String(DB.invoiceCounter).padStart(4,'0'),customerId:o.partyId,date:today(),due:o.due,status:'pending',notes:o.notes,items:o.items,subtotal:o.subtotal,gstAmt:o.gstAmt,total:o.total,createdAt:new Date().toISOString()};
  DB.invoices.push(inv);DB.invoiceCounter++;o.status='closed';
  saveDB();closeModal('orderModal');renderOrders();toast(`Invoice ${inv.number} created ✓`,'success');
}

// BARCODE & QR
let codeReader=null,scanStream=null;
function initBarcodeTab(){
  setTimeout(()=>{
    const s=document.getElementById('bcProduct');
    if(s)s.innerHTML='<option value="">-- Select product --</option>'+DB.products.map(p=>`<option value="${p.id}">${p.name}</option>`).join('');
  },100);
}
function switchBarcodeTab(tab){
  document.querySelectorAll('.btab').forEach(t=>t.classList.add('hidden'));
  document.querySelectorAll('.barcode-tabs .tab-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById('btab-'+tab).classList.remove('hidden');
  const idx={'generate':0,'scan-camera':1,'scan-image':2};
  const btns=document.querySelectorAll('.barcode-tabs .tab-btn');
  if(btns[idx[tab]])btns[idx[tab]].classList.add('active');
  if(tab!=='scan-camera')stopCameraScan();
  if(tab==='generate')setTimeout(updateBarcodePreview,200);
}
function onBcProductSelect(){
  const sel=document.getElementById('bcProduct'),p=DB.products.find(x=>x.id===sel.value);
  if(p){document.getElementById('bcValue').value=p.barcode||p.id;document.getElementById('bcLabel').value=p.name;updateBarcodePreview();}
}
function updateBarcodePreview(){
  const type=document.getElementById('bcType')?.value||'CODE128',val=document.getElementById('bcValue')?.value||'',label=document.getElementById('bcLabel')?.value||'';
  const svgEl=document.getElementById('barcodePreviewSvg'),qrDiv=document.getElementById('qrPreviewDiv'),labelDiv=document.getElementById('bcPreviewLabel');
  if(!svgEl||!qrDiv)return;
  if(!val){svgEl.style.display='none';qrDiv.innerHTML='';labelDiv.textContent='';return;}
  if(type==='QR'){svgEl.style.display='none';qrDiv.innerHTML='';try{new QRCode(qrDiv,{text:val,width:200,height:200});}catch(e){}}
  else{svgEl.style.display='block';qrDiv.innerHTML='';try{JsBarcode(svgEl,val,{format:type,displayValue:true,fontSize:14,height:80});}catch(e){svgEl.style.display='none';}}
  labelDiv.textContent=label;
}
function downloadBarcode(){
  const type=document.getElementById('bcType')?.value||'CODE128',label=document.getElementById('bcLabel')?.value||'barcode';
  if(type==='QR'){const canvas=document.querySelector('#qrPreviewDiv canvas');if(!canvas)return toast('Generate QR first','error');const a=document.createElement('a');a.href=canvas.toDataURL('image/png');a.download=label+'_qr.png';a.click();}
  else{const svg=document.getElementById('barcodePreviewSvg');if(!svg||svg.style.display==='none')return toast('Generate barcode first','error');const data=new XMLSerializer().serializeToString(svg);const blob=new Blob([data],{type:'image/svg+xml'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=label+'_barcode.svg';a.click();}
  toast('Downloaded ✓','success');
}
function printBarcode(){const wrap=document.getElementById('barcodePreviewWrap');const w=window.open('','_blank');w.document.write(`<html><body style="display:flex;justify-content:center;padding:2rem">${wrap.innerHTML}</body></html>`);w.document.close();w.print();}
function startCameraScan(){
  if(typeof ZXing==='undefined')return toast('ZXing not loaded','error');
  const video=document.getElementById('scanVideo');
  codeReader=new ZXing.BrowserMultiFormatReader();
  codeReader.decodeFromVideoDevice(null,video,(result,err)=>{
    if(result){const text=result.getText();document.getElementById('scanResultText').textContent='✅ Scanned: '+text;document.getElementById('scanResult').classList.remove('hidden');window._lastScan=text;checkScannedProduct(text);}
  }).then(stream=>{scanStream=stream;});
  document.getElementById('startScanBtn').disabled=true;document.getElementById('stopScanBtn').disabled=false;
}
function stopCameraScan(){
  if(codeReader){codeReader.reset();codeReader=null;}
  if(scanStream){scanStream.getTracks().forEach(t=>t.stop());scanStream=null;}
  const s=document.getElementById('startScanBtn'),st=document.getElementById('stopScanBtn');
  if(s)s.disabled=false;if(st)st.disabled=true;
}
function scanFromImage(event){
  const file=event.target.files[0];if(!file)return;
  const img=new Image();
  img.onload=()=>{
    const canvas=document.getElementById('scanCanvas');canvas.width=img.width;canvas.height=img.height;canvas.getContext('2d').drawImage(img,0,0);
    if(typeof ZXing==='undefined')return toast('ZXing not loaded','error');
    const reader=new ZXing.BrowserMultiFormatReader();
    reader.decodeFromCanvas(canvas).then(result=>{const text=result.getText();document.getElementById('scanImageResultText').textContent='✅ Scanned: '+text;document.getElementById('scanImageResult').classList.remove('hidden');window._lastImageScan=text;checkScannedProduct(text);}).catch(()=>toast('No barcode found in image','error'));
  };
  img.src=URL.createObjectURL(file);
}
function checkScannedProduct(code){const prod=DB.products.find(p=>p.barcode===code);if(prod)toast(`Product: ${prod.name} (₹${prod.salePrice})`,'success');}
function openBarcodeScanner(){closeModal('invoiceModal');showPage('barcode');setTimeout(()=>switchBarcodeTab('scan-camera'),300);window._scanReturnToInvoice=true;}
function addScannedToInvoice(){const code=window._lastScan;if(!code)return;const prod=DB.products.find(p=>p.barcode===code);if(prod){if(window._scanReturnToInvoice){openNewInvoice();addInvoiceItem(prod.id,1,prod.salePrice,prod.gst);window._scanReturnToInvoice=false;}else{addInvoiceItem(prod.id,1,prod.salePrice,prod.gst);toast('Added to invoice','success');}}else toast('Product not found for this barcode','error');}
function addScannedImageToInvoice(){const code=window._lastImageScan;if(!code)return;const prod=DB.products.find(p=>p.barcode===code);if(prod){addInvoiceItem(prod.id,1,prod.salePrice,prod.gst);toast('Added: '+prod.name,'success');}else toast('Product not found','error');}

// ACCOUNTING
function addLedgerEntry(accountName,type,amount,description,date){
  DB.ledgerEntries.push({id:uid(),accountName,type,amount:Number(amount||0),description,date:date||today(),createdAt:new Date().toISOString()});
}
function renderAccounts(){
  const tbody=document.getElementById('accountsTable');
  if(!DB.accounts.length){tbody.innerHTML='<tr><td colspan="5" class="empty-cell">No accounts yet.</td></tr>';return;}
  tbody.innerHTML=DB.accounts.map(a=>{
    const entries=DB.ledgerEntries.filter(e=>e.accountName===a.name);
    const balance=Number(a.openingBalance||0)+(a.type==='income'||a.type==='asset'?1:-1)*entries.reduce((s,e)=>s+e.amount,0);
    return`<tr><td style="font-family:var(--mono)">${a.code||'—'}</td><td style="font-weight:600">${a.name}</td><td><span class="badge" style="background:rgba(61,126,255,0.1);color:#5b93ff;text-transform:capitalize">${a.type}</span></td><td style="font-family:var(--mono);font-weight:600">${fmtCurrency(balance)}</td><td><button class="btn-icon" onclick="deleteRecord('accounts','${a.id}')">🗑️</button></td></tr>`;
  }).join('');
}
function saveAccount(){
  const id=document.getElementById('acc_id').value,name=document.getElementById('acc_name').value.trim();
  if(!name)return toast('Name required','error');
  const data={name,code:document.getElementById('acc_code').value,type:document.getElementById('acc_type').value,openingBalance:Number(document.getElementById('acc_balance').value||0)};
  if(id){const idx=DB.accounts.findIndex(a=>a.id===id);if(idx>-1)DB.accounts[idx]={...DB.accounts[idx],...data};}
  else DB.accounts.push({id:uid(),...data,createdAt:new Date().toISOString()});
  saveDB();closeModal('accountModal');renderAccounts();populateLedgerFilter();toast('Account saved ✓','success');
}
function populateLedgerFilter(){
  const sel=document.getElementById('ledgerAccountFilter');if(!sel)return;
  const names=[...new Set(DB.ledgerEntries.map(e=>e.accountName))];
  sel.innerHTML='<option value="">-- Select Account --</option>'+names.map(n=>`<option value="${n}">${n}</option>`).join('');
}
function renderLedger(){
  const accName=document.getElementById('ledgerAccountFilter')?.value,from=document.getElementById('ledgerFrom')?.value,to=document.getElementById('ledgerTo')?.value;
  const tbody=document.getElementById('ledgerTable');
  if(!accName){tbody.innerHTML='<tr><td colspan="5" class="empty-cell">Select an account.</td></tr>';return;}
  let entries=DB.ledgerEntries.filter(e=>e.accountName===accName);
  if(from)entries=entries.filter(e=>e.date>=from);if(to)entries=entries.filter(e=>e.date<=to);
  entries.sort((a,b)=>a.date.localeCompare(b.date));
  let runBal=0;
  tbody.innerHTML=entries.map(e=>{const isInc=e.type==='income',debit=!isInc?e.amount:0,credit=isInc?e.amount:0;runBal+=credit-debit;return`<tr><td>${fmtDate(e.date)}</td><td>${e.description||'—'}</td><td style="color:var(--red);font-family:var(--mono)">${debit?fmtCurrency(debit):''}</td><td style="color:var(--green);font-family:var(--mono)">${credit?fmtCurrency(credit):''}</td><td style="font-family:var(--mono);font-weight:600;color:${runBal>=0?'var(--green)':'var(--red)'}">${fmtCurrency(runBal)}</td></tr>`;}).join('');
  if(!entries.length)tbody.innerHTML='<tr><td colspan="5" class="empty-cell">No entries.</td></tr>';
  document.getElementById('ledgerSummary').textContent=`Closing Balance: ${fmtCurrency(runBal)}`;
}
function switchAccTab(tab){
  document.querySelectorAll('.atab').forEach(t=>t.classList.add('hidden'));
  document.querySelectorAll('.accounting-tabs .tab-btn').forEach(b=>b.classList.remove('active'));
  const el=document.getElementById('atab-'+tab);if(el)el.classList.remove('hidden');
  const idx={'chart':0,'ledger':1,'pl':2,'balance':3},btns=document.querySelectorAll('.accounting-tabs .tab-btn');
  if(btns[idx[tab]])btns[idx[tab]].classList.add('active');
  if(tab==='pl'){const d=new Date();document.getElementById('plFrom').value=`${d.getFullYear()}-01-01`;document.getElementById('plTo').value=today();}
  if(tab==='balance')document.getElementById('bsDate').value=today();
}
function renderPL(){
  const from=document.getElementById('plFrom')?.value,to=document.getElementById('plTo')?.value;
  let invs=DB.invoices,exps=DB.expenses;
  if(from){invs=invs.filter(i=>i.date>=from);exps=exps.filter(e=>e.date>=from);}
  if(to){invs=invs.filter(i=>i.date<=to);exps=exps.filter(e=>e.date<=to);}
  const revenue=invs.reduce((s,i)=>s+Number(i.subtotal||0),0),gstOut=invs.reduce((s,i)=>s+Number(i.gstAmt||0),0),expTotal=exps.reduce((s,e)=>s+Number(e.amount||0),0),profit=revenue-expTotal;
  const catMap={};exps.forEach(e=>{catMap[e.category]=(catMap[e.category]||0)+Number(e.amount||0);});
  document.getElementById('plReport').innerHTML=`<h3 style="margin-bottom:1.5rem;color:var(--text)">📊 Profit & Loss${from?` (${fmtDate(from)} – ${fmtDate(to||today())})`:''}</h3><div style="display:grid;grid-template-columns:1fr 1fr;gap:2rem"><div><div style="font-weight:700;color:var(--green);margin-bottom:0.75rem">INCOME</div><div class="report-row"><span>Sales Revenue</span><span style="font-family:var(--mono)">${fmtCurrency(revenue)}</span></div><div class="report-row"><span>GST Collected</span><span style="font-family:var(--mono)">${fmtCurrency(gstOut)}</span></div><div class="report-row total-row"><span>Total Income</span><span style="font-family:var(--mono)">${fmtCurrency(revenue+gstOut)}</span></div></div><div><div style="font-weight:700;color:var(--red);margin-bottom:0.75rem">EXPENSES</div>${Object.entries(catMap).map(([k,v])=>`<div class="report-row"><span>${k}</span><span style="font-family:var(--mono)">${fmtCurrency(v)}</span></div>`).join('')}<div class="report-row total-row"><span>Total Expenses</span><span style="font-family:var(--mono)">${fmtCurrency(expTotal)}</span></div></div></div><hr style="border-color:var(--border);margin:1.5rem 0"><div class="report-row" style="font-size:1.25rem;font-weight:800"><span>Net Profit / Loss</span><span style="font-family:var(--mono);color:${profit>=0?'var(--green)':'var(--red)'}">${fmtCurrency(profit)}</span></div>`;
}
function renderBalanceSheet(){
  const date=document.getElementById('bsDate')?.value||today();
  const invs=DB.invoices.filter(i=>i.date<=date),exps=DB.expenses.filter(e=>e.date<=date);
  const assets=invs.reduce((s,i)=>s+Number(i.total||0),0),liabilities=exps.reduce((s,e)=>s+Number(e.amount||0),0),equity=assets-liabilities;
  document.getElementById('bsReport').innerHTML=`<h3 style="margin-bottom:1.5rem">⚖️ Balance Sheet as of ${fmtDate(date)}</h3><div style="display:grid;grid-template-columns:1fr 1fr;gap:2rem"><div><div style="font-weight:700;color:var(--accent-light);margin-bottom:0.75rem">ASSETS</div><div class="report-row"><span>Accounts Receivable</span><span style="font-family:var(--mono)">${fmtCurrency(DB.invoices.filter(i=>i.date<=date&&i.status!=='paid').reduce((s,i)=>s+Number(i.total||0),0))}</span></div><div class="report-row"><span>Sales Collected</span><span style="font-family:var(--mono)">${fmtCurrency(DB.invoices.filter(i=>i.date<=date&&i.status==='paid').reduce((s,i)=>s+Number(i.total||0),0))}</span></div><div class="report-row total-row"><span>Total Assets</span><span style="font-family:var(--mono)">${fmtCurrency(assets)}</span></div></div><div><div style="font-weight:700;color:var(--orange);margin-bottom:0.75rem">LIABILITIES & EQUITY</div><div class="report-row"><span>Total Expenses</span><span style="font-family:var(--mono)">${fmtCurrency(liabilities)}</span></div><div class="report-row"><span>Net Equity</span><span style="font-family:var(--mono);color:${equity>=0?'var(--green)':'var(--red)'}">${fmtCurrency(equity)}</span></div><div class="report-row total-row"><span>Total L+E</span><span style="font-family:var(--mono)">${fmtCurrency(liabilities+equity)}</span></div></div></div>`;
}

// REPORTS
let salesTrendInst,topProductsInst;
function renderReports(){
  const rev=DB.invoices.reduce((s,i)=>s+Number(i.total||0),0),exp=DB.expenses.reduce((s,e)=>s+Number(e.amount||0),0),prof=rev-exp;
  document.getElementById('rptRevenue').textContent=fmtCurrency(rev);document.getElementById('rptExpenses').textContent=fmtCurrency(exp);
  const pe=document.getElementById('rptProfit');pe.textContent=fmtCurrency(prof);pe.className=prof>=0?'green':'red';
  document.getElementById('rptGSTCollected').textContent=fmtCurrency(DB.invoices.reduce((s,i)=>s+Number(i.gstAmt||0),0));
  document.getElementById('rptInvoiceCount').textContent=DB.invoices.length;document.getElementById('rptPaidCount').textContent=DB.invoices.filter(i=>i.status==='paid').length;document.getElementById('rptPendingCount').textContent=DB.invoices.filter(i=>i.status!=='paid').length;
  document.getElementById('rptProducts').textContent=DB.products.length;document.getElementById('rptLowStock').textContent=DB.products.filter(p=>Number(p.stock)<=Number(p.lowStockAlert||5)).length;document.getElementById('rptCustomers').textContent=DB.customers.length;document.getElementById('rptSuppliers').textContent=DB.suppliers.length;
  const months=[],sD=[];
  for(let i=5;i>=0;i--){const d=new Date();d.setMonth(d.getMonth()-i);const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;months.push(d.toLocaleDateString('en-IN',{month:'short',year:'2-digit'}));sD.push(DB.invoices.filter(x=>x.date?.startsWith(k)).reduce((s,x)=>s+Number(x.total||0),0));}
  const c3=document.getElementById('salesTrendChart');if(c3){if(salesTrendInst)salesTrendInst.destroy();salesTrendInst=new Chart(c3,{type:'line',data:{labels:months,datasets:[{label:'Sales',data:sD,borderColor:'#3d7eff',backgroundColor:'rgba(61,126,255,0.1)',fill:true,tension:0.4}]},options:{responsive:true,plugins:{legend:{labels:{color:'#8494b0'}}},scales:{x:{ticks:{color:'#8494b0'},grid:{color:'#2a3348'}},y:{ticks:{color:'#8494b0'},grid:{color:'#2a3348'}}}}});}
  const prodRev={};DB.invoices.forEach(inv=>(inv.items||[]).forEach(it=>{if(it.productId)prodRev[it.productId]=(prodRev[it.productId]||0)+it.qty*it.price;}));
  const sorted=Object.entries(prodRev).sort((a,b)=>b[1]-a[1]).slice(0,6);
  const c4=document.getElementById('topProductsChart');if(c4){if(topProductsInst)topProductsInst.destroy();topProductsInst=new Chart(c4,{type:'bar',data:{labels:sorted.map(([id])=>DB.products.find(p=>p.id===id)?.name||id),datasets:[{label:'Revenue',data:sorted.map(([,v])=>v),backgroundColor:'rgba(61,126,255,0.7)',borderRadius:4}]},options:{responsive:true,plugins:{legend:{labels:{color:'#8494b0'}}},scales:{x:{ticks:{color:'#8494b0'},grid:{color:'#2a3348'}},y:{ticks:{color:'#8494b0'},grid:{color:'#2a3348'}}}}});}
}

// REMINDERS
function renderReminders(){
  const tbody=document.getElementById('remindersTable');
  const pending=DB.customers.map(c=>{const invs=DB.invoices.filter(i=>i.customerId===c.id&&(i.status==='pending'||i.status==='overdue'));const total=invs.reduce((s,i)=>s+Number(i.total||0),0);const oldest=invs.sort((a,b)=>a.date?.localeCompare(b.date||''))[0];return{c,total,oldest};}).filter(x=>x.total>0);
  if(!pending.length){tbody.innerHTML='<tr><td colspan="6" class="empty-cell">No pending dues ✓</td></tr>';return;}
  tbody.innerHTML=pending.map(({c,total,oldest})=>`<tr><td style="font-weight:600">${c.name}</td><td>${c.phone||'—'}</td><td>${c.email||'—'}</td><td style="font-family:var(--mono);font-weight:600;color:var(--red)">${fmtCurrency(total)}</td><td>${oldest?fmtDate(oldest.date):'—'}</td><td><button class="btn-icon" onclick="sendReminderByCustomer('${c.id}','whatsapp')" title="WhatsApp">💬</button><button class="btn-icon" onclick="sendReminderByCustomer('${c.id}','sms')" title="SMS">📱</button><button class="btn-icon" onclick="sendReminderByCustomer('${c.id}','email')" title="Email">📧</button></td></tr>`).join('');
}
function sendReminderByCustomer(custId,channel='whatsapp'){
  const c=DB.customers.find(x=>x.id===custId);if(!c)return;
  const invs=DB.invoices.filter(i=>i.customerId===custId&&(i.status==='pending'||i.status==='overdue'));
  const total=invs.reduce((s,i)=>s+Number(i.total||0),0);
  if(!total){toast('No pending dues','error');return;}
  const biz=DB.settings.bizName||'Our Store';
  const msg=`Dear ${c.name}, you have a pending payment of ${fmtCurrency(total)} at ${biz}. Kindly clear the dues at the earliest. Thank you!`;
  if(channel==='whatsapp'){const phone=(c.whatsapp||c.phone||'').replace(/\D/g,'');if(!phone)return toast('No WhatsApp number','error');window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`,'_blank');}
  else if(channel==='email'){if(!c.email)return toast('No email','error');window.open(`mailto:${c.email}?subject=Payment Reminder - ${biz}&body=${encodeURIComponent(msg)}`,'_blank');}
  else if(channel==='sms'){const phone=(c.phone||'').replace(/\D/g,'');if(!phone)return toast('No phone number','error');window.open(`sms:${phone}?body=${encodeURIComponent(msg)}`,'_blank');}
  toast(`Reminder sent via ${channel} ✓`,'success');
}
function sendReminder(invoiceId){
  const inv=DB.invoices.find(i=>i.id===invoiceId);if(!inv)return;
  const c=DB.customers.find(x=>x.id===inv.customerId);if(!c)return;
  const msg=`Dear ${c.name}, reminder for Invoice ${inv.number} — Amount: ${fmtCurrency(inv.total)}. Kindly pay at earliest. – ${DB.settings.bizName||'Our Store'}`;
  const phone=(c.whatsapp||c.phone||'').replace(/\D/g,'');if(!phone)return toast('No number for this customer','error');
  window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`,'_blank');
}
function sendBulkReminders(channel){
  const pending=DB.customers.filter(c=>DB.invoices.some(i=>i.customerId===c.id&&(i.status==='pending'||i.status==='overdue')));
  if(!pending.length)return toast('No pending customers','error');
  pending.forEach(c=>sendReminderByCustomer(c.id,channel));
  toast(`Reminders sent to ${pending.length} customers`,'success');
}

// DELETE
function deleteRecord(col,id){
  if(!confirm('Delete this record? Cannot be undone.'))return;
  DB[col]=DB[col].filter(r=>r.id!==id);saveDB();
  const r={invoices:renderInvoices,customers:renderCustomers,suppliers:renderSuppliers,products:renderProducts,expenses:renderExpenses,orders:renderOrders,accounts:renderAccounts};
  if(r[col])r[col]();refreshDashboard();toast('Deleted ✓','success');
}
function filterList(type){
  const map={invoices:'invoiceSearch',customers:'customerSearch',suppliers:'supplierSearch',products:'productSearch',expenses:'expenseSearch',orders:'orderSearch'};
  const val=document.getElementById(map[type])?.value?.toLowerCase()||'';
  const r={invoices:renderInvoices,customers:renderCustomers,suppliers:renderSuppliers,products:renderProducts,expenses:renderExpenses,orders:renderOrders};
  if(r[type])r[type](val);
}

// SETTINGS
function loadSettings(){
  const s=DB.settings;
  ['bizName','bizGST','bizPhone','bizWhatsApp','bizEmail','bizAddress'].forEach(f=>{const el=document.getElementById(f);if(el)el.value=s[f]||'';});
  const ps=document.getElementById('printerSize');if(ps)ps.value=s.printerSize||'A4';
  const pc=document.getElementById('printerConn');if(pc)pc.value=s.printerConn||'usb';
  document.getElementById('businessBadge').textContent=s.bizName||'My Business';
}
function saveSettings(){
  DB.settings={...DB.settings,bizName:document.getElementById('bizName').value,bizGST:document.getElementById('bizGST').value,bizPhone:document.getElementById('bizPhone').value,bizWhatsApp:document.getElementById('bizWhatsApp').value,bizEmail:document.getElementById('bizEmail').value,bizAddress:document.getElementById('bizAddress').value,printerSize:document.getElementById('printerSize').value,printerConn:document.getElementById('printerConn').value};
  document.getElementById('businessBadge').textContent=DB.settings.bizName||'My Business';
  saveDB();toast('Settings saved ✓','success');
}

// EXPORT / IMPORT
function buildSheetsData(dateFilter=null){
  const filt=(arr,k='date')=>dateFilter?arr.filter(r=>r[k]&&r[k].startsWith(dateFilter)):arr;
  const invRows=filt(DB.invoices).map(i=>{const c=DB.customers.find(x=>x.id===i.customerId);return{'Invoice#':i.number,'Date':i.date,'Customer':c?.name||'','Phone':c?.phone||'','GSTIN':c?.gstin||'','Items':((i.items||[]).map(x=>`${x.productName}(${x.qty})`).join('; ')),'Subtotal':i.subtotal,'GSTAmt':i.gstAmt,'Total':i.total,'Status':i.status,'Notes':i.notes||''};});
  const custRows=DB.customers.map(c=>({'Name':c.name,'Phone':c.phone||'','WhatsApp':c.whatsapp||'','Email':c.email||'','GSTIN':c.gstin||'','Address':c.address||''}));
  const suppRows=DB.suppliers.map(s=>({'Name':s.name,'Phone':s.phone||'','Email':s.email||'','GSTIN':s.gstin||''}));
  const prodRows=DB.products.map(p=>({'Name':p.name,'HSN':p.hsn||'','Barcode':p.barcode||'','GST%':p.gst,'PurchasePrice':p.purchasePrice,'SalePrice':p.salePrice,'Stock':p.stock,'Unit':p.unit}));
  const expRows=filt(DB.expenses).map(e=>({'Date':e.date,'Category':e.category,'Description':e.description||'','Amount':e.amount,'Mode':e.mode||''}));
  const ordRows=filt(DB.orders).map(o=>{const party=(o.type==='sale'?DB.customers:DB.suppliers).find(x=>x.id===o.partyId);return{'Order#':o.number,'Type':o.type,'Party':party?.name||'','Date':o.date,'Total':o.total,'Status':o.status};});
  return{Invoices:invRows,Customers:custRows,Suppliers:suppRows,Products:prodRows,Expenses:expRows,Orders:ordRows};
}
function exportAllSheets(){
  const wb=XLSX.utils.book_new();
  const sheets=buildSheetsData();
  Object.entries(sheets).forEach(([name,rows])=>{if(rows.length)XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),name);});
  const rev=DB.invoices.reduce((s,i)=>s+Number(i.total||0),0),exp=DB.expenses.reduce((s,e)=>s+Number(e.amount||0),0);
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet([{Metric:'Total Revenue',Value:rev},{Metric:'Total Expenses',Value:exp},{Metric:'Net Profit',Value:rev-exp},{Metric:'Total Invoices',Value:DB.invoices.length},{Metric:'Total Customers',Value:DB.customers.length},{Metric:'Export Date',Value:today()}]),'Summary');
  XLSX.writeFile(wb,`VyaparLocal_AllData_${today()}.xlsx`);
  toast('Excel exported ✓','success');
}
function exportDailyCSV(){
  const wb=XLSX.utils.book_new();const sheets=buildSheetsData(today());let hasData=false;
  Object.entries(sheets).forEach(([name,rows])=>{if(rows.length){XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),name);hasData=true;}});
  if(!hasData)return toast('No data for today','error');
  XLSX.writeFile(wb,`VyaparLocal_Daily_${today()}.xlsx`);toast('Daily export done ✓','success');
}
function exportMonthlyCSV(){
  const wb=XLSX.utils.book_new();const sheets=buildSheetsData(thisMonth());let hasData=false;
  Object.entries(sheets).forEach(([name,rows])=>{if(rows.length){XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),name);hasData=true;}});
  if(!hasData)return toast('No data for this month','error');
  XLSX.writeFile(wb,`VyaparLocal_Monthly_${thisMonth()}.xlsx`);toast('Monthly export done ✓','success');
}
function exportAllJSON(){downloadFile(JSON.stringify(DB,null,2),`vyapar_backup_${today()}.json`,'application/json');toast('Backup exported ✓','success');}
function exportLedgerCSV(){const accName=document.getElementById('ledgerAccountFilter')?.value;if(!accName)return toast('Select an account','error');const entries=DB.ledgerEntries.filter(e=>e.accountName===accName);if(!entries.length)return toast('No entries','error');const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(entries),'Ledger');XLSX.writeFile(wb,`Ledger_${accName}_${today()}.xlsx`);}
function exportPLCSV(){const from=document.getElementById('plFrom')?.value,to=document.getElementById('plTo')?.value;let invs=DB.invoices,exps=DB.expenses;if(from){invs=invs.filter(i=>i.date>=from);exps=exps.filter(e=>e.date>=from);}if(to){invs=invs.filter(i=>i.date<=to);exps=exps.filter(e=>e.date<=to);}const rows=[{Item:'Sales Revenue',Amount:invs.reduce((s,i)=>s+Number(i.subtotal||0),0)},{Item:'GST Collected',Amount:invs.reduce((s,i)=>s+Number(i.gstAmt||0),0)},{Item:'Total Expenses',Amount:exps.reduce((s,e)=>s+Number(e.amount||0),0)},{Item:'Net Profit',Amount:invs.reduce((s,i)=>s+Number(i.total||0),0)-exps.reduce((s,e)=>s+Number(e.amount||0),0)}];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),'P&L');XLSX.writeFile(wb,`PL_${from||'all'}_to_${to||today()}.xlsx`);}
function exportBSCSV(){const date=document.getElementById('bsDate')?.value||today();const rows=[{Item:'Receivables',Amount:DB.invoices.filter(i=>i.date<=date&&i.status!=='paid').reduce((s,i)=>s+Number(i.total||0),0)},{Item:'Collected',Amount:DB.invoices.filter(i=>i.date<=date&&i.status==='paid').reduce((s,i)=>s+Number(i.total||0),0)},{Item:'Total Expenses',Amount:DB.expenses.filter(e=>e.date<=date).reduce((s,e)=>s+Number(e.amount||0),0)}];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),'BalanceSheet');XLSX.writeFile(wb,`BalanceSheet_${date}.xlsx`);}
function downloadFile(content,filename,type){const blob=new Blob([content],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);}
function importJSON(event){
  const file=event.target.files[0];if(!file)return;
  const reader=new FileReader();
  reader.onload=e=>{try{const imp=JSON.parse(e.target.result);if(!imp.invoices||!imp.customers)throw new Error('Invalid');if(!confirm('Replace ALL data?'))return;DB={...DB,...imp};saveDB();showPage('dashboard');toast('Imported ✓','success');}catch{toast('Invalid backup file','error');}};
  reader.readAsText(file);event.target.value='';
}
function clearAllData(){
  if(!confirm('CLEAR ALL DATA? Irreversible!'))return;if(!confirm('Absolutely sure?'))return;
  DB={invoices:[],customers:[],suppliers:[],products:[],expenses:[],orders:[],accounts:[],ledgerEntries:[],settings:{bizName:'My Business',bizGST:'',bizPhone:'',bizWhatsApp:'',bizEmail:'',bizAddress:'',printerSize:'A4',printerConn:'usb'},invoiceCounter:1,orderCounter:1,lastSync:null};
  saveDB();showPage('dashboard');toast('All data cleared','success');
}

// EVENTS
document.addEventListener('DOMContentLoaded',()=>{
  loadDB();
  // Register appInit for button click
  window.appInit = function() { refreshDashboard(); loadSettings(); };
  // skipAuth handled by inline onclick skipAuthClick()
  document.querySelectorAll('.nav-item').forEach(btn=>btn.addEventListener('click',()=>showPage(btn.dataset.page)));
  document.getElementById('menuToggle')?.addEventListener('click',()=>document.getElementById('sidebar').classList.toggle('open'));
  document.getElementById('syncBtn')?.addEventListener('click',()=>{if(window.driveReady)syncToDrive();else toast('Connect Google Drive in Settings first','error');});
  document.getElementById('newInvoiceBtn')?.addEventListener('click',openNewInvoice);
  document.getElementById('newOrderBtn')?.addEventListener('click',openNewOrder);
  document.getElementById('newCustomerBtn')?.addEventListener('click',()=>{document.getElementById('cust_id').value='';['cust_name','cust_phone','cust_whatsapp','cust_email','cust_gstin','cust_address'].forEach(f=>{const el=document.getElementById(f);if(el)el.value='';});openModal('customerModal');});
  document.getElementById('newSupplierBtn')?.addEventListener('click',()=>{document.getElementById('supp_id').value='';['supp_name','supp_phone','supp_email','supp_gstin','supp_address'].forEach(f=>{const el=document.getElementById(f);if(el)el.value='';});openModal('supplierModal');});
  document.getElementById('newProductBtn')?.addEventListener('click',()=>{document.getElementById('prod_id').value='';['prod_name','prod_hsn','prod_barcode','prod_purchase','prod_sale','prod_stock','prod_lowstock','prod_unit'].forEach(f=>{const el=document.getElementById(f);if(el)el.value='';});document.getElementById('prod_gst').value='18';openModal('productModal');});
  document.getElementById('newExpenseBtn')?.addEventListener('click',()=>{document.getElementById('exp_id').value='';document.getElementById('exp_date').value=today();['exp_desc','exp_amount'].forEach(f=>{const el=document.getElementById(f);if(el)el.value='';});openModal('expenseModal');});
  document.getElementById('newAccountBtn')?.addEventListener('click',()=>{document.getElementById('acc_id').value='';['acc_code','acc_name','acc_balance'].forEach(f=>{const el=document.getElementById(f);if(el)el.value='';});document.getElementById('acc_type').value='asset';openModal('accountModal');});
  document.getElementById('ord_type')?.addEventListener('change',e=>populateOrderParty(e.target.value));
  document.querySelectorAll('.modal-overlay').forEach(ov=>ov.addEventListener('click',e=>{if(e.target===ov)ov.classList.add('hidden');}));
  document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m=>m.classList.add('hidden'));});
});
