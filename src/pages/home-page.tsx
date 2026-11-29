import {
  ArrowRight,
  BadgeCheck,
  BookOpenCheck,
  Heart,
  ShieldCheck,
  UserRound,
  UsersRound,
} from 'lucide-react';
import { Link } from 'wouter';

const benefits = [
  {
    icon: UserRound,
    title: 'Build Your Professional Profile',
    text: 'Share your training, experience, skills, and the work you are looking for.',
  },
  {
    icon: BadgeCheck,
    title: 'Get Verified',
    text: 'Keep your documents and manual verification steps organised in one place.',
  },
  {
    icon: UsersRound,
    title: 'Connect with the Care Network',
    text: 'Learn with a community of nurses and be considered for future opportunities.',
  },
];

const journey = [
  {
    number: '01',
    icon: UserRound,
    title: 'Register',
    text: 'Create your profile with a few details. Save your progress and return when you are ready.',
  },
  {
    number: '02',
    icon: ShieldCheck,
    title: 'Complete Verification',
    text: 'Prepare your documents and follow the verification steps. You stay in control of your information.',
  },
  {
    number: '03',
    icon: BookOpenCheck,
    title: 'Get Considered for Opportunities',
    text: 'An administrator reviews your application. Screening supports review; it never decides for you.',
  },
];

export function PublicFooter() {
  return (
    <footer className="public-footer">
      <span>Maruti Dreamkits · Made for nursing professionals in India</span>
      <div>
        <Link href="/how-it-works">How it works</Link>
        <Link href="/documents-required">Documents</Link>
        <Link href="/login">Log in</Link>
      </div>
    </footer>
  );
}

