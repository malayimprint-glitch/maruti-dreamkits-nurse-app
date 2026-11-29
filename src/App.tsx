import { type ClipboardEvent, type FormEvent, type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import NotFound from '@/pages/not-found';
import { Route, Switch, Link, useLocation, Router as WouterRouter } from 'wouter';
import { Activity, ArrowLeft, ArrowRight, BadgeCheck, Bell, BookOpen, BriefcaseMedical, Check, ChevronRight, ClipboardCheck, Clock3, FileCheck2, FileText, Heart, Home, MapPin, Menu, MessageCircle, ShieldCheck, Stethoscope, UserRound, Users, X, Search, Plus, Upload, CircleHelp, LockKeyhole, LogOut, LayoutDashboard, Filter, AlertTriangle } from 'lucide-react';
import { AlertMessage, DesignCheckbox, DesignInput, DesignRadio, DesignSelect, EmptyState, ProgressBar, StatusBadge } from '@/components/design-system';
import { HomePage, HowItWorksPage } from '@/pages/home-page';
import './app.css';

const queryClient = new QueryClient();
const STORE = 'maruti-dreamkits-demo-v1';
type Store = { role: 'nurse' | 'admin'; profile: Record<string,string>; documents: Record<string,{name:string,status:string,comment?:string}>; application: {status:string;history:{date:string;action:string;note:string}[]}; posts: {id:number;category:string;author:string;city:string;date:string;text:string;likes:number;comments:number;liked?:boolean}[]; notifications: string[]; screening: {answers:string[];complete:boolean}; police: {status:string;consent:boolean;notes:string} };
const initial: Store = {
 role:'nurse',
 profile:{name:'Ananya Sharma',email:'ananya.sharma@example.in',phone:'+91 98765 43210',city:'Pune',state:'Maharashtra',qualification:'B.Sc. Nursing',registration:'MH-NUR-2018-04271',experience:'6 years',employer:'Sahyadri Hospital',summary:'Patient-focused registered nurse with experience in medical-surgical care and community health.',languages:'Marathi, Hindi, English',skills:'Patient care, wound dressing, vital signs, medication administration',availability:'Full-time',locations:'Pune, Pimpri-Chinchwad',emergency:'Meera Sharma · +91 98220 11440'},
 documents:{'Identity proof':{name:'',status:'Pending'},'Nursing qualification':{name:'',status:'Pending'},'Nursing registration':{name:'',status:'Pending'},'Experience certificate':{name:'',status:'Optional'},'Address proof':{name:'',status:'Pending'}},
 application:{status:'Draft',history:[{date:'12 Jun 2025',action:'Profile started',note:'Welcome to Maruti Dreamkits.'}]},
 posts:[
 {id:1,category:'Career',author:'Kavita',city:'Pune',date:'Today',text:'A small reminder for nurses preparing for their next role: keep your registration details and experience dates consistent across your documents.',likes:18,comments:4},
 {id:2,category:'Learning',author:'Nisha',city:'Jaipur',date:'Yesterday',text:'I made a weekly study plan for clinical refreshers. Twenty minutes a day feels much more manageable than trying to do it all at once.',likes:12,comments:2},
 {id:3,category:'Wellbeing',author:'Farah',city:'Kochi',date:'2 days ago',text:'Taking a proper break after a demanding shift is part of caring well. What helps you reset between shifts?',likes:26,comments:8}],
 notifications:['Your profile is ready for a final review.','A new guide to nursing registration documents is available.'],
 screening:{answers:[],complete:false}, police:{status:'Not started',consent:false,notes:''}
};
function readStore(): Store { try { const saved=localStorage.getItem(STORE); return saved?{...initial,...JSON.parse(saved)}:initial; } catch { return initial; } }
const titles:Record<string,string> = {
 '/nurse/dashboard':'Your dashboard','/nurse/profile':'Your profile','/nurse/profile/personal':'Personal details','/nurse/profile/professional':'Professional details','/nurse/profile/skills':'Skills & services','/nurse/profile/availability':'Availability','/nurse/profile/references':'References','/nurse/documents':'Documents','/nurse/police-verification':'Police verification','/nurse/ai-screening':'Sample screening','/nurse/application-review':'Review your application','/nurse/community':'Nurse community','/nurse/notifications':'Notifications','/admin/dashboard':'Review dashboard','/admin/applications':'Applications','/admin/documents':'Document review','/admin/police-verification':'Police verification queue','/admin/ai-screening':'Screening review'
};
function App(){ return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/,'')}><RoutedErrorBoundary><Router/></RoutedErrorBoundary></WouterRouter><Toaster/></TooltipProvider></QueryClientProvider>; }
function RoutedErrorBoundary({children}:{children:ReactNode}){ const [location]=useLocation(); return <ErrorBoundary resetKey={location}>{children}</ErrorBoundary>; }

function Router(){
 const [location,setLocation]=useLocation();
 const [data,setData]=useState<Store>(readStore);
 const [menu,setMenu]=useState(false);
 useEffect(()=>{try{localStorage.setItem(STORE,JSON.stringify(data))}catch{}},[data]);
 useEffect(()=>{
  const isNurse=location.startsWith('/nurse/'), isAdmin=location.startsWith('/admin/');
  if(isNurse && data.role!=='nurse') setLocation('/login');
  if(isAdmin && data.role!=='admin' && location!=='/admin/login') setLocation('/admin/login');
 },[location,data.role,setLocation]);
 const update=(fn:(s:Store)=>Store)=>setData(s=>fn({...s}));
  const roleSwitch=(role:'nurse'|'admin',target?:string)=>{update(s=>({...s,role}));setLocation(target||(role==='admin'?'/admin/dashboard':'/nurse/dashboard'))};
 const currentTitle=titles[location]||'Maruti Dreamkits';
 const publicPage=['/','/register','/login','/how-it-works','/documents-required','/admin/login'].includes(location);
 const admin=location.startsWith('/admin/') && location!=='/admin/login';
 const navNurse=[['/nurse/dashboard','Overview',LayoutDashboard],['/nurse/profile','My profile',UserRound],['/nurse/documents','Documents',FileText],['/nurse/police-verification','Police verification',ShieldCheck],['/nurse/ai-screening','Sample screening',ClipboardCheck],['/nurse/application-review','Review & submit',FileCheck2],['/nurse/community','Community',Users],['/nurse/notifications','Notifications',Bell]] as const;
 const navAdmin=[['/admin/dashboard','Overview',LayoutDashboard],['/admin/applications','Applications',BriefcaseMedical],['/admin/documents','Documents',FileText],['/admin/police-verification','Police checks',ShieldCheck],['/admin/ai-screening','Screening',ClipboardCheck]] as const;
 return <div className="app-frame">
  <div className="prototype-banner"><AlertTriangle size={15}/><span><b>Phase 1 prototype</b> · Demo only. Authentication, private document storage, police verification and AI-assisted review are not production-secure or live integrations.</span></div>
  {publicPage ? <PublicHeader/> : <div className="app-shell">
   <aside className={`sidebar ${menu?'sidebar-open':''}`}>
    <Link href="/" className="brand"><span className="brand-mark"><Heart size={20}/></span><span>maruti <b>dreamkits</b><small>CAREER SUPPORT FOR NURSES</small></span></Link>
    <div className="side-role"><span className="side-role-dot"/>{admin?'Admin preview':'Nurse workspace'}</div>
    <nav className="side-nav" aria-label="Main navigation">{(admin?navAdmin:navNurse).map(([href,label,Icon])=><Link key={href} href={href} className={`nav-link ${location===href || (href==='/nurse/profile'&&location.startsWith('/nurse/profile'))?'active':''}`} data-testid={`link-nav-${label.toLowerCase().replaceAll(' ','-')}`}><Icon size={18}/><span>{label}</span>{label==='Notifications'&&<i className="nav-count">{data.notifications.length}</i>}</Link>)}</nav>
    <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={17}/></div><strong>Need a hand?</strong><p>Our simple guides can help you move forward.</p><Link href="/how-it-works">Visit help centre <ArrowRight size={14}/></Link></div><button className="role-toggle" onClick={()=>roleSwitch(admin?'nurse':'admin')} data-testid="button-switch-role"><Users size={16}/>{admin?'Preview nurse view':'Switch to admin preview'}</button></div>
   </aside>
   <div className="main-column"><header className="topbar"><button className="icon-button mobile-menu" onClick={()=>setMenu(!menu)} aria-label="Open navigation" data-testid="button-menu">{menu?<X size={20}/>:<Menu size={20}/>}</button><div className="crumb"><span>{admin?'Admin review':'Nurse workspace'}</span><ChevronRight size={14}/><b>{currentTitle}</b></div><div className="topbar-right"><span className="demo-pill"><span/>Preview</span>{!admin&&<Link href="/nurse/notifications" className="icon-button" aria-label="Notifications" data-testid="link-notifications"><Bell size={18}/></Link>}<div className="mini-avatar">{admin?'AD':initial.profile.name.split(' ').map(x=>x[0]).join('')}</div></div></header>
    <main className="page-content"><Switch>
     <Route path="/nurse/dashboard"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/nurse/profile"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/nurse/profile/personal"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/nurse/profile/professional"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/nurse/profile/skills"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/nurse/profile/availability"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/nurse/profile/references"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/nurse/documents"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/nurse/police-verification"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/nurse/ai-screening"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/nurse/application-review"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/nurse/community"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/nurse/notifications"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/admin/dashboard"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/admin/applications"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/admin/applications/:id"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/admin/documents"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/admin/police-verification"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route path="/admin/ai-screening"><Page location={location} data={data} update={update} setLocation={setLocation}/></Route>
     <Route component={NotFound}/>
    </Switch></main>
    <footer className="page-footer"><span>Maruti Dreamkits · A supportive start to your next chapter.</span><Link href="/documents-required">Document guidance</Link></footer>
   </div>
  </div>}
  {publicPage&&<Switch>
    <Route path="/"><HomePage/></Route>
   <Route path="/register"><PublicPage location={location} data={data} update={update} roleSwitch={roleSwitch}/></Route>
   <Route path="/login"><PublicPage location={location} data={data} update={update} roleSwitch={roleSwitch}/></Route>
    <Route path="/how-it-works"><HowItWorksPage/></Route>
   <Route path="/documents-required"><PublicPage location={location} data={data} update={update} roleSwitch={roleSwitch}/></Route>
   <Route path="/admin/login"><PublicPage location={location} data={data} update={update} roleSwitch={roleSwitch}/></Route>
   <Route component={NotFound}/>
  </Switch>}
 </div>
}

function PublicHeader(){return <header className="public-header"><Link href="/" className="brand"><span className="brand-mark"><Heart size={20}/></span><span>maruti <b>dreamkits</b><small>CAREER SUPPORT FOR NURSES</small></span></Link><nav><Link href="/how-it-works">How it works</Link><Link href="/documents-required">Documents required</Link><Link href="/login" className="header-login">Log in <ArrowRight size={15}/></Link></nav></header>}

