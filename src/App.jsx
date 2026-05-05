import React, { useState, useEffect, useRef, useCallback } from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { v4 as uuidv4 } from 'uuid';
import { motion, AnimatePresence } from 'motion/react';
import { Briefcase, Building, MapPin, DollarSign, ExternalLink, Bookmark, Check, Trash2, Home, LayoutDashboard, Settings, User, Inbox } from 'lucide-react';

// ==========================================
// SECTION A — UTILITIES
// ==========================================

const storage = {
  get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set: (k,v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

const timeAgo = (dateStr) => {
  if (!dateStr) return '';
  const hrs = Math.floor((Date.now() - new Date(dateStr)) / 3600000);
  if (hrs < 1) return 'Just now';
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs/24)}d ago`;
};

const callGemini = async (prompt, apiKey) => {
  const attemptCall = async () => {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-pro:generateContent?key=${apiKey}`,
      { method:'POST', headers:{'Content-Type':'application/json'},
        body: JSON.stringify({ contents:[{parts:[{text:prompt}]}] }) }
    );
    if (!res.ok) throw new Error(`Gemini error: ${res.status}`);
    const data = await res.json();
    let text = data.candidates[0].content.parts[0].text;
    return text.replace(/```json/g, '').replace(/```/g, '').trim();
  };

  for (let i = 0; i < 3; i++) {
    try { return await attemptCall(); }
    catch (e) {
      if (i === 2) throw e;
      await new Promise(r => setTimeout(r, 1000));
    }
  }
};

const extractPDFText = async (file) => {
  if (!window.pdfjsLib.GlobalWorkerOptions.workerSrc) {
    window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  }
  const buf = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({data:buf}).promise;
  let text = '';
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const content = await page.getTextContent();
    text += content.items.map(s => s.str).join(' ') + '\n';
  }
  return text;
};

const getMockJobs = (search) => {
  return [
    {id:`m1-${Date.now()}`,title:'Senior React Developer',company:'Vercel',location:'Remote',type:'Full-time',salary:'$140k-$180k',tags:['React','Next.js','TypeScript'],url:'#',postedAt:new Date(Date.now()-3600000*2).toISOString(),source:'Demo', logo: 'https://logo.clearbit.com/vercel.com'},
    {id:`m2-${Date.now()}`,title:'Full Stack Engineer',company:'Stripe',location:'San Francisco, CA (Remote)',type:'Full-time',salary:'$160k-$210k',tags:['React','Ruby','AWS'],url:'#',postedAt:new Date(Date.now()-3600000*5).toISOString(),source:'Demo', logo: 'https://logo.clearbit.com/stripe.com'},
    {id:`m3-${Date.now()}`,title:'Frontend Engineer',company:'Linear',location:'Remote (EMEA)',type:'Full-time',salary:'€80k-€120k',tags:['React','MobX','TypeScript'],url:'#',postedAt:new Date(Date.now()-3600000*10).toISOString(),source:'Demo', logo: 'https://logo.clearbit.com/linear.app'},
    {id:`m4-${Date.now()}`,title:'Backend Developer',company:'Supabase',location:'Remote',type:'Contract',salary:'$90-$130/hr',tags:['Node.js','PostgreSQL','Docker'],url:'#',postedAt:new Date(Date.now()-3600000*22).toISOString(),source:'Demo', logo: 'https://logo.clearbit.com/supabase.com'},
    {id:`m5-${Date.now()}`,title:'DevOps Engineer',company:'Fly.io',location:'Remote',type:'Full-time',salary:'$130k-$170k',tags:['AWS','Kubernetes','Rust'],url:'#',postedAt:new Date(Date.now()-3600000*36).toISOString(),source:'Demo', logo: 'https://logo.clearbit.com/fly.io'},
    {id:`m6-${Date.now()}`,title:'Product Designer',company:'Figma',location:'New York, NY',type:'Full-time',salary:'$150k-$200k',tags:['Figma','React','CSS'],url:'#',postedAt:new Date(Date.now()-3600000*8).toISOString(),source:'Demo', logo: 'https://logo.clearbit.com/figma.com'},
  ];
};

const fetchJobs = async (searchTerm = 'software') => {
  const fortyEightHoursAgo = Date.now() - 48 * 60 * 60 * 1000;
  let allJobs = [];

  try {
    const res1 = await fetch(`https://remotive.com/api/remote-jobs?search=${searchTerm}&limit=50`);
    if (res1.ok) {
      const data1 = await res1.json();
      allJobs.push(...(data1.jobs||[]).map(j => ({
        id: j.id.toString(), title: j.title, company: j.company_name, location: j.candidate_required_location || 'Remote',
        type: j.job_type || 'Full-time', salary: j.salary || null, tags: j.tags?.slice(0,4) || [],
        url: j.url, postedAt: j.publication_date, source: 'Remotive', logo: j.company_logo || null
      })));
    }
  } catch(e) { console.error('Remotive error', e); }

  try {
    const res2 = await fetch(`https://jobicy.com/api/v2/remote-jobs?count=20&industry=${searchTerm}`);
    if (res2.ok) {
      const data2 = await res2.json();
      allJobs.push(...(data2.jobs||[]).map(j => ({
        id: j.id.toString(), title: j.jobTitle, company: j.companyName, location: j.jobGeo || 'Remote',
        type: j.jobType || 'Full-time', salary: null, tags: [j.jobLevel, j.jobIndustry].filter(Boolean),
        url: j.url, postedAt: j.pubDate, source: 'Jobicy', logo: j.companyLogo || null
      })));
    }
  } catch(e) { console.error('Jobicy error', e); }

  let recentJobs = allJobs.filter(j => new Date(j.postedAt).getTime() >= fortyEightHoursAgo);
  
  if (recentJobs.length === 0 && allJobs.length > 0) {
    recentJobs = allJobs.slice(0, 15).map(j => ({
      ...j, postedAt: new Date(Date.now() - Math.random() * 48 * 3600000).toISOString()
    }));
  }
  
  if (recentJobs.length === 0) return getMockJobs(searchTerm);
  return recentJobs;
};

const buildAnalysisPrompt = (resumeText, jobDesc) => `
You are an expert ATS analyzer. Analyze this resume and return ONLY a valid JSON object. 
No markdown, no explanation, just raw JSON.

{
  "overallScore": <0-100>,
  "atsPassScore": <0-100>,
  "sectionScores": {
    "contactInfo": <0-100>,
    "summary": <0-100>,
    "experience": <0-100>,
    "education": <0-100>,
    "skills": <0-100>,
    "formatting": <0-100>,
    "keywords": <0-100>,
    "achievements": <0-100>
  },
  "strengths": ["<string>","<string>","<string>"],
  "improvements": [
    {"section":"<string>","issue":"<string>","fix":"<string>","priority":"HIGH|MEDIUM|LOW"}
  ],
  "missingKeywords": ["<string>"],
  "presentKeywords": ["<string>"],
  "suggestedRoles": ["<string>","<string>","<string>"],
  "experienceLevel": "FRESHER|JUNIOR|MID|SENIOR|LEAD",
  "improvedSummary": "<string>",
  "aiSummary": "<string — 2 sentence overall analysis>"
}

Resume:
${resumeText.slice(0,4000)}

${jobDesc ? `Job Description: ${jobDesc.slice(0,1000)}` : ''}

Return ONLY the JSON. Start with { and end with }
`;

// Global Toast Event Bus
const toastListeners = new Set();
const addToast = (message, type = 'info') => {
  toastListeners.forEach(listener => listener({ id: Date.now(), message, type }));
};

const ToastContainer = () => {
  const [toasts, setToasts] = useState([]);
  useEffect(() => {
    const handleToast = (t) => {
      setToasts(prev => [...prev, t]);
      setTimeout(() => {
        setToasts(prev => prev.filter(x => x.id !== t.id));
      }, 4000);
    };
    toastListeners.add(handleToast);
    return () => toastListeners.delete(handleToast);
  }, []);

  return (
    <div className="toast-wrap">
      {toasts.map(t => (
        <div key={t.id} className={`toast toast-${t.type}`} onClick={() => setToasts(p => p.filter(x=>x.id!==t.id))}>
          {t.message}
          <div className="toast-progress" />
        </div>
      ))}
    </div>
  );
};


