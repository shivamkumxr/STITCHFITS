export default function RefundsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <h1 className="text-3xl font-normal text-[#141414] tracking-tight">Refund & Exchange Policy</h1>
      <p className="mt-2 text-xs text-[#736D66]">Last updated: September 2026</p>

      <div className="mt-8 space-y-6 text-sm text-[#736D66] leading-relaxed">
        <section>
          <h2 className="text-base font-medium text-[#141414] mb-2">7-Day Returns & Exchanges</h2>
          <p>
            We accept returns and exchanges on standard apparel items within 7 calendar days from delivery. Garments must be unworn, unwashed, and returned in their original packaging with security tags intact.
          </p>
        </section>

        <section>
          <h2 className="text-base font-medium text-[#141414] mb-2">Refund Processing</h2>
          <p>
            Once our warehouse quality-checks the returned garment, refunds are initiated back to your original payment method via Razorpay within 3–5 business days.
          </p>
        </section>
      </div>
    </div>
  );
}
