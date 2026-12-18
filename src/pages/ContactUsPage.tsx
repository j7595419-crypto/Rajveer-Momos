import { FormEvent, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  Mail,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Send,
} from 'lucide-react';
import {
  ContactPageContent,
  StoreSettings,
  sanitizeExternalUrl,
} from '../data/restaurantData';

interface ContactUsPageProps {
  settings: StoreSettings;
  contactContent: ContactPageContent;
  onOpenAdminStore: () => void;
  onOrderWhatsApp: () => void;
}

export function ContactUsPage({
  settings,
  contactContent,
  onOpenAdminStore,
  onOrderWhatsApp,
}: ContactUsPageProps) {
  const [customerName, setCustomerName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedData, setSubmittedData] = useState<{
    customerName: string;
    mobileNumber: string;
    email: string;
    message: string;
  } | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = customerName.trim();
    const cleanDigits = mobileNumber.replace(/\D/g, '');
    const cleanMsg = message.trim();

    if (cleanName.length < 2) {
      setError('Please enter your name.');
      return;
    }
    if (cleanDigits.length < 10) {
      setError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (cleanMsg.length < 4) {
      setError('Please enter your message or order inquiry.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/enquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: cleanName,
          mobileNumber: mobileNumber.trim(),
          emailAddress: email.trim(),
          message: cleanMsg,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not submit inquiry. Please try again.');
        return;
      }

      setSubmittedData({
        customerName: cleanName,
        mobileNumber: mobileNumber.trim(),
        email: email.trim(),
        message: cleanMsg,
      });
      setCustomerName('');
      setMobileNumber('');
      setEmail('');
      setMessage('');
    } catch {
      setError('Network error while sending inquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const cleanWaDigits = settings.whatsappNumber.replace(/\D/g, '');
  const cleanPhoneDigits = settings.contactNumber.replace(/[^\d+]/g, '');

  const sendSubmittedToWhatsApp = () => {
    if (!submittedData) return;
    const text = encodeURIComponent(
      `Hello ${settings.businessName}!\nName: ${submittedData.customerName}\nMobile: ${submittedData.mobileNumber}${
        submittedData.email ? `\nEmail: ${submittedData.email}` : ''
      }\nMessage: ${submittedData.message}`
    );
    if (cleanWaDigits.length >= 10) {
      const target = cleanWaDigits.length === 10 ? `91${cleanWaDigits}` : cleanWaDigits;
      window.open(`https://wa.me/${target}?text=${text}`, '_blank', 'noopener,noreferrer');
    } else {
      onOrderWhatsApp();
    }
  };

  const mapsEmbedUrl = sanitizeExternalUrl(
    settings.googleMapsEmbedUrl,
    'https://maps.google.com/maps?q=City%20Centre,%20Dhanbad,%20Jharkhand,%20India&t=&z=15&ie=UTF8&iwloc=&output=embed'
  );
  const mapsSearchUrl = sanitizeExternalUrl(
    settings.googleMapsLink,
    'https://www.google.com/maps/search/?api=1&query=City+Centre+Dhanbad+Jharkhand+India'
  );

  return (
    <div>
      {/* Page Header Banner */}
      <section className="bg-[#0E0E10] text-white py-12 sm:py-16 border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <p
              className="text-sm font-semibold tracking-wide"
              style={{ color: 'var(--brand-yellow, #FACC15)' }}
            >
              {settings.location}
            </p>
            <h1
              className="font-display font-extrabold text-white tracking-tight"
              style={{ fontSize: 'clamp(2rem, 4vw, 3.25rem)', textWrap: 'balance' }}
            >
              {contactContent.pageHeading}
            </h1>
            <p className="text-base text-neutral-300 leading-relaxed">
              {contactContent.pageDescription}
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenAdminStore}
            className="inline-flex items-center gap-2 px-5 py-3 min-h-[44px] rounded-xl text-[#141416] text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start md:self-auto"
            style={{ backgroundColor: 'var(--brand-yellow, #FACC15)' }}
          >
            <Edit3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Edit Phone, WhatsApp &amp; Timings</span>
          </button>
        </div>
      </section>

      {/* Main Contact Grid */}
      <section className="py-12 sm:py-16 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Column: Business Details, Action Buttons & Google Map */}
          <div className="lg:col-span-6 flex flex-col gap-6">
            <div className="p-6 sm:p-8 rounded-2xl bg-[#FAF9F6] border border-neutral-200 space-y-5">
              <div className="flex items-start gap-4">
                <div
                  className="w-10 h-10 rounded-xl text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: 'var(--brand-red, #DC2626)' }}
                >
                  <MapPin className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-neutral-500">
                    Business Location
                  </p>
                  <p className="font-display font-bold text-base text-[#141416] mt-0.5">
                    {settings.location}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#141416] text-[#FACC15] flex items-center justify-center shrink-0">
                  <Phone className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-neutral-500">
                    Phone Number
                  </p>
                  {settings.contactNumber ? (
                    <a
                      href={`tel:${cleanPhoneDigits}`}
                      className="font-mono font-semibold text-base text-[#141416] hover:text-[#DC2626] mt-0.5 inline-block"
                    >
                      {settings.contactNumber}
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenAdminStore}
                      className="text-sm font-medium text-[#DC2626] underline underline-offset-2 mt-0.5 cursor-pointer"
                    >
                      [ADD PHONE NUMBER] · Edit in Admin
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#141416] text-[#22C55E] flex items-center justify-center shrink-0">
                  <MessageCircle className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-neutral-500">
                    WhatsApp Number
                  </p>
                  {settings.whatsappNumber ? (
                    <p className="font-mono font-semibold text-base text-[#141416] mt-0.5">
                      {settings.whatsappNumber}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenAdminStore}
                      className="text-sm font-medium text-[#DC2626] underline underline-offset-2 mt-0.5 cursor-pointer"
                    >
                      [ADD WHATSAPP NUMBER] · Edit in Admin
                    </button>
                  )}
                </div>
              </div>

              {settings.emailAddress && (
                <div className="flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-[#141416] text-[#FACC15] flex items-center justify-center shrink-0">
                    <Mail className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-neutral-500">
                      Email Address
                    </p>
                    <a
                      href={`mailto:${settings.emailAddress}`}
                      className="font-medium text-base text-[#141416] hover:text-[#DC2626] mt-0.5 inline-block"
                    >
                      {settings.emailAddress}
                    </a>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-[#141416] text-[#FACC15] flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs font-semibold text-neutral-500">
                    Opening Hours
                  </p>
                  {settings.businessHours ? (
                    <p className="font-medium text-base text-[#141416] mt-0.5">
                      {settings.businessHours}
                    </p>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenAdminStore}
                      className="text-sm font-medium text-[#DC2626] underline underline-offset-2 mt-0.5 cursor-pointer"
                    >
                      [ADD TIMINGS] · Edit in Admin
                    </button>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <a
                  href={mapsSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl bg-[#141416] hover:bg-[#27272A] text-white text-xs font-semibold transition-colors"
                >
                  <Navigation className="w-4 h-4 text-[#FACC15]" aria-hidden="true" />
                  <span>Get Directions</span>
                </a>

                {cleanPhoneDigits ? (
                  <a
                    href={`tel:${cleanPhoneDigits}`}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-white text-xs font-semibold transition-colors"
                    style={{ backgroundColor: 'var(--brand-red, #DC2626)' }}
                  >
                    <Phone className="w-4 h-4" aria-hidden="true" />
                    <span>Call Now</span>
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenAdminStore}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl text-white text-xs font-semibold transition-colors cursor-pointer"
                    style={{ backgroundColor: 'var(--brand-red, #DC2626)' }}
                  >
                    <Phone className="w-4 h-4" aria-hidden="true" />
                    <span>Call Now</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onOrderWhatsApp}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 min-h-[44px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>WhatsApp Chat</span>
                </button>
              </div>
            </div>

            {/* Embedded Google Map */}
            <div className="rounded-2xl overflow-hidden border border-neutral-200 bg-neutral-100 flex-1 min-h-[280px] flex flex-col">
              <iframe
                title={`${settings.businessName} Google Maps — ${settings.location}`}
                src={mapsEmbedUrl}
                className="w-full flex-1 min-h-[250px] border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
              <div className="px-4 py-3 bg-[#FAF9F6] border-t border-neutral-200 flex items-center justify-between gap-2 text-xs">
                <span className="text-neutral-600 font-medium truncate">
                  {settings.location}
                </span>
                <a
                  href={mapsSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-[#DC2626] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>Open in Maps</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          {/* Right Column: Contact Form (Persists to Admin Customer Enquiries) */}
          <div className="lg:col-span-6 flex">
            <div className="w-full p-6 sm:p-8 rounded-2xl bg-[#0E0E10] text-white border border-neutral-800 flex flex-col justify-between">
              <div className="space-y-2 mb-6">
                <h2 className="font-display font-bold text-2xl text-white">
                  {contactContent.formHeading}
                </h2>
                <p className="text-sm text-neutral-300">
                  {contactContent.formDescription}
                </p>
              </div>

              {submittedData ? (
                <div className="my-auto p-6 rounded-2xl bg-[#18181B] border border-emerald-500/30 space-y-4">
                  <div className="flex items-center gap-3 text-emerald-400">
                    <CheckCircle2 className="w-6 h-6 shrink-0" aria-hidden="true" />
                    <h3 className="font-display font-bold text-lg text-white">
                      Enquiry Saved &amp; Sent!
                    </h3>
                  </div>
                  <p className="text-sm text-neutral-300 leading-relaxed">
                    Thank you, <strong className="text-white">{submittedData.customerName}</strong>.
                    Your inquiry has been saved for our team at {settings.businessName}. You can
                    also forward it directly to WhatsApp for an instant response.
                  </p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <button
                      type="button"
                      onClick={sendSubmittedToWhatsApp}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold cursor-pointer"
                    >
                      <MessageCircle className="w-4 h-4" aria-hidden="true" />
                      <span>Send via WhatsApp</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSubmittedData(null)}
                      className="inline-flex items-center px-4 py-2.5 min-h-[44px] rounded-xl border border-white/20 hover:bg-white/10 text-white text-sm font-medium cursor-pointer"
                    >
                      Send Another Message
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleSubmit}
                  className="space-y-4 flex-1 flex flex-col justify-between"
                  noValidate
                >
                  <div className="space-y-4">
                    <div>
                      <label
                        htmlFor="contact-customer-name"
                        className="block text-sm font-medium text-neutral-200 mb-1.5"
                      >
                        Full Name
                      </label>
                      <input
                        id="contact-customer-name"
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Enter your full name"
                        className="w-full px-4 py-3 min-h-[46px] rounded-xl bg-[#18181B] border border-white/15 text-white placeholder:text-neutral-500 text-sm focus:outline-none focus:border-[#FACC15]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="contact-mobile"
                        className="block text-sm font-medium text-neutral-200 mb-1.5"
                      >
                        Mobile Number
                      </label>
                      <input
                        id="contact-mobile"
                        type="tel"
                        required
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                        placeholder="e.g. 9876543210"
                        className="w-full px-4 py-3 min-h-[46px] rounded-xl bg-[#18181B] border border-white/15 text-white placeholder:text-neutral-500 text-sm focus:outline-none focus:border-[#FACC15]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="contact-email"
                        className="block text-sm font-medium text-neutral-200 mb-1.5"
                      >
                        Email Address
                      </label>
                      <input
                        id="contact-email"
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com (optional)"
                        className="w-full px-4 py-3 min-h-[46px] rounded-xl bg-[#18181B] border border-white/15 text-white placeholder:text-neutral-500 text-sm focus:outline-none focus:border-[#FACC15]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="contact-msg"
                        className="block text-sm font-medium text-neutral-200 mb-1.5"
                      >
                        Your Message
                      </label>
                      <textarea
                        id="contact-msg"
                        rows={4}
                        required
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Write your message or bulk momos inquiry..."
                        className="w-full px-4 py-3 rounded-xl bg-[#18181B] border border-white/15 text-white placeholder:text-neutral-500 text-sm focus:outline-none focus:border-[#FACC15] resize-none"
                      />
                    </div>

                    {error && (
                      <p role="alert" className="text-sm text-[#FACC15] font-medium">
                        {error}
                      </p>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 px-6 py-3.5 min-h-[48px] rounded-xl disabled:opacity-60 text-white font-semibold text-base transition-colors cursor-pointer mt-2"
                    style={{ backgroundColor: 'var(--brand-red, #DC2626)' }}
                  >
                    <Send className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{submitting ? 'Submitting...' : 'Submit'}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