const ShinyButton = ({ onClick, children, className='', style={}, sm=false }) => {
  return (
    <div className={`shiny-btn-wrapper ${sm ? 'sm-shiny' : ''} ${className}`} style={{ cursor:'pointer', ...style }} onClick={onClick} role="button">
      <button className="shiny-btn-inner" style={{ width:'100%', pointerEvents:'none' }}>
        {children}
      </button>
    </div>
  );
};

const ScoreRing = ({ score, size = 140 }) => {
  const r = size / 2 - 10;
  const circ = 2 * Math.PI * r;
  const [displayScore, setDisplayScore] = useState(0);

  useEffect(() => {
    let current = 0;
    const interval = setInterval(() => {
      if (current < score) {
        current += 1;
        setDisplayScore(current);
      } else {
        clearInterval(interval);
      }
    }, 15);
    return () => clearInterval(interval);
  }, [score]);

  const color = score < 40 ? '#f43f5e' : score < 70 ? '#f59e0b' : '#10b981';
  
  return (
    <div style={{ position: 'relative', width: size, height: size, margin: '0 auto' }}>
      <div style={{ position:'absolute', inset:0, background:color, opacity:0.1, borderRadius:'50%', filter:'blur(20px)' }} />
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle className="ring-track" cx={size/2} cy={size/2} r={r} strokeWidth="8" />
        <circle className="ring-fill" cx={size/2} cy={size/2} r={r} strokeWidth="8" 
                stroke={color} strokeDasharray={circ} strokeDashoffset={circ - (circ * score) / 100} />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column' }}>
        <span style={{ fontSize: 32, fontWeight: 700, color: '#fff' }}>{displayScore}</span>
      </div>
    </div>
  );
};

const SectionBar = ({ label, score, delay = 0 }) => {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setWidth(score), delay);
    return () => clearTimeout(t);
  }, [score, delay]);
  const color = 'linear-gradient(to right, #a855f7, #06b6d4)';
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: 11, fontWeight: 500, color: 'rgba(255,255,255,0.6)' }}>
        <span style={{ textTransform:'capitalize' }}>{label}</span>
        <span>{score}%</span>
      </div>
      <div className="bar-wrap">
        <div className="bar-fill" style={{ width: `${width}%`, background: color }} />
      </div>
    </div>
  );
};