type RoleSwitch=(role:'nurse'|'admin',target?:string)=>void;
function PublicPage({location,data,update,roleSwitch}:{location:string;data:Store;update:(fn:(s:Store)=>Store)=>void;roleSwitch:RoleSwitch}){
 const [notice,setNotice]=useState('');
 const [email,setEmail]=useState(data.profile.email);
 if(location==='/register')return <RegistrationPage update={update} roleSwitch={roleSwitch}/>;
 if(location==='/login')return <LoginPage update={update} roleSwitch={roleSwitch}/>;
 if(location==='/')return <><section className="hero-wrap"><div className="hero-copy"><div className="eyebrow"><span className="eyebrow-line"/> FOR THE PEOPLE WHO CARE FOR US</div><h1>Your next chapter<br/>starts <em>here.</em></h1><p className="hero-text">A simple, supportive place for nursing professionals to share their experience and explore meaningful opportunities.</p><div className="hero-actions"><Link href="/register" className="button button-primary" data-testid="link-create-profile">Create your profile <ArrowRight size={17}/></Link><Link href="/how-it-works" className="text-link">See how it works <ChevronRight size={16}/></Link></div><div className="hero-proof"><span className="proof-avatars"><i>AS</i><i>PK</i><i>NM</i></span><span>Made with nurses, for nurses</span></div></div><div className="hero-art" role="img" aria-label="Illustration of a nurse professional standing with a warm, welcoming posture"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-panel"><div className="art-top"><span className="art-logo"><Heart size={17}/></span><span>YOUR NURSING JOURNEY</span><i/></div><div className="art-person"><div className="person-hair"/><div className="person-face"><span/><span/></div><div className="person-neck"/><div className="person-coat"><span className="coat-pocket"><Plus size={14}/></span></div><div className="person-arm"/></div><div className="art-note"><span className="note-check"><Check size={14}/></span><span><b>Every step, at your pace</b><small>Clear guidance from start to finish</small></span></div><div className="art-stamp"><ShieldCheck size={18}/><span>YOUR WORK<br/>MATTERS</span></div></div></div></section><section className="trust-strip"><div><ShieldCheck/><span><b>Your information matters</b><small>We show what is collected and why</small></span></div><div><MapPin/><span><b>Made for India</b><small>Local addresses, credentials and care</small></span></div><div><Heart/><span><b>People-first support</b><small>A clear process, without the pressure</small></span></div></section><section className="home-steps"><div className="section-heading"><div><div className="eyebrow">A CLEAR PATH FORWARD</div><h2>Small steps.<br/><em>Real progress.</em></h2></div><p>You stay in control of your details. We make it easier to understand what comes next.</p></div><div className="step-row">{[['01','Build your profile','Tell us about your training, experience and the work you are looking for.'],['02','Share your documents','See exactly what is needed. Add a filename in this demo to track your checklist.'],['03','Review together','Your application is reviewed by a person. Screening is only a supporting tool.']].map(([n,t,d])=><article className="step-item" key={n}><span className="step-number">{n}</span><h3>{t}</h3><p>{d}</p><span className="step-rule"/></article>)}</div></section><section className="home-quote"><span className="quote-mark">“</span><div><p>Every nurse brings a story of skill, patience and care. This is a place to help that story find its next opportunity.</p><span>— The Maruti Dreamkits team <small>Sample welcome message</small></span></div><span className="quote-flower" aria-hidden="true"><Plus size={36}/></span></section><section className="home-bottom"><div><div className="eyebrow">READY WHEN YOU ARE</div><h2>Your experience<br/>deserves a next step.</h2><p>Start with your profile. You can return and update it whenever you need.</p></div><Link href="/register" className="button button-primary">Get started <ArrowRight size={17}/></Link></section><PublicFooter/></>;
 if(location==='/login')return <><div className="auth-page"><div className="auth-card"><div className="auth-mark"><Heart size={21}/></div><div className="eyebrow">WELCOME BACK</div><h1>Pick up where<br/>you left off.</h1><p className="muted">This is a demo sign-in. Choose a preview role to explore the prototype.</p><label className="field-label">Email address</label><input className="input" type="email" value={email} onChange={e=>setEmail(e.target.value)} data-testid="input-login-email"/><button className="button button-primary full" onClick={()=>{update(s=>({...s,profile:{...s.profile,email}}));roleSwitch('nurse')}} data-testid="button-demo-nurse-login">Continue as nurse <ArrowRight size={16}/></button><div className="auth-divider"><span>DEMO ROLE</span></div><button className="button button-outline full" onClick={()=>roleSwitch('admin')} data-testid="button-demo-admin-login"><LockKeyhole size={16}/> Continue to admin preview</button><p className="auth-foot">Preview role switching is not secure authentication. <Link href="/register">Create a profile</Link></p>{notice&&<p className="inline-notice">{notice}</p>}</div><div className="auth-side"><span className="eyebrow">YOUR NURSING JOURNEY</span><h2>A welcoming place<br/>to find what's next.</h2><p>Keep your profile, document checklist and next steps together in one simple space.</p><div className="auth-side-steps"><span><Check/> Profile at your pace</span><span><Check/> Clear, helpful guidance</span><span><Check/> A review by a person</span></div></div></div><PublicFooter/></>;
 if(location==='/admin/login')return <><div className="auth-page"><div className="auth-card"><div className="auth-mark"><ShieldCheck size={21}/></div><div className="eyebrow">ADMIN PREVIEW</div><h1>Review with<br/>care and clarity.</h1><p className="muted">This prototype uses a role switch for preview only. It is not secure authentication.</p><button className="button button-primary full" onClick={()=>roleSwitch('admin')} data-testid="button-admin-preview-login">Open admin workspace <ArrowRight size={16}/></button><p className="auth-foot"><Link href="/">Back to Maruti Dreamkits</Link></p></div><div className="auth-side admin-auth-side"><span className="eyebrow">REVIEW WORKSPACE</span><h2>Human judgement<br/>at every step.</h2><p>Review profile, document and verification information, add a note, and keep the application history clear.</p><div className="auth-side-steps"><span><Check/> Transparent review actions</span><span><Check/> Reason required for decisions</span><span><Check/> Screening never decides alone</span></div></div></div><PublicFooter/></>;
 if(location==='/register')return <><div className="register-wrap"><div className="register-heading"><div className="eyebrow">LET'S GET STARTED</div><h1>Your nursing experience<br/>has a place here.</h1><p>Start with a few details. You can fill out the rest of your profile when you're ready.</p></div><div className="register-card"><div className="register-progress"><span>STEP 1 OF 3</span><i><b/></i></div><div className="form-grid"><Field label="Full name as on ID" value={data.profile.name} onChange={v=>update(s=>({...s,profile:{...s.profile,name:v}}))} test="input-register-name"/><Field label="Mobile number" value={data.profile.phone} onChange={v=>update(s=>({...s,profile:{...s.profile,phone:v}}))} test="input-register-phone"/><Field label="Email address" value={data.profile.email} onChange={v=>update(s=>({...s,profile:{...s.profile,email:v}}))} test="input-register-email"/><Field label="City" value={data.profile.city} onChange={v=>update(s=>({...s,profile:{...s.profile,city:v}}))} test="input-register-city"/></div><label className="check-label"><input type="checkbox" defaultChecked/><span>I agree to be contacted about my profile and understand this is a demo.</span></label><button className="button button-primary" onClick={()=>{update(s=>({...s,application:{...s.application,status:'In progress',history:[...s.application.history,{date:'Today',action:'Registration started',note:'Profile details saved in this demo.'}]}}));setNotice('Your details have been saved. Continue to your nurse dashboard.')}} data-testid="button-register-submit">Save and continue <ArrowRight size={16}/></button>{notice&&<p className="success-inline"><Check size={16}/>{notice} <Link href="/nurse/dashboard">Go to dashboard</Link></p>}<p className="secure-note"><LockKeyhole size={14}/> Demo only: do not enter real sensitive information.</p></div></div><PublicFooter/></>;
 if(location==='/how-it-works')return <><div className="info-hero"><div className="eyebrow">HOW IT WORKS</div><h1>A clear process,<br/><em>at your pace.</em></h1><p>There is no need to get everything perfect in one sitting. Follow each step and come back whenever you are ready.</p><Link href="/register" className="button button-primary">Start your profile <ArrowRight size={16}/></Link></div><div className="info-steps">{[['01','Create your profile','Share your professional background, contact details and the kind of opportunities you are interested in.'],['02','Prepare your documents','Use the checklist to see which document names you may need. This prototype only records filenames.'],['03','Give consent for verification','Police verification is represented as a manual status tracker in this prototype. It does not contact any authority.'],['04','Complete sample screening','Answer ten sample questions to see the review experience. It is not a clinical assessment.'],['05','Review and submit','Check your details before submitting. An administrator reviews your application and can request a correction.']].map(([n,t,d])=><article key={n}><span className="step-number">{n}</span><div><h3>{t}</h3><p>{d}</p></div><ChevronRight size={20}/></article>)}</div><InfoNotice/><PublicFooter/></>;
 return <><div className="info-hero compact"><div className="eyebrow">DOCUMENT GUIDANCE</div><h1>Know what to<br/><em>keep ready.</em></h1><p>A simple guide to common application documents. Requirements may vary by role and employer.</p></div><div className="document-guide">{[['Identity proof','A clear document that confirms your identity, such as an Aadhaar card or passport.'],['Nursing qualification','Your nursing diploma or degree certificate and marksheets.'],['Nursing registration','Current registration certificate from your State Nursing Council.'],['Address proof','A current address document, such as a utility bill or voter ID.'],['Experience certificate','Optional in this demo. Helpful if you have previous nursing experience.']].map(([a,b],i)=><article key={a}><span className="guide-icon">{i===0?<UserRound/>:i===1?<BookOpen/>:i===2?<BadgeCheck/>:i===3?<MapPin/>:<BriefcaseMedical/>}</span><span><b>{a}</b><small>{b}</small></span><span className={`tag ${i===4?'tag-muted':'tag-teal'}`}>{i===4?'Optional':'Required'}</span></article>)}</div><InfoNotice/><PublicFooter/></>;
}
type RegistrationStage='create'|'verify'|'success';
type VerificationChannel='mobile'|'email';
type RegistrationForm={
 fullName:string;mobile:string;email:string;password:string;confirmPassword:string;city:string;state:string;
 termsAccepted:boolean;privacyAccepted:boolean;verificationConsent:boolean;
};
type RegistrationErrors=Partial<Record<keyof RegistrationForm,string>>;

