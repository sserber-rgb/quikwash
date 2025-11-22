import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { 
  getFirestore, collection, addDoc, updateDoc, 
  doc, onSnapshot, serverTimestamp, 
} from 'firebase/firestore';
import { 
  getAuth, signInAnonymously, onAuthStateChanged, 
  signInWithCustomToken 
} from 'firebase/auth';
import { 
  MapPin, Calendar, AlertCircle, 
  CheckCircle2, Truck, ShoppingCart, Filter,
  Plus, Clock, Droplets,
  ClipboardList, Lock, X, Waves
} from 'lucide-react';

// --- CONFIGURATION ---
let firebaseConfig;
let isPreviewEnv = false;

if (typeof __firebase_config !== 'undefined') {
  firebaseConfig = JSON.parse(__firebase_config);
  isPreviewEnv = true;
} else {
  // YOUR KEYS
  firebaseConfig = {
    apiKey: "AIzaSyCLkqKeLv_6O9E2-fN1pnSFuvUawPkEpuo",
    authDomain: "carwash-supply.firebaseapp.com",
    projectId: "carwash-supply",
    storageBucket: "carwash-supply.firebasestorage.app",
    messagingSenderId: "520375873216",
    appId: "1:520375873216:web:54ed9f8bfb5ff286400725",
    measurementId: "G-VK237KHK9P"
  };
}

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- HELPERS ---
const getCollectionPath = () => {
  if (isPreviewEnv && typeof __app_id !== 'undefined') {
    return collection(db, 'artifacts', __app_id, 'public', 'data', 'supplyRequests');
  }
  return collection(db, 'quikwash_requests');
};

const getDocPath = (id) => {
  if (isPreviewEnv && typeof __app_id !== 'undefined') {
    return doc(db, 'artifacts', __app_id, 'public', 'data', 'supplyRequests', id);
  }
  return doc(db, 'quikwash_requests', id);
};

// --- CONSTANTS ---
const LOCATIONS = ['Encino', 'Hawthorne', 'Santa Monica', 'La Brea'];
const CATEGORIES = ['Cleaning Supplies', 'Team Member', 'Uniforms', 'Carwash Supplies', 'Equipment', 'Other'];
const COLORS = { primary: '#002d5f', accent: '#00adee', bg: '#f3f4f6' };

