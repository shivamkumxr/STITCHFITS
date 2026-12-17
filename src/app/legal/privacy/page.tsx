export default function PrivacyPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <h1 className="text-3xl font-normal text-[#141414] tracking-tight">Privacy Policy</h1>
      <p className="mt-2 text-xs text-[#736D66]">Last updated: September 2026</p>

      <div className="mt-8 space-y-6 text-sm text-[#736D66] leading-relaxed">
        <section>
          <h2 className="text-base font-medium text-[#141414] mb-2">1. Information We Collect</h2>
          <p>
            We collect profile information you provide during signup (such as name and email), customer interaction events to tailor recommendations, and images you upload to execute virtual try-on requests.
          </p>
        </section>

        <section>
          <h2 className="text-base font-medium text-[#141414] mb-2">2. Image Protection & Security</h2>
          <p>
            Your portraits uploaded for Virtual Try-On are encrypted in transit and at rest. We never sell, lease, or use your uploaded likeness for external model training.
          </p>
        </section>

        <section>
          <h2 className="text-base font-medium text-[#141414] mb-2">3. Payment Information</h2>
          <p>
            Payment transactions are processed securely through Razorpay in full compliance with PCI-DSS standards. StitchFits does not store raw credit/debit card numbers.
          </p>
        </section>
      </div>
    </div>
  );
}