const indianStates=[
 'Andhra Pradesh','Arunachal Pradesh','Assam','Bihar','Chhattisgarh','Goa','Gujarat','Haryana','Himachal Pradesh','Jharkhand','Karnataka','Kerala','Madhya Pradesh','Maharashtra','Manipur','Meghalaya','Mizoram','Nagaland','Odisha','Punjab','Rajasthan','Sikkim','Tamil Nadu','Telangana','Tripura','Uttar Pradesh','Uttarakhand','West Bengal',
 'Andaman and Nicobar Islands','Chandigarh','Dadra and Nagar Haveli and Daman and Diu','Delhi','Jammu and Kashmir','Ladakh','Lakshadweep','Puducherry',
];
const emailIsValid=(value:string)=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
const mobileIsValid=(value:string)=>{
 const digits=value.replace(/\D/g,'');
 const local=digits.length===12&&digits.startsWith('91')?digits.slice(2):digits;
 return /^[6-9]\d{9}$/.test(local);
};
function validateRegistration(form:RegistrationForm):RegistrationErrors {
 const errors:RegistrationErrors={};
 if(form.fullName.trim().length<2)errors.fullName='Enter your full name.';
 if(!mobileIsValid(form.mobile))errors.mobile='Enter a valid 10-digit Indian mobile number.';
 if(!emailIsValid(form.email))errors.email='Enter a valid email address.';
 if(form.password.length<8)errors.password='Use at least 8 characters for your password.';
 if(!form.confirmPassword)errors.confirmPassword='Confirm your password.';
 else if(form.confirmPassword!==form.password)errors.confirmPassword='These passwords do not match.';
 if(!form.city.trim())errors.city='Enter your city.';
 if(!form.state)errors.state='Choose your state or union territory.';
 if(!form.termsAccepted)errors.termsAccepted='Please agree to the Terms of Use to continue.';
 if(!form.privacyAccepted)errors.privacyAccepted='Please confirm you have read the Privacy Notice.';
 if(!form.verificationConsent)errors.verificationConsent='Please consent to the one-time verification code.';
 return errors;
}
function RegistrationPage({update,roleSwitch}:{update:(fn:(s:Store)=>Store)=>void;roleSwitch:RoleSwitch}) {
 const [stage,setStage]=useState<RegistrationStage>('create');
 const [form,setForm]=useState<RegistrationForm>({fullName:'',mobile:'',email:'',password:'',confirmPassword:'',city:'',state:'',termsAccepted:false,privacyAccepted:false,verificationConsent:false});
 const [errors,setErrors]=useState<RegistrationErrors>({});
 const [channel,setChannel]=useState<VerificationChannel>('mobile');
 const [otp,setOtp]=useState<string[]>(()=>Array(6).fill(''));
 const [otpError,setOtpError]=useState('');
 const [resendSeconds,setResendSeconds]=useState(30);
 const otpRefs=useRef<Array<HTMLInputElement|null>>([]);

 useEffect(()=>{
  if(stage!=='verify'||resendSeconds<=0)return;
  const timeout=window.setTimeout(()=>setResendSeconds(seconds=>Math.max(0,seconds-1)),1000);
  return ()=>window.clearTimeout(timeout);
 },[stage,resendSeconds]);
 useEffect(()=>{
  if(stage!=='success')return;
  const timeout=window.setTimeout(()=>roleSwitch('nurse','/nurse/profile'),1800);
  return ()=>window.clearTimeout(timeout);
 },[stage,roleSwitch]);

 const setField=<K extends keyof RegistrationForm>(key:K,value:RegistrationForm[K])=>{
  setForm(current=>({...current,[key]:value}));
  if(errors[key])setErrors(current=>({...current,[key]:undefined}));
 };
 const createAccount=(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  const nextErrors=validateRegistration(form);
  setErrors(nextErrors);
  if(Object.keys(nextErrors).length)return;
  setOtp(Array(6).fill(''));
  setOtpError('');
  setResendSeconds(30);
  setStage('verify');
  window.setTimeout(()=>otpRefs.current[0]?.focus(),0);
 };
 const changeOtp=(index:number,value:string)=>{
  const digit=value.replace(/\D/g,'').slice(-1);
  setOtp(current=>{
   const next=[...current];
   next[index]=digit;
   return next;
  });
  if(digit&&index<5)otpRefs.current[index+1]?.focus();
  if(otpError)setOtpError('');
 };
 const handleOtpKeyDown=(event:KeyboardEvent<HTMLInputElement>,index:number)=>{
  if(event.key==='Backspace'&&!otp[index]&&index>0){event.preventDefault();otpRefs.current[index-1]?.focus();}
  if(event.key==='ArrowLeft'&&index>0){event.preventDefault();otpRefs.current[index-1]?.focus();}
  if(event.key==='ArrowRight'&&index<5){event.preventDefault();otpRefs.current[index+1]?.focus();}
 };
 const handleOtpPaste=(event:ClipboardEvent<HTMLInputElement>)=>{
  event.preventDefault();
  const digits=event.clipboardData.getData('text').replace(/\D/g,'').slice(0,6);
  if(!digits)return;
  setOtp(Array.from({length:6},(_,index)=>digits[index]||''));
  otpRefs.current[Math.min(digits.length,5)]?.focus();
  setOtpError('');
 };
 const verifyCode=(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  const code=otp.join('');
  if(code.length!==6){setOtpError('Enter all six digits to continue.');return;}
  if(code!=='123456'){setOtpError('That code did not match. For this prototype, use 123456.');return;}
  update(current=>({
   ...current,
   profile:{...current.profile,name:form.fullName.trim(),phone:form.mobile.trim(),email:form.email.trim(),city:form.city.trim(),state:form.state},
   application:{status:'In progress',history:[...current.application.history,{date:'Today',action:'Registration verified',note:'Prototype verification only; no SMS or email was sent.'}]},
  }));
  setForm(current=>({...current,password:'',confirmPassword:''}));
  setStage('success');
 };
 const resendCode=()=>{
  if(resendSeconds>0)return;
  setOtp(Array(6).fill(''));
  setOtpError('');
  setResendSeconds(30);
  otpRefs.current[0]?.focus();
 };
 const goToProfile=()=>roleSwitch('nurse','/nurse/profile');
 const stepValue=stage==='create'?50:100;

 return <>
  <main className="registration-flow">
   <div className="registration-intro">
    <div className="eyebrow">A SUPPORTIVE START</div>
    <h1>{stage==='success'?'Your account is ready.':stage==='verify'?'One quick verification.':'Create your nurse account.'}</h1>
    <p>{stage==='success'?'Your details are saved in this prototype. Next, complete your professional profile.':stage==='verify'?'Confirm one contact method to finish creating your account.':"Set up your account with a few details. You can complete your professional profile next."}</p>
   </div>
   <section className="registration-card" aria-label="Nurse registration">
    {stage!=='success'&&<ProgressBar value={stepValue} label={stage==='create'?'Step 1 of 2 · Create account':'Step 2 of 2 · Verify mobile or email'} testId="progress-registration"/>}
    <ol className="registration-stepper" aria-label="Registration steps">
     <li className={stage==='create'?'is-current':stage==='verify'||stage==='success'?'is-complete':''} aria-current={stage==='create'?'step':undefined}><span>{stage==='create'?'1':<Check size={14}/>}</span><b>Create account</b></li>
     <li className={stage==='verify'?'is-current':stage==='success'?'is-complete':''} aria-current={stage==='verify'?'step':undefined}><span>{stage==='success'?<Check size={14}/>:2}</span><b>Verify mobile/email</b></li>
    </ol>

    {stage==='create'&&<form className="registration-form" onSubmit={createAccount} noValidate>
     <div className="registration-form-grid">
      <DesignInput label="Full name" value={form.fullName} onChange={value=>setField('fullName',value)} testId="input-register-name" placeholder="As shown on your ID" autoComplete="name" required error={errors.fullName}/>
      <DesignInput label="Mobile number" value={form.mobile} onChange={value=>setField('mobile',value)} testId="input-register-phone" placeholder="+91 98765 43210" type="tel" autoComplete="tel" required error={errors.mobile} hint="Enter a 10-digit Indian mobile number."/>
      <DesignInput label="Email address" value={form.email} onChange={value=>setField('email',value)} testId="input-register-email" placeholder="you@example.in" type="email" autoComplete="email" required error={errors.email}/>
      <DesignInput label="City" value={form.city} onChange={value=>setField('city',value)} testId="input-register-city" placeholder="Your city" autoComplete="address-level2" required error={errors.city}/>
      <DesignSelect label="State / union territory" value={form.state} onChange={value=>setField('state',value)} testId="select-register-state" options={[{label:'Choose your state or union territory',value:''},...indianStates.map(state=>({label:state,value:state}))]} autoComplete="address-level1" required error={errors.state}/>
      <DesignInput label="Password" value={form.password} onChange={value=>setField('password',value)} testId="input-register-password" placeholder="At least 8 characters" type="password" autoComplete="new-password" required error={errors.password}/>
      <DesignInput label="Confirm password" value={form.confirmPassword} onChange={value=>setField('confirmPassword',value)} testId="input-register-confirm-password" placeholder="Enter your password again" type="password" autoComplete="new-password" required error={errors.confirmPassword}/>
     </div>
     <div className="registration-consents">
      <h2>Before you continue</h2>
      <DesignCheckbox checked={form.termsAccepted} onChange={value=>setField('termsAccepted',value)} label="I agree to the Terms of Use for this prototype." testId="check-register-terms" error={errors.termsAccepted}/>
      <DesignCheckbox checked={form.privacyAccepted} onChange={value=>setField('privacyAccepted',value)} label="I have read the Privacy Notice and understand how my details will be used." testId="check-register-privacy" error={errors.privacyAccepted}/>
      <DesignCheckbox checked={form.verificationConsent} onChange={value=>setField('verificationConsent',value)} label="I consent to a one-time verification code being sent to my mobile or email." testId="check-register-verification-consent" error={errors.verificationConsent}/>
     </div>
     <button className="button button-primary registration-submit" type="submit" data-testid="button-register-submit">Create account <ArrowRight size={16}/></button>
     <p className="registration-login-link">Already have an account? <Link href="/login">Log in</Link></p>
     <p className="secure-note"><LockKeyhole size={14}/> Prototype only. Do not use a real password; no credentials or verification codes are sent to a server.</p>
    </form>}

    {stage==='verify'&&<div className="otp-stage">
     <h2>Choose where to verify</h2>
     <p className="otp-intro">Select a contact method for this prototype. The live service would send a one-time code to the selected contact.</p>
     <div className="otp-channel-options" role="radiogroup" aria-label="Choose a verification contact">
      <DesignRadio checked={channel==='mobile'} onChange={value=>setChannel(value as VerificationChannel)} name="verification-channel" value="mobile" label={<><b>Mobile</b><small>{form.mobile}</small></>} testId="radio-verify-mobile"/>
      <DesignRadio checked={channel==='email'} onChange={value=>setChannel(value as VerificationChannel)} name="verification-channel" value="email" label={<><b>Email</b><small>{form.email}</small></>} testId="radio-verify-email"/>
     </div>
     <AlertMessage tone="info" title="Prototype verification only" testId="alert-otp-prototype">No SMS or email is sent. Enter the demo code <strong>123456</strong> to verify.</AlertMessage>
     <form className="otp-form" onSubmit={verifyCode} noValidate>
      <label className="otp-label" id="otp-code-label">Enter the six-digit code</label>
      <div className="otp-inputs" role="group" aria-labelledby="otp-code-label">
       {otp.map((digit,index)=><input key={index} ref={element=>{otpRefs.current[index]=element}} type="text" inputMode="numeric" autoComplete={index===0?'one-time-code':'off'} maxLength={1} value={digit} onChange={event=>changeOtp(index,event.target.value)} onKeyDown={event=>handleOtpKeyDown(event,index)} onPaste={handleOtpPaste} aria-label={`Digit ${index+1} of 6`} aria-invalid={Boolean(otpError)} className="otp-digit" data-testid={`input-otp-${index+1}`}/>)}
      </div>
      {otpError&&<p className="ds-field-message ds-field-error otp-error" role="alert">{otpError}</p>}
      <div className="otp-actions">
       <button type="button" className="button button-outline" onClick={()=>{setStage('create');setOtpError('');setOtp(Array(6).fill(''))}} data-testid="button-change-mobile">Change mobile number</button>
       <button type="submit" className="button button-primary" data-testid="button-verify-otp">Verify and continue <ArrowRight size={16}/></button>
      </div>
     </form>
     <div className="otp-resend">
      {resendSeconds>0?<span>Resend code in <b>00:{String(resendSeconds).padStart(2,'0')}</b></span>:<span>Didn’t receive a code?</span>}
      <button type="button" className="text-link" onClick={resendCode} disabled={resendSeconds>0} data-testid="button-resend-otp">Resend code</button>
     </div>
     <p className="secure-note"><LockKeyhole size={14}/> Your password is not saved in this browser demo.</p>
    </div>}

    {stage==='success'&&<div className="registration-success" role="status" aria-live="polite">
     <span className="registration-success-icon"><Check size={27}/></span>
     <div className="eyebrow">ACCOUNT VERIFIED</div>
     <h2>Welcome, {form.fullName.trim().split(/\s+/)[0]}.</h2>
     <p>Your registration is complete. We’re opening your profile completion screen next.</p>
     <button type="button" className="button button-primary" onClick={goToProfile} data-testid="button-registration-continue-profile">Continue to profile <ArrowRight size={16}/></button>
    </div>}
   </section>
  </main>
  <PublicFooter/>
 </>;
}

