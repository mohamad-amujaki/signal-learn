import { createFileRoute, Link } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { LoginDialog } from '../components/auth/LoginDialog'
import { getAccessToken, getCurrentUser } from '../lib/auth'

export const Route = createFileRoute('/')({
  component: LandingPage,
})

function Logo() {
  return (
    <Link to="/" className="landing-logo" aria-label="Signal-Learn home">
      <span className="landing-logo-mark" aria-hidden="true">
        <i /><i /><i />
      </span>
      <span>signal-learn</span>
    </Link>
  )
}

function ArrowUpRight() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 12 12 4M5 4h7v7" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
    </svg>
  )
}

function Check() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="m3 8 3 3 7-7" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" />
    </svg>
  )
}

function BellIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6Z" />
      <path d="M10.5 19a1.6 1.6 0 0 0 3 0" />
    </svg>
  )
}

function CodeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 8 5 12l4 4M15 8l4 4-4 4" />
    </svg>
  )
}

function BoltIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 3 5 13h6l-1 8 8-10h-6l1-8Z" />
    </svg>
  )
}

function UsersIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 4 17.5V19" />
      <circle cx="10" cy="8" r="3" />
      <path d="M20 19v-1.5a3.5 3.5 0 0 0-2.6-3.4M15 5.2a3 3 0 0 1 0 5.6" />
    </svg>
  )
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

function BookIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5Z" />
      <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20" />
    </svg>
  )
}

function ChartIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19V5M4 19h16M8 16v-4M12 16V8M16 16v-7" />
    </svg>
  )
}

function ShieldIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3 5 6v5c0 4 3 7.5 7 9 4-1.5 7-5 7-9V6l-7-3Z" />
    </svg>
  )
}

function HeroPreview() {
  return (
    <div className="hero-preview" aria-hidden="true">
      <div className="dash-float one">
        <span className="ico"><BellIcon /></span>
        <span><b>5 siswa</b> butuh bantuan</span>
      </div>
      <div className="dash-float two">
        <span className="ico"><UsersIcon /></span>
        <span><b>20</b> siswa aktif</span>
      </div>
      <div className="dash-card">
        <div className="dash-top">
          <div className="dash-dots"><i /><i /><i /></div>
          <div className="dash-url">signal-learn / sesi</div>
          <span className="dash-live"><b /> Live</span>
        </div>
        <div className="dash-session">
          <small>SESI AKTIF</small>
          <h3>Matematika 101</h3>
          <p>Berjalan 2:15 · 60 menit</p>
        </div>
        <div className="dash-stats">
          <div className="dash-stat green"><small>Lancar</small><strong>12</strong></div>
          <div className="dash-stat yellow"><small>Pertanyaan</small><strong>5</strong></div>
          <div className="dash-stat red"><small>Bantuan</small><strong>3</strong></div>
        </div>
        <div className="dash-code">
          <span>Kode join</span>
          <b>MATH-101</b>
          <em>Salin</em>
        </div>
      </div>
    </div>
  )
}

