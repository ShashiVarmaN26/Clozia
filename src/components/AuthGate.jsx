import { createContext, useContext, useEffect, useState } from 'react';
import { Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Sparkles } from 'lucide-react';
import { isAuthConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext({ user: null, guest: true });
export const useCloziaAuth = () => useContext(AuthContext);

export default function AuthGate({ children }) {
  const [session, setSession] = useState(null);
  const [guest, setGuest] = useState(() => localStorage.getItem('clozia_guest_mode') === 'true');
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      if (next) { setGuest(false); localStorage.removeItem('clozia_guest_mode'); }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const submit = async (event) => {
    event.preventDefault(); setError(''); setNotice('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError('Enter a valid email address.');
    if (password.length < 8) return setError('Use a password with at least 8 characters.');
    setBusy(true);
    try {
      const result = mode === 'signin'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
      if (result.error) throw result.error;
      if (mode === 'signup' && !result.data.session) setNotice('Check your inbox to confirm your email, then sign in.');
      else setNotice('You are signed in. Welcome to CLOZIA.');
    } catch (e) { setError(e.message || 'Authentication failed. Please try again.'); }
    finally { setBusy(false); }
  };

  const signOut = async () => { if (supabase) await supabase.auth.signOut(); setSession(null); setGuest(false); };

  if (session || guest) return (
    <AuthContext.Provider value={{ user: session?.user || null, guest, signOut }}>
      {children}
    </AuthContext.Provider>
  );

  return (
    <main className="min-h-screen bg-[#FBF9F5] text-[#231F1D] grid lg:grid-cols-[1.05fr_.95fr]">
      <section className="hidden lg:flex flex-col justify-between p-12 xl:p-16 bg-[#25211E] text-[#FBF9F5]">
        <div className="font-editorial text-3xl tracking-[.2em]">CLOZIA<span className="text-[#D6AD78]">.</span></div>
        <div className="max-w-lg">
          <p className="text-[11px] uppercase tracking-[.28em] text-[#C8BBAA] mb-5">Your wardrobe, considered.</p>
          <h1 className="font-editorial text-6xl leading-[1.12]">Get dressed with a little more <i className="text-[#D6AD78]">intention.</i></h1>
          <p className="mt-6 text-sm leading-7 text-[#C8BBAA] max-w-md">A thoughtful home for your wardrobe, personal style and everyday outfit decisions.</p>
        </div>
        <p className="text-xs text-[#8F877F]">A calmer way to get dressed.</p>
      </section>
      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="lg:hidden font-editorial text-2xl tracking-[.18em] mb-12">CLOZIA<span className="text-[#B58A58]">.</span></div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-[.18em] text-[#8A8178] mb-4"><Sparkles size={14}/> Personal style, made personal</div>
          <h2 className="font-editorial text-4xl">{mode === 'signin' ? 'Welcome back.' : 'Create your account.'}</h2>
          <p className="text-sm text-[#7C746C] mt-3 mb-8">{mode === 'signin' ? 'Sign in to return to your wardrobe.' : 'Create a private CLOZIA account to get started.'}</p>
          {!isAuthConfigured && <div className="rounded-2xl border border-[#E6D8C4] bg-[#F5EFE5] p-4 mb-5 text-sm text-[#655744]"><strong>Account sign-in is not configured yet.</strong><p className="mt-1 text-xs leading-5">Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your Vercel environment variables and redeploy to enable secure accounts. Guest mode remains available on this device.</p></div>}
          {isAuthConfigured && <form onSubmit={submit} className="space-y-4">
            <label className="block text-xs font-medium">Email address<div className="mt-2 flex items-center gap-3 rounded-xl border border-[#E6E0D7] bg-white px-4"><Mail size={16} className="text-[#8A8178]"/><input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} className="w-full py-3.5 text-sm outline-none bg-transparent" placeholder="you@example.com" required/></div></label>
            <label className="block text-xs font-medium">Password<div className="mt-2 flex items-center gap-3 rounded-xl border border-[#E6E0D7] bg-white px-4"><LockKeyhole size={16} className="text-[#8A8178]"/><input type={showPassword?'text':'password'} autoComplete={mode==='signin'?'current-password':'new-password'} value={password} onChange={e=>setPassword(e.target.value)} className="w-full py-3.5 text-sm outline-none bg-transparent" placeholder="At least 8 characters" required/><button type="button" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?'Hide password':'Show password'}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>
            <button disabled={busy} className="w-full rounded-xl bg-[#25211E] text-white py-3.5 text-sm font-medium disabled:opacity-50">{busy?'Please wait…':mode==='signin'?'Sign in':'Create account'}</button>
          </form>}
          {error && <p role="alert" className="mt-4 text-sm text-[#A33E36]">{error}</p>}
          {notice && <p role="status" className="mt-4 text-sm text-[#4E6A4B]">{notice}</p>}
          {isAuthConfigured && <button onClick={()=>{setMode(v=>v==='signin'?'signup':'signin');setError('');setNotice('');}} className="mt-5 text-sm text-[#655D55] hover:text-[#231F1D]">{mode==='signin'?"New to CLOZIA? Create an account":"Already have an account? Sign in"}</button>}
          <div className="my-7 flex items-center gap-3 text-[10px] uppercase tracking-widest text-[#A49B91]"><span className="h-px bg-[#E6E0D7] flex-1"/>{isAuthConfigured?'or':'continue'}<span className="h-px bg-[#E6E0D7] flex-1"/></div>
          <button onClick={()=>{localStorage.setItem('clozia_guest_mode','true');setGuest(true);}} className="w-full rounded-xl border border-[#DCD5CB] bg-white py-3.5 text-sm font-medium hover:bg-[#F7F3ED]">Continue in guest mode</button>
          <div className="mt-6 flex items-start gap-2 text-[11px] leading-5 text-[#8A8178]"><ShieldCheck size={15} className="shrink-0 mt-0.5"/> Your wardrobe is stored locally in this browser for now. Guest mode does not sync across devices. Avoid entering sensitive personal information.</div>
        </div>
      </section>
    </main>
  );
}