function LoginPage({update,roleSwitch}:{update:(fn:(s:Store)=>Store)=>void;roleSwitch:RoleSwitch}) {
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [errors,setErrors]=useState<{email?:string;password?:string}>({});
 const submit=(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  const next:{email?:string;password?:string}={};
  if(!emailIsValid(email))next.email='Enter a valid email address.';
  if(!password)next.password='Enter your password to continue.';
  setErrors(next);
  if(Object.keys(next).length)return;
  update(current=>({...current,profile:{...current.profile,email:email.trim()}}));
  roleSwitch('nurse');
 };
 return <>
  <div className="auth-page">
   <section className="auth-card">
    <div className="auth-mark"><Heart size={21}/></div>
    <div className="eyebrow">WELCOME BACK</div>
    <h1>Pick up where<br/>you left off.</h1>
    <p className="muted">Sign in to continue your nurse profile and see your next steps.</p>
    <form className="login-form" onSubmit={submit} noValidate>
     <DesignInput label="Email address" value={email} onChange={value=>{setEmail(value);if(errors.email)setErrors(current=>({...current,email:undefined}))}} testId="input-login-email" type="email" autoComplete="email" placeholder="you@example.in" required error={errors.email}/>
     <DesignInput label="Password" value={password} onChange={value=>{setPassword(value);if(errors.password)setErrors(current=>({...current,password:undefined}))}} testId="input-login-password" type="password" autoComplete="current-password" placeholder="Enter your password" required error={errors.password}/>
     <button className="button button-primary full" type="submit" data-testid="button-demo-nurse-login">Continue as nurse <ArrowRight size={16}/></button>
    </form>
    <AlertMessage tone="info" title="Prototype sign-in" testId="alert-login-demo">This is a demo. Any valid email and non-empty password opens the nurse preview; credentials are not sent to a server.</AlertMessage>
    <div className="auth-divider"><span>ADMIN PREVIEW</span></div>
    <button className="button button-outline full" onClick={()=>roleSwitch('admin')} data-testid="button-demo-admin-login"><LockKeyhole size={16}/> Continue to admin preview</button>
    <p className="auth-foot">New to Maruti Dreamkits? <Link href="/register">Create a nurse account</Link></p>
   </section>
   <div className="auth-side">
    <span className="eyebrow">YOUR NURSING JOURNEY</span>
    <h2>A welcoming place<br/>to find what's next.</h2>
    <p>Keep your profile, document checklist and next steps together in one simple space.</p>
    <div className="auth-side-steps"><span><Check/> Profile at your pace</span><span><Check/> Clear, helpful guidance</span><span><Check/> A review by a person</span></div>
   </div>
  </div>
  <PublicFooter/>
 </>;
}

function InfoNotice(){return <AlertMessage tone="info" title="Your privacy comes first" testId="alert-prototype-privacy">This is a prototype. Do not upload real documents or enter sensitive personal information. The demo stores filenames only in your browser.</AlertMessage>}
function PublicFooter(){return <footer className="public-footer"><span>© 2025 Maruti Dreamkits · Made for nursing professionals in India</span><div><Link href="/how-it-works">How it works</Link><Link href="/documents-required">Documents</Link><Link href="/login">Log in</Link></div></footer>}