function LandingPage() {
  const [loginOpen, setLoginOpen] = useState(false)
  const [loginError, setLoginError] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (getAccessToken() && params.get('login') !== '1') {
      const user = getCurrentUser()
      window.location.replace(user?.role === 'admin' ? '/admin/dashboard' : '/teacher/dashboard')
      return
    }
    if (params.get('login') === '1') setLoginOpen(true)
    setLoginError(params.get('error'))
  }, [])

  return (
    <div className="landing-page">
      <header className="landing-header">
        <div className="landing-container landing-nav-wrap">
          <Logo />
          <nav className="landing-nav" aria-label="Main navigation">
            <a href="#cara-kerja">Cara kerja</a>
            <a href="#fitur">Fitur</a>
            <a href="#untuk-siapa">Untuk siapa</a>
          </nav>
          <div className="landing-nav-actions">
            <Link to="/join" className="landing-button ghost small">Masuk dengan kode</Link>
            <button type="button" className="landing-button small" onClick={() => setLoginOpen(true)}>Buat sesi <ArrowUpRight /></button>
          </div>
          <button type="button" className="mobile-login" aria-label="Masuk" onClick={() => setLoginOpen(true)}>Masuk <ArrowUpRight /></button>
        </div>
      </header>

      <main>
        <section className="landing-hero">
          <div className="landing-container hero-grid">
            <div className="hero-copy">
              <span className="eyebrow"><span className="eyebrow-dot" /> Pantau kelas secara real-time</span>
              <h1>Setiap siswa punya sinyal.<br /><em>Jangan lewatkan.</em></h1>
              <p className="hero-description">
                Signal-Learn membantu guru melihat pemahaman seluruh kelas dalam satu
                dashboard — lewat sistem lampu lalu lintas Merah/Kuning/Hijau. Tanpa menghentikan
                pelajaran, tanpa membuat murid malu.
              </p>
              <div className="hero-actions">
                <div className="hero-cta-row">
                  <button type="button" className="landing-button" onClick={() => setLoginOpen(true)}>Buat sesi gratis <ArrowUpRight /></button>
                  <Link to="/join" className="landing-button ghost">Masuk dengan kode</Link>
                </div>
              </div>
              <div className="hero-proof">
                <span className="proof-chip"><span className="dot green" /> Update &lt; 2 detik</span>
                <span className="proof-chip"><span className="dot clay" /> Murid tanpa login</span>
                <span className="proof-chip">Gratis untuk memulai</span>
              </div>
            </div>
            <HeroPreview />
          </div>
        </section>

        <section id="cara-kerja" className="landing-section how-section">
          <div className="landing-container">
            <div className="section-intro">
              <div>
                <span className="section-kicker">Cara kerja</span>
                <h2>Dari sinyal kecil,<br /><em>jadi dampak besar.</em></h2>
              </div>
              <p>Feedback kelas tidak harus menghentikan pelajaran. Murid cukup mengetuk tombol, guru mendapat gambaran yang jelas — dalam hitungan detik.</p>
            </div>
            <div className="steps-grid">
              <div className="step-card">
                <span className="step-number">01</span>
                <div className="step-icon blue"><BookIcon /></div>
                <h3>Buat sesi</h3>
                <p>Guru membuat sesi dalam hitungan detik, lalu membagikan kode kelas atau tautan.</p>
              </div>
              <div className="step-card">
                <span className="step-number">02</span>
                <div className="step-icon sage"><CodeIcon /></div>
                <h3>Murid gabung</h3>
                <p>Murid masuk lewat kode atau tautan. Tanpa akun, tanpa friksi.</p>
              </div>
              <div className="step-card">
                <span className="step-number">03</span>
                <div className="step-icon clay"><BoltIcon /></div>
                <h3>Pilih status</h3>
                <p>Satu ketukan untuk memberi tahu: butuh bantuan, punya pertanyaan, atau siap lanjut.</p>
              </div>
              <div className="step-card">
                <span className="step-number">04</span>
                <div className="step-icon ink"><Check /></div>
                <h3>Guru merespons</h3>
                <p>Guru melihat pola kelas dan tahu di mana perhatian paling dibutuhkan.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="fitur" className="landing-section feature-section">
          <div className="landing-container feature-layout">
            <div className="feature-copy">
              <span className="section-kicker">Dibuat untuk momen nyata</span>
              <h2>Lebih sedikit menebak.<br /><em>Lebih banyak mengajar.</em></h2>
              <p>Guru tak punya waktu membuka spreadsheet atau menunggu semua tangan terangkat. Signal-Learn menghadirkan feedback tepat saat dibutuhkan — lengkap dengan kode join yang fleksibel.</p>
              <a href="#untuk-siapa" className="outline-link">Lihat untuk siapa <ArrowUpRight /></a>
            </div>
            <div className="feature-stack">
              <div className="feature-card">
                <div className="fc-label">
                  <span className="fc-ico clay"><CodeIcon /></span>
                  <div><strong>Kode join guru</strong><small>Buat, ubah, dan cabut kapan saja</small></div>
                </div>
                <div className="code-list">
                  <div className="code-pill"><b>MATH-101</b><span className="active">aktif · 5</span></div>
                  <div className="code-pill"><b>LATE-JOIN</b><span className="active">aktif · 2</span></div>
                  <div className="code-pill"><b>GROUP-A</b><span className="active">aktif · 8</span></div>
                  <div className="code-pill"><b>OLD-CODE</b><span className="revoke">dicabut</span></div>
                </div>
              </div>
              <div className="feature-card split">
                <div>
                  <span className="fc-ico sage"><BoltIcon /></span>
                  <strong>Real-time &lt; 2 detik</strong>
                  <p>Status murid tampil langsung di dashboard guru.</p>
                </div>
                <div>
                  <span className="fc-ico gold"><ClockIcon /></span>
                  <strong>Reset otomatis 5 menit</strong>
                  <p>Status kembali netral bila murid tak mengetuk lagi.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="untuk-siapa" className="landing-section audience-section">
          <div className="landing-container">
            <div className="section-intro">
              <div>
                <span className="section-kicker">Satu alat, banyak konteks</span>
                <h2>Dibuat untuk setiap<br /><em>ruang belajar.</em></h2>
              </div>
              <p>Mulai dari satu kelas hingga pelatihan korporat — prinsipnya sama: feedback sederhana yang bisa ditindaklanjuti.</p>
            </div>
            <div className="audience-grid">
              <div className="audience-card dark">
                <span className="audience-index">01 / Guru</span>
                <div className="audience-symbol">✦</div>
                <h3>Ajarkan dengan lebih peka.</h3>
                <p>Tahu kapan berhenti, menjelaskan ulang, atau melanjutkan — tanpa menanyakan satu per satu.</p>
              </div>
              <div className="audience-card">
                <span className="audience-index">02 / Fasilitator</span>
                <div className="audience-symbol">⊞</div>
                <h3>Sukseskan workshop.</h3>
                <p>Peserta pelatihan sering diam; kode berbeda per grup membantu memantau sesi besar.</p>
              </div>
              <div className="audience-card">
                <span className="audience-index">03 / Tutor</span>
                <div className="audience-symbol">◌</div>
                <h3>Lihat engagement online.</h3>
                <p>Bagikan kode lewat chat Zoom dan pantau murid yang kesulitan tanpa cue non-verbal.</p>
              </div>
              <div className="audience-card">
                <span className="audience-index">04 / Admin</span>
                <div className="audience-symbol">⬡</div>
                <h3>Pahami dampak.</h3>
                <p>Dashboard agregat menunjukkan topik yang konsisten bermasalah di seluruh sekolah.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="landing-section trust-section">
          <div className="landing-container trust-layout">
            <div>
              <span className="section-kicker">Mulai tanpa risiko</span>
              <h2>Sederhana untuk<br /><em>semua orang.</em></h2>
            </div>
            <div className="trust-list">
              <div>
                <span><Check /></span>
                <p><strong>Gratis untuk digunakan</strong><small>Mulai tanpa biaya tersembunyi atau kartu kredit.</small></p>
              </div>
              <div>
                <span><ShieldIcon /></span>
                <p><strong>Privasi sebagai default</strong><small>Murid bisa ikut anonim; hanya data yang dibutuhkan untuk membantu kelas.</small></p>
              </div>
              <div>
                <span><BoltIcon /></span>
                <p><strong>Siap dalam hitungan detik</strong><small>Tanpa pelatihan panjang untuk guru maupun murid.</small></p>
              </div>
              <div>
                <span><ChartIcon /></span>
                <p><strong>Riwayat sesi</strong><small>Review pola kelas dan siapa saja yang perlu tindak lanjut.</small></p>
              </div>
            </div>
          </div>
        </section>

        <section className="final-cta">
          <div className="landing-container final-cta-inner">
            <div className="cta-orbit orbit-one" />
            <div className="cta-orbit orbit-two" />
            <span className="section-kicker">Lihat kelas Anda dengan cara baru</span>
            <h2>Setiap sinyal<br /><em>berarti.</em></h2>
            <p>Mulai gunakan Signal-Learn di kelas Anda hari ini.</p>
            <button type="button" className="landing-button" onClick={() => setLoginOpen(true)}>Buat sesi gratis <ArrowUpRight /></button>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="landing-container footer-inner">
          <Logo />
          <div className="footer-links">
            <a href="#cara-kerja">Cara kerja</a>
            <a href="#fitur">Fitur</a>
            <a href="#untuk-siapa">Untuk siapa</a>
            <a href="https://wa.me/628131586676?text=Halo%20Signal-Learn%2C%20saya%20ingin%20menyampaikan%20feedback." target="_blank" rel="noreferrer">Bantuan & feedback</a>
          </div>
          <p>© 2026 Signal-Learn. Dibuat untuk kelas yang lebih baik.</p>
        </div>
      </footer>
      <LoginDialog open={loginOpen} onOpenChange={setLoginOpen} error={loginError} />
    </div>
  )
}
