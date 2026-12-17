export default function TermsPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <h1 className="text-3xl font-normal text-[#141414] tracking-tight">Terms of Service</h1>
      <p className="mt-2 text-xs text-[#736D66]">Last updated: September 2026</p>

      <div className="mt-8 space-y-6 text-sm text-[#736D66] leading-relaxed">
        <section>
          <h2 className="text-base font-medium text-[#141414] mb-2">1. Introduction</h2>
          <p>
            Welcome to StitchFits. By accessing our platform, website, or using our virtual try-on and recommendation services, you agree to abide by these Terms and our Privacy Policy.
          </p>
        </section>

        <section>
          <h2 className="text-base font-medium text-[#141414] mb-2">2. Virtual Try-On and Image Processing</h2>
          <p>
            When uploading photos for Virtual Try-On, you confirm you have the right to upload the image. Uploaded photos are used solely to generate fit simulations and are processed securely.
          </p>
        </section>

        <section>
          <h2 className="text-base font-medium text-[#141414] mb-2">3. Orders and Affiliate Links</h2>
          <p>
            Certain pieces on StitchFits are purchased directly, while others link to vetted partner brand stores via affiliate partnerships. Prices and inventory are synced periodically.
          </p>
        </section>
      </div>
    </div>
  );
}
