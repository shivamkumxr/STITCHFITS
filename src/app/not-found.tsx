import Link from "next/link";

export default function NotFound() {
  return (
    <div className="site-container py-24 sm:py-32 flex flex-col items-center justify-center text-center">
      <span className="text-xs font-mono uppercase tracking-widest text-[#736D66]">
        404 · Page Not Found
      </span>
      <h1 className="mt-4 text-3xl sm:text-4xl font-normal text-[#141414] tracking-tight">
        This piece could not be found.
      </h1>
      <p className="mt-3 text-sm text-[#736D66] max-w-md">
        The look or page you are searching for does not exist or has been archived from the collection.
      </p>
      <div className="mt-8 flex gap-3">
        <Link
          href="/"
          className="px-5 py-2.5 rounded-lg bg-[#141414] text-white text-xs font-medium hover:bg-[#2A2A2A] transition-colors"
        >
          Return Home
        </Link>
        <Link
          href="/looks"
          className="px-5 py-2.5 rounded-lg border border-[#E8E4DD] bg-white text-[#141414] text-xs font-medium hover:bg-[#F4F2EE] transition-colors"
        >
          Explore Looks
        </Link>
      </div>
    </div>
  );
}
