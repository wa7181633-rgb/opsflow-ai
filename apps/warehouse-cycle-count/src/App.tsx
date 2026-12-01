import { useMemo, useRef, useState } from "react";
import { BarcodeScanner } from "@capacitor-mlkit/barcode-scanning";
import * as XLSX from "xlsx";
import { isSupabaseConfigured, supabase } from "./lib/supabase";
import { classifyScan, summarizeCount, type ExpectedBag } from "./lib/counting";

type Bag = ExpectedBag & { customer?: string; color?: string; po?: string };
const STORAGE_KEY = "warehouse-cycle-count.v1";
function readSaved(): { bags: Bag[]; scans: string[] } {
  try { const raw = localStorage.getItem(STORAGE_KEY); return raw ? JSON.parse(raw) : { bags: [], scans: [] }; }
  catch { return { bags: [], scans: [] }; }
}
function pick(row: Record<string, unknown>, names: string[]) {
  const key = Object.keys(row).find(k => names.includes(k.toLowerCase().replace(/[^a-z0-9]/g, "")));
  return key ? row[key] : undefined;
}
function parseWorkbook(file: File): Promise<Bag[]> {
  return file.arrayBuffer().then(buffer => {
    const workbook = XLSX.read(buffer, { type: "array" });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[workbook.SheetNames[0]], { defval: "" });
    return rows.map((row, index) => {
      const barcode = String(pick(row, ["barcode", "bagbarcode", "barcodenumber", "labelbarcode", "tagbarcode"]) ?? "").trim();
      const weightKg = Number(pick(row, ["bagweightkg", "weightkg", "weight", "netweight", "kg"]) ?? 0);
      if (!barcode || !Number.isFinite(weightKg) || weightKg <= 0) throw new Error(`Excel row ${index + 2}: valid barcode and positive KG weight are required.`);
      return {
        barcode, weightKg,
        lot: String(pick(row, ["lot", "lotno", "lotnumber"]) ?? ""),
        itemCode: String(pick(row, ["itemcode", "item", "fabriccode"]) ?? ""),
        location: String(pick(row, ["location", "locationcode", "bin"]) ?? ""),
        customer: String(pick(row, ["customer", "buyer"]) ?? ""),
        color: String(pick(row, ["color", "shade", "colorshade"]) ?? ""),
        po: String(pick(row, ["pono", "ponumber", "purchaseorder"]) ?? "")
      };
    });
  });
}
export default function App() {
  const saved = useRef(readSaved()).current;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [user, setUser] = useState<string | null>(null);
  const [bags, setBags] = useState<Bag[]>(saved.bags);
  const [scans, setScans] = useState<string[]>(saved.scans);
  const [barcode, setBarcode] = useState("");
  const [message, setMessage] = useState(isSupabaseConfigured ? "Connect your account to sync warehouse data." : "Setup required: add the dedicated Supabase anon key in GitHub Actions secrets.");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"count" | "inventory" | "account">("count");
  const [preview, setPreview] = useState<Bag[] | null>(null);
  const summary = useMemo(() => summarizeCount(new Map(bags.map(b => [b.barcode, b])), new Set(scans)), [bags, scans]);
  function persist(nextBags: Bag[], nextScans: string[]) {
    setBags(nextBags); setScans(nextScans);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ bags: nextBags, scans: nextScans }));
  }
  async function login(e: React.FormEvent) {
    e.preventDefault(); if (!supabase) { setMessage("Supabase configuration missing. APK can still run in local demo mode."); return; }
    setBusy(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) { setMessage(error.message); return; }
    setUser(data.user.email ?? email); setMessage("Signed in. Warehouse API onboarding is the next integration step.");
  }
  async function logout() {
    await supabase?.auth.signOut(); setUser(null); setMessage("Signed out.");
  }
  async function onExcel(file?: File) {
    if (!file) return;
    try {
      const imported = await parseWorkbook(file);
      const unique = new Set<string>();
      for (const bag of imported) {
        if (unique.has(bag.barcode)) throw new Error(`Duplicate barcode in Excel: ${bag.barcode}`);
        unique.add(bag.barcode);
      }
      setPreview(imported); setMessage(`${imported.length} bags validated. Review before loading into this device.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to read Excel file."); }
  }
  function commitImport() {
    if (!preview) return;
    persist(preview, []); setPreview(null); setTab("count"); setMessage("Inventory loaded on this device. Connect and complete server-side import before operational counting.");
  }
  function recordScan(raw: string) {
    const code = raw.trim(); if (!code) return;
    const expected = new Map(bags.map(b => [b.barcode, b]));
    const result = classifyScan(code, expected, new Set(scans));
    if (result === "duplicate") setMessage(`Duplicate scan blocked: ${code}`);
    else {
      persist(bags, [...scans, code]);
      setMessage(result === "found" ? `Found: ${code}` : `Unexpected barcode: ${code}`);
    }
    setBarcode("");
  }
  async function scanCamera() {
    try {
      const support = await BarcodeScanner.isSupported();
      if (!support.supported) { setMessage("Camera barcode scanning is not supported on this device."); return; }
      const permission = await BarcodeScanner.requestPermissions();
      if (permission.camera !== "granted") { setMessage("Camera permission is required to scan labels."); return; }
      const result = await BarcodeScanner.scan();
      const value = result.barcodes[0]?.rawValue;
      if (value) recordScan(value); else setMessage("No barcode detected. Try again in good lighting.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Camera scan failed."); }
  }
  function exportReport() {
    const rows = [
      ...summary.missingBarcodes.map(code => ({ barcode: code, result: "MISSING", expectedKg: bags.find(b => b.barcode === code)?.weightKg ?? 0 })),
      ...summary.unexpectedBarcodes.map(code => ({ barcode: code, result: "UNEXPECTED", expectedKg: 0 })),
      ...scans.filter(code => bags.some(b => b.barcode === code)).map(code => ({ barcode: code, result: "FOUND", expectedKg: bags.find(b => b.barcode === code)?.weightKg ?? 0 }))
    ];
    const book = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), "Count results");
    XLSX.writeFile(book, "warehouse-cycle-count-report.xlsx");
  }
  return <main className="app-shell">
    <header className="topbar"><div className="brand-mark">WC</div><div className="brand-copy"><strong>Warehouse Cycle Count</strong><span>Bag-level inventory verification</span></div><span className="offline-pill">● Local mode</span></header>
    <section className="hero"><div><p className="eyebrow">WAREHOUSE OPERATIONS</p><h1>Cycle count<br/>made accurate.</h1><p className="hero-sub">Scan every bag. Detect missing, extra and duplicate barcodes.</p></div><div className="hero-art">▥<small>BARCODE<br/>VERIFICATION</small></div></section>
    <nav className="tabs">{(["count","inventory","account"] as const).map(t=><button className={tab===t?"active":""} onClick={()=>setTab(t)} key={t}>{t==="count"?"Cycle count":t==="inventory"?"Excel inventory":"Account"}</button>)}</nav>
    {tab==="count" && <section className="content">
      <div className="section-heading"><div><p className="eyebrow">LIVE SESSION · DEVICE PREVIEW</p><h2>Count overview</h2></div><button className="button secondary" onClick={exportReport} disabled={!bags.length}>Export</button></div>
      <div className="stats"><article><span>Expected bags</span><strong>{summary.expectedBags}</strong><small>{summary.expectedKg.toFixed(2)} KG</small></article><article className="good"><span>Found</span><strong>{summary.foundBags}</strong><small>{summary.foundKg.toFixed(2)} KG</small></article><article className="warn"><span>Missing</span><strong>{summary.missingBags}</strong><small>Expected not scanned</small></article><article className="bad"><span>Unexpected</span><strong>{summary.unexpectedBags}</strong><small>Not in Excel list</small></article></div>
      <div className="panel scanner"><div className="section-heading"><div><p className="eyebrow">BARCODE INPUT</p><h2>Scan a bag label</h2></div><span className="scan-icon">⌗</span></div><button className="button primary camera" onClick={scanCamera}>▣ &nbsp; Scan with camera</button><form className="manual-scan" onSubmit={e=>{e.preventDefault();recordScan(barcode);}}><input value={barcode} onChange={e=>setBarcode(e.target.value)} placeholder="Or scan/type barcode using Bluetooth scanner" autoComplete="off"/><button className="button dark" type="submit">Add</button></form><p className="hint">Bluetooth scanners that type into the keyboard field are supported. Enter key submits the scan.</p></div>
      <div className="panel"><div className="section-heading"><div><p className="eyebrow">RECENT ACTIVITY</p><h2>Scanned bags</h2></div><span className="count-chip">{scans.length} scans</span></div>{scans.length===0?<p className="empty">No scans yet. Import an Excel inventory to begin a test count.</p>:<div className="scan-list">{scans.slice().reverse().slice(0,12).map((code,i)=><div className="scan-row" key={code+"-"+i}><span className="check">✓</span><div><strong>{code}</strong><small>{bags.find(b=>b.barcode===code)?"Expected inventory":"Unexpected barcode"}</small></div><b>{(bags.find(b=>b.barcode===code) ? `${bags.find(b=>b.barcode===code)!.weightKg.toFixed(2)} KG` : "—")}</b></div>)}</div>}</div>
      <button className="button secondary full" onClick={()=>{persist(bags,[]);setMessage("Device scan list cleared.");}} disabled={!scans.length}>Clear device scans</button>
    </section>}
    {tab==="inventory" && <section className="content"><p className="eyebrow">MASTER STOCK FILE</p><h2>Import bag inventory</h2><p className="muted">Upload an Excel file containing one row per bag. Barcode is stored as text; bag weight must be greater than zero.</p><label className="upload-box"><input type="file" accept=".xlsx,.xls,.csv" onChange={e=>onExcel(e.target.files?.[0])}/><span className="upload-icon">↑</span><strong>Choose Excel or CSV file</strong><small>Barcode, Bag Weight KG, Lot, Item, Location</small></label>
      {preview && <div className="panel"><div className="section-heading"><h2>Import preview</h2><span className="count-chip">{preview.length} valid rows</span></div><div className="table-wrap"><table><thead><tr><th>Barcode</th><th>Lot</th><th>KG</th></tr></thead><tbody>{preview.slice(0,12).map(b=><tr key={b.barcode}><td>{b.barcode}</td><td>{b.lot}</td><td>{b.weightKg}</td></tr>)}</tbody></table></div><button className="button primary full" onClick={commitImport}>Load inventory on this device</button></div>}
      <div className="notice"><strong>Before live warehouse use</strong><p>This current build keeps the Excel preview and test inventory on this device. Server-side batch import, warehouse assignment and count-session synchronization are not connected yet.</p></div>
    </section>}
    {tab==="account" && <section className="content"><p className="eyebrow">SECURE ACCESS</p><h2>Account & connection</h2><div className="panel"><p className="status-line"><span className={isSupabaseConfigured?"dot good-dot":"dot"}/>{isSupabaseConfigured?"Supabase project configured":"Supabase anon key not configured"}</p><p className="muted">Project: gndvqqzvudtnvronlcph · Mumbai region</p>{user?<><p>Signed in as <strong>{user}</strong></p><button className="button secondary" onClick={logout}>Sign out</button></>:<form className="login-form" onSubmit={login}><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button className="button primary full" disabled={busy}>{busy?"Signing in…":"Sign in"}</button></form>}</div><div className="notice"><strong>Admin onboarding pending</strong><p>First administrator provisioning and warehouse-role assignment must be completed before production sign-in can access inventory.</p></div></section>}
    <footer className="footer">WAREHOUSE CYCLE COUNT <span>·</span> TEST BUILD 0.2.0</footer>
    {message && <div className="toast" role="status"><span>{message}</span><button onClick={()=>setMessage("")}>×</button></div>}
  </main>;
}
