export function ValuePropStrip() {
  const steps = [
    {
      number: "01",
      title: "Search in your words",
      description: "Type what you need, like 'cotton office shirt' or 'red festive dress'.",
    },
    {
      number: "02",
      title: "Handpicked outfits",
      description: "Explore complete looks curated for your personal taste and budget.",
    },
    {
      number: "03",
      title: "Try before you buy",
      description: "Upload your photo to see how the outfit looks on you instantly.",
    },
    {
      number: "04",
      title: "Shop top brands",
      description: "Buy authentic clothes directly from trusted Indian fashion brands.",
    },
  ];

  return (
    <section className="site-container py-8 border-b border-[#E8E4DD]">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8 divide-y sm:divide-y-0 lg:divide-x divide-[#E8E4DD]">
        {steps.map((step, idx) => (
          <div
            key={step.number}
            className={`pt-4 sm:pt-0 ${idx > 0 ? "lg:pl-8" : ""}`}
          >
            <span className="text-xs font-mono text-[#736D66]">
              {step.number}
            </span>
            <h3 className="mt-1 text-sm font-medium text-[#141414]">
              {step.title}
            </h3>
            <p className="mt-1 text-xs text-[#736D66] leading-relaxed">
              {step.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
