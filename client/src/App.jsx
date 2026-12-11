import { useEffect, useMemo, useState } from 'react'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000'

// JWT: login ke baad token localStorage me, har protected call par Bearer header
const getToken = () => localStorage.getItem('qc_token')
const authHeaders = () => ({
  'Content-Type': 'application/json',
  ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
})

// Visual-only helpers — initials + flat tint for the product image area.
// Prices, stock, names: everything comes from the API, nothing is hardcoded.
const TINTS = ['#FEF3C7', '#E0E7FF', '#FDE68A', '#FECACA', '#DDD6FE', '#D1FAE5', '#FFE4E6']
const TRENDING = ['Milk', 'Salt', 'Atta', 'Oil', 'Maggi', 'Bread']

function initials(name) {
  const words = (name || '').split(' ').filter(Boolean)
  return ((words[0]?.[0] || '?') + (words[1]?.[0] || '')).toUpperCase()
}
function tintFor(name) {
  let h = 0
  for (const c of name || '') h += c.charCodeAt(0)
  return TINTS[h % TINTS.length]
}
function lowestInStock(p) {
  const inStock = (p.prices || []).filter((pr) => pr.in_stock)
  return inStock.length ? Math.min(...inStock.map((pr) => pr.price)) : null
}
function platformPrice(p, platform) {
  return (p.prices || []).find((pr) => pr.platform === platform)
}