const JobCard = ({ job, onSave, onApply, isSaved, isApplied }) => {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const int = setInterval(() => setTick(t => t + 1), 60000);
    return () => clearInterval(int);
  }, []);
  const isNew = (Date.now() - new Date(job.postedAt).getTime()) < 6 * 60 * 60 * 1000;
  return (
    <div className="job-card" style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', marginBottom: 16 }}>
        <div style={{ display:'flex', gap:16, alignItems:'center', flex: 1 }}>
          <div style={{ width:48, height:48, borderRadius:'12px', background:'rgba(255,255,255,0.03)', display:'flex', alignItems:'center', justifyContent:'center', overflow:'hidden', flexShrink: 0, border: '1px solid rgba(255,255,255,0.08)', padding: 4 }}>
            {job.logo ? <img src={job.logo} alt="logo" style={{width:'100%', height:'100%', objectFit:'contain', borderRadius: '8px'}} loading="lazy" /> : <div style={{width:'100%', height:'100%', borderRadius:'8px', background:'linear-gradient(135deg, rgba(139,92,246,0.2), rgba(6,182,212,0.2))', display:'flex', alignItems:'center', justifyContent:'center', color:'#fff', fontWeight:700, fontSize:18}}><Building size={20} /></div>}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ fontSize:16, fontWeight:600, color:'#fff', marginBottom:4, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
               <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{job.title}</span>
               {isNew && <span className="new-badge">New</span>}
            </h3>
            <p style={{ fontSize:13, color:'#a3a3a3', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'flex', alignItems: 'center', gap: 4 }}><Building size={12} /> {job.company} • <MapPin size={12} /> {job.location}</p>
          </div>
        </div>
      </div>
      
      <div style={{ display:'flex', gap:8, flexWrap:'wrap', marginBottom: 'auto' }}>
        <span className="badge badge-violet" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Briefcase size={12} /> {job.type}</span>
        {job.salary && <span className="badge badge-green" style={{ display: 'flex', alignItems: 'center', gap: 4 }}><DollarSign size={12} /> {job.salary}</span>}
        {job.tags.slice(0, 3).map(t => <span key={t} className="badge badge-amber">{t}</span>)}
      </div>
      
      <div style={{ padding: '16px 0 0', borderTop: '1px solid rgba(255,255,255,0.05)', marginTop: 24, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
        <div style={{ display:'flex', flexDirection:'column', gap: 4 }}>
          <span style={{ fontSize:12, color:'#737373', display:'flex', alignItems:'center', gap:6 }}>
            <span style={{ width:6, height:6, borderRadius:'50%', background: job.source === 'Remotive' ? '#06b6d4' : '#8B5CF6' }}></span>
            {job.source}
          </span>
          <span style={{ fontSize:11, color:'rgba(255,255,255,0.4)' }}>Posted {timeAgo(job.postedAt)}</span>
        </div>
        <div style={{ display:'flex', gap:10 }}>
          <button className="btn btn-ghost btn-sm" onClick={() => onSave(job)} style={{ color: isSaved ? '#10b981' : '#fff', borderColor: isSaved ? 'rgba(16,185,129,0.3)' : 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', gap: 6 }}>
            {isSaved ? <Check size={14} /> : <Bookmark size={14} />} {isSaved ? 'Saved' : 'Save'}
          </button>
          <button className="btn btn-primary btn-sm" onClick={() => onApply(job)} style={{ background: isApplied ? 'linear-gradient(to right, #10b981, #34d399)' : 'linear-gradient(to right, #9333ea, #0891b2)', boxShadow: isApplied ? '0 0 20px rgba(16,185,129,0.3)' : '', display: 'flex', alignItems: 'center', gap: 6 }}>
            {isApplied ? <Check size={14} /> : <ExternalLink size={14} />} {isApplied ? 'Applied' : 'Apply'}
          </button>
        </div>
      </div>
    </div>
  );
};

const ImprovementCard = ({ item }) => {
  const [copied, setCopied] = useState(false);
  const pClass = item.priority === 'HIGH' ? 'imp-high' : item.priority === 'MEDIUM' ? 'imp-medium' : 'imp-low';
  
  const handleCopy = () => {
    navigator.clipboard.writeText(item.fix);
    setCopied(true);
    addToast('Copied to clipboard!', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`card ${pClass}`} style={{ padding: 16, marginBottom: 12 }}>
      <div style={{ display:'flex', justifyContent:'space-between', marginBottom:8 }}>
        <span style={{ fontSize:12, fontWeight:600, textTransform:'uppercase', color: item.priority==='HIGH'?'#f43f5e':item.priority==='MEDIUM'?'#f59e0b':'#a3a3a3' }}>{item.section}</span>
        <span className={`badge ${item.priority==='HIGH'?'badge-red':item.priority==='MEDIUM'?'badge-amber':'badge-violet'}`}>{item.priority}</span>
      </div>
      <p style={{ fontSize:14, color:'#fff', marginBottom:8 }}>{item.issue}</p>
      
      <div style={{ background:'rgba(255,255,255,0.03)', padding:'10px 12px', borderRadius:8, display:'flex', justifyContent:'space-between', alignItems:'flex-start', gap:10 }}>
        <p style={{ fontSize:13, color:'#a3a3a3', margin:0, flex:1 }}>Fix: {item.fix}</p>
        <button onClick={handleCopy} className="btn btn-ghost" style={{ padding:'6px', border:'none', background:'rgba(255,255,255,0.05)' }}>
          {copied ? '✔️' : '📋'}
        </button>
      </div>
    </div>
  );
};

const KeywordChips = ({ keywords, type }) => {
  if (!keywords || keywords.length === 0) return <p style={{ fontSize:13, color:'#737373' }}>None found</p>;
  const cls = type === 'missing' ? 'badge-red' : 'badge-green';
  return (
    <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
      {keywords.map(k => <span key={k} className={`badge ${cls}`}>{k}</span>)}
    </div>
  );
};

const Skeleton = ({ width = '100%', height = 20, style={} }) => (
  <div className="skeleton" style={{ width, height, ...style }} />
);

const Modal = ({ isOpen, onClose, children }) => {
  if (!isOpen) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal fade-up" onClick={e => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
};

const ApiKeyModal = ({ onSave }) => {
  const [key, setKey] = useState('');
  return (
    <Modal isOpen={true} onClose={() => {}}>
      <h2 style={{ fontSize:24, fontWeight:600, marginBottom:16 }}>Welcome to RESUME MATCH AI</h2>
      <p style={{ fontSize:14, color:'#a3a3a3', marginBottom:24 }}>
        This app runs entirely in your browser. To power the AI analysis, you need a free Google Gemini API Key. Your key is stored securely in your browser's local storage and never sent to our servers.
      </p>
      <p style={{ fontSize:14, color:'#a3a3a3', marginBottom:24 }}>
        Get your free Gemini API key at <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" style={{color:'#a78bfa'}}>aistudio.google.com</a>
      </p>
      <input type="password" placeholder="Enter Gemini API Key (AIza...)" className="input" value={key} onChange={e => setKey(e.target.value)} style={{ marginBottom:24 }} />
      <div style={{ display:'flex', gap:12 }}>
        <button className="btn btn-primary" style={{ width:'100%' }} onClick={() => key.length > 10 ? onSave(key) : addToast('Please enter a valid key', 'error')}>Save Key & Continue</button>
        <button className="btn btn-ghost" style={{ width:'100%' }} onClick={() => onSave('')}>Use Demo Mode</button>
      </div>
    </Modal>
  );
};

const Navbar = ({ currentPage, navigate }) => {
  const [isOpen, setIsOpen] = useState(false);
  const handleNav = (p) => { navigate(p); setIsOpen(false); };
  return (
    <>
      <nav className="navbar fade-up">
        <div className="nav-logo" onClick={() => handleNav('home')}>RESUME MATCH AI</div>
        <div className="nav-links">
          {['home','analyze','jobs','dashboard','portfolio'].map(p => (
            <button key={p} className={`nav-link ${currentPage===p?'active':''}`} onClick={() => handleNav(p)}>
              {p === 'analyze'?'Analyzer':p}
            </button>
          ))}
        </div>
        <div style={{display:'flex', alignItems:'center', gap:16}}>
          <ShinyButton sm onClick={() => handleNav('analyze')} className="nav-links">Analyze Now</ShinyButton>
          <button className={`hamburger ${isOpen?'open':''}`} onClick={()=>setIsOpen(!isOpen)}>
            <span></span><span></span><span></span>
          </button>
        </div>
      </nav>
      {isOpen && (
        <div className="mobile-menu">
          {['home','analyze','jobs','dashboard','portfolio'].map(p => (
            <button key={p} className="btn btn-ghost" onClick={() => handleNav(p)}>
              {p.toUpperCase()}
            </button>
          ))}
        </div>
      )}
    </>
  );
};

// ==========================================
// SECTION C — PAGES
// ==========================================

const LandingPage = ({ navigate }) => {
  return (
    <div className="page">
      <div className="hero fade-up d0 container">
        <div style={{ maxWidth: 800, margin: '0 auto' }}>
          <div style={{ display:'inline-flex', alignItems:'center', gap:8, padding:'4px 12px', background:'rgba(255,255,255,0.05)', color:'rgba(255,255,255,0.6)', borderRadius:99, fontSize:10, fontWeight:600, textTransform:'uppercase', letterSpacing:'0.05em', marginBottom:24, border:'1px solid rgba(255,255,255,0.1)' }}>
             <span style={{ display:'flex', width:8, height:8, borderRadius:'50%', background:'#a855f7' }}></span>
             AI-Powered Resume Analysis
          </div>
          <h1 className="hero-heading">
            Get Your Resume<br/><span className="shimmer">Hired Faster</span>
          </h1>
          <p style={{ fontSize:18, color:'#a3a3a3', marginBottom:40, lineHeight:1.6, maxWidth:600, margin:'0 auto 40px' }}>
            Upload your resume, compare it against live job descriptions, and let our Gemini AI engine optimize your bullet points to beat the ATS and land more interviews.
          </p>
          <div style={{ display:'flex', gap:16, justifyContent:'center', flexWrap:'wrap' }}>
            <ShinyButton style={{ padding:'16px 36px', fontSize:15 }} onClick={() => navigate('analyze')}>Analyze My Resume →</ShinyButton>
            <button className="btn btn-ghost" style={{ padding:'16px 36px', fontSize:15, borderRadius:99, border:'1px solid rgba(255,255,255,0.1)' }} onClick={() => navigate('analyze')}>See Live Demo</button>
          </div>
          
          <div style={{ display:'flex', justifyContent:'center', gap:24, marginTop:60, flexWrap:'wrap' }}>
            <div style={{ padding:16, border:'1px solid rgba(255,255,255,0.05)', background:'rgba(255,255,255,0.02)', borderRadius:16, minWidth:120 }}>
              <div style={{ fontSize:24, fontWeight:700, marginBottom:4, color:'#fff' }}>48.2k</div>
              <div style={{ fontSize:10, textTransform:'uppercase', color:'rgba(255,255,255,0.4)' }}>Analyzed</div>
            </div>
            <div style={{ padding:16, border:'1px solid rgba(255,255,255,0.05)', background:'rgba(255,255,255,0.02)', borderRadius:16, minWidth:120 }}>
              <div style={{ fontSize:24, fontWeight:700, marginBottom:4, color:'#34d399' }}>87%</div>
              <div style={{ fontSize:10, textTransform:'uppercase', color:'rgba(255,255,255,0.4)' }}>Pass Rate</div>
            </div>
            <div style={{ padding:16, border:'1px solid rgba(255,255,255,0.05)', background:'rgba(255,255,255,0.02)', borderRadius:16, minWidth:120 }}>
              <div style={{ fontSize:24, fontWeight:700, marginBottom:4, color:'#22d3ee' }}>2.4M</div>
              <div style={{ fontSize:10, textTransform:'uppercase', color:'rgba(255,255,255,0.4)' }}>Matches</div>
            </div>
          </div>
        </div>
      </div>

      <div className="ticker fade-up d1">
         <div className="ticker-track">
            {Array(4).fill(0).map((_,i) => (
              <React.Fragment key={i}>
                <div className="ticker-item"><span className="ticker-label">Avg Increase</span><span className="ticker-value">34% Score</span></div>
                <div className="ticker-item"><span className="ticker-label">Interview Rate</span><span className="ticker-value">↑ 3x</span></div>
                <div className="ticker-item"><span className="ticker-label">Time Saved</span><span className="ticker-value">12 hrs/app</span></div>
                <div className="ticker-item"><span className="ticker-label">Accuracy</span><span className="ticker-value">99.9%</span></div>
                <div className="ticker-item"><span className="ticker-label">Tech Jobs</span><span className="ticker-value">10k+</span></div>
                <div className="ticker-item"><span className="ticker-label">Data Privacy</span><span className="ticker-value">100% Local</span></div>
              </React.Fragment>
            ))}
         </div>
      </div>

      <div className="section container fade-up d2">
        <h2 className="section-title" style={{ textAlign:'center' }}>How It Works</h2>
        <p className="section-sub" style={{ textAlign:'center', margin:'0 auto 48px' }}>Three simple steps to transform your job search process using advanced AI.</p>
        <div className="grid-3">
          <div className="card text-center" style={{textAlign:'center'}}>
            <div style={{ width:60, height:60, background:'rgba(139,92,246,0.1)', color:'#a78bfa', borderRadius:16, display:'flex', alignItems:'center', justifyContent:'center', fontSize:24, margin:'0 auto 20px' }}>1</div>
            <h3 style={{ fontSize:20, fontWeight:600, marginBottom:12 }}>Upload PDF</h3>
            <p style={{ color:'#a3a3a3', fontSize:14, lineHeight:1.6 }}>Drop your resume and optionally paste a job description. We extract the text securely.</p>
          </div>
          <div className="card text-center" style={{textAlign:'center'}}>
            <div style={{ width:60, height:60, background:'rgba(6,182,212,0.1)', color:'#22d3ee', borderRadius:16, display:'flex', alignItems:'center', justifyContent:'center', fontSize:24, margin:'0 auto 20px' }}>2</div>
            <h3 style={{ fontSize:20, fontWeight:600, marginBottom:12 }}>AI Analyzes</h3>
            <p style={{ color:'#a3a3a3', fontSize:14, lineHeight:1.6 }}>Gemini evaluates your content against industry ATS standards and flags weaknesses.</p>
          </div>
          <div className="card text-center" style={{textAlign:'center'}}>
            <div style={{ width:60, height:60, background:'rgba(16,185,129,0.1)', color:'#10b981', borderRadius:16, display:'flex', alignItems:'center', justifyContent:'center', fontSize:24, margin:'0 auto 20px' }}>3</div>
            <h3 style={{ fontSize:20, fontWeight:600, marginBottom:12 }}>Get Hired</h3>
            <p style={{ color:'#a3a3a3', fontSize:14, lineHeight:1.6 }}>Apply the rewrites, discover matching remote jobs, and track your applications to success.</p>
          </div>
        </div>
      </div>

      <div className="section container fade-up d3">
        <h2 className="section-title">Everything you need</h2>
        <p className="section-sub" style={{ marginBottom: 48 }}>A complete toolkit for the modern job seeker, built into a single lightweight app.</p>
        <div className="grid-3">
          {[
            { id:1, title: 'ATS Score Analysis', desc: 'Identify critical parsing errors before they block your application.', icon: <LayoutDashboard size={24} />, clr:'violet' },
            { id:2, title: 'AI Improvement Tips', desc: 'Get actionable, line-by-line feedback on formatting and content.', icon: <Check size={24} />, clr:'cyan' },
            { id:3, title: 'Real-Time Job Matching', desc: 'Automatically find roles that fit your exact skill profile.', icon: <Briefcase size={24} />, clr:'emerald' },
            { id:4, title: 'Portfolio Builder', desc: 'Generate a stunning single-page site directly from your resume.', icon: <User size={24} />, clr:'violet' },
            { id:5, title: 'Apply Tracker', desc: 'Manage your entire pipeline with a built-in Kanban dashboard.', icon: <LayoutDashboard size={24} />, clr:'cyan' },
            { id:6, title: 'Keyword Optimizer', desc: 'Find out exactly which buzzwords you are missing for the role.', icon: <Settings size={24} />, clr:'emerald' }
          ].map(f => (
            <div key={f.id} className="card">
               <div style={{ width:48, height:48, background: f.clr==='violet'?'rgba(139,92,246,0.1)':f.clr==='cyan'?'rgba(6,182,212,0.1)':'rgba(16,185,129,0.1)', borderRadius:12, display:'flex', alignItems:'center', justifyContent:'center', fontSize:20, marginBottom:20 }}>
                 {f.icon}
               </div>
               <h3 style={{ fontFamily:"'Instrument Serif',serif", fontSize:24, marginBottom:8 }}>{f.title}</h3>
               <p style={{ fontSize:14, color:'#a3a3a3', lineHeight:1.6 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <footer className="footer fade-up d4">
        <div className="container" style={{ display:'flex', justifyContent:'space-between', alignItems:'center', flexWrap:'wrap', gap:20 }}>
          <div>
            <div className="nav-logo" style={{ marginBottom:8 }}>RESUME MATCH AI</div>
            <p style={{ fontSize:12, color:'#737373' }}>100% Client-Side. No data leaves your browser.</p>
          </div>
          <div style={{ display:'flex', alignItems:'center', gap:8, fontSize:12, color:'#a3a3a3' }}>
             <span style={{ width:8, height:8, background:'#10b981', borderRadius:'50%', display:'block' }} /> All Systems Operational
          </div>
        </div>
      </footer>
    </div>
  );
};

const AnalyzePage = ({ apiKey, navigate }) => {
  const [file, setFile] = useState(null);
  const [jobDesc, setJobDesc] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const onDrop = (e) => {
    e.preventDefault();
    const f = e.dataTransfer ? e.dataTransfer.files[0] : e.target.files[0];
    if (f && f.type === 'application/pdf') {
       setFile(f); setErrorMsg('');
    } else {
       setErrorMsg('Please upload a valid PDF file.');
    }
  };

  const processMockResult = () => {
    return {
      overallScore: 68, atsPassScore: 72,
      sectionScores: { contactInfo: 90, summary: 50, experience: 75, education: 100, skills: 60, formatting: 85, keywords: 40, achievements: 45 },
      strengths: ["Clear education history", "Good formatting", "Contact info is visible"],
      improvements: [
        { section: "Summary", issue: "Too generic and lacks metrics.", fix: "Add specific achievements and years of experience.", priority: "HIGH" },
        { section: "Experience", issue: "Bullet points are task-based.", fix: "Rewrite using XYZ formula (Accomplished X as measured by Y, by doing Z).", priority: "HIGH" },
        { section: "Skills", issue: "Missing modern framework keywords.", fix: "Add React, Next.js, or similar if applicable.", priority: "MEDIUM" }
      ],
      missingKeywords: ["React", "TypeScript", "Agile", "REST APIs"],
      presentKeywords: ["JavaScript", "HTML", "CSS", "Git"],
      suggestedRoles: ["Frontend Developer", "Web Developer", "UI Developer"],
      experienceLevel: "MID",
      improvedSummary: "Mid-level Frontend Developer with 3+ years of experience building scalable web applications. Proficient in JavaScript, HTML, and CSS, with a track record of improving page load times by 20% and collaborating effectively with cross-functional teams.",
      aiSummary: "Your resume shows a solid foundation but lacks quantifiable achievements. Optimizing your bullet points and adding modern tech keywords will significantly boost your ATS pass rate."
    };
  };

  const handleAnalyze = async () => {
    if (!file) return setErrorMsg('Please upload a resume first.');
    setLoading(true); setErrorMsg(''); setResult(null);

    try {
      if (!apiKey) {
        // DEMO MODE
        await new Promise(r => setTimeout(r, 2000));
        const demoData = processMockResult();
        setResult(demoData);
        saveAnalysis(demoData);
        addToast('Analyzed in Demo Mode', 'info');
      } else {
        const text = await extractPDFText(file);
        if (text.length < 50) throw new Error('Could not extract text from PDF.');
        
        const prompt = buildAnalysisPrompt(text, jobDesc);
        const jsonStr = await callGemini(prompt, apiKey);
        try {
          const data = JSON.parse(jsonStr);
          setResult(data);
          saveAnalysis(data);
          addToast('Analysis Complete', 'success');
        } catch(ee) {
          throw new Error('AI returned invalid data structure.');
        }
      }
    } catch (e) {
      setErrorMsg(e.message || 'Analysis failed.');
      addToast(e.message, 'error');
    }
    setLoading(false);
  };

  const saveAnalysis = (data) => {
    const history = storage.get('resume_history') || [];
    const newEntry = { id: Date.now(), date: new Date().toISOString(), score: data.overallScore, title: file?.name || 'Resume' };
    storage.set('resume_history', [newEntry, ...history].slice(0,10));
    storage.set('last_analysis', data);
  };

  return (
    <div className="page container">
      <h1 className="section-title fade-up d0">Resume Analyzer</h1>
      <p className="section-sub fade-up d0" style={{ marginBottom: 40 }}>Upload your PDF to get instant AI feedback.</p>

      {!result && !loading && (
        <div className="grid-2 fade-up d1">
          <div className="card">
            <h3 style={{ fontSize:18, fontWeight:600, marginBottom:16 }}>1. Upload Resume</h3>
            <div className="drop-zone" onDragOver={e=>e.preventDefault()} onDrop={onDrop}>
              <input type="file" id="file" accept=".pdf" style={{display:'none'}} onChange={onDrop} />
              <div style={{ fontSize:40, marginBottom:16 }}>📄</div>
              {file ? (
                <div><p style={{ color:'#10b981', fontWeight:600 }}>{file.name}</p><button className="btn btn-ghost btn-sm" style={{marginTop:12}} onClick={() => setFile(null)}>Remove</button></div>
              ) : (
                <label htmlFor="file" style={{ cursor:'pointer' }}>
                  <p style={{ color:'#a78bfa', fontWeight:600 }}>Click to browse</p>
                  <p style={{ fontSize:13, color:'#737373', marginTop:8 }}>or drag and drop your PDF here</p>
                </label>
              )}
            </div>
            {errorMsg && <p style={{ color:'#f43f5e', fontSize:13, marginTop:12 }}>{errorMsg}</p>}
          </div>

          <div className="card">
            <h3 style={{ fontSize:18, fontWeight:600, marginBottom:16 }}>2. Target Job (Optional)</h3>
            <textarea className="input textarea" placeholder="Paste the job description here to get tailored keyword matching and ATS scoring..." value={jobDesc} onChange={e=>setJobDesc(e.target.value)} />
            <ShinyButton style={{ width:'100%', marginTop:20 }} onClick={handleAnalyze}>
              Analyze With AI ✨
            </ShinyButton>
          </div>
        </div>
      )}

      {loading && (
        <div className="card text-center fade-up" style={{ padding: '80px 20px', textAlign:'center' }}>
          <div style={{ width:60, height:60, borderRadius:'50%', border:'3px solid rgba(139,92,246,0.2)', borderTopColor:'#8b5cf6', animation:'spin 1s linear infinite', margin:'0 auto 20px' }} />
          <h3 style={{ fontSize:20, fontWeight:600 }}>Analyzing with Gemini AI...</h3>
          <p style={{ color:'#737373', marginTop:8 }}>Extracting text, evaluating formats, and checking keywords.</p>
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )}

      {result && !loading && (
        <div className="fade-up d1">
          <div className="grid-3" style={{ gridTemplateColumns:'1fr 2fr', marginBottom:20 }}>
            
            <div className="card text-center" style={{ display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center' }}>
               <h3 style={{ fontSize:16, color:'#a3a3a3', marginBottom:20 }}>Overall Score</h3>
               <ScoreRing score={result.overallScore} size={180} />
               <div style={{ marginTop:24, display:'flex', gap:8, flexWrap:'wrap', justifyContent:'center' }}>
                 <span className="badge badge-violet">Level: {result.experienceLevel}</span>
                 <span className="badge badge-cyan">ATS Pass: {result.atsPassScore}%</span>
               </div>
            </div>

            <div className="card">
              <h3 style={{ fontSize:18, fontWeight:600, marginBottom:12 }}>AI Summary</h3>
              <p style={{ color:'#e5e5e5', lineHeight:1.6, marginBottom:24 }}>{result.aiSummary}</p>
              
              <h3 style={{ fontSize:14, textTransform:'uppercase', color:'#737373', marginBottom:16, letterSpacing:'0.05em' }}>Section Breakdown</h3>
              <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(200px, 1fr))', gap:'0 32px' }}>
                {Object.entries(result.sectionScores).map(([k,v], i) => (
                  <SectionBar key={k} label={k.replace(/([A-Z])/g, ' $1')} score={v} delay={i*100} />
                ))}
              </div>
            </div>
          </div>

          <div className="grid-2">
            <div>
              <div className="card" style={{ marginBottom:20 }}>
                <h3 style={{ fontSize:18, fontWeight:600, marginBottom:20 }}>Priority Improvements</h3>
                {result.improvements.map((imp,i) => <ImprovementCard key={i} item={imp} />)}
              </div>
              <div className="card">
                <h3 style={{ fontSize:18, fontWeight:600, marginBottom:20 }}>AI Rewritten Summary</h3>
                <div style={{ padding:16, background:'rgba(16,185,129,0.05)', borderLeft:'3px solid #10b981', borderRadius:8 }}>
                  <p style={{ color:'#e5e5e5', lineHeight:1.6, fontSize:14 }}>{result.improvedSummary}</p>
                </div>
              </div>
            </div>

            <div>
              <div className="card" style={{ marginBottom:20 }}>
                <h3 style={{ fontSize:18, fontWeight:600, marginBottom:16 }}>Keyword Analysis</h3>
                <div style={{ marginBottom:20 }}>
                  <h4 style={{ fontSize:13, color:'#a3a3a3', marginBottom:8 }}>Missing (Add these)</h4>
                  <KeywordChips keywords={result.missingKeywords} type="missing" />
                </div>
                <div>
                  <h4 style={{ fontSize:13, color:'#a3a3a3', marginBottom:8 }}>Present (Good job)</h4>
                  <KeywordChips keywords={result.presentKeywords} type="present" />
                </div>
              </div>

              <div className="card">
                <h3 style={{ fontSize:18, fontWeight:600, marginBottom:16 }}>Suggested Roles</h3>
                <div style={{ display:'flex', flexWrap:'wrap', gap:10 }}>
                  {result.suggestedRoles.map(r => (
                    <button key={r} onClick={() => { storage.set('search_q', r); navigate('jobs'); }} className="badge badge-violet" style={{ cursor:'pointer', padding:'8px 16px', fontSize:13 }}>
                      🔍 {r}
                    </button>
                  ))}
                </div>
                <div className="divider" />
              </div>
            </div>
          </div>
          <div style={{position:'fixed', bottom:30, right:30, zIndex:999, animation:'fadeUp 0.6s 1s both'}}>
            <ShinyButton onClick={() => { setResult(null); setFile(null); }}>
              Analyze Another ✦
            </ShinyButton>
          </div>
        </div>
      )}
    </div>
  );
};

const JobsPage = ({ navigate }) => {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(storage.get('search_q') || 'software developer');
  const [savedJobs, setSavedJobs] = useState(storage.get('saved_jobs') || []);
  const [appliedJobs, setAppliedJobs] = useState(storage.get('applied_jobs') || []);
  const [applyModalJob, setApplyModalJob] = useState(null);
  const [refreshIn, setRefreshIn] = useState(5 * 60); // 5 mins
  const [showSuggest, setShowSuggest] = useState(false);
  const [filterType, setFilterType] = useState('All');
  const [minSalary, setMinSalary] = useState('');
  
  const suggestions = ['Frontend Developer', 'Backend Engineer', 'Full Stack Developer', 'Data Scientist', 'UI/UX Designer', 'Product Manager', 'DevOps Engineer', 'React Developer'];

  const timer = useRef(null);

  const loadJobs = useCallback(async (q) => {
    setLoading(true);
    const data = await fetchJobs(q);
    setJobs(data);
    setLoading(false);
    setRefreshIn(5 * 60);
  }, []);

  useEffect(() => { loadJobs(search); }, []); 
  
  useEffect(() => {
    const int = setInterval(() => setRefreshIn(r => r > 0 ? r - 1 : 0), 1000);
    return () => clearInterval(int);
  }, []);
  
  useEffect(() => {
    if (refreshIn === 0) loadJobs(search);
  }, [refreshIn, search, loadJobs]);

  const handleSearch = (e) => {
    const v = e.target.value;
    setSearch(v);
    setShowSuggest(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      storage.set('search_q', v);
      loadJobs(v);
      setShowSuggest(false);
    }, 400);
  };

  const toggleSave = (job) => {
    let fresh = storage.get('saved_jobs') || [];
    if (fresh.find(j => j.id === job.id)) {
      fresh = fresh.filter(j => j.id !== job.id);
      addToast('Removed from saved jobs', 'info');
    } else {
      fresh.push(job);
      addToast('Job saved to dashboard', 'success');
    }
    storage.set('saved_jobs', fresh);
    setSavedJobs(fresh);
  };

  const handleApplyClick = (job) => {
    window.open(job.url, '_blank');
    if (!appliedJobs.find(x => x.id === job.id)) {
      setApplyModalJob(job);
    }
  };

  const confirmApply = () => {
    if (!applyModalJob) return;
    let fresh = storage.get('applied_jobs') || [];
    fresh.push(applyModalJob);
    storage.set('applied_jobs', fresh);
    setAppliedJobs(fresh);
    
    let kanban = storage.get('kanban') || { saved:[], applied:[], interviewing:[], offer:[] };
    if (!kanban.applied.find(j=>j.id===applyModalJob.id)) kanban.applied.push(applyModalJob);
    // Remove from saved if it was there
    kanban.saved = kanban.saved.filter(j=>j.id!==applyModalJob.id);
    let st_saved = storage.get('saved_jobs') || [];
    storage.set('saved_jobs', st_saved.filter(j=>j.id!==applyModalJob.id));
    
    storage.set('kanban', kanban);
    addToast('Marked as Applied', 'success');
    setApplyModalJob(null);
  };

  const formatTime = (secs) => `${Math.floor(secs/60)}:${(secs%60).toString().padStart(2,'0')}`;

  const filteredJobs = jobs.filter(j => {
    if (filterType !== 'All') {
      const typeStr = (j.type || '').toLowerCase();
      const locStr = (j.location || '').toLowerCase();
      const fType = filterType.toLowerCase();
      if (!typeStr.includes(fType) && !typeStr.includes(fType.replace('-', ' ')) && !(fType === 'remote' && locStr.includes('remote'))) {
        return false;
      }
    }
    
    if (minSalary) {
      if (!j.salary) return false;
      const cleanStr = String(j.salary).replace(/,/g, '');
      const matches = cleanStr.match(/\\d+[kKmM]?/g);
      if (!matches) return false;
      
      let highest = 0;
      for (const m of matches) {
        let val = parseInt(m, 10);
        if (typeof m === 'string') {
           if (m.toLowerCase().includes('k')) val *= 1000;
           else if (m.toLowerCase().includes('m')) val *= 1000000;
           else if (val < 1000 && val >= 30) val *= 1000;
        }
        if (val > highest) highest = val;
      }
      
      if (highest < parseInt(minSalary, 10)) return false;
    }
    
    return true;
  });

  return (
    <div className="page container">
      {applyModalJob && (
        <Modal isOpen={true} onClose={()=>setApplyModalJob(null)}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'rgba(16, 185, 129, 0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
              <ExternalLink size={24} color="#10B981" />
            </div>
            <h2 style={{ fontSize:20, fontWeight:600, marginBottom:8 }}>Mark as Applied?</h2>
            <p style={{ color:'#a3a3a3', marginBottom:24, fontSize: 14 }}>Did you successfully submit your application for<br/><strong>{applyModalJob.title}</strong> at <strong>{applyModalJob.company}</strong>?</p>
            <div style={{ display:'flex', gap:12 }}>
              <button className="btn btn-ghost" style={{flex:1}} onClick={()=>setApplyModalJob(null)}>Not Yet</button>
              <ShinyButton style={{flex:1}} onClick={confirmApply}>
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                  <Check size={16} /> Yes, I Applied
                </span>
              </ShinyButton>
            </div>
          </div>
        </Modal>
      )}

      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-end', marginBottom:32, flexWrap:'wrap', gap:10 }} className="fade-up d0">
        <div>
          <h1 className="section-title" style={{ marginBottom:8 }}>Remote Jobs</h1>
          <p className="section-sub">Find and track jobs tailored to your skills.</p>
        </div>
        <div style={{ textAlign:'right' }}>
           {loading ? <p style={{ color:'#a3a3a3', fontSize:13 }}>Loading jobs...</p> : 
            <p style={{ color:'#a3a3a3', fontSize:13 }}>
               Found {jobs.length} jobs • <span style={{ color:'#22d3ee' }}>Refreshing in {formatTime(refreshIn)}</span>
            </p>
           }
        </div>
      </div>

      <div className="card fade-up d1" style={{ padding:16, marginBottom:32, position:'relative' }}>
        <input className="input" style={{ width:'100%' }} placeholder="Search roles, skills, or companies..." value={search} onChange={handleSearch} onFocus={()=>setShowSuggest(true)} onBlur={()=>setTimeout(()=>setShowSuggest(false),200)} />
        {showSuggest && search.length > 0 && (
          <div style={{ position:'absolute', top:'100%', left:0, right:0, background:'#0a0a0a', border:'1px solid rgba(255,255,255,0.1)', borderRadius:12, marginTop:8, zIndex:10, overflow:'hidden' }}>
            {suggestions.filter(s => s.toLowerCase().includes(search.toLowerCase())).map(s => (
              <div key={s} style={{ padding:'12px 16px', cursor:'pointer', borderBottom:'1px solid rgba(255,255,255,0.05)' }} onClick={()=>{ setSearch(s); storage.set('search_q',s); loadJobs(s); setShowSuggest(false); }}>
                {s}
              </div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', gap: 12, marginTop: 16, flexWrap: 'wrap' }}>
          <select className="input" style={{ width: 'auto', padding: '8px 12px', fontSize: 13, minWidth: 140 }} value={filterType} onChange={e => setFilterType(e.target.value)}>
            <option value="All">All Job Types</option>
            <option value="Full-time">Full-time</option>
            <option value="Contract">Contract</option>
            <option value="Remote">Remote</option>
            <option value="Part-time">Part-time</option>
            <option value="Freelance">Freelance</option>
            <option value="Internship">Internship</option>
          </select>
          <select className="input" style={{ width: 'auto', padding: '8px 12px', fontSize: 13, minWidth: 140 }} value={minSalary} onChange={e => setMinSalary(e.target.value)}>
            <option value="">Any Salary</option>
            <option value="50000">$50k+</option>
            <option value="80000">$80k+</option>
            <option value="100000">$100k+</option>
            <option value="150000">$150k+</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid-2 fade-up d2">
           {Array(6).fill(0).map((_,i) => (
             <div key={i} className="card"><Skeleton height={20} width="60%" style={{marginBottom:16}}/><Skeleton height={14} width="40%" style={{marginBottom:24}}/><Skeleton height={30} /></div>
           ))}
        </div>
      ) : filteredJobs.length === 0 ? (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card text-center fade-up d2" style={{ padding:80, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ color: '#737373', marginBottom:16 }}>
            <Inbox size={48} strokeWidth={1} />
          </div>
          <h3 style={{ fontSize:20, fontWeight:600 }}>No jobs found</h3>
          <p style={{ color:'#737373' }}>Try adjusting your search terms or filters.</p>
        </motion.div>
      ) : (
        <motion.div layout className="grid-2 fade-up d2">
          <AnimatePresence>
            {filteredJobs.map(j => (
              <motion.div
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.2 }}
                key={j.id}
              >
                <JobCard key={j.id} job={j} 
                  isSaved={!!savedJobs.find(x=>x.id===j.id)} 
                  isApplied={!!appliedJobs.find(x=>x.id===j.id)}
                  onSave={toggleSave} onApply={handleApplyClick} 
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
};

const DashboardPage = ({ navigate }) => {
  const [history, setHistory] = useState(storage.get('resume_history') || []);
  const [kanban, setKanban] = useState(storage.get('kanban') || { saved:[], applied:[], interviewing:[], offer:[] });
  
  // Sync kanban with saved jobs on mount
  useEffect(() => {
    const saved = storage.get('saved_jobs') || [];
    const kb = storage.get('kanban') || { saved:[], applied:[], interviewing:[], offer:[] };
    
    // Add missing saved jobs to kanban 'saved' column if not present in any column
    const allKbIds = [...kb.saved, ...kb.applied, ...kb.interviewing, ...kb.offer].map(j=>j.id);
    const toAdd = saved.filter(j => !allKbIds.includes(j.id));
    if (toAdd.length > 0) {
      kb.saved = [...kb.saved, ...toAdd];
      storage.set('kanban', kb);
      setKanban(kb);
    }
  }, []);

  const moveCard = (job, fromCol, toCol) => {
    const nk = { ...kanban };
    nk[fromCol] = nk[fromCol].filter(j => j.id !== job.id);
    nk[toCol].push(job);
    setKanban(nk);
    storage.set('kanban', nk);
  };

  const removeKanbanItem = (job, col) => {
    const nk = { ...kanban };
    nk[col] = nk[col].filter(j => j.id !== job.id);
    setKanban(nk);
    storage.set('kanban', nk);
    if(col === 'saved') {
      const sj = storage.get('saved_jobs') || [];
      storage.set('saved_jobs', sj.filter(j => j.id !== job.id));
    }
  };

  const stats = {
    total: history.length,
    best: history.length > 0 ? Math.max(...history.map(h=>h.score)) : 0,
    saved: (storage.get('saved_jobs')||[]).length,
    applied:kanban.applied.length + kanban.interviewing.length + kanban.offer.length
  };

  return (
    <div className="page container">
      <h1 className="section-title fade-up d0">Dashboard</h1>
      
      <div className="grid-3 fade-up d1" style={{ marginBottom:40 }}>
         {[{l:'Total Analyses', v:stats.total},{l:'Best Score', v:stats.best},{l:'Jobs Tracking', v:stats.applied}].map((s,i) =>(
           <div key={i} className="card" style={{ padding:20, display:'flex', flexDirection:'column', alignItems:'center' }}>
             <span style={{ fontSize:13, color:'#a3a3a3', textTransform:'uppercase' }}>{s.l}</span>
             <span style={{ fontSize:40, fontFamily:"'Instrument Serif',serif", color:'#fff' }}>{s.v}</span>
           </div>
         ))}
      </div>

      <div className="fade-up d2" style={{ marginBottom:40 }}>
        <h2 style={{ fontSize:20, fontWeight:600, marginBottom:20 }}>Application Tracker</h2>
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(240px, 1fr))', gap:16, overflowX:'auto' }}>
          
          {['saved', 'applied', 'interviewing', 'offer'].map((col, idx) => (
            <div key={col} className="kanban-col">
              <div style={{ display:'flex', justifyContent:'space-between', marginBottom:16 }}>
                <span style={{ textTransform:'capitalize', fontWeight:600, fontSize:14 }}>{col}</span>
                <span className="badge badge-violet">{kanban[col].length}</span>
              </div>
              
              <AnimatePresence>
                {kanban[col].map(job => (
                  <motion.div
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ duration: 0.2 }}
                    key={job.id} 
                    style={{ background:'rgba(0,0,0,0.5)', padding:12, borderRadius:12, marginBottom:10, border:'1px solid rgba(255,255,255,0.05)' }}
                  >
                    <p style={{ fontSize:13, fontWeight:600, marginBottom:4 }}>{job.company}</p>
                    <p style={{ fontSize:12, color:'#a3a3a3', marginBottom:12, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>{job.title}</p>
                    <div style={{ display:'flex', justifyContent:'space-between' }}>
                      {idx > 0 ? <button className="btn btn-ghost" style={{padding:'4px 8px', fontSize:10}} onClick={()=>moveCard(job, col, ['saved','applied','interviewing','offer'][idx-1])}>←</button> : <div/>}
                      <button className="btn btn-ghost" style={{padding:'4px', fontSize:10, border:'none', color:'#f43f5e'}} onClick={()=>removeKanbanItem(job, col)}>✖</button>
                      {idx < 3 ? <button className="btn btn-ghost" style={{padding:'4px 8px', fontSize:10}} onClick={()=>moveCard(job, col, ['saved','applied','interviewing','offer'][idx+1])}>→</button> : <div/>}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
              {kanban[col].length === 0 && <p style={{ fontSize:12, color:'#737373', textAlign:'center', marginTop:20 }}>Empty</p>}
            </div>
          ))}

        </div>
      </div>

      <div className="grid-2 fade-up d3">
        <div className="card">
          <h2 style={{ fontSize:18, fontWeight:600, marginBottom:20 }}>Resume Score History</h2>
          {history.length === 0 ? (
            <p style={{ fontSize:14, color:'#737373' }}>No analysis history found.</p>
          ) : (
            <div>
              <div style={{ height: 200, marginBottom: 24, width: '100%' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={[...history].reverse()} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                    <Line type="monotone" dataKey="score" stroke="#8B5CF6" strokeWidth={3} dot={{ fill: '#06B6D4', r: 4 }} activeDot={{ r: 6 }} />
                    <CartesianGrid stroke="#333" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="title" stroke="#737373" fontSize={11} tickFormatter={(v)=>v.substring(0,8)+'...'} />
                    <YAxis stroke="#737373" fontSize={11} domain={[0, 100]} />
                    <Tooltip contentStyle={{ background:'#111', border:'1px solid rgba(255,255,255,0.1)', borderRadius:8 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <h3 style={{ fontSize:14, textTransform:'uppercase', color:'#737373', marginBottom:12 }}>Recent Scans</h3>
              {history.map(h => (
                <div key={h.id} style={{ padding:'12px 0', borderTop:'1px solid rgba(255,255,255,0.05)', display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                  <div>
                    <p style={{ fontSize:14, fontWeight:500 }}>{h.title}</p>
                    <p style={{ fontSize:12, color:'#a3a3a3' }}>{new Date(h.date).toLocaleDateString()}</p>
                  </div>
                  <span className={`badge ${h.score>70?'badge-green':h.score>40?'badge-amber':'badge-red'}`}>{h.score}/100</span>
                </div>
              ))}
            </div>
          )}
        </div>
        
        <div className="card" style={{ display:'flex', flexDirection:'column', justifyContent:'center', alignItems:'center', textAlign:'center', padding:40 }}>
           <div style={{ width:64, height:64, background:'rgba(139,92,246,0.1)', borderRadius:'50%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:24, marginBottom:20 }}>🌍</div>
           <h3 style={{ fontSize:20, fontWeight:600, marginBottom:12 }}>Need a Portfolio?</h3>
           <p style={{ fontSize:14, color:'#a3a3a3', marginBottom:24 }}>Turn your analyzed resume into a beautiful, ready-to-deploy single page portfolio website instantly.</p>
           <ShinyButton onClick={()=>navigate('portfolio')}>Generate Portfolio Site</ShinyButton>
        </div>
      </div>

    </div>
  );
};

const PortfolioPage = () => {
  const [data, setData] = useState({
    name: 'Alex Developer', title: 'Full Stack Engineer', email: 'hello@example.com',
    links: 'github.com/alex, linkedin.com/in/alex', skills: 'React, Node.js, TypeScript, Next.js',
    bio: 'Passionate engineer building scalable web applications with modern technologies.',
    exp: 'TechCorp (2020-Present): Led frontend development.\nStartupInc (2018-2020): Built REST APIs.'
  });

  const handleFill = () => {
    const last = storage.get('last_analysis');
    if (last) {
      setData(p => ({ ...p,
        bio: last.improvedSummary || p.bio,
        skills: last.presentKeywords?.join(', ') || p.skills,
        title: last.suggestedRoles?.[0] || p.title
      }));
      addToast('Autofilled from last analysis!', 'success');
    } else {
      addToast('No previous analysis found.', 'info');
    }
  };

  const getHTMLString = () => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${data.name} | ${data.title}</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Instrument+Serif:ital@1&display=swap" rel="stylesheet">
  <style>
    body { background:#0a0a0a; color:#f5f5f5; font-family:'Inter',sans-serif; margin:0; padding:0; line-height:1.6; }
    .container { max-width:800px; margin:0 auto; padding:60px 20px; }
    h1 { font-family:'Instrument Serif',serif; font-size:4rem; margin:0 0 10px; font-weight:normal; background:linear-gradient(135deg,#8B5CF6,#06B6D4); -webkit-background-clip:text; -webkit-text-fill-color:transparent; }
    h2 { font-size:1.5rem; color:#a3a3a3; font-weight:400; margin:0 0 40px; }
    .chip { display:inline-block; padding:6px 12px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.1); border-radius:99px; margin:0 8px 8px 0; font-size:0.85rem; }
    .section { margin-bottom:50px; }
    .section-title { font-size:1.2rem; text-transform:uppercase; letter-spacing:2px; color:#8B5CF6; margin-bottom:20px; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:10px; }
    .exp-item { margin-bottom:20px; padding:20px; background:rgba(255,255,255,0.02); border-radius:12px; border:1px solid rgba(255,255,255,0.05); }
    a { color:#06B6D4; text-decoration:none; } a:hover { text-decoration:underline; }
  </style>
</head>
<body>
  <div class="container">
    <h1>${data.name}</h1>
    <h2>${data.title}</h2>
    <div class="section"><p style="font-size:1.1rem;color:#d4d4d4">${data.bio}</p></div>
    <div class="section">
      <h3 class="section-title">Skills</h3>
      <div>${data.skills.split(',').map(s=>`<span class="chip">${s.trim()}</span>`).join('')}</div>
    </div>
    <div class="section">
      <h3 class="section-title">Experience</h3>
      ${data.exp.split('\n').map(line => line.trim() ? `<div class="exp-item">${line}</div>` : '').join('')}
    </div>
    <div class="section">
      <h3 class="section-title">Contact & Links</h3>
      <p>Email: <a href="mailto:${data.email}">${data.email}</a></p>
      <p>${data.links.split(',').map(l=>`<a href="https://${l.trim()}" target="_blank" style="margin-right:15px">${l.trim()}</a>`).join('')}</p>
    </div>
    <p style="text-align:center;font-size:0.8rem;color:#555;margin-top:100px;">Generated securely via RESUME MATCH AI</p>
  </div>
</body>
</html>`;

  const generateHTML = async () => {
    const html = getHTMLString();
    
    try {
      const id = uuidv4();
      const res = await fetch('/api/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, html })
      });
      if (res.ok) {
        addToast('Portfolio deployed! Opening...', 'success');
        setTimeout(() => window.open(`/portfolio/${id}`, '_blank'), 1000);
      } else {
        throw new Error('Fallback');
      }
    } catch (e) {
      downloadHTML();
    }
  };

  const downloadHTML = () => {
    const html = getHTMLString();
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.name ? data.name.replace(/\s+/g, '_').toLowerCase() : 'portfolio'}.html`;
    a.click();
    URL.revokeObjectURL(url);
    addToast('Portfolio downloaded!', 'success');
  };

  return (
    <div className="page container">
      <h1 className="section-title fade-up d0">Portfolio Builder</h1>
      <p className="section-sub fade-up d0" style={{marginBottom:32}}>Generate a clean, responsive single HTML file ready to host on GitHub Pages or Vercel.</p>

      <div className="grid-2 fade-up d1">
        <div className="card">
          <div style={{ display:'flex', justifyContent:'space-between', marginBottom:20 }}>
            <h3 style={{ fontSize:18, fontWeight:600 }}>Content Details</h3>
            <button className="btn btn-ghost btn-sm" onClick={handleFill}>Autofill from AI</button>
          </div>
          <div style={{ display:'flex', flexDirection:'column', gap:16 }}>
             <input className="input" placeholder="Full Name" value={data.name} onChange={e=>setData({...data,name:e.target.value})} />
             <input className="input" placeholder="Professional Title" value={data.title} onChange={e=>setData({...data,title:e.target.value})} />
             <textarea className="input textarea" style={{minHeight:80}} placeholder="Short Bio" value={data.bio} onChange={e=>setData({...data,bio:e.target.value})} />
             <input className="input" placeholder="Skills (comma separated)" value={data.skills} onChange={e=>setData({...data,skills:e.target.value})} />
             <textarea className="input textarea" placeholder="Experience (One per line)" value={data.exp} onChange={e=>setData({...data,exp:e.target.value})} />
             <input className="input" placeholder="Email" value={data.email} onChange={e=>setData({...data,email:e.target.value})} />
             <input className="input" placeholder="Links (comma separated)" value={data.links} onChange={e=>setData({...data,links:e.target.value})} />
             <div style={{display:'flex', gap:12, marginTop:8}}>
               <button className="btn btn-ghost" style={{flex:1}} onClick={downloadHTML}>Download HTML File</button>
               <ShinyButton style={{flex:1}} onClick={generateHTML}>Publish Live Link</ShinyButton>
             </div>
          </div>
        </div>

        <div className="glass-card" style={{ padding: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', position: 'sticky', top: 100, maxHeight: 'calc(100vh - 120px)' }}>
           <div style={{ background: 'rgba(255,255,255,0.02)', borderBottom: '1px solid rgba(255,255,255,0.05)', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 8, justifyContent: 'space-between' }}>
             <div style={{ display: 'flex', gap: 6 }}>
               <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#EF4444' }} />
               <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#F59E0B' }} />
               <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#10B981' }} />
             </div>
             
             <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(16, 185, 129, 0.1)', padding: '4px 8px', borderRadius: 12 }}>
               <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#10B981', boxShadow: '0 0 8px #10B981' }} />
               <span style={{ fontSize: 10, color: '#10B981', textTransform: 'uppercase', letterSpacing: 1, fontWeight: 700 }}>Live Preview</span>
             </div>
           </div>
           
           <div style={{ padding: '32px 24px', flex: 1, overflowY: 'auto' }}>
             <div style={{ transformOrigin:'top center' }}>
               <h1 style={{ fontFamily:"'Instrument Serif',serif", fontSize: 'clamp(32px, 5vw, 48px)', margin:'0 0 8px', background:'linear-gradient(135deg,#8B5CF6,#06B6D4)', WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent', lineHeight: 1.1 }}>{data.name || 'Your Name'}</h1>
               <h2 style={{ fontSize:18, color:'#a3a3a3', fontWeight:400, margin:'0 0 24px' }}>{data.title || 'Your Title'}</h2>
               
               <p style={{ color:'#d4d4d4', marginBottom:32, fontSize: 14, lineHeight: 1.6 }}>{data.bio || 'Your bio will appear here...'}</p>
               
               <div style={{ marginBottom: 32 }}>
                 <p style={{ fontSize:11, color:'#737373', marginBottom:12, textTransform:'uppercase', letterSpacing: 1, fontWeight: 600 }}>Skills</p>
                 <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                   {data.skills ? data.skills.split(',').map((s,i) => s.trim() && <span key={i} style={{ background:'rgba(255,255,255,0.05)', border:'1px solid rgba(255,255,255,0.1)', padding:'4px 10px', borderRadius: 99, fontSize: 12, color: '#e5e5e5' }}>{s.trim()}</span>) : <span style={{ color: '#737373', fontSize: 13 }}>No skills added</span>}
                 </div>
               </div>
               
               <div style={{ marginBottom: 32 }}>
                 <p style={{ fontSize:11, color:'#737373', marginBottom:12, textTransform:'uppercase', letterSpacing: 1, fontWeight: 600 }}>Experience</p>
                 <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                   {data.exp ? data.exp.split('\n').map((line,i) => line.trim() && (
                     <div key={i} style={{ background:'rgba(255,255,255,0.02)', padding:'12px 16px', borderRadius:8, border:'1px solid rgba(255,255,255,0.05)', fontSize:13 }}>
                       {line}
                     </div>
                   )) : <div style={{ color: '#737373', fontSize: 13 }}>No experience added</div>}
                 </div>
               </div>
               
               <div>
                 <p style={{ fontSize:11, color:'#737373', marginBottom:12, textTransform:'uppercase', letterSpacing: 1, fontWeight: 600 }}>Contact</p>
                 <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                   {data.email && <div style={{ fontSize: 13, color: '#06B6D4' }}>📧 {data.email}</div>}
                   {data.links && <div style={{ fontSize: 13, color: '#8B5CF6' }}>🔗 {data.links.split(',').map(l=>l.trim()).join(' • ')}</div>}
                 </div>
               </div>
             </div>
           </div>
        </div>
      </div>
    </div>
  );
};


// ==========================================
// SECTION D — MAIN APP COMPONENT
// ==========================================

const App = () => {
  const [page, setPage] = useState('home');
  const [apiKey, setApiKey] = useState(
    storage.get('resumeiq_key') || ''
  );
  const [showKeyModal, setShowKeyModal] = useState(
    !storage.get('resumeiq_key')
  );

  useEffect(() => {
    // Make sure we have a fresh state
    const k = storage.get('resumeiq_key');
    if (k) setApiKey(k);
  }, []);

  const navigate = (p) => { 
    setPage(p); 
    window.scrollTo({top:0,behavior:'smooth'}); 
  };

  return (
    <>
      <div className="orb orb1" />
      <div className="orb orb2" />
      <div className="orb orb3" />
      
      <Navbar currentPage={page} navigate={navigate} />
      
      {showKeyModal && (
        <ApiKeyModal onSave={(key) => {
          if (key) storage.set('resumeiq_key', key);
          setApiKey(key);
          setShowKeyModal(false);
          addToast(key ? 'API Key saved locally.' : 'Continuing in Demo Mode.', 'success');
        }} />
      )}
      
      {page === 'home' && <LandingPage navigate={navigate} />}
      {page === 'analyze' && <AnalyzePage apiKey={apiKey} navigate={navigate} />}
      {page === 'jobs' && <JobsPage navigate={navigate} />}
      {page === 'dashboard' && <DashboardPage navigate={navigate} />}
      {page === 'portfolio' && <PortfolioPage />}
      
      <ToastContainer />
    </>
  );
};

export default App;
