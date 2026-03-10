import React, { useState, useEffect } from 'react';
import { 
  FileText, 
  Upload, 
  CheckCircle2, 
  AlertCircle, 
  ChevronRight, 
  Loader2, 
  LogOut, 
  Github,
  LayoutDashboard,
  History,
  BrainCircuit,
  Target,
  Trophy
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  auth, 
  db 
} from './firebase';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User
} from 'firebase/auth';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot,
  Timestamp,
  serverTimestamp
} from 'firebase/firestore';
import { AnalysisResult, JOB_ROLES, JobRole } from './types';
import { analyzeResume } from './services/geminiService';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip,
  CartesianGrid
} from 'recharts';

// --- Components ---

const Navbar = ({ user, onLogout }: { user: User | null, onLogout: () => void }) => (
  <nav className="border-b border-white/10 bg-black/50 backdrop-blur-md sticky top-0 z-50">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="flex justify-between h-16 items-center">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-emerald-500/20 rounded-lg">
            <BrainCircuit className="w-6 h-6 text-emerald-400" />
          </div>
          <span className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-white/60">
            ResumeAI
          </span>
        </div>
        
        {user && (
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-sm font-medium text-white">{user.displayName}</span>
              <span className="text-xs text-white/40">{user.email}</span>
            </div>
            <img 
              src={user.photoURL || ''} 
              alt="Avatar" 
              className="w-8 h-8 rounded-full border border-white/10"
            />
            <button 
              onClick={onLogout}
              className="p-2 hover:bg-white/5 rounded-full transition-colors text-white/60 hover:text-white"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>
    </div>
  </nav>
);

const Hero = ({ onGetStarted }: { onGetStarted: () => void }) => (
  <div className="relative py-20 px-4 overflow-hidden">
    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-emerald-500/10 via-transparent to-transparent blur-3xl -z-10" />
    <div className="max-w-4xl mx-auto text-center space-y-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-white">
          Optimize Your Resume for <span className="text-emerald-400">Success</span>
        </h1>
      </motion.div>
      <motion.p 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.1 }}
        className="text-xl text-white/60 max-w-2xl mx-auto"
      >
        Upload your resume and get instant AI-powered feedback, skill matching, and actionable suggestions to land your dream job.
      </motion.p>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        <button 
          onClick={onGetStarted}
          className="px-8 py-4 bg-emerald-500 hover:bg-emerald-400 text-black font-bold rounded-xl transition-all transform hover:scale-105 shadow-[0_0_20px_rgba(16,185,129,0.3)]"
        >
          Analyze My Resume
        </button>
      </motion.div>
    </div>
  </div>
);

