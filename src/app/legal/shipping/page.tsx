export default function ShippingPage() {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
      <h1 className="text-3xl font-normal text-[#141414] tracking-tight">Shipping Information</h1>
      <p className="mt-2 text-xs text-[#736D66]">Last updated: September 2026</p>

      <div className="mt-8 space-y-6 text-sm text-[#736D66] leading-relaxed">
        <section>
          <h2 className="text-base font-medium text-[#141414] mb-2">Domestic Shipping within India</h2>
          <p>
            We ship to 19,000+ pincodes across India via expedited courier partners. Orders are dispatched within 24–48 hours of confirmation.
          </p>
        </section>

        <section>
          <h2 className="text-base font-medium text-[#141414] mb-2">Delivery Timelines</h2>
          <ul className="list-disc pl-5 space-y-1 mt-2">
            <li>Metro cities (Delhi, Mumbai, Bengaluru, Hyderabad): 2–4 business days</li>
            <li>Rest of India: 4–7 business days</li>
          </ul>
        </section>

        <section>
          <h2 className="text-base font-medium text-[#141414] mb-2">Shipping Charges</h2>
          <p>
            Standard shipping is complimentary on all orders of ₹1,999 or more. For orders below ₹1,999, a nominal delivery fee of ₹99 applies.
          </p>
        </section>
      </div>
    </div>
  );
}