const styles = {
  container: { fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif', backgroundColor: COLORS.bg, minHeight: '100vh', paddingBottom: '80px' },
  header: { backgroundColor: COLORS.primary, color: 'white', position: 'sticky', top: 0, zIndex: 50, boxShadow: '0 2px 4px rgba(0,0,0,0.1)' },
  headerInner: { maxWidth: '800px', margin: '0 auto', padding: '0 16px', height: '64px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  logoArea: { display: 'flex', alignItems: 'center' },
  logoText: { fontSize: '20px', fontWeight: 'bold', lineHeight: 1, marginLeft: '8px' },
  subText: { fontSize: '10px', textTransform: 'uppercase', letterSpacing: '1px', opacity: 0.8, marginLeft: '8px', paddingLeft: '8px', borderLeft: '1px solid rgba(255,255,255,0.3)' },
  main: { maxWidth: '800px', margin: '32px auto', padding: '0 16px' },
  card: { backgroundColor: 'white', borderRadius: '12px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)', overflow: 'hidden', marginBottom: '24px', border: '1px solid #e5e7eb' },
  cardHeader: { backgroundColor: COLORS.primary, padding: '16px', color: 'white' },
  cardTitle: { fontSize: '18px', fontWeight: '600', display: 'flex', alignItems: 'center', margin: 0 },
  form: { padding: '20px' },
  input: { width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '16px', boxSizing: 'border-box', marginBottom: 16 },
  select: { width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #d1d5db', fontSize: '16px', backgroundColor: 'white', boxSizing: 'border-box', marginBottom: 16 },
  button: { width: '100%', padding: '12px', backgroundColor: COLORS.accent, color: 'white', border: 'none', borderRadius: '6px', fontSize: '16px', fontWeight: '600', cursor: 'pointer' },
  requestItem: { backgroundColor: 'white', padding: '16px', borderRadius: '8px', border: '1px solid #e5e7eb', marginBottom: '12px', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' },
  badge: (color, bg) => ({ display: 'inline-flex', alignItems: 'center', padding: '2px 8px', borderRadius: '12px', fontSize: '12px', fontWeight: '600', color: color, backgroundColor: bg }),
  roleSwitch: { backgroundColor: 'rgba(0,0,0,0.2)', borderRadius: '8px', padding: '4px', display: 'flex' },
  roleBtn: (active) => ({ padding: '6px 12px', borderRadius: '6px', border: 'none', fontSize: '13px', fontWeight: '500', cursor: 'pointer', backgroundColor: active ? COLORS.accent : 'transparent', color: active ? 'white' : 'rgba(255,255,255,0.7)' }),
  grid2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' },
};

const StatusBadge = ({ status }) => {
  const configs = {
    'Ordered': { color: '#00adee', bg: '#e0f2fe', icon: ShoppingCart },
    'Delivered': { color: '#16a34a', bg: '#dcfce7', icon: CheckCircle2 },
    'default': { color: '#6b7280', bg: '#f3f4f6', icon: ClipboardList }
  };
  const { color, bg, icon: Icon } = configs[status] || configs['default'];
  return <span style={styles.badge(color, bg)}><Icon size={12} style={{marginRight:4}}/> {status === 'Submitted' ? 'New Request' : status}</span>;
};

// --- MAIN COMPONENT ---
export default function SupplyManager() {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState('teamMember');
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [logoError, setLogoError] = useState(false);

  const [newRequest, setNewRequest] = useState({ location: LOCATIONS[0], category: CATEGORIES[0], itemName: '', priority: 'Medium', neededBy: '', notes: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [teamLoc, setTeamLoc] = useState('All');
  const [mgmtLoc, setMgmtLoc] = useState('All');

  // AUTH
  useEffect(() => {
    const init = async () => {
      try {
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) { 
          await signInWithCustomToken(auth, __initial_auth_token); 
        } else { 
          await signInAnonymously(auth); 
        }
      } catch (err) { console.error("Auth failed", err); }
    };
    init();
    return onAuthStateChanged(auth, setUser);
  }, []);

  // DATA
  useEffect(() => {
    if (!user) return;
    const q = getCollectionPath();
    const unsub = onSnapshot(q, (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data(), createdAt: d.data().createdAt?.toDate() || new Date() }));
      data.sort((a, b) => b.createdAt - a.createdAt);
      setRequests(data);
      setLoading(false);
    });
    return () => unsub();
  }, [user]);

  // HANDLERS
  const handleCreate = async (e) => {
    e.preventDefault();
    if (!user) return;
    setIsSubmitting(true);
    try {
      await addDoc(getCollectionPath(), { ...newRequest, status: 'Submitted', createdAt: serverTimestamp(), userId: user.uid });
      setNewRequest(p => ({ ...p, itemName: '', notes: '' }));
      alert("Request Sent!");
    } catch(e) { console.error(e); alert("Error submitting."); }
    setIsSubmitting(false);
  };

  const updateStatus = async (id, status) => {
    if (!user) return;
    await updateDoc(getDocPath(id), { status });
  };

  const teamList = useMemo(() => requests.filter(r => r.status !== 'Delivered' && (teamLoc === 'All' || r.location === teamLoc)), [requests, teamLoc]);
  const mgmtList = useMemo(() => requests.filter(r => (mgmtLoc === 'All' || r.location === mgmtLoc)), [requests, mgmtLoc]);

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <div style={styles.headerInner}>
          <div style={styles.logoArea}>
            {/* LOGO LOGIC: Tries to load 'logo.png', falls back to text if missing */}
            {!logoError ? (
              <img 
                src="./logo.png" 
                alt="QuikWash" 
                style={{height: '32px', objectFit: 'contain'}}
                onError={() => setLogoError(true)} 
              />
            ) : (
              <>
                <Waves size={24} color="white" />
                <span style={styles.logoText}>QuikWash</span>
              </>
            )}
            <span style={styles.subText}>Supply Hub</span>
          </div>
          <div style={styles.roleSwitch}>
            <button onClick={() => setRole('teamMember')} style={styles.roleBtn(role === 'teamMember')}>Team</button>
            <button onClick={() => { const p = prompt("Password?"); if(p==='text') setRole('management'); }} style={styles.roleBtn(role === 'management')}>Mgmt</button>
          </div>
        </div>
      </div>

      <main style={styles.main}>
        {loading ? (
          <div style={{textAlign:'center', padding: 40, color:'#6b7280'}}>Loading App...</div>
        ) : role === 'teamMember' ? (
          
          // --- TEAM MEMBER VIEW ---
          <div className="animate-in">
            <div style={styles.card}>
              <div style={styles.cardHeader}>
                <div style={styles.cardTitle}><Plus size={20} style={{marginRight:8}}/> New Request</div>
              </div>
              <form onSubmit={handleCreate} style={styles.form}>
                <div style={{...styles.grid2, marginBottom: 16}}>
                  <div>
                    <label style={styles.label}>Location</label>
                    <select style={styles.select} value={newRequest.location} onChange={e => setNewRequest({...newRequest, location: e.target.value})}>
                      {LOCATIONS.map(l => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={styles.label}>Category</label>
                    <select style={styles.select} value={newRequest.category} onChange={e => setNewRequest({...newRequest, category: e.target.value})}>
                      {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                </div>
                <div style={{marginBottom: 16}}>
                  <label style={styles.label}>Item Name</label>
                  <input style={styles.input} required placeholder="e.g. Blue Towels" value={newRequest.itemName} onChange={e => setNewRequest({...newRequest, itemName: e.target.value})} />
                </div>
                <div style={{...styles.grid2, marginBottom: 16}}>
                  <div>
                    <label style={styles.label}>Priority</label>
                    <select style={styles.select} value={newRequest.priority} onChange={e => setNewRequest({...newRequest, priority: e.target.value})}>
                      {['Low','Medium','High','Critical'].map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  <div>
                    <label style={styles.label}>Needed By</label>
                    <input type="date" style={styles.input} required value={newRequest.neededBy} onChange={e => setNewRequest({...newRequest, neededBy: e.target.value})} />
                  </div>
                </div>
                <button type="submit" disabled={isSubmitting} style={{...styles.button, opacity: isSubmitting ? 0.7 : 1}}>
                  {isSubmitting ? 'Sending...' : 'Submit Request'}
                </button>
              </form>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <h3 style={{ fontSize: 18, fontWeight: 'bold', color: '#111', margin: 0 }}>Incoming Deliveries</h3>
              <select style={{...styles.select, width: 'auto', fontSize: 14, marginBottom: 0, padding: '6px 12px'}} value={teamLoc} onChange={e => setTeamLoc(e.target.value)}>
                <option value="All">All Locations</option>
                {LOCATIONS.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>

            {teamList.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: '#9ca3af', border: '2px dashed #e5e7eb', borderRadius: 12 }}>No pending deliveries.</div>
            ) : (
              <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
                {teamList.map(req => (
                  <div key={req.id} style={styles.requestItem}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                      <span style={{ fontSize: 12, fontWeight: 'bold', color: '#6b7280', textTransform: 'uppercase' }}>{req.location}</span>
                      <span style={{ fontSize: 12, color: req.priority === 'Critical' ? 'red' : '#6b7280' }}>{req.priority}</span>
                    </div>
                    <div style={{ fontSize: 16, fontWeight: 'bold', color: '#111' }}>{req.itemName}</div>
                    <div style={{ fontSize: 14, color: '#6b7280', marginBottom: 12 }}>{req.category}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <StatusBadge status={req.status} />
                      {req.status === 'Ordered' && (
                        <button onClick={() => updateStatus(req.id, 'Delivered')} style={{ padding: '6px 12px', backgroundColor: '#16a34a', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 13 }}>
                          Confirm Received
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        ) : (
          
          // --- MANAGEMENT VIEW ---
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, backgroundColor: 'white', padding: 16, borderRadius: 12, border: '1px solid #e5e7eb' }}>
              <h2 style={{ margin: 0, fontSize: 18, fontWeight: 'bold', display: 'flex', alignItems: 'center' }}>
                <ClipboardList size={20} style={{ marginRight: 8 }}/> Dashboard
              </h2>
              <select style={{...styles.select, width: 'auto', marginBottom: 0}} value={mgmtLoc} onChange={e => setMgmtLoc(e.target.value)}>
                <option value="All">All Locations</option>
                {LOCATIONS.map(l => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>

            <div style={{ display: 'grid', gap: 16 }}>
              {mgmtList.map(req => (
                <div key={req.id} style={styles.requestItem}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 'bold', color: '#6b7280' }}>{req.location} • {req.category}</div>
                      <div style={{ fontSize: 16, fontWeight: 'bold', marginTop: 4 }}>{req.itemName}</div>
                      <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 4 }}>Need by: {req.neededBy}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <StatusBadge status={req.status} />
                      <div style={{ marginTop: 8 }}>
                        {req.status === 'Submitted' && (
                          <button onClick={() => updateStatus(req.id, 'Ordered')} style={{ padding: '6px 12px', backgroundColor: COLORS.accent, color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer', fontSize: 13 }}>
                            Mark Ordered
                          </button>
                        )}
                        {req.status === 'Ordered' && <div style={{fontSize:12, color: '#6b7280', fontStyle: 'italic'}}>Waiting for team...</div>}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              {mgmtList.length === 0 && <div style={{textAlign:'center', padding: 40, color: '#9ca3af'}}>No requests found.</div>}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}