const ScoreCard = ({ score, label, icon: Icon, color }: { score: number, label: string, icon: any, color: string }) => (
  <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-4">
    <div className="flex justify-between items-start">
      <div className={`p-3 rounded-xl bg-${color}-500/20`}>
        <Icon className={`w-6 h-6 text-${color}-400`} />
      </div>
      <span className={`text-3xl font-bold text-${color}-400`}>{score}%</span>
    </div>
    <div>
      <p className="text-white/40 text-sm uppercase tracking-wider font-semibold">{label}</p>
      <div className="w-full bg-white/5 h-2 rounded-full mt-2 overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          className={`h-full bg-${color}-500`}
        />
      </div>
    </div>
  </div>
);

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [selectedRole, setSelectedRole] = useState<JobRole>(JOB_ROLES[0]);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [history, setHistory] = useState<AnalysisResult[]>([]);
  const [view, setView] = useState<'home' | 'upload' | 'result' | 'history'>('home');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        // Fetch history
        const q = query(
          collection(db, 'analyses'),
          where('userId', '==', u.uid),
          orderBy('createdAt', 'desc')
        );
        onSnapshot(q, (snapshot) => {
          const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as AnalysisResult));
          setHistory(docs);
        });
      }
    });
    return () => unsubscribe();
  }, []);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Login failed:", error);
    }
  };

  const handleLogout = () => signOut(auth);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const runAnalysis = async () => {
    if (!file || !user) return;

    setAnalyzing(true);
    try {
      const formData = new FormData();
      formData.append('resume', file);

      const response = await fetch('/api/parse-resume', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) throw new Error("Failed to parse file");
      const { text } = await response.json();

      const analysis = await analyzeResume(text, selectedRole);
      
      const docRef = await addDoc(collection(db, 'analyses'), {
        ...analysis,
        userId: user.uid,
        createdAt: serverTimestamp(),
      });

      setResult({ id: docRef.id, ...analysis, userId: user.uid, createdAt: new Date() });
      setView('result');
    } catch (error) {
      console.error("Analysis failed:", error);
      alert("Something went wrong during analysis. Please try again.");
    } finally {
      setAnalyzing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-emerald-500/30">
      <Navbar user={user} onLogout={handleLogout} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!user ? (
          <div className="flex flex-col items-center justify-center py-20 space-y-12">
            <Hero onGetStarted={handleLogin} />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 w-full">
              {[
                { icon: BrainCircuit, title: "AI Powered", desc: "Advanced analysis using Gemini 3.1 Flash" },
                { icon: Target, title: "Role Specific", desc: "Tailored feedback for your target job role" },
                { icon: Trophy, title: "Score Better", desc: "Actionable tips to improve your ATS ranking" }
              ].map((feature, i) => (
                <div key={i} className="p-8 rounded-2xl bg-white/5 border border-white/10 text-center space-y-4">
                  <feature.icon className="w-10 h-10 text-emerald-400 mx-auto" />
                  <h3 className="text-xl font-bold">{feature.title}</h3>
                  <p className="text-white/40">{feature.desc}</p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {/* Sidebar/Nav for logged in users */}
            <div className="flex items-center gap-4 border-b border-white/10 pb-4">
              <button 
                onClick={() => setView('home')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${view === 'home' || view === 'upload' ? 'bg-emerald-500 text-black font-bold' : 'hover:bg-white/5 text-white/60'}`}
              >
                <LayoutDashboard className="w-4 h-4" />
                Analyzer
              </button>
              <button 
                onClick={() => setView('history')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${view === 'history' ? 'bg-emerald-500 text-black font-bold' : 'hover:bg-white/5 text-white/60'}`}
              >
                <History className="w-4 h-4" />
                History
              </button>
            </div>

            <AnimatePresence mode="wait">
              {view === 'home' && (
                <motion.div 
                  key="home"
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className="max-w-2xl mx-auto space-y-8 py-12"
                >
                  <div className="text-center space-y-4">
                    <h2 className="text-4xl font-bold">New Analysis</h2>
                    <p className="text-white/40">Select your target role and upload your resume to begin.</p>
                  </div>

                  <div className="space-y-6 bg-white/5 border border-white/10 p-8 rounded-3xl">
                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-white/60 uppercase tracking-wider">Target Job Role</label>
                      <select 
                        value={selectedRole}
                        onChange={(e) => setSelectedRole(e.target.value as JobRole)}
                        className="w-full bg-black border border-white/10 rounded-xl px-4 py-3 focus:outline-none focus:border-emerald-500 transition-colors"
                      >
                        {JOB_ROLES.map(role => (
                          <option key={role} value={role}>{role}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-2">
                      <label className="text-sm font-semibold text-white/60 uppercase tracking-wider">Resume File (PDF/DOCX)</label>
                      <div className="relative group">
                        <input 
                          type="file" 
                          accept=".pdf,.docx,.doc"
                          onChange={handleFileUpload}
                          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                        />
                        <div className={`border-2 border-dashed rounded-2xl p-12 text-center transition-all ${file ? 'border-emerald-500 bg-emerald-500/5' : 'border-white/10 group-hover:border-white/20'}`}>
                          <Upload className={`w-12 h-12 mx-auto mb-4 ${file ? 'text-emerald-400' : 'text-white/20'}`} />
                          {file ? (
                            <div className="space-y-1">
                              <p className="font-bold text-emerald-400">{file.name}</p>
                              <p className="text-xs text-white/40">{(file.size / 1024 / 1024).toFixed(2)} MB</p>
                            </div>
                          ) : (
                            <p className="text-white/40">Drag and drop or click to browse</p>
                          )}
                        </div>
                      </div>
                    </div>

                    <button 
                      onClick={runAnalysis}
                      disabled={!file || analyzing}
                      className="w-full py-4 bg-emerald-500 disabled:bg-white/10 disabled:text-white/20 hover:bg-emerald-400 text-black font-bold rounded-xl transition-all flex items-center justify-center gap-2"
                    >
                      {analyzing ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin" />
                          Analyzing with AI...
                        </>
                      ) : (
                        <>
                          <BrainCircuit className="w-5 h-5" />
                          Start Analysis
                        </>
                      )}
                    </button>
                  </div>
                </motion.div>
              )}

              {view === 'result' && result && (
                <motion.div 
                  key="result"
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="space-y-8"
                >
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <h2 className="text-3xl font-bold">Analysis Results</h2>
                      <p className="text-white/40">Role: <span className="text-emerald-400">{result.jobRole}</span></p>
                    </div>
                    <button 
                      onClick={() => setView('home')}
                      className="px-6 py-2 bg-white/5 hover:bg-white/10 rounded-lg transition-colors border border-white/10"
                    >
                      New Analysis
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <ScoreCard score={result.score} label="Overall Score" icon={Trophy} color="emerald" />
                    <ScoreCard score={result.skillMatch} label="Skill Match" icon={Target} color="blue" />
                    <div className="bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col justify-center items-center text-center">
                      <div className="text-4xl font-bold text-emerald-400">{result.matchedSkills.length}</div>
                      <p className="text-white/40 text-sm uppercase tracking-wider font-semibold mt-2">Skills Found</p>
                      <div className="text-2xl font-bold text-white/20 mt-2">/ {result.matchedSkills.length + result.missingSkills.length}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Left Column: Distribution & Lists */}
                    <div className="space-y-8">
                      <div className="bg-white/5 border border-white/10 rounded-3xl p-8 space-y-6">
                        <h3 className="text-xl font-bold flex items-center gap-2">
                          <Target className="w-5 h-5 text-blue-400" />
                          Skill Distribution
                        </h3>
                        <div className="h-[300px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={[
                                  { name: 'Matched', value: result.matchedSkills.length },
                                  { name: 'Missing', value: result.missingSkills.length }
                                ]}
                                cx="50%"
                                cy="50%"
                                innerRadius={60}
                                outerRadius={80}
                                paddingAngle={5}
                                dataKey="value"
                              >
                                <Cell fill="#10b981" />
                                <Cell fill="#ef4444" />
                              </Pie>
                              <Tooltip 
                                contentStyle={{ backgroundColor: '#111', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }}
                                itemStyle={{ color: '#fff' }}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="flex justify-center gap-8 text-sm">
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-emerald-500" />
                            <span className="text-white/60">Matched ({result.matchedSkills.length})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="w-3 h-3 rounded-full bg-red-500" />
                            <span className="text-white/60">Missing ({result.missingSkills.length})</span>
                          </div>
                        </div>
                      </div>

                      <div className="bg-white/5 border border-white/10 rounded-3xl p-8 space-y-6">
                        <h3 className="text-xl font-bold flex items-center gap-2">
                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                          Matched Skills
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {result.matchedSkills.map(skill => (
                            <span key={skill} className="px-3 py-1 bg-emerald-500/10 text-emerald-400 rounded-full text-sm border border-emerald-500/20">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="bg-white/5 border border-white/10 rounded-3xl p-8 space-y-6">
                        <h3 className="text-xl font-bold flex items-center gap-2">
                          <AlertCircle className="w-5 h-5 text-red-400" />
                          Missing Keywords
                        </h3>
                        <div className="flex flex-wrap gap-2">
                          {result.missingSkills.map(skill => (
                            <span key={skill} className="px-3 py-1 bg-red-500/10 text-red-400 rounded-full text-sm border border-red-500/20">
                              {skill}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Right Column: AI Suggestions */}
                    <div className="bg-white/5 border border-white/10 rounded-3xl p-8 space-y-6 h-fit">
                      <h3 className="text-xl font-bold flex items-center gap-2">
                        <BrainCircuit className="w-5 h-5 text-emerald-400" />
                        AI Suggestions
                      </h3>
                      <div className="space-y-4">
                        {result.suggestions.map((suggestion, i) => (
                          <div key={i} className="flex gap-4 p-4 bg-white/5 rounded-2xl border border-white/5">
                            <div className="flex-shrink-0 w-8 h-8 bg-emerald-500/20 rounded-full flex items-center justify-center text-emerald-400 font-bold">
                              {i + 1}
                            </div>
                            <p className="text-white/80 leading-relaxed">{suggestion}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}

              {view === 'history' && (
                <motion.div 
                  key="history"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-6"
                >
                  <h2 className="text-3xl font-bold">Analysis History</h2>
                  {history.length === 0 ? (
                    <div className="text-center py-20 bg-white/5 border border-white/10 rounded-3xl">
                      <History className="w-12 h-12 text-white/10 mx-auto mb-4" />
                      <p className="text-white/40">No previous analyses found.</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {history.map((item) => (
                        <div 
                          key={item.id}
                          onClick={() => {
                            setResult(item);
                            setView('result');
                          }}
                          className="bg-white/5 border border-white/10 rounded-2xl p-6 hover:border-emerald-500/50 transition-all cursor-pointer group"
                        >
                          <div className="flex justify-between items-start mb-4">
                            <div className="p-2 bg-emerald-500/10 rounded-lg">
                              <FileText className="w-5 h-5 text-emerald-400" />
                            </div>
                            <div className="text-2xl font-bold text-emerald-400">{item.score}%</div>
                          </div>
                          <h3 className="font-bold text-lg group-hover:text-emerald-400 transition-colors">{item.jobRole}</h3>
                          <p className="text-xs text-white/40 mt-1">
                            {item.createdAt instanceof Timestamp 
                              ? item.createdAt.toDate().toLocaleDateString() 
                              : new Date(item.createdAt).toLocaleDateString()}
                          </p>
                          <div className="mt-4 flex items-center text-xs text-emerald-400 font-bold uppercase tracking-wider opacity-0 group-hover:opacity-100 transition-opacity">
                            View Details <ChevronRight className="w-4 h-4 ml-1" />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </main>

      <footer className="border-t border-white/10 py-12 mt-20">
        <div className="max-w-7xl mx-auto px-4 text-center space-y-4">
          <div className="flex justify-center gap-6">
            <a href="#" className="text-white/40 hover:text-white transition-colors"><Github className="w-6 h-6" /></a>
          </div>
          <p className="text-white/20 text-sm">© 2026 ResumeAI Analyzer. Powered by Gemini AI.</p>
        </div>
      </footer>
    </div>
  );
}