function Page({location,data,update,setLocation}:{location:string;data:Store;update:(fn:(s:Store)=>Store)=>void;setLocation:(path:string)=>void}){
 if(location==='/nurse/dashboard')return <Dashboard data={data}/>;
  if(location==='/nurse/profile'||location.startsWith('/nurse/profile/'))return <ProfilePage location={location} data={data} update={update} setLocation={setLocation}/>;
 if(location==='/nurse/documents')return <DocumentsPage data={data} update={update}/>;
 if(location==='/nurse/police-verification')return <PolicePage data={data} update={update}/>;
 if(location==='/nurse/ai-screening')return <ScreeningPage data={data} update={update}/>;
 if(location==='/nurse/application-review')return <ReviewPage data={data} update={update}/>;
 if(location==='/nurse/community')return <CommunityPage data={data} update={update}/>;
 if(location==='/nurse/notifications')return <NotificationsPage data={data} update={update}/>;
 if(location==='/admin/dashboard')return <AdminDashboard data={data}/>;
 if(location==='/admin/applications')return <AdminApplications data={data}/>;
 if(location.startsWith('/admin/applications/'))return <ApplicationDetail data={data} update={update} id={location.split('/').pop()||'MD-1048'}/>;
 if(location==='/admin/documents')return <AdminQueue kind="documents" data={data} update={update}/>;
 if(location==='/admin/police-verification')return <AdminQueue kind="police" data={data} update={update}/>;
 if(location==='/admin/ai-screening')return <AdminQueue kind="screening" data={data} update={update}/>;
 return <NotFound/>;
}
function PageHead({eyebrow,title,description,action}:{eyebrow?:string;title:string;description?:string;action?:ReactNode}){return <div className="page-head"><div>{eyebrow&&<div className="eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description&&<p>{description}</p>}</div>{action}</div>}
function Card({children,className=''}:{children:ReactNode;className?:string}){return <section className={`card ${className}`}>{children}</section>}
function Status({value}:{value:string}){return <StatusBadge value={value}/>}
function Field({label,value,onChange,test,type='text',placeholder}:{label:string;value:string;onChange:(v:string)=>void;test:string;type?:string;placeholder?:string}){return <DesignInput label={label} value={value} onChange={onChange} testId={test} type={type} placeholder={placeholder}/>}
const nurseApplicationStatus=(value:string)=>{
 const status=value.toLowerCase();
 if(status==='approved')return 'Approved';
 if(status==='rejected')return 'Rejected';
 if(status.includes('correction'))return 'Correction Required';
 if(['submitted','in review','in-review','under review','reviewing'].includes(status))return 'Under Review';
 return 'Draft';
};
function nurseReviewSections(data:Store){
 const requiredDocs=Object.entries(data.documents).filter(([,doc])=>doc.status.toLowerCase()!=='optional');
 const profileSection=(key:ProfileStepKey)=>profileSteps.find(step=>step.key===key)!;
 const sectionStatus=(key:ProfileStepKey)=>{
  const step=profileSection(key), errors=validateProfileStep(step,data.profile);
  if(key==='references')return Object.keys(errors).length?'Needs attention':step.fields.some(field=>Boolean(data.profile[field.key]?.trim()))?'Complete':'Optional · not added';
  return Object.keys(errors).length?'Needs attention':'Complete';
 };
 return [
  {title:'Personal Information',detail:'Contact details and current address',status:sectionStatus('personal'),href:'/nurse/profile/personal',complete:sectionStatus('personal')==='Complete'},
  {title:'Professional Information',detail:'Nursing education, registration and experience',status:sectionStatus('professional'),href:'/nurse/profile/professional',complete:sectionStatus('professional')==='Complete'},
  {title:'Skills',detail:'Clinical strengths, services and languages',status:sectionStatus('skills'),href:'/nurse/profile/skills',complete:sectionStatus('skills')==='Complete'},
  {title:'Availability',detail:'Work preferences, locations and shifts',status:sectionStatus('availability'),href:'/nurse/profile/availability',complete:sectionStatus('availability')==='Complete'},
  {title:'References',detail:'Professional reference details (optional)',status:sectionStatus('references'),href:'/nurse/profile/references',complete:true},
  {title:'Documents',detail:`${requiredDocs.filter(([,doc])=>Boolean(doc.name)).length} of ${requiredDocs.length} required filenames added`,status:requiredDocs.every(([,doc])=>Boolean(doc.name))?'Complete':'Needs attention',href:'/nurse/documents',complete:requiredDocs.every(([,doc])=>Boolean(doc.name))},
  {title:'Police Verification',detail:data.police.consent?'Consent recorded · manual tracker':'Consent not recorded',status:data.police.consent?'Complete':'Needs attention',href:'/nurse/police-verification',complete:data.police.consent},
  {title:'AI Screening',detail:data.screening.complete?'Sample questions completed':'Sample questions not completed',status:data.screening.complete?'Complete':'Needs attention',href:'/nurse/ai-screening',complete:data.screening.complete},
 ];
}
function Dashboard({data}:{data:Store}){
 const completion=calculateProfileCompletion(data.profile);
  const status=nurseApplicationStatus(data.application.status);
  const docs=Object.values(data.documents).filter(d=>d.status.toLowerCase()!=='optional');
  const sections=nurseReviewSections(data);
  const incomplete=sections.filter(section=>!section.complete);
  const actionContent=status==='Correction Required'
   ? {title:'A correction needs your attention',body:data.application.history.at(-1)?.note||'Please review the latest note and update the requested information.',href:'/nurse/application-review',label:'Review correction'}
   : status==='Under Review'
    ? {title:'Your application is with our review team',body:'A person will review your information. You do not need to submit anything again.',href:'/nurse/application-review',label:'View application'}
    : status==='Approved'
     ? {title:'Your application has been approved',body:'Your profile review is complete. This demo does not assign duties or jobs.',href:'/nurse/application-review',label:'View decision'}
     : status==='Rejected'
      ? {title:'Your application was not approved',body:data.application.history.at(-1)?.note||'Please read the reviewer note. You can contact support for guidance.',href:'/nurse/application-review',label:'Read reviewer note'}
      : {title:incomplete.length?`${incomplete.length} steps left before review`:'Your profile is ready to submit',body:incomplete.length?'Complete the highlighted items when you are ready. Your progress is saved in this browser.':'All required checks are ready. Take a final look before sending it for human review.',href:incomplete[0]?.href||'/nurse/application-review',label:incomplete.length?'Continue your checklist':'Review and submit'};
  const items=[['Profile details','Personal and professional information','/nurse/profile',`${completion}% complete`],['Documents','Required filenames in your checklist','/nurse/documents',`${docs.filter(d=>d.name).length} of ${docs.length} added`],['Police verification','Manual consent and status tracker','/nurse/police-verification',data.police.consent?'Consent recorded':'Not started'],['AI screening','Sample questions for reviewer context','/nurse/ai-screening',data.screening.complete?'Completed':'Not started']];
 return <>
   <PageHead eyebrow={`WELCOME BACK, ${(data.profile.name||'NURSE').split(' ')[0].toUpperCase()}`} title="Your next steps, all in one place." description="Take each step at your own pace. Your progress is saved in this browser." action={<Link className="button button-primary" href="/nurse/application-review" data-testid="link-review-application">Review application <ArrowRight size={16}/></Link>}/>
  <div className="dashboard-grid">
   <Card className="progress-card">
     <div className="card-top"><span className="icon-bubble"><Activity size={18}/></span><Status value={status}/></div>
    <h2>Your application journey</h2>
     <p>{status==='Under Review'?'Your application is with a person for review.':status==='Approved'?'Your review is complete.':status==='Rejected'?'Read the reviewer note for more information.':status==='Correction Required'?'Update the information requested by your reviewer.':'Complete the steps below before you send your profile for review.'}</p>
    <ProgressBar value={completion} label="Profile completion" testId="progress-dashboard-profile"/>
    <Link href="/nurse/profile" className="text-link">Continue your profile <ArrowRight size={15}/></Link>
   </Card>
    <Card className="welcome-card"><span className="welcome-sun" aria-hidden="true"><Heart size={34}/></span><div className="eyebrow">YOUR EXPERIENCE MATTERS</div><h2>One step at a time,<br/>{(data.profile.name||'Nurse').split(' ')[0]}.</h2><p>Your skills and care make a difference. We’ll help you understand what comes next.</p><Link href="/how-it-works" className="text-link">How the process works <ArrowRight size={15}/></Link></Card>
  </div>
   <Card className={`dashboard-action-card action-${status.toLowerCase().replaceAll(' ','-')}`}><span className="dashboard-action-icon">{status==='Under Review'?<Clock3 size={20}/>:status==='Approved'?<BadgeCheck size={20}/>:status==='Rejected'||status==='Correction Required'?<AlertTriangle size={20}/>:<ClipboardCheck size={20}/>}</span><div><div className="eyebrow">{status==='Under Review'?'REVIEW UPDATE':status==='Approved'||status==='Rejected'?'APPLICATION DECISION':'ACTION REQUIRED'}</div><h2>{actionContent.title}</h2><p>{actionContent.body}</p></div><Link href={actionContent.href} className="button button-outline">{actionContent.label}<ArrowRight size={15}/></Link></Card>
  <div className="section-title-row"><div><h2>Your checklist</h2><p>Pick up where you left off.</p></div><Link href="/documents-required" className="subtle-link">Document guide <ArrowRight size={14}/></Link></div>
  <div className="checklist-grid">{items.map(([title,description,href,state],index)=><Link key={title} href={href} className="checklist-card" data-testid={`card-next-step-${index}`}><div className={`checklist-icon ci-${index}`}><StepIcon index={index}/></div><div className="checklist-copy"><strong>{title}</strong><small>{description}</small><span>{state}</span></div><ChevronRight size={18}/></Link>)}</div>
  <div className="dashboard-lower">
    <Card><div className="card-heading"><h3>Recent activity</h3><span className="small-muted">YOUR TIMELINE</span></div><div className="activity-list">{data.application.history.length?data.application.history.slice(-3).reverse().map((history,index)=><div className="activity-item" key={index}><span className="timeline-dot"/><div><b>{history.action}</b><small>{history.note}</small></div><time>{history.date}</time></div>):<p className="dashboard-empty">Your application updates will appear here.</p>}</div></Card>
   <Card className="tip-card"><span className="tip-icon"><BookOpen size={18}/></span><div className="eyebrow">A HELPFUL TIP</div><h3>Use the name on your registration certificate.</h3><p>Matching names can make your review simpler. If something differs, add a note when you review your profile.</p><Link href="/documents-required" className="text-link">Read document guidance <ArrowRight size={15}/></Link></Card>
  </div>
 </>;
}
function StepIcon({index}:{index:number}){const icons=[UserRound,FileText,ShieldCheck,ClipboardCheck];const I=icons[index];return <I size={19}/>}

type ProfileStepKey='personal'|'professional'|'skills'|'availability'|'references';
type ProfileFieldConfig={
 key:string;label:string;placeholder:string;help:string;required?:boolean;control?:'input'|'textarea'|'select';type?:string;
 options?:{label:string;value:string}[];autoComplete?:string;inputMode?:'text'|'numeric'|'tel'|'email';min?:number;max?:number;step?:number;
};
type ProfileStepConfig={key:ProfileStepKey;href:string;shortTitle:string;title:string;description:string;fields:ProfileFieldConfig[]};
const stateSelectOptions=[{label:'Choose a state or union territory',value:''},...indianStates.map(state=>({label:state,value:state}))];
const profileSteps:ProfileStepConfig[]=[
 {key:'personal',href:'/nurse/profile/personal',shortTitle:'Personal',title:'Personal Information',description:'Add your contact details and current address in India.',fields:[
  {key:'name',label:'Full name',placeholder:'As shown on your ID',help:'Use the same name shown on your professional records.',required:true,autoComplete:'name'},
  {key:'email',label:'Email address',placeholder:'you@example.in',help:'We use this to keep your profile contact details together.',required:true,type:'email',autoComplete:'email'},
  {key:'phone',label:'Mobile number',placeholder:'+91 98765 43210',help:'Enter a valid Indian mobile number.',required:true,type:'tel',autoComplete:'tel'},
  {key:'addressLine1',label:'Address line 1',placeholder:'House / flat, street, area',help:'Add your house or flat number, street, and locality.',required:true,autoComplete:'address-line1'},
  {key:'addressLine2',label:'Address line 2 (optional)',placeholder:'Landmark, apartment or nearby area',help:'Add a landmark or apartment details if useful.',autoComplete:'address-line2'},
  {key:'city',label:'City',placeholder:'e.g. Pune',help:'Enter the city where you currently live.',required:true,autoComplete:'address-level2'},
  {key:'state',label:'State / union territory',placeholder:'Choose your state',help:'Select the state or union territory for your address.',required:true,control:'select',options:stateSelectOptions,autoComplete:'address-level1'},
  {key:'pinCode',label:'PIN code',placeholder:'6-digit PIN code',help:'Enter the six-digit PIN code for your address.',required:true,inputMode:'numeric',autoComplete:'postal-code'},
  {key:'emergency',label:'Emergency contact (optional)',placeholder:'Name and phone number',help:'Add a trusted contact if you would like.'},
 ]},
 {key:'professional',href:'/nurse/profile/professional',shortTitle:'Professional',title:'Professional Information',description:'Share your nursing education, registration, and experience.',fields:[
  {key:'qualification',label:'Nursing qualification',placeholder:'e.g. GNM, B.Sc. Nursing, M.Sc. Nursing',help:'Enter your highest nursing qualification.',required:true,autoComplete:'off'},
  {key:'registration',label:'Nursing registration number',placeholder:'State Nursing Council registration number',help:'Use the registration number issued by your State Nursing Council.',required:true,autoComplete:'off'},
  {key:'experience',label:'Years of nursing experience',placeholder:'e.g. 6',help:'Enter completed years. You can use a decimal for part of a year.',required:true,inputMode:'numeric'},
  {key:'employer',label:'Current or recent employer (optional)',placeholder:'Hospital, clinic or care organisation',help:'Share your most recent workplace if applicable.'},
  {key:'summary',label:'Professional summary',placeholder:'Briefly describe your nursing background and approach to care.',help:'A few sentences about your experience and the care you provide.',required:true,control:'textarea'},
 ]},
 {key:'skills',href:'/nurse/profile/skills',shortTitle:'Skills & services',title:'Skills and Services',description:'Help reviewers understand your clinical strengths and the support you offer.',fields:[
  {key:'skills',label:'Healthcare skills',placeholder:'e.g. patient assessment, wound care, vital signs',help:'List skills separated by commas. Include only skills you are trained to provide.',required:true,control:'textarea'},
  {key:'services',label:'Services you can provide',placeholder:'e.g. home nursing, elder care, post-operative support',help:'Describe the care services you are comfortable offering.',required:true,control:'textarea'},
  {key:'languages',label:'Languages',placeholder:'e.g. Marathi, Hindi, English',help:'List languages you can use to communicate with patients and families.',required:true},
  {key:'interests',label:'Special interests (optional)',placeholder:'e.g. community health, maternal care',help:'Add areas of nursing you would like to explore.'},
 ]},
 {key:'availability',href:'/nurse/profile/availability',shortTitle:'Availability',title:'Availability',description:'Tell us what kind of work, locations, and shifts may suit you.',fields:[
  {key:'availability',label:'Work preference',placeholder:'Choose a work preference',help:'Choose the type of schedule that best fits your needs.',required:true,control:'select',options:[{label:'Select work preference',value:''},{label:'Full-time',value:'Full-time'},{label:'Part-time',value:'Part-time'},{label:'On-call',value:'On-call'},{label:'Flexible',value:'Flexible'}]},
  {key:'locations',label:'Preferred work locations',placeholder:'e.g. Pune, Pimpri-Chinchwad',help:'List cities or nearby areas where you would consider working.',required:true},
  {key:'shift',label:'Preferred shift',placeholder:'Choose a preferred shift',help:'Choose the shifts you are comfortable considering.',required:true,control:'select',options:[{label:'Select a shift',value:''},{label:'Day shift',value:'Day shift'},{label:'Night shift',value:'Night shift'},{label:'Rotating shifts',value:'Rotating shifts'},{label:'Flexible / discuss with employer',value:'Flexible'}]},
  {key:'travel',label:'Travel preference (optional)',placeholder:'Choose a travel preference',help:'This helps describe the locations you may consider.',control:'select',options:[{label:'Select a travel preference',value:''},{label:'Within 5 km',value:'Within 5 km'},{label:'Within 10 km',value:'Within 10 km'},{label:'Within 25 km',value:'Within 25 km'},{label:'Flexible',value:'Flexible'}]},
  {key:'workSetting',label:'Preferred care setting (optional)',placeholder:'Choose a care setting',help:'Select a setting that interests you most.',control:'select',options:[{label:'Select a care setting',value:''},{label:'Hospital or clinic',value:'Hospital or clinic'},{label:'Home care',value:'Home care'},{label:'Community health',value:'Community health'},{label:'Elder care',value:'Elder care'},{label:'Open to different settings',value:'Open to different settings'}]},
 ]},
 {key:'references',href:'/nurse/profile/references',shortTitle:'References',title:'Professional References',description:'References are optional. Add a professional contact if you have one available.',fields:[
  {key:'referenceName',label:'Reference name',placeholder:'Full name',help:'A former supervisor, senior nurse, or professional colleague.'},
  {key:'referenceRole',label:'Reference role',placeholder:'e.g. Nursing supervisor',help:'Share their role or job title.'},
  {key:'referenceOrganisation',label:'Organisation',placeholder:'Hospital, clinic or care organisation',help:'Where you worked together.'},
  {key:'referenceContact',label:'Reference email or mobile',placeholder:'Email address or Indian mobile number',help:'Enter a valid email address or Indian mobile number.'},
  {key:'referenceRelation',label:'Your professional relationship',placeholder:'e.g. Former manager',help:'Describe how this person knows your work.'},
 ]},
];
function validateProfileStep(step:ProfileStepConfig,profile:Record<string,string>):Record<string,string>{
 const errors:Record<string,string>={};
 for(const field of step.fields){
  const value=(profile[field.key]||'').trim();
  if(field.required&&!value)errors[field.key]=`${field.label} is required.`;
 }
 if(step.key==='personal'){
  if(profile.email?.trim()&&!emailIsValid(profile.email))errors.email='Enter a valid email address.';
  if(profile.phone?.trim()&&!mobileIsValid(profile.phone))errors.phone='Enter a valid 10-digit Indian mobile number.';
  if(profile.pinCode?.trim()&&!/^\d{6}$/.test(profile.pinCode.trim()))errors.pinCode='Enter a 6-digit Indian PIN code.';
 }
 if(step.key==='professional'&&profile.experience?.trim()){
  const years=Number.parseFloat(profile.experience);
  if(!/^\d{1,2}(?:\.\d{1,2})?(?:\s*years?)?$/i.test(profile.experience.trim())||!Number.isFinite(years)||years<0||years>60){
   errors.experience='Enter experience from 0 to 60 years, such as 6 or 2.5.';
  }
 }
 if(step.key==='references'){
  const referenceKeys=['referenceName','referenceRole','referenceOrganisation','referenceContact','referenceRelation'];
  const hasReference=referenceKeys.some(key=>Boolean(profile[key]?.trim()));
  if(hasReference){
   for(const key of referenceKeys){
    const field=step.fields.find(item=>item.key===key);
    if(!profile[key]?.trim()&&field)errors[key]=`${field.label} is needed if you add a reference.`;
   }
   const contact=profile.referenceContact?.trim()||'';
   if(contact&&!emailIsValid(contact)&&!mobileIsValid(contact))errors.referenceContact='Enter a valid email address or Indian mobile number.';
  }
 }
 return errors;
}

function calculateProfileCompletion(profile:Record<string,string>){
 const requiredFields=profileSteps.flatMap(step=>step.fields.filter(field=>field.required));
 const errors=new Set(profileSteps.flatMap(step=>Object.keys(validateProfileStep(step,profile))));
 const completed=requiredFields.filter(field=>Boolean(profile[field.key]?.trim())&&!errors.has(field.key)).length;
 return Math.round((completed/requiredFields.length)*100);
}

function ProfileStepIcon({index}:{index:number}){
 const icons=[UserRound,BriefcaseMedical,Heart,Clock3,Users];
 const Icon=icons[index]||UserRound;
 return <Icon size={19}/>;
}

function ProfileField({field,value,onChange,error}:{field:ProfileFieldConfig;value:string;onChange:(value:string)=>void;error?:string}){
 const id=`input-profile-${field.key}`;
 const messageId=`${id}-message`;
 if(field.control==='select'){
  return <DesignSelect label={field.label} value={value} onChange={onChange} options={field.options||[]} testId={`select-profile-${field.key}`} required={field.required} error={error} hint={field.help} autoComplete={field.autoComplete}/>;
 }
 if(field.control==='textarea'){
  return <label className="field ds-field profile-field">
   <span>{field.label}{field.required&&<> <b className="required-mark" aria-label="required">*</b></>}</span>
   <textarea className="input profile-textarea" value={value} onChange={event=>onChange(event.target.value)} placeholder={field.placeholder} required={field.required} aria-invalid={Boolean(error)} aria-describedby={messageId} data-testid={id}/>
   <small id={messageId} className={error?'ds-field-message ds-field-error':'ds-field-message'}>{error||field.help}</small>
  </label>;
 }
 return <DesignInput label={field.label} value={value} onChange={onChange} testId={id} placeholder={field.placeholder} type={field.type||'text'} autoComplete={field.autoComplete} inputMode={field.inputMode} min={field.min} max={field.max} step={field.step} required={field.required} error={error} hint={field.help}/>;
}

function ProfilePage({location,data,update,setLocation}:{location:string;data:Store;update:(fn:(s:Store)=>Store)=>void;setLocation:(path:string)=>void}){
 const requestedStep=location.split('/').pop()||'personal';
 const activeIndex=Math.max(0,profileSteps.findIndex(step=>step.key===requestedStep));
 const activeStep=profileSteps[activeIndex];
 const completion=calculateProfileCompletion(data.profile);
 const [errors,setErrors]=useState<Record<string,string>>({});
 const [formMessage,setFormMessage]=useState('');
 const [saved,setSaved]=useState(false);

 useEffect(()=>{
  if(activeIndex<=0)return;
  const firstIncomplete=profileSteps.slice(0,activeIndex).find(step=>Object.keys(validateProfileStep(step,data.profile)).length>0);
  if(firstIncomplete)setLocation(firstIncomplete.href);
 },[activeIndex,data.profile,setLocation]);

 const changeField=(key:string,value:string)=>{
  update(current=>({...current,profile:{...current.profile,[key]:value}}));
  setErrors(current=>{const next={...current};delete next[key];return next;});
  setFormMessage('');
  setSaved(false);
 };
 const saveDraft=()=>{
  update(current=>{
   const alreadySaved=current.application.history.at(-1)?.action==='Profile saved as draft';
   return {...current,application:{...current.application,status:'Draft',history:alreadySaved?current.application.history:[...current.application.history,{date:'Today',action:'Profile saved as draft',note:'Profile details saved in this browser.'}]}};
  });
  setSaved(true);
  window.setTimeout(()=>setSaved(false),2600);
 };
 const continueStep=(event:FormEvent<HTMLFormElement>)=>{
  event.preventDefault();
  const nextErrors=validateProfileStep(activeStep,data.profile);
  setErrors(nextErrors);
  if(Object.keys(nextErrors).length){
   setFormMessage('Please check the highlighted fields before continuing.');
   window.setTimeout(()=>document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus(),0);
   return;
  }
  setFormMessage('');
  update(current=>({...current,application:{...current.application,status:'In progress',history:[...current.application.history,{date:'Today',action:`${activeStep.title} saved`,note:'Profile progress saved in this browser.'}]}}));
  setSaved(false);
  if(activeIndex<profileSteps.length-1)setLocation(profileSteps[activeIndex+1].href);
  else setLocation('/nurse/application-review');
 };
 const goBack=()=>setLocation(activeIndex===0?'/nurse/dashboard':profileSteps[activeIndex-1].href);

 return <>
  <PageHead eyebrow={`PROFILE · STEP ${activeIndex+1} OF ${profileSteps.length}`} title={activeStep.title} description={activeStep.description} action={<div className="profile-completion-chip"><b>{completion}%</b><span>profile complete</span></div>}/>
  <div className="profile-layout multi-profile-layout">
   <nav className="step-nav profile-step-nav" aria-label="Profile completion steps">
    <span className="step-nav-label">YOUR PROFILE</span>
    {profileSteps.map((step,index)=>{
     const stepErrors=validateProfileStep(step,data.profile);
     const hasOptionalReference=step.key==='references'&&step.fields.some(field=>Boolean(data.profile[field.key]?.trim()));
     const isComplete=Object.keys(stepErrors).length===0&&(step.key!=='references'||hasOptionalReference);
     const isCurrent=index===activeIndex;
     return <button type="button" key={step.key} className={`profile-step ${isCurrent?'selected':''} ${isComplete?'is-complete':''}`} onClick={()=>setLocation(step.href)} disabled={index>activeIndex} aria-current={isCurrent?'step':undefined} data-testid={`button-profile-step-${step.key}`}>
      <span className="profile-nav-icon">{isComplete?<Check size={15}/>:<ProfileStepIcon index={index}/>}</span>
      <span className="profile-nav-copy"><b>{step.shortTitle}</b><small>{step.key==='references'?'Optional':isComplete?'Complete':`Step ${index+1}`}</small></span>
     </button>;
    })}
    <div className="profile-side-help"><CircleHelp size={17}/><b>Need a little help?</b><small>Save as a draft at any time and return to your profile later.</small></div>
   </nav>

   <Card className="profile-form-card multi-profile-card">
    <div className="profile-form-heading">
     <span className="profile-heading-icon"><ProfileStepIcon index={activeIndex}/></span>
     <div className="profile-heading-copy"><span className="small-muted">SECTION {activeIndex+1} OF {profileSteps.length}</span><h2>{activeStep.title}</h2><p>{activeStep.description}</p></div>
     <Status value={data.application.status}/>
    </div>
    <ProgressBar value={Math.round(((activeIndex+1)/profileSteps.length)*100)} label={`Profile form · Step ${activeIndex+1} of ${profileSteps.length}`} testId="progress-profile-steps"/>
    <div className="profile-field-note"><span><b>*</b> Required fields</span><small>Your changes are saved in this browser as you type.</small></div>
    {formMessage&&<AlertMessage tone="warning" title="A few details need attention" testId="alert-profile-validation">{formMessage}</AlertMessage>}
    <form onSubmit={continueStep} noValidate>
     <div className="form-grid profile-field-grid">
      {activeStep.fields.map(field=><ProfileField key={field.key} field={field} value={data.profile[field.key]||''} onChange={value=>changeField(field.key,value)} error={errors[field.key]}/>)}
     </div>
     {activeStep.key==='references'&&<p className="profile-optional-note">No reference ready yet? You can leave these fields blank and continue.</p>}
     <div className="form-actions profile-form-actions">
      <button type="button" className="button button-outline" onClick={goBack} data-testid="button-profile-back"><ArrowLeft size={15}/>{activeIndex===0?'Back to dashboard':'Back'}</button>
      <button type="button" className="button button-outline profile-save-draft" onClick={saveDraft} data-testid="button-profile-save-draft">Save as Draft</button>
      <button type="submit" className="button button-primary" data-testid="button-profile-continue">{activeIndex===profileSteps.length-1?'Continue to review':'Continue'} <ArrowRight size={15}/></button>
     </div>
    </form>
    {saved&&<AlertMessage tone="success" title="Draft saved" testId="alert-profile-draft-saved">Your profile draft is saved in this browser. You can return and continue later.</AlertMessage>}
   </Card>
  </div>
 </>;
}

function DocumentsPage({data,update}:{data:Store;update:(fn:(s:Store)=>Store)=>void}){return <><PageHead eyebrow="YOUR CHECKLIST" title="Documents, made clearer." description="Add a filename to track what you have ready. This demo does not upload or store document contents." action={<Link href="/documents-required" className="button button-outline"><CircleHelp size={16}/> Document guide</Link>}/><div className="privacy-banner"><LockKeyhole size={19}/><div><b>Your files stay private</b><p>Filename-only simulation. Do not select or enter real sensitive documents in this prototype.</p></div></div><div className="document-list">{Object.entries(data.documents).map(([name,doc])=><Card className="document-row" key={name}><div className="doc-icon"><FileText size={20}/></div><div className="doc-main"><div className="doc-name"><b>{name}</b><span className={`tag ${doc.status==='Optional'?'tag-muted':'tag-teal'}`}>{doc.status==='Optional'?'Optional':'Required'}</span></div><p>{doc.name||'No filename added yet'}</p>{doc.comment&&<small className="admin-comment">Admin note: {doc.comment}</small>}</div><Status value={doc.name?'Received':doc.status}/><label className="button button-outline upload-button"><Upload size={15}/>Choose filename<input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={e=>{const f=e.target.files?.[0];if(f)update(s=>({...s,documents:{...s.documents,[name]:{...s.documents[name],name:f.name,status:'Received'}}}))}} data-testid={`input-document-${name.toLowerCase().replaceAll(' ','-')}`}/></label></Card>)}</div><InfoNotice/></>}

function PolicePage({data,update}:{data:Store;update:(fn:(s:Store)=>Store)=>void}) {
 return <>
  <PageHead eyebrow="MANUAL STATUS TRACKER" title="Police verification" description="This prototype does not contact police services or submit a verification request."/>
  <Card className="police-card">
   <div className="police-top"><div className="icon-bubble"><ShieldCheck size={21}/></div><Status value={data.police.status}/></div>
   <h2>Consent and status</h2>
   <p>In a live service, verification steps would be explained before any information is shared. For this preview, you can record consent to see the next state.</p>
   <div className="privacy-banner compact-banner"><LockKeyhole size={18}/><span>Address details are only visible in your private nurse profile and are never shown in community posts.</span></div>
   <div className="consent-check">
    <DesignCheckbox
     checked={data.police.consent}
     onChange={checked=>update(s=>({...s,police:{...s.police,consent:checked}}))}
     testId="input-police-consent"
     label="I understand this is a manual demo tracker and consent to continue in the prototype."
    />
   </div>
   <div className="form-actions">
    <button disabled={!data.police.consent} className="button button-primary" onClick={()=>update(s=>({...s,police:{...s.police,status:'Consent recorded',consent:true,notes:s.police.notes},application:{...s.application,history:[...s.application.history,{date:'Today',action:'Police verification consent recorded',note:'Manual demo tracker only.'}]}}))} data-testid="button-record-consent">Record consent <ArrowRight size={15}/></button>
   </div>
  </Card>
  <Card className="tracker-card">
   <div className="card-heading"><div><h3>Verification progress</h3><p>Any status updates in this prototype are illustrative only.</p></div><Status value={data.police.status}/></div>
   <div className="tracker-steps">
    <div className="tracker-step done"><span><Check size={14}/></span><div><b>Consent</b><small>{data.police.consent?'Recorded in this demo':'Waiting for your consent'}</small></div></div>
    <div className={`tracker-step ${data.police.consent?'current':''}`}><span>2</span><div><b>Manual review</b><small>Not connected to an authority</small></div></div>
    <div className="tracker-step"><span>3</span><div><b>Outcome</b><small>Status set by an admin reviewer</small></div></div>
   </div>
  </Card>
 </>;
}

const questions=['What would you do first if a patient suddenly reported difficulty breathing?','How do you check a patient’s identity before providing care?','What is the purpose of hand hygiene between patient interactions?','How would you respond if you noticed a change in a patient’s condition?','When should an incident be reported to a supervisor?','How do you protect a patient’s confidential information?','What would you do if you were unsure about an instruction?','How do you support a patient who feels anxious about care?','What should you do before assisting with a new procedure?','How do you ensure a clear handover at the end of a shift?'];
function ScreeningPage({data,update}:{data:Store;update:(fn:(s:Store)=>Store)=>void}) {
 const [index,setIndex]=useState(data.screening.answers.length);
 const [answer,setAnswer]=useState('');
 const [done,setDone]=useState(data.screening.complete);
 const options=[
  ['Assess the patient and call for appropriate clinical support.','Wait and see if it improves.','Leave the patient to find someone.'],
  ['Ask the patient to state their full name and check their identification band.','Use the bed number.','Ask another patient.'],
  ['To reduce the spread of infection between care activities.','Only to keep hands looking clean.','Only at the start of a shift.'],
 ];
 const advance=()=>{
  if(!answer)return;
  const next=[...data.screening.answers,answer];
  update(s=>({...s,screening:{answers:next,complete:next.length>=10}}));
  setAnswer('');
  if(next.length>=10){setDone(true);setIndex(10)}else setIndex(next.length);
 };
 const currentOptions=options[index]||options[0];
 const progress=Math.min((index+(done?0:1))*10,100);

 return <>
  <PageHead eyebrow="SAMPLE QUESTIONS" title="A short, supportive check-in." description="One question at a time. Your answers are used for this sample review only."/>
  <div className="screening-layout">
   <Card className="screening-card">
    <div className="screening-meta"><span>QUESTION {Math.min(index+1,10)} OF 10</span><Status value={done?'Completed':'In progress'}/></div>
    <ProgressBar value={progress} label="Screening progress" testId="progress-screening"/>
    {done
     ? <div className="screen-complete">
        <span className="complete-icon"><Check size={25}/></span>
        <h2>That’s all ten.</h2>
        <p>Your sample screening is complete. An administrator can see a summary as part of review.</p>
        <div className="screen-score"><span>Sample score</span><b>{Math.round(data.screening.answers.filter((_,i)=>i<3).length/3*100)}%</b><small>Illustrative only · not a clinical assessment</small></div>
        <button className="button button-outline" onClick={()=>{update(s=>({...s,screening:{answers:[],complete:false}}));setIndex(0);setDone(false)}} data-testid="button-restart-screening">Start again</button>
       </div>
     : <>
        <h2>{questions[index]||questions[9]}</h2>
        <div className="answer-options" role="radiogroup" aria-label="Sample screening answers">
         {currentOptions.map((option,i)=>
          <DesignRadio
           key={`${index}-${i}`}
           checked={answer===option}
           onChange={setAnswer}
           name="screening-answer"
           value={option}
           label={option}
           testId={`input-screening-answer-${i+1}`}
          />
         )}
        </div>
        <div className="form-actions">
         <button disabled={!answer} className="button button-primary" onClick={advance} data-testid="button-screening-next">{index===9?'Finish screening':'Next question'} <ArrowRight size={15}/></button>
        </div>
       </>
    }
    <p className="screen-disclaimer"><ShieldCheck size={16}/> AI screening supports Admin review and does not independently approve or reject a nurse.</p>
   </Card>
   <aside className="screen-side">
    <div className="screen-side-icon"><ClipboardCheck size={21}/></div>
    <div className="eyebrow">A NOTE ABOUT THIS SAMPLE</div>
    <h3>This is a guide, not a test of your worth.</h3>
    <p>There are no trick questions. The sample is designed to show how a screening flow might feel.</p>
    <ul><li>Take your time</li><li>Your selection is saved in this browser</li><li>Only an admin reviewer makes decisions</li></ul>
   </aside>
  </div>
 </>;
}

function ReviewPage({data,update}:{data:Store;update:(fn:(s:Store)=>Store)=>void}){const [submitted,setSubmitted]=useState(false);const blocks=[['Personal details',data.profile.name+' · '+data.profile.city+', '+data.profile.state,'/nurse/profile/personal'],['Professional details',data.profile.qualification+' · '+data.profile.experience,'/nurse/profile/professional'],['Documents',Object.values(data.documents).filter(d=>d.name).length+' filenames added','/nurse/documents'],['Police verification',data.police.status,'/nurse/police-verification'],['Sample screening',data.screening.complete?'Completed':'Not completed','/nurse/ai-screening']];return <><PageHead eyebrow="FINAL CHECK" title="Review before you send." description="Make sure your details are up to date. You can return to any section and make changes."/><Card className="review-intro"><div className="icon-bubble"><FileCheck2 size={20}/></div><div><h2>Your application at a glance</h2><p>Review your profile sections below. The admin team can request a correction if anything needs another look.</p></div><Status value={data.application.status}/></Card><div className="review-sections">{blocks.map(([t,d,h],i)=><Card className="review-section" key={t}><span className="review-index">{String(i+1).padStart(2,'0')}</span><div><h3>{t}</h3><p>{d}</p></div><Link href={h} className="button button-outline" data-testid={`link-edit-review-${i}`}>Review <ArrowRight size={14}/></Link></Card>)}</div><div className="submission-bar"><div><b>Ready to submit?</b><p>Your application will be marked as submitted in this prototype.</p></div><button className="button button-primary" onClick={()=>{update(s=>({...s,application:{...s.application,status:'Submitted',history:[...s.application.history,{date:'Today',action:'Application submitted',note:'Ready for admin review.'}]}}));setSubmitted(true)}} data-testid="button-submit-application">{submitted?'Submitted':'Submit application'} <Check size={16}/></button></div>{submitted&&<div className="success-inline"><Check size={16}/>Your application is ready for admin review. This is a demo state.</div>}</>}

function CommunityPage({data,update}:{data:Store;update:(fn:(s:Store)=>Store)=>void}){const [category,setCategory]=useState('All');const [creating,setCreating]=useState(false);const [text,setText]=useState('');const cats=['All','Career','Learning','Wellbeing'];const filtered=data.posts.filter(p=>category==='All'||p.category===category);const add=()=>{if(!text.trim())return;update(s=>({...s,posts:[{id:Date.now(),category:'Career',author:s.profile.name.split(' ')[0],city:s.profile.city,date:'Just now',text:text.trim(),likes:0,comments:0},...s.posts]}));setText('');setCreating(false)};return <><PageHead eyebrow="A SPACE FOR NURSES" title="A little community, a lot of experience." description="Share ideas and learn from other nursing professionals. Keep posts respectful and protect everyone’s privacy." action={<button className="button button-primary" onClick={()=>setCreating(!creating)} data-testid="button-create-post"><Plus size={16}/> Share a thought</button>}/>{creating&&<Card className="create-post"><div className="card-heading"><h3>Share with the community</h3><button className="icon-button" onClick={()=>setCreating(false)} aria-label="Close post form" data-testid="button-close-create-post"><X size={17}/></button></div><textarea value={text} onChange={e=>setText(e.target.value)} placeholder="What would you like to share? Please don't include personal contact details, patient information or documents." data-testid="input-community-post"/><div className="create-post-bottom"><span>Posted as {data.profile.name.split(' ')[0]} · {data.profile.city}</span><button className="button button-primary" disabled={!text.trim()} onClick={add} data-testid="button-publish-post">Publish post</button></div></Card>}<div className="community-toolbar"><div className="filter-pills" role="group" aria-label="Filter posts">{cats.map(c=><button key={c} onClick={()=>setCategory(c)} className={`filter-pill ${category===c?'filter-active':''}`} data-testid={`button-filter-${c.toLowerCase()}`}>{c}</button>)}</div><span className="community-privacy"><ShieldCheck size={15}/> First name and city only</span></div><div className="community-feed">{filtered.map(post=><Card key={post.id} className="post-card"><div className="post-author"><span className="post-avatar">{post.author[0]}</span><div><b>{post.author}</b><small>{post.city} <span>·</span> {post.date}</small></div><span className="tag tag-teal">{post.category}</span></div><p className="post-text">{post.text}</p><div className="post-actions"><button className={`post-action ${post.liked?'liked':''}`} onClick={()=>update(s=>({...s,posts:s.posts.map(p=>p.id===post.id?{...p,likes:p.likes+(p.liked?-1:1),liked:!p.liked}:p)}))} data-testid={`button-like-post-${post.id}`}><Heart size={16}/>{post.likes} likes</button><button className="post-action" onClick={()=>update(s=>({...s,posts:s.posts.map(p=>p.id===post.id?{...p,comments:p.comments+1}:p)}))} data-testid={`button-comment-post-${post.id}`}><MessageCircle size={16}/>{post.comments} comments</button></div></Card>)}</div><div className="community-safety"><ShieldCheck size={19}/><p><b>Keep this space safe.</b> Share learning and encouragement, never full addresses, phone numbers, patient information or documents.</p></div></>}

function NotificationsPage({data,update}:{data:Store;update:(fn:(s:Store)=>Store)=>void}) {
 return <>
  <PageHead eyebrow="UPDATES" title="Your notifications" description="Helpful reminders and updates about your application." action={<button className="button button-outline" onClick={()=>update(s=>({...s,notifications:[]}))} data-testid="button-clear-notifications">Mark all as read</button>}/>
  <div className="notification-list">
   {data.notifications.length
    ? data.notifications.map((notification,index)=>
       <Card className="notification-card" key={notification}>
        <span className="notif-icon"><Bell size={18}/></span>
        <div><b>{notification}</b><small>{index===0?'Today · Application':'Yesterday · Helpful resource'}</small></div>
        <span className="unread-dot"/>
       </Card>
      )
    : <Card><EmptyState icon={<Bell size={20}/>} title="You’re all caught up." testId="empty-notifications">New updates will appear here.</EmptyState></Card>
   }
  </div>
 </>;
}

const sampleApps=[{id:'MD-1048',name:'Ananya Sharma',city:'Pune',qual:'B.Sc. Nursing',date:'12 Jun 2025',status:'In review',docs:'In review',police:'Consent recorded',ai:'Completed'},{id:'MD-1047',name:'Kavita Patil',city:'Mumbai',qual:'GNM',date:'11 Jun 2025',status:'Correction requested',docs:'Needs correction',police:'Pending',ai:'Completed'},{id:'MD-1046',name:'Farah Ali',city:'Jaipur',qual:'B.Sc. Nursing',date:'10 Jun 2025',status:'Submitted',docs:'Submitted',police:'In review',ai:'Not started'},{id:'MD-1045',name:'Nisha Menon',city:'Kochi',qual:'M.Sc. Nursing',date:'09 Jun 2025',status:'On hold',docs:'In review',police:'In review',ai:'Completed'},{id:'MD-1044',name:'Meera Joshi',city:'Nashik',qual:'GNM',date:'08 Jun 2025',status:'Submitted',docs:'Submitted',police:'Not started',ai:'Not started'}];
function AdminDashboard({data}:{data:Store}){return <><PageHead eyebrow="ADMIN WORKSPACE" title="Review applications with care." description="A clear view of what needs attention. Every decision remains with a human reviewer." action={<Link className="button button-primary" href="/admin/applications">View applications <ArrowRight size={15}/></Link>}/><div className="metric-grid">{[['Needs review','18','Applications waiting'],['Documents','7','Need a closer look'],['Police checks','4','Awaiting status update'],['Screenings','12','Ready for review']].map(([t,v,d],i)=><Card className="metric-card" key={t}><div className={`metric-icon metric-${i}`}><MetricIcon index={i}/></div><span>{t}</span><strong>{v}</strong><small>{d}</small></Card>)}</div><div className="admin-layout"><Card className="admin-recent"><div className="card-heading"><div><h3>Recent applications</h3><p>Latest submissions across the workspace.</p></div><Link href="/admin/applications" className="subtle-link">See all <ArrowRight size={14}/></Link></div><ApplicationTable apps={sampleApps.slice(0,4)}/></Card><aside className="admin-aside"><Card className="review-principle"><span className="principle-icon"><Heart size={19}/></span><div className="eyebrow">OUR REVIEW PRINCIPLE</div><h3>People first.<br/>Always.</h3><p>Screening supports your review. It never makes an approval or rejection decision.</p><p className="principle-quote">“AI screening supports Admin review and does not independently approve or reject a nurse.”</p></Card><Card className="quick-links"><h3>Review queues</h3><Link href="/admin/documents"><FileText size={16}/>Document review<ChevronRight size={15}/></Link><Link href="/admin/police-verification"><ShieldCheck size={16}/>Police verification<ChevronRight size={15}/></Link><Link href="/admin/ai-screening"><ClipboardCheck size={16}/>AI screening<ChevronRight size={15}/></Link></Card></aside></div></>}
function MetricIcon({index}:{index:number}){const icons=[Clock3,FileText,ShieldCheck,ClipboardCheck];const I=icons[index];return <I size={18}/>}
function ApplicationTable({apps}:{apps:typeof sampleApps}){return <div className="table-wrap"><table><thead><tr><th>Applicant</th><th>Location</th><th>Qualification</th><th>Applied</th><th>Status</th><th></th></tr></thead><tbody>{apps.map(a=><tr key={a.id}><td><Link href={`/admin/applications/${a.id}`} className="table-person"><span className="table-avatar">{a.name.split(' ').map(n=>n[0]).join('')}</span><span><b>{a.name}</b><small>{a.id}</small></span></Link></td><td>{a.city}</td><td>{a.qual}</td><td>{a.date}</td><td><Status value={a.status}/></td><td><Link href={`/admin/applications/${a.id}`} className="row-arrow" aria-label={`Review ${a.name}`} data-testid={`link-review-${a.id}`}><ChevronRight size={17}/></Link></td></tr>)}</tbody></table></div>}
function AdminApplications({data}:{data:Store}) {
 const [search,setSearch]=useState('');
 const [filter,setFilter]=useState('All statuses');
 const statuses=['All statuses','Submitted','In review','Correction requested','On hold','Approved','Rejected'];
 const apps=sampleApps.filter(app=>(`${app.name} ${app.city} ${app.id}`.toLowerCase().includes(search.toLowerCase()))&&(filter==='All statuses'||app.status===filter));

 return <>
  <PageHead eyebrow="APPLICATIONS" title="Every application, clearly listed." description="Search applicants or filter by current review status."/>
  <Card className="applications-card">
   <div className="table-controls">
    <label className="search-box"><Search size={17}/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search name, city or ID" aria-label="Search applications by name, city or ID" data-testid="input-search-applications"/></label>
    <DesignSelect
     label="Filter by status"
     value={filter}
     onChange={setFilter}
     options={statuses.map(status=>({label:status,value:status}))}
     testId="select-application-status"
     compact
    />
    <span className="results-count" aria-live="polite">{apps.length} applications</span>
   </div>
   <ApplicationTable apps={apps}/>
  </Card>
 </>;
}

function ApplicationDetail({data,update,id}:{data:Store;update:(fn:(s:Store)=>Store)=>void;id:string}){const [modal,setModal]=useState('');const [note,setNote]=useState('');const [saved,setSaved]=useState(false);const app=sampleApps.find(a=>a.id===id)||sampleApps[0];const action=()=>{if(!note.trim())return;const status=modal==='Approve'?'Approved':modal==='Request correction'?'Correction requested':modal==='Put on hold'?'On hold':'Rejected';update(s=>({...s,application:{status,history:[...s.application.history,{date:'Today',action:`${status} by admin`,note:note.trim()}]}}));setModal('');setSaved(true);setNote('')};return <><div className="back-row"><Link href="/admin/applications" className="text-link"><ArrowLeft size={15}/> Back to applications</Link><span>APPLICATION {app.id}</span></div><PageHead eyebrow="APPLICATION REVIEW" title={app.name} description={`${app.qual} · ${app.city} · Applied ${app.date}`} action={<Status value={data.application.status==='Draft'?app.status:data.application.status}/>}/>{saved&&<div className="success-inline"><Check size={16}/>Decision saved and added to application history.</div>}<div className="detail-layout"><div className="detail-main"><Card className="detail-card"><div className="card-heading"><div><h3>Profile overview</h3><p>Professional and contact details shared by the applicant.</p></div><Link href="/nurse/profile" className="subtle-link">Open profile <ArrowRight size={14}/></Link></div><div className="detail-facts">{[['Full name',app.name],['City / state',`${app.city}, India`],['Qualification',app.qual],['Nursing registration',data.profile.registration],['Experience',data.profile.experience],['Languages',data.profile.languages],['Professional summary',data.profile.summary]].map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div></Card><Card className="detail-card"><div className="card-heading"><div><h3>Documents</h3><p>Filename-only demo checklist.</p></div><Link className="subtle-link" href="/admin/documents">Queue <ArrowRight size={14}/></Link></div>{Object.entries(data.documents).slice(0,4).map(([n,d])=><div className="detail-list-row" key={n}><FileText size={17}/><span><b>{n}</b><small>{d.name||'No filename provided'}</small></span><Status value={d.name?'Received':d.status}/></div>)}</Card><Card className="detail-card"><div className="card-heading"><div><h3>Police verification</h3><p>Manual status and consent tracker only.</p></div><Status value={data.police.status}/></div><div className="detail-list-row"><ShieldCheck size={18}/><span><b>Consent</b><small>{data.police.consent?'Recorded in demo':'Not recorded'}</small></span><span className="small-muted">Manual process</span></div></Card><Card className="detail-card"><div className="card-heading"><div><h3>Sample screening</h3><p>Supportive summary. Not an autonomous decision.</p></div><Status value={data.screening.complete?'Completed':'Not started'}/></div><p className="screen-disclaimer">AI screening supports Admin review and does not independently approve or reject a nurse.</p></Card><Card className="detail-card"><div className="card-heading"><div><h3>Application history</h3><p>Actions and notes from this review.</p></div></div>{[...data.application.history].reverse().map((h,i)=><div className="history-item" key={i}><span className="timeline-dot"/><div><b>{h.action}</b><p>{h.note}</p></div><time>{h.date}</time></div>)}</Card></div><aside className="review-actions"><Card><div className="eyebrow">ADMIN DECISION</div><h3>Review action</h3><p>Every status change needs a clear reason that will be added to history.</p>{[['Approve','action-approve'],['Request correction','action-correction'],['Put on hold','action-hold'],['Reject','action-reject']].map(([a,test])=><button key={a} className={`button action-button ${test}`} onClick={()=>{setModal(a);setNote('')}} data-testid={`button-${test}`}><span>{a}</span><ArrowRight size={15}/></button>)}</Card><div className="review-safe"><ShieldCheck size={18}/><b>Human review only</b><p>AI screening is one supporting signal. Review the full application before making a decision.</p></div></aside></div>{modal&&<div className="modal-overlay" role="presentation"><div className="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-heading"><button className="modal-close icon-button" onClick={()=>setModal('')} aria-label="Close confirmation" data-testid="button-close-confirm"><X size={18}/></button><div className="eyebrow">CONFIRM REVIEW ACTION</div><h2 id="confirm-heading">{modal} application?</h2><p>This change will be visible in the application status and history. Please add a reason or note before confirming.</p><label className="field"><span>Reason or note <b className="required-mark">*</b></span><textarea value={note} onChange={e=>setNote(e.target.value)} placeholder="Add a clear, respectful reason..." data-testid="input-admin-action-reason"/></label><div className="modal-actions"><button className="button button-outline" onClick={()=>setModal('')} data-testid="button-cancel-admin-action">Cancel</button><button className="button button-primary" disabled={!note.trim()} onClick={action} data-testid="button-confirm-admin-action">Confirm {modal.toLowerCase()} <Check size={15}/></button></div></div></div>}</>}

function AdminQueue({kind,data,update}:{kind:'documents'|'police'|'screening';data:Store;update:(fn:(s:Store)=>Store)=>void}){const config={documents:{eyebrow:'DOCUMENT QUEUE',title:'Document review',desc:'Review filename-only document submissions and record a clear status.',icon:FileText},police:{eyebrow:'VERIFICATION QUEUE',title:'Police verification',desc:'A manual status review queue. No connection to police services.',icon:ShieldCheck},screening:{eyebrow:'SCREENING QUEUE',title:'Sample screening review',desc:'Use screening as a supporting signal only. Every decision stays with an admin.',icon:ClipboardCheck}}[kind];const I=config.icon;const names=kind==='documents'?['Identity proof','Nursing qualification','Nursing registration','Address proof']:kind==='police'?['Consent recorded','Manual review pending','Status update requested']:['Sample screening complete','Sample screening pending','Summary ready'];return <><PageHead eyebrow={config.eyebrow} title={config.title} description={config.desc}/>{kind==='screening'&&<div className="privacy-banner"><I size={19}/><div><b>Screening is not a decision</b><p>AI screening supports Admin review and does not independently approve or reject a nurse.</p></div></div>}<Card className="queue-card"><div className="queue-head"><div><h3>Items to review</h3><p>{names.length} items · Most recent first</p></div><Status value="Needs review"/></div>{names.map((n,i)=><div className="queue-row" key={n}><span className={`queue-item-icon qi-${i}`}><I size={18}/></span><div className="queue-detail"><b>{n}</b><small>{sampleApps[i]?.name||'Applicant'} · {sampleApps[i]?.id||'MD-1048'} · {sampleApps[i]?.city||'Pune'}</small></div><Status value={kind==='documents'?data.documents[n]?.status||'Pending':kind==='police'?data.police.status:data.screening.complete?'Completed':'Pending'}/><button className="button button-outline" onClick={()=>update(s=>kind==='documents'?({...s,documents:{...s.documents,[n]:{...s.documents[n],status:s.documents[n]?.status==='Needs correction'?'Reviewed':'Needs correction',comment:s.documents[n]?.status==='Needs correction'?'Filename reviewed by admin':'Please check that this item is current and legible.'}}}):kind==='police'?({...s,police:{...s.police,status:s.police.status==='Verified'?'Needs follow-up':'Verified',notes:'Status updated by admin in demo.'},application:{...s.application,history:[...s.application.history,{date:'Today',action:'Police status updated',note:'Manual demo status update.'}]}}):({...s,screening:{...s.screening,complete:!s.screening.complete},application:{...s.application,history:[...s.application.history,{date:'Today',action:'Sample screening reviewed',note:'Admin marked screening review complete.'}]}}))} data-testid={`button-queue-update-${kind}-${i}`}>{kind==='documents'?'Update status':kind==='police'?'Update tracker':'Mark reviewed'}</button><Link href={`/admin/applications/${sampleApps[i]?.id||'MD-1048'}`} className="button button-outline" data-testid={`link-queue-review-${i}`}>Open review <ArrowRight size={14}/></Link></div>)}</Card></>}

export default App;