export function HomePage() {
  return (
    <>
      <main className="public-home">
        <section className="home-hero">
          <div className="home-hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-line" />
              FOR THE PEOPLE WHO CARE FOR US
            </div>
            <h1>
              Build your trusted nursing career with{' '}
              <em>Maruti Dreamkits</em>
            </h1>
            <p className="home-hero-description">
              Create your professional profile, complete verification and
              discover opportunities with a trusted care network.
            </p>
            <div className="home-hero-actions">
              <Link
                href="/register"
                className="button button-primary"
                data-testid="link-register-as-nurse"
              >
                Register as Nurse <ArrowRight size={17} />
              </Link>
              <Link
                href="/login"
                className="button button-outline"
                data-testid="link-home-login"
              >
                Login
              </Link>
              <Link
                href="/how-it-works"
                className="home-how-link"
                data-testid="link-how-it-works"
              >
                How It Works <ArrowRight size={16} />
              </Link>
            </div>
            <div className="home-trust-note">
              <ShieldCheck size={16} />
              A clear, people-first process. Your progress stays in your control.
            </div>
          </div>

          <div
            className="home-hero-art"
            role="img"
            aria-label="A welcoming illustration representing a nurse's professional journey"
          >
            <div className="home-art-orbit home-art-orbit-one" />
            <div className="home-art-orbit home-art-orbit-two" />
            <div className="home-art-card">
              <div className="home-art-kicker">
                <span className="home-art-heart">
                  <Heart size={16} />
                </span>
                YOUR NURSING JOURNEY
              </div>
              <div className="home-art-figure">
                <div className="home-art-hair" />
                <div className="home-art-face">
                  <i />
                  <i />
                  <span />
                </div>
                <div className="home-art-neck" />
                <div className="home-art-coat">
                  <span>
                    <Heart size={15} />
                  </span>
                </div>
                <div className="home-art-arm" />
              </div>
              <div className="home-art-message">
                <span>
                  <BadgeCheck size={16} />
                </span>
                <div>
                  <b>Your work matters</b>
                  <small>Every step, at your pace</small>
                </div>
              </div>
            </div>
            <div className="home-art-note">
              <ShieldCheck size={18} />
              <span>
                <b>Built around trust</b>
                <small>For nurses, with care</small>
              </span>
            </div>
          </div>
        </section>

        <section className="home-benefits" aria-labelledby="benefits-heading">
          <div className="home-section-heading">
            <div>
              <div className="eyebrow">A SUPPORTIVE PLACE TO BEGIN</div>
              <h2 id="benefits-heading">
                Your experience deserves <em>a trusted home.</em>
              </h2>
            </div>
            <p>
              From your first profile details to the final review, each step is
              clear and manageable.
            </p>
          </div>
          <div className="benefit-grid">
            {benefits.map(({ icon: Icon, title, text }, index) => (
              <article
                className="benefit-card"
                key={title}
                data-testid={`card-benefit-${index + 1}`}
              >
                <span className={`benefit-icon benefit-icon-${index + 1}`}>
                  <Icon size={21} />
                </span>
                <span className="benefit-number">0{index + 1}</span>
                <h3>{title}</h3>
                <p>{text}</p>
                <span className="benefit-rule" />
              </article>
            ))}
          </div>
        </section>

        <section className="home-journey" aria-labelledby="journey-heading">
          <div className="home-section-heading">
            <div>
              <div className="eyebrow">A CLEAR PATH FORWARD</div>
              <h2 id="journey-heading">
                Three simple steps.<br />
                <em>One step at a time.</em>
              </h2>
            </div>
            <p>
              You can pause, return, and update your details whenever you need
              to.
            </p>
          </div>
          <div className="journey-grid">
            {journey.map(({ number, icon: Icon, title, text }, index) => (
              <article
                className="journey-step"
                key={number}
                data-testid={`step-journey-${number}`}
              >
                <div className="journey-step-top">
                  <span className="journey-icon">
                    <Icon size={20} />
                  </span>
                  <span className="journey-number">{number}</span>
                  {index < journey.length - 1 && (
                    <span className="journey-connector" aria-hidden="true">
                      <ArrowRight size={17} />
                    </span>
                  )}
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="home-testimonial" aria-label="Sample testimonial">
          <span className="testimonial-mark" aria-hidden="true">
            “
          </span>
          <div>
            <div className="eyebrow">SAMPLE TESTIMONIAL</div>
            <blockquote>
              “Every nurse brings a story of skill, patience and care. A
              supportive next step should feel just as thoughtful.”
            </blockquote>
            <p>Illustrative sample content · Not a verified review</p>
          </div>
        </section>

        <section className="home-final-cta">
          <div>
            <div className="eyebrow">WHEN YOU’RE READY</div>
            <h2>Your next step can start here.</h2>
            <p>
              Start with a profile. You can come back to complete it at your own
              pace.
            </p>
          </div>
          <Link
            href="/register"
            className="button button-primary"
            data-testid="link-final-register"
          >
            Register as Nurse <ArrowRight size={17} />
          </Link>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}

export function HowItWorksPage() {
  return (
    <>
      <main className="how-page">
        <section className="how-hero">
          <div className="eyebrow">HOW IT WORKS</div>
          <h1>
            A clear path,<br />
            <em>at your pace.</em>
          </h1>
          <p>
            Your nursing journey is personal. We make the steps easy to
            understand, with a person reviewing your application at the end.
          </p>
          <Link
            href="/register"
            className="button button-primary"
            data-testid="link-how-register"
          >
            Register as Nurse <ArrowRight size={16} />
          </Link>
        </section>

        <section className="how-steps" aria-label="Three steps to get started">
          {journey.map(({ number, icon: Icon, title, text }) => (
            <article className="how-step-card" key={number}>
              <div className="how-step-visual">
                <span>{number}</span>
                <Icon size={26} />
              </div>
              <div className="how-step-copy">
                <div className="eyebrow">STEP {number}</div>
                <h2>{title}</h2>
                <p>{text}</p>
              </div>
            </article>
          ))}
        </section>

        <aside className="how-review-note">
          <ShieldCheck size={21} />
          <div>
            <b>People review every application</b>
            <p>
              Verification is a manual demo tracker in this Phase 1 prototype.
              It does not connect to a police department. AI screening supports
              Admin review and does not independently approve or reject a nurse.
            </p>
          </div>
        </aside>
      </main>
      <PublicFooter />
    </>
  );
}