export default function App() {
  // view: home | results | compare  (Task 1)
  //       market | mdetail | cart | checkout | orders | vendor | admin | auth  (Task 2)
  const [view, setView] = useState('home')
  const [products, setProducts] = useState([])
  const [mProducts, setMProducts] = useState([])
  const [vendors, setVendors] = useState([])
  const [categories, setCategories] = useState([])
  const [allOrders, setAllOrders] = useState([])
  const [myOrders, setMyOrders] = useState([])
  const [vendorOrders, setVendorOrders] = useState([])
  const [user, setUser] = useState(null)
  const [cart, setCart] = useState([]) // [{product_id, name, price, qty}]
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('default')
  const [inStockOnly, setInStockOnly] = useState(false)
  const [platform, setPlatform] = useState('All')
  const [mCategory, setMCategory] = useState('')
  const [compareId, setCompareId] = useState(null)
  const [mDetailId, setMDetailId] = useState(null)
  const [detailQty, setDetailQty] = useState(1)

  const [address, setAddress] = useState('Talegaon Dabhade, Pune 410506')
  const [payMethod, setPayMethod] = useState('UPI')
  const [orderSuccess, setOrderSuccess] = useState(null)
  const [checkoutMsg, setCheckoutMsg] = useState('')

  const [loginForm, setLoginForm] = useState({ email: 'customer@test.com', password: 'customer123' })
  const [regForm, setRegForm] = useState({ name: '', email: '', password: '', role: 'customer', shop_name: '' })
  const [authMsg, setAuthMsg] = useState('')
  const [regMsg, setRegMsg] = useState('')

  const [newProduct, setNewProduct] = useState({ name: '', price: '', stock: 100, category: 'Grocery' })
  const [editId, setEditId] = useState(null)
  const [editPrice, setEditPrice] = useState('')
  const [editStock, setEditStock] = useState('')

  const isMarketView = !['home', 'results', 'compare'].includes(view)
  const cartCount = cart.reduce((s, c) => s + c.qty, 0)
  const cartTotal = cart.reduce((s, c) => s + c.price * c.qty, 0)
  const myVendor = user?.role === 'vendor' ? vendors.find((v) => v.email === user.email) : null

  // ---- API loaders ----
  const loadProducts = () =>
    fetch(`${API_URL}/api/products`).then((r) => { if (!r.ok) throw new Error('API error'); return r.json() }).then(setProducts)
  const loadMarket = () =>
    fetch(`${API_URL}/api/marketplace/products`).then((r) => r.json()).then(setMProducts).catch(() => {})
  const loadVendors = () =>
    fetch(`${API_URL}/api/vendors`).then((r) => r.json()).then(setVendors).catch(() => {})
  const loadCategories = () =>
    fetch(`${API_URL}/api/categories`).then((r) => r.json()).then(setCategories).catch(() => {})
  const loadAllOrders = () =>
    fetch(`${API_URL}/api/orders/all`).then((r) => r.json()).then(setAllOrders).catch(() => {})
  const loadMyOrders = (customerId) =>
    fetch(`${API_URL}/api/orders?customer_id=${customerId}`).then((r) => r.json()).then(setMyOrders).catch(() => {})
  const loadVendorOrders = (vendorId) =>
    fetch(`${API_URL}/api/vendor/orders?vendor_id=${vendorId}`).then((r) => r.json()).then(setVendorOrders).catch(() => {})

  useEffect(() => {
    loadProducts()
      .catch(() => setError('Backend nahi chal raha — pehle backend start karo (port 8000).'))
      .finally(() => setLoading(false))
    loadMarket()
    loadVendors()
    loadCategories()
    loadAllOrders()
  }, [])

  // ---- Task 1: search / sort / filter ----
  const visible = useMemo(() => {
    const q = search.toLowerCase()
    let list = products.filter((p) =>
      p.name.toLowerCase().includes(q) || p.brand.toLowerCase().includes(q) || p.category.toLowerCase().includes(q))
    if (inStockOnly) list = list.filter((p) => p.prices.some((pr) => pr.in_stock))
    if (sort === 'low') list = [...list].sort((a, b) => (lowestInStock(a) ?? Infinity) - (lowestInStock(b) ?? Infinity))
    if (sort === 'high') list = [...list].sort((a, b) => (lowestInStock(b) ?? -Infinity) - (lowestInStock(a) ?? -Infinity))
    return list
  }, [products, search, sort, inStockOnly])

  const mVisible = mProducts.filter((p) =>
    (mCategory === '' || p.category === mCategory) &&
    (p.name + ' ' + p.brand).toLowerCase().includes(search.toLowerCase()))

  const compareProduct = products.find((p) => p.id === compareId) || products[0]
  const mDetailProduct = mProducts.find((p) => p.id === mDetailId) || null
  const vendorProducts = myVendor ? mProducts.filter((p) => p.vendor_id === myVendor.id) : []

  // ---- Header search + trending chips ----
  const doSearch = (v) => {
    setSearch(v)
    setView(isMarketView ? 'market' : 'results')
  }
  const goCompare = (id) => { setCompareId(id); setView('compare') }
  const goMarketDetail = (id) => { setMDetailId(id); setDetailQty(1); setView('mdetail') }

  // ---- Cart ----
  const addToCart = (productId, price, name, qty = 1) => {
    setCart((prev) => {
      const found = prev.find((c) => c.product_id === productId)
      if (found) return prev.map((c) => c.product_id === productId ? { ...c, qty: c.qty + qty } : c)
      return [...prev, { product_id: productId, name, price, qty }]
    })
  }
  const addMarketToCart = (p, qty = 1) => addToCart(p.id, p.price, p.name, qty)
  const addCheapestToCart = () => {
    if (!compareProduct) return
    const mp = mProducts.find((p) => p.id === compareProduct.id)
    const price = mp ? mp.price : lowestInStock(compareProduct)
    if (price == null) return
    addToCart(compareProduct.id, price, compareProduct.name, 1)
    setView('cart')
  }
  const changeQty = (productId, d) => {
    setCart((prev) => prev
      .map((c) => c.product_id === productId ? { ...c, qty: c.qty + d } : c)
      .filter((c) => c.qty > 0))
  }

  // ---- Auth ----
  const doLogin = async (email, password) => {
    setAuthMsg('')
    const r = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    const data = await r.json()
    if (!r.ok) { setAuthMsg(data.detail || 'Login fail hua'); return false }
    if (data.access_token) localStorage.setItem('qc_token', data.access_token)
    setUser(data)
    setAuthMsg(`Logged in: ${data.name} (${data.role})`)
    if (data.role === 'customer') loadMyOrders(data.id)
    if (data.role === 'vendor') {
      const vs = await fetch(`${API_URL}/api/vendors`).then((x) => x.json()).catch(() => [])
      setVendors(vs)
      const v = vs.find((x) => x.email === data.email)
      if (v) loadVendorOrders(v.id)
    }
    return true
  }
  const handleLogin = async () => { await doLogin(loginForm.email, loginForm.password) }
  const demoLogin = (email, password) => {
    setLoginForm({ email, password })
    doLogin(email, password)
  }
  const logout = () => { localStorage.removeItem('qc_token'); setUser(null); setMyOrders([]); setVendorOrders([]); setAuthMsg('Logged out.'); }

  const handleRegister = async () => {
    setRegMsg('')
    if (regForm.role === 'vendor') {
      const r = await fetch(`${API_URL}/api/vendors/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: regForm.name, email: regForm.email, password: regForm.password, shop_name: regForm.shop_name }),
      })
      const data = await r.json()
      if (!r.ok) { setRegMsg(data.detail || 'Vendor register fail hua'); return }
      setRegMsg(`Vendor registered — shop "${data.shop_name}", status: ${data.status}. Admin approve karega, tabhi product add kar sakoge.`)
      loadVendors()
      return
    }
    const r = await fetch(`${API_URL}/api/auth/register`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: regForm.name, email: regForm.email, password: regForm.password, role: regForm.role }),
    })
    const data = await r.json()
    if (!r.ok) { setRegMsg(data.detail || 'Register fail hua'); return }
    if (data.access_token) { localStorage.setItem('qc_token', data.access_token); setUser(data) }
    setRegMsg(`Registered: ${data.name} (${data.role}). Ab login karo.`)
  }

  // ---- Checkout (order + payment) ----
  const placeOrder = async () => {
    setCheckoutMsg('')
    if (!user || user.role !== 'customer') {
      setCheckoutMsg('Checkout ke liye customer login chahiye — neeche demo login use karo.')
      setView('auth')
      return
    }
    if (cart.length === 0) return
    const r = await fetch(`${API_URL}/api/orders`, {
      method: 'POST', headers: authHeaders(),
      body: JSON.stringify({ customer_id: user.id, items: cart.map((c) => ({ product_id: c.product_id, qty: c.qty })) }),
    })
    const data = await r.json()
    if (!r.ok) { setCheckoutMsg(data.detail || 'Order fail hua'); return }
    const pay = await fetch(`${API_URL}/api/payments`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order_id: data.order_id, amount: data.total_amount, method: payMethod }),
    })
    const payData = await pay.json()
    if (!pay.ok) { setCheckoutMsg(payData.detail || 'Payment fail hua'); return }
    setOrderSuccess({ id: data.order_id, total: data.total_amount, method: payData.method, status: data.status })
    setCart([])
    loadAllOrders()
    loadMyOrders(user.id)
  }

  // ---- Vendor: add / edit / delete product ----
  const addVendorProduct = async () => {
    if (!myVendor) return
    const r = await fetch(`${API_URL}/api/marketplace/products`, {
      method: 'POST', headers: authHeaders(),
      body: JSON.stringify({ vendor_id: myVendor.id, name: newProduct.name, price: Number(newProduct.price), stock: Number(newProduct.stock), category: newProduct.category }),
    })
    if (r.ok) {
      const p = await r.json()
      setMProducts((prev) => [...prev, p])
      setNewProduct({ name: '', price: '', stock: 100, category: 'Grocery' })
    }
  }
  const saveEdit = async (id) => {
    const r = await fetch(`${API_URL}/api/marketplace/products/${id}`, {
      method: 'PUT', headers: authHeaders(),
      body: JSON.stringify({ price: Number(editPrice), stock: Number(editStock) }),
    })
    if (r.ok) {
      const p = await r.json()
      setMProducts((prev) => prev.map((x) => (x.id === id ? p : x)))
      setEditId(null)
    }
  }
  const deleteProduct = async (id) => {
    const r = await fetch(`${API_URL}/api/marketplace/products/${id}`, { method: 'DELETE', headers: authHeaders() })
    if (r.ok) setMProducts((prev) => prev.filter((x) => x.id !== id))
  }

  // ---- Admin: approve / reject vendor ----
  const vendorAction = async (id, action) => {
    await fetch(`${API_URL}/api/vendors/${id}/${action}`, { method: 'POST', headers: authHeaders() })
    loadVendors()
  }
  const updateOrderStatus = async (orderId, status) => {
    await fetch(`${API_URL}/api/orders/${orderId}/status`, {
      method: 'PUT', headers: authHeaders(),
      body: JSON.stringify({ status }),
    })
    loadAllOrders()
    if (myVendor) loadVendorOrders(myVendor.id)
    if (user?.role === 'customer') loadMyOrders(user.id)
  }

  // ---- Small render helpers ----
  const compareCard = (p) => {
    const lowest = lowestInStock(p)
    const shownPrices = platform === 'All' ? p.prices : p.prices.filter((pr) => pr.platform === platform)
    const b = platformPrice(p, 'Blinkit')
    const z = platformPrice(p, 'Zepto')
    const save = b && z ? Math.abs(b.price - z.price) : 0
    return (
      <div key={p.id} className="card" onClick={() => goCompare(p.id)}>
        <div className="thumb" style={{ background: tintFor(p.name) }}>{initials(p.name)}</div>
        <div className="card-b">
          <h3>{p.name}</h3>
          <p className="meta">{p.brand} · {p.qty} · {p.category}</p>
          {shownPrices.map((pr) => (
            <div key={pr.platform} className="prow">
              <span className="plat"><span className={`dot ${pr.platform === 'Blinkit' ? 'b' : 'z'}`} />{pr.platform}</span>
              <span>
                <span className="price">₹{pr.price}</span>
                {pr.in_stock && pr.price === lowest && <span className="best">BEST</span>}
              </span>
            </div>
          ))}
          <p style={{ margin: '10px 0 0', fontSize: 13 }}>
            <span className="save">Save ₹{save}</span>{' '}
            <span style={{ color: '#64748B' }}>· {(p.prices || []).some((pr) => pr.in_stock) ? 'In stock' : 'Out of stock'}</span>
          </p>
        </div>
      </div>
    )
  }

  const marketCard = (p) => (
    <div key={p.id} className="card" onClick={() => goMarketDetail(p.id)}>
      <div className="thumb" style={{ background: tintFor(p.name), height: 112, fontSize: 36 }}>{initials(p.name)}</div>
      <div className="card-b">
        <h3>{p.name}</h3>
        <p className="meta">{p.brand} · {p.qty} · {p.vendor || '-'}</p>
        <div className="prow">
          <span className="price" style={{ fontSize: 17 }}>₹{p.price}</span>
          <span style={{ fontSize: 13, color: '#64748B' }}>Stock: {p.stock}</span>
        </div>
        <button className="btn sm" style={{ width: '100%', marginTop: 10 }} onClick={(e) => { e.stopPropagation(); addMarketToCart(p, 1) }}>Add to cart</button>
      </div>
    </div>
  )

  const orderRow = (o, withStatusSelect) => (
    <div key={o.id} className="cartrow">
      <div>
        <b>Order #{o.id}</b><br />
        <span style={{ color: '#64748B', fontSize: 13 }}>
          {(o.items || []).map((i) => `${i.product} ×${i.qty}`).join(', ')}
        </span>
      </div>
      <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <b>₹{o.total_amount}</b>
        {withStatusSelect ? (
          <select value={o.status} style={{ width: 'auto', margin: 0 }} onChange={(e) => updateOrderStatus(o.id, e.target.value)}>
            <option value="placed">Placed</option>
            <option value="packed">Packed</option>
            <option value="shipped">Shipped</option>
            <option value="delivered">Delivered</option>
          </select>
        ) : (
          <span className="pill mut">{o.status}</span>
        )}
      </span>
    </div>
  )

  return (
    <div>
      {/* Header — Tailwind utilities + App.css */}
      <div className="top sticky top-0 z-50 shadow-sm"><div className="top-in">
        <div className="logo cursor-pointer" onClick={() => setView('home')}>Quick<b>Compare</b></div>
        <div className="loc">Deliver to<b>Pune 410506</b></div>
        <div className="search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input value={search} placeholder={isMarketView ? 'Search marketplace — milk, atta, snacks…' : 'Search for milk, salt, atta, oil…'} onChange={(e) => doSearch(e.target.value)} />
        </div>
        <button className="hbtn" onClick={() => setView('cart')}>Cart · {cartCount}</button>
        {user ? (
          <button className="hbtn pri" onClick={logout}>{user.name} · Logout</button>
        ) : (
          <button className="hbtn pri" onClick={() => setView('auth')}>Sign in</button>
        )}
      </div></div>

      <div className="wrap">
        {/* Top-level section tabs */}
        <div className="tabs">
          <button className={!isMarketView ? 'on' : ''} onClick={() => setView('home')}>Price Compare · Task 1</button>
          <button className={isMarketView ? 'on' : ''} onClick={() => setView('market')}>Marketplace · Task 2</button>
        </div>

        {error && <div className="err">{error}</div>}
        {loading && <p>Products load ho rahe hain...</p>}

        {/* ============ TASK 1 — HOME ============ */}
        {view === 'home' && !loading && !error && (
          <>
            <p className="eyebrow">Quick commerce · Blinkit × Zepto</p>
            <h1 className="text-4xl font-bold tracking-tight">Compare grocery prices<br />in seconds, not tabs.</h1>
            <p className="sub">Search any product and see Blinkit and Zepto side by side — price, discount, delivery time and stock. The cheapest one is highlighted for you.</p>
            <div className="chips">
              {TRENDING.map((c) => <span key={c} className="chip" onClick={() => doSearch(c)}>{c}</span>)}
            </div>
            <h2>Trending near you</h2>
            <div className="grid">{products.slice(0, 4).map(compareCard)}</div>
            <div className="note"><b>How it works —</b> Prices come live from the backend (PostgreSQL / SQLite), not hardcoded. Click any product to compare Blinkit vs Zepto in detail.</div>
          </>
        )}

        {/* ============ TASK 1 — SEARCH RESULTS ============ */}
        {view === 'results' && !loading && !error && (
          <>
            <p className="eyebrow">Search results</p>
            <h1 style={{ fontSize: 28 }}>{search ? `Results for “${search}”` : 'All products'}</h1>
            <div className="bar">
              <label>Sort <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="default">Best match</option>
                <option value="low">Price: Low to High</option>
                <option value="high">Price: High to Low</option>
              </select></label>
              <label>Platform <select value={platform} onChange={(e) => setPlatform(e.target.value)}>
                <option>All</option><option>Blinkit</option><option>Zepto</option>
              </select></label>
              <label><input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} style={{ width: 'auto', margin: 0 }} /> In stock only</label>
              <span className="count" style={{ marginLeft: 'auto' }}>{visible.length} products</span>
            </div>
            {visible.length === 0 ? (
              <div className="empty"><b>Kuch nahi mila — dusra naam try karo.</b><br />Try milk, salt, atta, oil, maggi.</div>
            ) : (
              <div className="grid two">{visible.map(compareCard)}</div>
            )}
          </>
        )}

        {/* ============ TASK 1 — COMPARE DETAIL ============ */}
        {view === 'compare' && compareProduct && !loading && !error && (() => {
          const b = platformPrice(compareProduct, 'Blinkit')
          const z = platformPrice(compareProduct, 'Zepto')
          const lowest = lowestInStock(compareProduct)
          const bestName = b && b.in_stock && b.price === lowest ? 'Blinkit' : 'Zepto'
          const save = b && z ? Math.abs(b.price - z.price) : 0
          const row = (pr, dotClass) => {
            const isBest = pr.in_stock && pr.price === lowest
            return (
              <div key={pr.platform} className={`opt ${isBest ? 'win' : ''}`}>
                <div className="opt-l">
                  <div className="nm"><span className={`dot ${dotClass}`} />{pr.platform} {isBest && <span className="pill ok">Best price</span>}</div>
                  <div className="big">₹{pr.price}
                    {pr.mrp && pr.mrp > pr.price && <span className="mrp">₹{pr.mrp}</span>}
                    {pr.discount ? <span className="disc">{pr.discount}% off</span> : null}
                  </div>
                  <p className="det">Delivery in {pr.delivery_time} · Last updated {pr.last_updated || '-'} · Free delivery over ₹199</p>
                </div>
                <span className={`pill ${pr.in_stock ? 'ok' : 'no'}`}>{pr.in_stock ? 'In stock' : 'Out of stock'}</span>
              </div>
            )
          }
          return (
            <>
              <p className="eyebrow">Price comparison</p>
              <div className="cmp">
                <div className="cmp-h">
                  <div className="cmp-thumb" style={{ background: tintFor(compareProduct.name) }}>{initials(compareProduct.name)}</div>
                  <div>
                    <h2>{compareProduct.name}</h2>
                    <p>{compareProduct.brand} · {compareProduct.qty} · {compareProduct.category}</p>
                  </div>
                  <span className="pill ok" style={{ marginLeft: 'auto' }}>You save ₹{save}</span>
                </div>
                {b && row(b, 'b')}
                {z && row(z, 'z')}
                <div className="cta">
                  <button className="btn ghost" onClick={() => setView('results')}>← Back to results</button>
                  <button className="btn" onClick={addCheapestToCart}>Add cheapest to cart — ₹{lowest} on {bestName}</button>
                </div>
              </div>
              <div className="note"><b>Design notes —</b> Best option gets a soft green background + “Best price” pill. MRP is struck through, discount in orange, delivery + last-updated in muted grey.</div>
            </>
          )
        })()}

        {/* ============ TASK 2 — MARKETPLACE HOME ============ */}
        {view === 'market' && (
          <>
            <p className="eyebrow">Multi-vendor marketplace · {vendors.filter((v) => v.status === 'approved').length} vendors</p>
            <h1>Fresh groceries from<br />local stores, one cart.</h1>
            <p className="sub">Ramesh Kirana Store and Suresh Fresh Mart — same products, different prices. Add to one cart and check out once.</p>
            <div className="chips" style={{ marginBottom: 16 }}>
              <span className={`chip ${mCategory === '' ? 'on' : ''}`} onClick={() => setMCategory('')}>All</span>
              {categories.map((c) => (
                <span key={c.id} className={`chip ${mCategory === c.name ? 'on' : ''}`} onClick={() => setMCategory(c.name)}>{c.name}</span>
              ))}
            </div>
            {mVisible.length === 0 ? (
              <div className="empty"><b>Kuch nahi mila — dusra naam try karo.</b></div>
            ) : (
              <div className="grid">{mVisible.map(marketCard)}</div>
            )}
          </>
        )}

        {/* ============ TASK 2 — PRODUCT DETAIL ============ */}
        {view === 'mdetail' && mDetailProduct && (() => {
          const cp = products.find((p) => p.id === mDetailProduct.id)
          const b = cp ? platformPrice(cp, 'Blinkit') : null
          const z = cp ? platformPrice(cp, 'Zepto') : null
          return (
            <>
              <p className="eyebrow">Product detail</p>
              <div className="panel"><div className="detail">
                <div className="thumb" style={{ background: tintFor(mDetailProduct.name) }}>{initials(mDetailProduct.name)}</div>
                <div>
                  <h1 style={{ fontSize: 26 }}>{mDetailProduct.name}</h1>
                  <p className="sub">{mDetailProduct.brand} · {mDetailProduct.qty} · {mDetailProduct.category} · Sold by {mDetailProduct.vendor || '-'}</p>
                  <p style={{ fontSize: 28, fontWeight: 800, margin: '6px 0' }}>
                    ₹{mDetailProduct.price}{' '}
                    {b && b.mrp > mDetailProduct.price && <span style={{ fontSize: 15, color: '#94A3B8', textDecoration: 'line-through' }}>₹{b.mrp}</span>}{' '}
                    {b && b.mrp > mDetailProduct.price && <span style={{ fontSize: 14, color: '#EA580C' }}>{Math.round((b.mrp - mDetailProduct.price) / b.mrp * 100)}% off</span>}
                  </p>
                  <p className="sub">In stock · {mDetailProduct.stock} left · Delivery in 10 mins</p>
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '14px 0' }}>
                    <span className="qty">
                      <button onClick={() => setDetailQty((q) => Math.max(1, q - 1))}>−</button>
                      <b>{detailQty}</b>
                      <button onClick={() => setDetailQty((q) => q + 1)}>+</button>
                    </span>
                    <button className="btn" onClick={() => { addMarketToCart(mDetailProduct, detailQty); setView('cart') }}>Add to cart</button>
                  </div>
                  {b && z && <p className="sub">Also available on Blinkit ₹{b.price} and Zepto ₹{z.price} — see Price Compare for full comparison.</p>}
                  <button className="btn ghost" onClick={() => setView('market')}>← Back to marketplace</button>
                </div>
              </div></div>
            </>
          )
        })()}

        {/* ============ TASK 2 — CART ============ */}
        {view === 'cart' && (
          <>
            <p className="eyebrow">Cart &amp; checkout</p>
            <h1>Your cart</h1>
            <div className="panel">
              {cart.length === 0 ? (
                <p style={{ color: '#64748B' }}>Cart khaali hai — Marketplace se product add karo.</p>
              ) : (
                cart.map((c) => (
                  <div key={c.product_id} className="cartrow">
                    <div><b>{c.name}</b><br /><span style={{ color: '#64748B', fontSize: 13 }}>₹{c.price} each</span></div>
                    <span className="qty">
                      <button onClick={() => changeQty(c.product_id, -1)}>−</button>
                      <b>{c.qty}</b>
                      <button onClick={() => changeQty(c.product_id, 1)}>+</button>
                    </span>
                    <b>₹{c.price * c.qty}</b>
                  </div>
                ))
              )}
              <p style={{ fontSize: 18, fontWeight: 800 }}>Total: ₹{cartTotal}</p>
              <p className="sub">Commission: platform takes 10% per item from the vendor — you pay only the product price.</p>
              <button className="btn" disabled={cart.length === 0} onClick={() => { setOrderSuccess(null); setView('checkout') }}>Proceed to checkout</button>
            </div>
          </>
        )}

        {/* ============ TASK 2 — CHECKOUT ============ */}
        {view === 'checkout' && (
          <>
            <p className="eyebrow">Checkout</p>
            <h1>Checkout</h1>
            {orderSuccess ? (
              <div className="success">
                <b>Order #{orderSuccess.id} placed!</b><br />
                Total ₹{orderSuccess.total} · Payment: {orderSuccess.method} · Status: {orderSuccess.status}
                <div style={{ marginTop: 14, display: 'flex', gap: 10 }}>
                  <button className="btn" onClick={() => setView('orders')}>View my orders</button>
                  <button className="btn ghost" onClick={() => setView('market')}>Continue shopping</button>
                </div>
              </div>
            ) : (
              <div className="two">
                <div className="panel">
                  <h2 style={{ marginTop: 0 }}>Order summary</h2>
                  {cart.length === 0 ? <p style={{ color: '#64748B' }}>Cart khaali hai.</p> : cart.map((c) => (
                    <div key={c.product_id} className="cartrow">
                      <div><b>{c.name}</b> × {c.qty}</div><b>₹{c.price * c.qty}</b>
                    </div>
                  ))}
                  <p style={{ fontSize: 18, fontWeight: 800 }}>Total: ₹{cartTotal}</p>
                </div>
                <div className="panel">
                  <h2 style={{ marginTop: 0 }}>Delivery &amp; payment</h2>
                  <label>Delivery address</label>
                  <input value={address} onChange={(e) => setAddress(e.target.value)} />
                  <label>Payment</label>
                  <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)}>
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="COD">Cash on Delivery</option>
                  </select>
                  <button className="btn block" disabled={cart.length === 0} onClick={placeOrder}>Place order</button>
                  {checkoutMsg && <p className="msg bad">{checkoutMsg}</p>}
                  {!user && <p className="msg">Login nahi ho — demo customer se login karo: <button className="btn sm ghost" onClick={() => demoLogin('customer@test.com', 'customer123')}>Login as Demo Customer</button></p>}
                </div>
              </div>
            )}
          </>
        )}

        {/* ============ TASK 2 — ORDER HISTORY ============ */}
        {view === 'orders' && (
          <>
            <p className="eyebrow">Customer · Order history</p>
            <h1>My orders</h1>
            <div className="panel">
              {!user || user.role !== 'customer' ? (
                <div>
                  <p style={{ color: '#64748B' }}>Apne orders dekhne ke liye customer login karo.</p>
                  <button className="btn" onClick={() => demoLogin('customer@test.com', 'customer123')}>Login as Demo Customer</button>
                </div>
              ) : myOrders.length === 0 ? (
                <p style={{ color: '#64748B' }}>Abhi tak koi order nahi hai — Marketplace se order karo.</p>
              ) : (
                myOrders.map((o) => orderRow(o, false))
              )}
            </div>
          </>
        )}

        {/* ============ TASK 2 — VENDOR DASHBOARD ============ */}
        {view === 'vendor' && (
          <>
            <p className="eyebrow">Vendor · {myVendor ? `${myVendor.shop_name} · ${myVendor.status}` : 'Dashboard'}</p>
            <h1>Vendor dashboard</h1>
            {!user || user.role !== 'vendor' ? (
              <div className="panel">
                <p style={{ color: '#64748B' }}>Vendor dashboard ke liye vendor login karo.</p>
                <button className="btn" onClick={() => demoLogin('vendor1@test.com', 'vendor123')}>Login as Vendor (Ramesh Kirana Store)</button>
                <p className="small" style={{ marginTop: 10 }}>Naya vendor? Login / Register tab me “Register as Vendor” karo — status Pending dikhega, Admin approve karega.</p>
              </div>
            ) : !myVendor ? (
              <div className="panel"><p style={{ color: '#64748B' }}>Vendor record nahi mila — pehle “Register as Vendor” karo, phir Admin se approve karwao.</p></div>
            ) : myVendor.status !== 'approved' ? (
              <div className="panel">
                <p><b>{myVendor.shop_name}</b> — status: <span className="pill warn">{myVendor.status}</span></p>
                <p style={{ color: '#64748B' }}>Admin approve karega, tabhi product add kar sakoge.</p>
              </div>
            ) : (
              <>
                <h2>My products</h2>
                <div className="panel">
                  {vendorProducts.length === 0 ? <p style={{ color: '#64748B' }}>Koi product nahi — neeche se add karo.</p> : (
                    <table><thead><tr><th>Product</th><th>Price</th><th>Stock</th><th></th></tr></thead><tbody>
                      {vendorProducts.map((p) => (
                        <tr key={p.id}>
                          <td><b>{p.name}</b><br /><span style={{ color: '#64748B', fontSize: 13 }}>{p.category}</span></td>
                          <td>{editId === p.id ? (
                            <span className="inline-row"><input type="number" value={editPrice} onChange={(e) => setEditPrice(e.target.value)} /></span>
                          ) : `₹${p.price}`}</td>
                          <td>{editId === p.id ? (
                            <span className="inline-row"><input type="number" value={editStock} onChange={(e) => setEditStock(e.target.value)} /></span>
                          ) : p.stock}</td>
                          <td>
                            {editId === p.id ? (
                              <><button className="btn sm" onClick={() => saveEdit(p.id)}>Save</button>{' '}<button className="btn ghost sm" onClick={() => setEditId(null)}>Cancel</button></>
                            ) : (
                              <><button className="btn ghost sm" onClick={() => { setEditId(p.id); setEditPrice(String(p.price)); setEditStock(String(p.stock)) }}>Edit</button>{' '}<button className="btn ghost sm" onClick={() => deleteProduct(p.id)}>Delete</button></>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody></table>
                  )}
                </div>
                <h2>Add product</h2>
                <div className="panel">
                  <label>Product name</label>
                  <input placeholder="e.g. Test Biscuit 100g" value={newProduct.name} onChange={(e) => setNewProduct({ ...newProduct, name: e.target.value })} />
                  <div className="two">
                    <div><label>Price ₹</label><input type="number" placeholder="20" value={newProduct.price} onChange={(e) => setNewProduct({ ...newProduct, price: e.target.value })} /></div>
                    <div><label>Stock</label><input type="number" value={newProduct.stock} onChange={(e) => setNewProduct({ ...newProduct, stock: e.target.value })} /></div>
                  </div>
                  <label>Category</label>
                  <select value={newProduct.category} onChange={(e) => setNewProduct({ ...newProduct, category: e.target.value })}>
                    {categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                  <button className="btn" disabled={!newProduct.name || !newProduct.price} onClick={addVendorProduct}>Add product</button>
                </div>
                <h2>My orders</h2>
                <div className="panel">
                  {vendorOrders.length === 0 ? <p style={{ color: '#64748B' }}>Abhi tak koi order nahi aaya.</p> : vendorOrders.map((vo) => (
                    <div key={`${vo.order_id}-${vo.product}`} className="cartrow">
                      <div><b>Order #{vo.order_id}</b><br /><span style={{ color: '#64748B', fontSize: 13 }}>{vo.product} × {vo.qty} · Commission ₹{vo.commission}</span></div>
                      <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}><b>₹{vo.price * vo.qty}</b><span className="pill mut">{vo.status}</span></span>
                    </div>
                  ))}
                  {vendorOrders.length > 0 && <p className="small" style={{ marginTop: 10 }}>Order status update karne ke liye Admin Dashboard → All Orders me status dropdown use karo.</p>}
                </div>
              </>
            )}
          </>
        )}

        {/* ============ TASK 2 — ADMIN DASHBOARD ============ */}
        {view === 'admin' && (
          <>
            <p className="eyebrow">Admin · All vendors &amp; orders</p>
            <h1>Admin dashboard</h1>
            {!user || user.role !== 'admin' ? (
              <div className="panel">
                <p style={{ color: '#64748B' }}>Admin dashboard ke liye admin login karo.</p>
                <button className="btn dark" onClick={() => demoLogin('admin@test.com', 'admin123')}>Login as Admin</button>
              </div>
            ) : (
              <>
                <h2>Vendors</h2>
                <div className="panel"><table><thead><tr><th>Shop</th><th>Owner</th><th>Status</th><th></th></tr></thead><tbody>
                  {vendors.map((v) => (
                    <tr key={v.id}>
                      <td><b>{v.shop_name}</b></td>
                      <td>{v.owner}</td>
                      <td><span className={`pill ${v.status === 'approved' ? 'ok' : v.status === 'pending' ? 'warn' : 'no'}`}>{v.status}</span></td>
                      <td>{v.status === 'pending' && (
                        <><button className="btn sm" onClick={() => vendorAction(v.id, 'approve')}>Approve</button>{' '}<button className="btn ghost sm" onClick={() => vendorAction(v.id, 'reject')}>Reject</button></>
                      )}</td>
                    </tr>
                  ))}
                </tbody></table></div>
                <h2>All products</h2>
                <div className="panel"><table><thead><tr><th>Product</th><th>Vendor</th><th>Price</th><th>Stock</th></tr></thead><tbody>
                  {mProducts.map((p) => (
                    <tr key={p.id}><td><b>{p.name}</b></td><td>{p.vendor || '-'}</td><td>₹{p.price}</td><td>{p.stock}</td></tr>
                  ))}
                </tbody></table></div>
                <h2>All orders</h2>
                <div className="panel">
                  {allOrders.length === 0 ? <p style={{ color: '#64748B' }}>Abhi tak koi order nahi hai.</p> : allOrders.map((o) => orderRow(o, true))}
                </div>
                <h2>Categories</h2>
                <div className="panel"><p>{categories.map((c) => c.name).join(' · ')}</p></div>
              </>
            )}
          </>
        )}

        {/* ============ TASK 2 — LOGIN / REGISTER ============ */}
        {view === 'auth' && (
          <>
            <p className="eyebrow">Login / Register</p>
            <h1>Welcome back</h1>
            <div className="two">
              <div className="panel">
                <h2 style={{ marginTop: 0 }}>Login</h2>
                <label>Email</label>
                <input value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} />
                <label>Password</label>
                <input type="password" value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} />
                <button className="btn block" onClick={handleLogin}>Login</button>
                {authMsg && <p className="msg ok">{authMsg}</p>}
                <p className="sub" style={{ margin: '12px 0 0', fontSize: 13 }}>Demo logins:</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button className="btn ghost sm" onClick={() => demoLogin('customer@test.com', 'customer123')}>Customer — customer@test.com / customer123</button>
                  <button className="btn ghost sm" onClick={() => demoLogin('vendor1@test.com', 'vendor123')}>Vendor — vendor1@test.com / vendor123</button>
                  <button className="btn ghost sm" onClick={() => demoLogin('admin@test.com', 'admin123')}>Admin — admin@test.com / admin123</button>
                </div>
              </div>
              <div className="panel">
                <h2 style={{ marginTop: 0 }}>Register</h2>
                <label>Your name</label>
                <input value={regForm.name} onChange={(e) => setRegForm({ ...regForm, name: e.target.value })} />
                <label>Email</label>
                <input value={regForm.email} onChange={(e) => setRegForm({ ...regForm, email: e.target.value })} />
                <label>Password</label>
                <input type="password" value={regForm.password} onChange={(e) => setRegForm({ ...regForm, password: e.target.value })} />
                <label>Role</label>
                <select value={regForm.role} onChange={(e) => setRegForm({ ...regForm, role: e.target.value })}>
                  <option value="customer">Customer</option>
                  <option value="vendor">Vendor</option>
                </select>
                {regForm.role === 'vendor' && (
                  <>
                    <label>Shop name</label>
                    <input placeholder="e.g. Sharma General Store" value={regForm.shop_name} onChange={(e) => setRegForm({ ...regForm, shop_name: e.target.value })} />
                  </>
                )}
                <button className="btn dark block" onClick={handleRegister}>
                  {regForm.role === 'vendor' ? 'Register as Vendor — status: Pending' : 'Register as Customer'}
                </button>
                {regMsg && <p className="msg ok">{regMsg}</p>}
                <p className="sub" style={{ margin: '12px 0 0', fontSize: 13 }}>Vendor register karne ke baad Admin approve karega, tabhi product add kar sakoge.</p>
              </div>
            </div>
          </>
        )}

        {/* Marketplace sub-nav (visible on Task 2 views) */}
        {isMarketView && (
          <div className="tabs" style={{ marginTop: 28 }}>
            <button className={view === 'market' ? 'on' : ''} onClick={() => setView('market')}>Marketplace</button>
            <button className={view === 'mdetail' ? 'on' : ''} onClick={() => setView('market')}>Product Detail</button>
            <button className={view === 'cart' || view === 'checkout' ? 'on' : ''} onClick={() => setView('cart')}>Cart &amp; Checkout</button>
            <button className={view === 'orders' ? 'on' : ''} onClick={() => setView('orders')}>My Orders</button>
            <button className={view === 'vendor' ? 'on' : ''} onClick={() => setView('vendor')}>Vendor Dashboard</button>
            <button className={view === 'admin' ? 'on' : ''} onClick={() => setView('admin')}>Admin Dashboard</button>
            <button className={view === 'auth' ? 'on' : ''} onClick={() => setView('auth')}>Login / Register</button>
          </div>
        )}
      </div>
    </div>
  )
}
