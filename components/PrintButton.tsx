'use client';

// label: textul tradus al paginii care îl folosește
export default function PrintButton({ label }: { label: string }) {
  return <button type="button" onClick={() => window.print()}>{label}</button>;
}
